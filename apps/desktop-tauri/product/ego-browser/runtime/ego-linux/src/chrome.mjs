import { execFile, spawn } from "node:child_process";
import { access, mkdir, readdir, readFile, readlink, writeFile, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { isAbsolute, join } from "node:path";

import { BROWSER_STATE_FILE, PROFILE_DIR, STATE_DIR } from "./paths.mjs";

const BINARY_CANDIDATES = [
  process.env.EGO_LINUX_CHROME,
  "google-chrome",
  "google-chrome-stable",
  "chromium",
  "chromium-browser",
  "brave-browser",
  "microsoft-edge",
].filter(Boolean);

/**
 * Platform installation paths that PATH lookup cannot find (#95).
 *
 * macOS browsers live inside `.app` bundles; Windows installs under Program
 * Files/LocalAppData. These paths are only checked after `which`/`where`
 * misses, so a PATH-provided binary still wins.
 */
function installPathCandidates() {
  const out = [];
  const home = process.env.HOME || process.env.USERPROFILE || "";
  if (process.platform === "darwin") {
    const bundles = [
      ["Google Chrome", "Google Chrome"],
      ["Chromium", "Chromium"],
      ["Microsoft Edge", "Microsoft Edge"],
      ["Brave Browser", "Brave Browser"],
      ["Tungsten Edge", "Tungsten Edge"],
    ];
    for (const base of ["/Applications", ...(home ? [join(home, "Applications")] : [])]) {
      for (const [bundle, binary] of bundles) {
        out.push(join(base, `${bundle}.app`, "Contents", "MacOS", binary));
      }
    }
  } else if (process.platform === "win32") {
    const roots = [
      process.env.PROGRAMFILES,
      process.env["PROGRAMFILES(X86)"],
      process.env.LOCALAPPDATA,
    ].filter(Boolean);
    const relatives = [
      ["Google", "Chrome", "Application", "chrome.exe"],
      ["Microsoft", "Edge", "Application", "msedge.exe"],
      ["BraveSoftware", "Brave-Browser", "Application", "brave.exe"],
    ];
    for (const root of roots) for (const rel of relatives) out.push(join(root, ...rel));
  }
  return out;
}

// Chrome writes the negotiated port here once the DevTools endpoint is live.
const PORT_FILE = "DevToolsActivePort";

// Shared by the launch args and the orphan reaper that reads them back out of
// /proc (or the macOS process listing) — if the two spellings drifted, the
// reaper would match nothing.
const PROFILE_FLAG = "--user-data-dir=";

/** Window class shared with the desktop entry's StartupWMClass. */
export const WM_CLASS = "ego-lite-linux";

/** Shown in Chrome's profile chip so the agent window is identifiable. */
const PROFILE_LABEL = "ego lite — agent";

const LAUNCH_FLAGS = [
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-background-timer-throttling",
  "--disable-backgrounding-occluded-windows",
  "--disable-renderer-backgrounding",
  // Node's WebSocket sends no Origin; without this Chrome rejects the upgrade.
  "--remote-allow-origins=*",
  // Big enough that a page laid out for a desktop viewport fits. The default
  // headless window is ~800x600, which pushes lower page content out of view;
  // input dispatched at those coordinates hit-tests to nothing and
  // Input.dispatchMouseEvent can hang waiting for a frame that never comes.
  "--window-size=1280,900",
  // Without this the desktop's HiDPI scaling (1.5x here) shrinks the CSS
  // viewport — a 1280px window lays out as 853px — so page content the agent
  // expects on screen falls below the fold.
  // NOT on macOS: Chrome's window geometry is already in points there, so the
  // CSS viewport stays 1280px without the flag. Forcing DPR=1 on a Retina
  // display rasterizes the whole Chrome UI at half resolution, making it blurry;
  // let macOS use its native backing scale instead.
  ...(process.platform === "darwin" ? [] : ["--force-device-scale-factor=1"]),
  // "Chrome didn't shut down correctly — Restore pages?". Two things keep it
  // away, covering different halves: the graceful Browser.close in stopBrowser()
  // stops the profile *earning* the mark, and clearStaleCrashMark() clears a
  // mark it already carries, which a clean exit alone never does. This flag is
  // the backstop for what neither covers — a browser killed by something outside
  // this launcher, between one launch's clear and the next.
  "--hide-crash-restore-bubble",
  // Give the agent browser its own window class. Without it the window carries
  // Chrome's, so the desktop groups it under the ordinary Chrome icon: it never
  // appears as its own running app and the launcher icon cannot raise it.
  // Paired with StartupWMClass in the desktop entry.
  `--class=${WM_CLASS}`,
  // The browser must come up holding NO tab. ego_space_open (and every other
  // structured ego_* tool) routes through useSpace(...) + ensureRealTab(),
  // which creates the first tab inside its own browser context — Chrome
  // isolates each context to its own window, so that tab is the single window
  // the user sees. If launch also opened a tab (the old "about:blank"
  // positional arg), it would land in the default context and force a second
  // window. The "no active tab to attach session" failure that used to make
  // --no-startup-window unsafe only fired when a tool called page.* directly
  // without first going through useSpace+ensureRealTab; the structured tools
  // all do, so it no longer applies.
  "--no-startup-window",
  // macOS Chrome 156 has been observed keeping the cookie jar in memory while
  // leaving Default/Cookies empty (#93). `--use-mock-keychain` lets Chrome use
  // its test keychain instead of the login keychain; opt-in only, because it
  // weakens at-rest protection. The plugin's `chromeArgs` setting can pass this
  // too; the env var keeps the diagnostic reproducible without editing config.
  ...(process.platform === "darwin" && process.env.EGO_LINUX_USE_MOCK_KEYCHAIN === "1"
    ? ["--use-mock-keychain"]
    : []),
];

// ── user-defined extra Chrome args (mirrors lib/config.js) ──────────────────
// The runtime must not import from lib/, so the blocklist + tokenizer are
// duplicated here. Keep in sync with lib/config.js (EGO_CLI_BLOCKED is not
// needed here — only the Chrome side runs in this process). See
// runtime/PATCHES.md and docs/plans/2026-08-20-custom-cli-args-design.md.
const CHROME_BLOCKED = new Set([
  "--user-data-dir",
  "--remote-debugging-port",
  "--remote-allow-origins",
  "--headless",
  "--no-startup-window",
  "--proxy-server",
  "--proxy-bypass-list",
]);

function tokenizeArgs(input) {
  if (typeof input !== "string") return [];
  const out = [];
  let cur = "";
  let i = 0;
  let quote = null;
  while (i < input.length) {
    const c = input[i];
    if (quote) {
      if (c === "\\") {
        const next = input[i + 1];
        if (next !== undefined) { cur += next; i += 2; continue; }
      } else if (c === quote) { quote = null; i += 1; continue; }
      cur += c; i += 1; continue;
    }
    if (c === '"' || c === "'") { quote = c; i += 1; continue; }
    if (c === "\\") {
      const next = input[i + 1];
      if (next !== undefined) { cur += next; i += 2; continue; }
      i += 1; continue;
    }
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      if (cur !== "") { out.push(cur); cur = ""; }
      i += 1; continue;
    }
    cur += c; i += 1;
  }
  if (cur !== "") out.push(cur);
  return out;
}

function filterChromeArgs(raw) {
  const tokens = tokenizeArgs(raw);
  const kept = [];
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const key = tok.includes("=") ? tok.slice(0, tok.indexOf("=")) : tok;
    if (CHROME_BLOCKED.has(key)) {
      if (!tok.includes("=") && i + 1 < tokens.length && !tokens[i + 1].startsWith("-")) i += 1;
      continue;
    }
    kept.push(tok);
  }
  return kept;
}

/**
 * Is this directory *provably* absent?
 *
 * exists() answers "could I stat it", collapsing every failure into false —
 * fine for picking a browser binary, dangerous for deciding whether to kill a
 * process. A transient ESTALE on NFS, an EIO, or a FUSE timeout would read as
 * "profile deleted" and take a live browser down with it. Only ENOENT is
 * evidence of absence; every other error means "assume it is there".
 */
async function definitelyGone(path) {
  try {
    await access(path, constants.F_OK);
    return false;
  } catch (error) {
    return error?.code === "ENOENT";
  }
}

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function resolveBinary() {
  for (const candidate of BINARY_CANDIDATES) {
    if (isAbsolute(candidate)) {
      if (await exists(candidate)) return candidate;
      continue;
    }
    const found = await which(candidate);
    if (found) return found;
  }
  // #95: macOS `.app` bundles / Windows Program Files are not on PATH.
  for (const candidate of installPathCandidates()) {
    if (await exists(candidate)) return candidate;
  }
  throw new Error(
    `no Chrome/Chromium binary found (tried: ${BINARY_CANDIDATES.join(", ")}; ` +
      `platform install paths: ${installPathCandidates().join(", ") || "(none)"}). ` +
      `Set EGO_LINUX_CHROME to an absolute path.`,
  );
}

function which(name) {
  return new Promise((resolve) => {
    // Windows has no `which`; `where` is its equivalent and prints one path
    // per line (may return several — take the first).
    const cmd = process.platform === "win32" ? "where" : "which";
    const child = spawn(cmd, [name], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", () => resolve(null));
    child.on("close", (code) => {
      if (code !== 0) return resolve(null);
      const first = out.trim().split(/\r?\n/)[0];
      resolve(first || null);
    });
  });
}

/** Ask a running DevTools endpoint for its browser-level WebSocket URL. */
async function probe(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return null;
    const info = await response.json();
    return info.webSocketDebuggerUrl || null;
  } catch {
    return null;
  }
}

async function readBrowserState(file = BROWSER_STATE_FILE) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
}

async function writeBrowserState(state) {
  await mkdir(STATE_DIR, { recursive: true });
  await writeFile(BROWSER_STATE_FILE, JSON.stringify(state, null, 2));
}

/**
 * Poll for a DevTools endpoint that answers.
 *
 * The port file appears a beat after the process starts, and Chrome does not
 * necessarily write it once: a launch that loses the ProcessSingleton race is
 * restarted internally, and the process that survives publishes a different
 * port. Probing whatever the file said first therefore names a port that never
 * listens — so re-read it on every attempt and keep probing until one answers.
 */
export async function waitForEndpoint(profileDir, { timeoutMs = 20000 } = {}) {
  const path = join(profileDir, PORT_FILE);
  const deadline = Date.now() + timeoutMs;
  let lastPort = null;
  while (Date.now() < deadline) {
    let port = null;
    try {
      const [line] = (await readFile(path, "utf8")).split("\n");
      port = Number(line.trim()) || null;
    } catch {
      // not written yet
    }
    if (port) {
      lastPort = port;
      const wsUrl = await probe(port);
      if (wsUrl) return { port, wsUrl };
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(
    lastPort
      ? `Chrome came up on port ${lastPort} but exposed no WebSocket URL within ${timeoutMs}ms`
      : `Chrome did not expose a DevTools port within ${timeoutMs}ms`,
  );
}

/**
 * Reset page zoom in the agent profile.
 *
 * --import-chrome-profile copies real Chrome preferences, which include the
 * user's zoom level. A 150% zoom lays a 1280px window out as 853 CSS px, so
 * content the page expects on screen falls below the fold — element coordinates
 * then hit-test to nothing and pointer input silently does nothing. This profile
 * exists only to drive agents, so zoom is pinned to 100%.
 */
async function neutralizeZoom(profileDir) {
  const path = join(profileDir, "Default", "Preferences");
  const disablePasswordManager = !/^(0|false|no|off)$/i.test(
    String(process.env.EGO_LINUX_DISABLE_PASSWORD_MANAGER ?? "1").trim(),
  );
  let prefs = {};
  let existed = false;
  try {
    prefs = JSON.parse(await readFile(path, "utf8"));
    existed = true;
  } catch {
    // A fresh profile has no Preferences file yet; create one when we need to
    // write the password-manager policy.
    prefs = {};
  }
  let changed = false;
  for (const scope of ["partition", "profile"]) {
    for (const key of ["default_zoom_level", "per_host_zoom_levels"]) {
      if (prefs[scope]?.[key] && Object.keys(prefs[scope][key]).length > 0) {
        prefs[scope][key] = {};
        changed = true;
      }
    }
  }
  // --import-chrome-profile clones the user's real profile, so the agent
  // browser ends up looking exactly like their everyday Chrome — same
  // bookmarks, same theme, no way to tell which window an agent is driving.
  // Naming the profile puts a label in Chrome's own toolbar chip.
  if (prefs.profile?.name !== PROFILE_LABEL) {
    prefs.profile = { ...prefs.profile, name: PROFILE_LABEL };
    changed = true;
  }
  if (disablePasswordManager) {
    // Save-password is a browser native bubble outside CDP; while it is up the
    // page/screencast can stall and ego_* cannot dismiss it. The agent profile
    // is dedicated, so disable the password manager there by default.
    if (prefs.credentials_enable_service !== false) {
      prefs.credentials_enable_service = false;
      changed = true;
    }
    if (prefs.profile?.password_manager_enabled !== false) {
      prefs.profile = { ...prefs.profile, password_manager_enabled: false };
      changed = true;
    }
  }
  if (changed || (!existed && disablePasswordManager)) {
    await mkdir(join(profileDir, "Default"), { recursive: true });
    await writeFile(path, JSON.stringify(prefs), { mode: 0o600 });
    return true;
  }
  return false;
}

/**
 * Clear a stale crash mark before launching.
 *
 * Chrome stamps `profile.exit_type` "Crashed" while it runs and rewrites it to
 * "Normal" on a graceful exit — but only if it did not *start* out marked. Once
 * a profile carries the mark, Chrome keeps it until someone answers the
 * "Restore pages?" prompt, and in an agent browser nobody ever does. So a single
 * ungraceful kill marks a profile permanently: every later launch opens with the
 * prompt, and even a clean Browser.close leaves the mark exactly where it was.
 *
 * Established by bisecting a marked profile's Preferences against a fresh one,
 * top-level keys first and then within `profile`, down to this single key: seed
 * "Crashed" and the next clean stop still reads "Crashed"; seed anything else
 * and it reads "Normal".
 *
 * The mark exists to protect a human's tabs. This profile has none worth
 * restoring — the agent opens what it needs — so clearing it costs nothing.
 */
export async function clearStaleCrashMark(profileDir) {
  const path = join(profileDir, "Default", "Preferences");
  try {
    const prefs = JSON.parse(await readFile(path, "utf8"));
    if (!prefs.profile || prefs.profile.exit_type === "Normal") return false;
    prefs.profile = { ...prefs.profile, exit_type: "Normal" };
    await writeFile(path, JSON.stringify(prefs));
    return true;
  } catch {
    // A fresh profile has no Preferences file yet; nothing to clear.
    return false;
  }
}

// ── macOS process table ─────────────────────────────────────────────────────
// Every /proc read in this file comes back empty on macOS, which has no procfs:
// ownsOurProfile() was always false, the orphan reaper never saw a process, and
// clearProfileLock() deleted a live browser's lock instead of stopping it —
// after which nothing named that browser any more, and every launch added
// another one on the same profile (#125). On darwin the command lines come from
// a process listing instead.

// Absolute paths, so whatever comes first on PATH cannot change the output
// format. ps -axww comes first because it never truncates long command lines:
// pgrep cuts its output to COLUMNS and, on a macOS that ignores COLUMNS, a
// truncated line loses --user-data-dir= and the sweep silently matches
// nothing (#125). pgrep remains the fallback for a system where ps is
// missing or fails.
const DARWIN_PROCESS_LISTINGS = [
  ["/bin/ps", ["-axww", "-o", "pid=,command="]],
  ["/usr/bin/pgrep", ["-lf", "."]],
];

// A listing takes milliseconds. The bound is there because a sweep that hangs
// turns "the launch failed" into "the launch never returns", which is worse.
const LISTING_TIMEOUT_MS = 3000;

// How long a signalled browser gets to exit before it counts as a survivor.
const TERM_GRACE_MS = 3000;
const KILL_GRACE_MS = 2000;

/**
 * Run a listing command and return its stdout, or null when it produced no
 * complete answer (missing binary, non-zero exit, timeout).
 */
function captureOutput(file, args, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;
    let child = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      try {
        child?.kill("SIGKILL");
      } catch {
        // already gone
      }
      finish(null);
    }, timeoutMs);
    try {
      // COLUMNS is the documented lever for these tools' truncation: pgrep
      // (and ps without ww) cut long lines to the terminal width, which would
      // hide --user-data-dir= on a Chrome with a long argument list.
      child = spawn(file, args, {
        stdio: ["ignore", "pipe", "ignore"],
        env: { ...process.env, COLUMNS: "4096" },
      });
    } catch {
      finish(null);
      return;
    }
    let out = "";
    // Decoded as a stream, so a non-ASCII path split across two chunks survives.
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", () => finish(null));
    child.on("close", (code) => finish(code === 0 ? out : null));
  });
}

/** `<pid> <command line>` rows — the shape both listings print. */
function parseProcessListing(stdout) {
  const processes = [];
  for (const line of stdout.split(/\r?\n/)) {
    const match = line.match(/^\s*(\d+)\s+(.*)$/);
    if (match) processes.push({ pid: Number(match[1]), command: match[2] });
  }
  return processes;
}

/**
 * Read the macOS process table as `{ pid, command }` rows.
 *
 * @returns {Promise<Array<{ pid: number, command: string }> | null>} null when
 *   no listing produced any rows, so a caller can tell "nobody holds the
 *   profile" apart from "could not look".
 */
async function listDarwinProcesses(host) {
  for (const [file, args] of DARWIN_PROCESS_LISTINGS) {
    const stdout = await host.capture(file, args, LISTING_TIMEOUT_MS);
    const processes = stdout === null ? [] : parseProcessListing(stdout);
    if (processes.length > 0) return processes;
  }
  return null;
}

/** Renderers and helpers inherit --user-data-dir but carry --type=. */
function isChildProcess(command) {
  return /\s--type=/.test(command);
}

/**
 * Does a listed command line carry `flag` as one whole argument?
 *
 * A listing joins argv with spaces, so the boundaries are gone: the flag must
 * start after a space and end where the line does or the next flag (" -")
 * begins — launch() never puts anything else after its flags. Without the end
 * check, `--user-data-dir=/p` would also claim `/p-2` and `/p backup`.
 */
function hasFlag(command, flag) {
  const needle = ` ${flag}`;
  for (let at = command.indexOf(needle); at !== -1; at = command.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    if (end === command.length || command.startsWith(" -", end)) return true;
  }
  return false;
}

/** The value of one whole `flag` argument in a listed command line, or null. */
function flagValue(command, flag) {
  const needle = ` ${flag}`;
  const at = command.indexOf(needle);
  if (at === -1) return null;
  const rest = command.slice(at + needle.length);
  const end = rest.indexOf(" -");
  return end === -1 ? rest : rest.slice(0, end);
}

/** Is this listed command line the browser process (not a helper) of `profileDir`? */
function isProfileOwner(command, profileDir) {
  return !isChildProcess(command) && hasFlag(command, `${PROFILE_FLAG}${profileDir}`);
}

/**
 * Pids of the browsers running against `profileDir` on macOS — never our own —
 * or null when the process table could not be read.
 */
async function findProfileOwners(profileDir, host) {
  const processes = await listDarwinProcesses(host);
  if (!processes) return null;
  return processes
    .filter(({ pid, command }) => pid !== process.pid && isProfileOwner(command, profileDir))
    .map(({ pid }) => pid);
}

/**
 * What the profile-owner sweeps need from the machine. The unit tests pass
 * their own, so the macOS paths run against a staged process table on any host
 * and nothing real is ever signalled.
 */
const HOST = {
  platform: process.platform,
  capture: captureOutput,
  kill: (pid, signal) => process.kill(pid, signal),
  readlink: (path) => readlink(path),
  // A pid we can no longer signal is not ours any more — the same test
  // waitForProcessExit() applies.
  isAlive: (pid) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  },
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Whether a pid is a browser running against our own profile directory.
 * macOS has no procfs, so there the answer comes from the process listing.
 */
async function ownsOurProfile(pid, profileDir, host = HOST) {
  if (host.platform === "darwin") {
    return Boolean((await findProfileOwners(profileDir, host))?.includes(pid));
  }
  try {
    const cmdline = await readFile(`/proc/${pid}/cmdline`, "utf8");
    return cmdline.includes(profileDir);
  } catch {
    return false;
  }
}

/**
 * Terminate ego browsers whose profile directory no longer exists.
 *
 * A harness that points EGO_LINUX_PROFILE (or XDG_DATA_HOME) at a scratch tree
 * gets a browser of its own, and browsers are spawned detached so they outlive
 * whatever started them. A harness that deletes its scratch tree without
 * stopping its browser first leaves that browser running against a profile
 * nobody can reach: ensureBrowser() tracks one browser per state file, so the
 * orphan is invisible to it and simply accumulates — hundreds of MB per stale
 * run, for as long as the machine stays up.
 *
 * A missing profile directory is the unambiguous signal. Chrome cannot function
 * without it, so such a browser is already dead weight rather than someone's
 * live session. Our own profile is created before this runs, which keeps the
 * browser we are about to launch — and any other live one — out of scope.
 *
 * @returns {Promise<number>} How many orphans were signalled.
 */
export async function reapOrphanedBrowsers(host = HOST) {
  if (host.platform === "darwin") {
    // No procfs to walk: the same command lines come from the process listing
    // (see the macOS process-table helpers above). The bounds are the same as
    // on Linux — our window class, no --type= children, not our own profile.
    const processes = await listDarwinProcesses(host);
    if (!processes) return 0; // the table could not be read; nothing safe to reap

    let reaped = 0;
    await Promise.all(
      processes.map(async ({ pid, command }) => {
        if (pid === process.pid) return; // never signal ourselves
        if (isChildProcess(command)) return;
        if (!hasFlag(command, `--class=${WM_CLASS}`)) return;
        const profileDir = flagValue(command, PROFILE_FLAG);
        if (!profileDir || profileDir === PROFILE_DIR) return;
        if (!(await definitelyGone(profileDir))) return;

        try {
          host.kill(pid, "SIGTERM");
          reaped += 1;
        } catch {
          // already gone, or not ours to signal
        }
      }),
    );
    return reaped;
  }

  let entries;
  try {
    entries = await readdir("/proc");
  } catch {
    return 0; // no procfs to walk; nothing to reap
  }

  let reaped = 0;
  await Promise.all(
    entries
      .filter((entry) => /^\d+$/.test(entry))
      .map(async (pid) => {
        let argv;
        try {
          argv = (await readFile(`/proc/${pid}/cmdline`, "utf8")).split("\0");
        } catch {
          return; // exited under us, or another user's process
        }
        // Renderers and helpers inherit --user-data-dir but carry --type=;
        // signalling the browser process takes its children with it anyway.
        if (!argv.includes(`--class=${WM_CLASS}`)) return;
        if (argv.some((arg) => arg.startsWith("--type="))) return;

        const flag = argv.find((arg) => arg.startsWith(PROFILE_FLAG));
        if (!flag) return;
        const profileDir = flag.slice(PROFILE_FLAG.length);
        if (profileDir === PROFILE_DIR) return;
        if (!(await definitelyGone(profileDir))) return;

        try {
          process.kill(Number(pid), "SIGTERM");
          reaped += 1;
        } catch {
          // already gone, or not ours to signal
        }
      }),
  );
  return reaped;
}

/**
 * Clear the profile lock before launching.
 *
 * Chrome's SingletonLock is a symlink named `<host>-<pid>`; a browser that dies
 * without a clean shutdown leaves it behind, and the next launch refuses to
 * start ("Failed to create a ProcessSingleton ... Aborting now").
 *
 * launch() only runs after ensureBrowser() has confirmed no DevTools endpoint
 * answers, so a lock owner that is still alive is an unreachable orphan of ours
 * — a browser we can no longer drive. Since this profile is single-purpose,
 * that orphan is terminated rather than left to block every future run.
 *
 * Windows has no SingletonLock symlink at all: it publishes an empty
 * `<profile>\lockfile` with no pid, so the owner can only be found by its
 * command line (issue #70). Without the win32 branch below this function was a
 * permanent no-op there, and one orphan held --user-data-dir forever.
 */
async function killWindowsProfileOwners(profileDir) {
  // The command line is the only place Windows records the owner, so enumerate
  // it there. Collected first, signalled second: killing the parent
  // mid-enumeration would otherwise shorten the list. The profile path travels
  // as an environment variable (UTF-16 end to end) because a non-ASCII user name
  // would not survive a round trip through the console code page. Bounded by
  // 10 s: a hung sweep would turn "the launch times out" into "the launch never
  // returns", which is strictly worse.
  const script = [
    "$p = $env:EGO_LINUX_PROFILE_DIR;",
    "$ids = @(Get-CimInstance Win32_Process |",
    "Where-Object { $_.Name -eq 'chrome.exe' -and $_.CommandLine -and $_.CommandLine.Contains($p) } |",
    "Select-Object -ExpandProperty ProcessId);",
    "$ids | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue };",
    "$ids -join ','",
  ].join(" ");

  const stdout = await new Promise((resolve) => {
    let settled = false;
    let child = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      try {
        child?.kill();
      } catch {
        // already gone
      }
      finish("");
    }, 10000);
    try {
      child = spawn("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], {
        stdio: ["ignore", "pipe", "ignore"],
        windowsHide: true,
        env: { ...process.env, EGO_LINUX_PROFILE_DIR: profileDir },
      });
    } catch {
      finish(""); // a failed sweep must not fail the launch it exists to unblock
      return;
    }
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", () => finish(""));
    child.on("close", () => finish(out));
  });

  const pids = String(stdout)
    .trim()
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0);
  if (pids.length === 0) return 0;
  // TerminateProcess returns before the target is gone; the profile lock is
  // released a beat later, and launching into a held lock is what fails.
  await new Promise((resolve) => setTimeout(resolve, 500));
  return pids.length;
}

/**
 * SIGTERM `pids`, wait, SIGKILL the survivors, wait, and report who is left.
 *
 * Chrome takes a moment to die after SIGTERM; only the wait makes "survived"
 * mean anything. A process that outlives SIGKILL is stuck in an
 * uninterruptible wait (or is not ours to kill): the caller must not then
 * clear the lock, or it would repeat the exact bug this sweep prevents (#125).
 */
async function terminateProfileOwners(pids, host) {
  if (pids.length === 0) return []; // the common case — nothing to wait for
  for (const pid of pids) {
    try {
      host.kill(pid, "SIGTERM");
    } catch {
      // already gone
    }
  }
  await host.sleep(TERM_GRACE_MS);
  const survivors = pids.filter((pid) => host.isAlive(pid));
  if (survivors.length === 0) return [];
  for (const pid of survivors) {
    try {
      host.kill(pid, "SIGKILL");
    } catch {
      // raced away under the grace period
    }
  }
  await host.sleep(KILL_GRACE_MS);
  return survivors.filter((pid) => host.isAlive(pid));
}

/**
 * Clear the profile lock on macOS, where the owner can only be found by its
 * command line.
 *
 * The pid the SingletonLock symlink names is only a hint: after the crash in
 * issue #125 several Chrome main processes held the same profile at once, and
 * the symlink named at most one of them. The process listing is the source of
 * truth — every exact owner is signalled before the lock files are touched,
 * and a browser that outlives SIGKILL keeps its lock, because deleting it
 * would strand the browser forever after, which is how #125 happened in the
 * first place. The symlink pid only gates removal when the table cannot be
 * read: a lock naming a dead pid is stale and safe to clear, one naming a
 * live pid must stay, and a pid is never signalled without an exact command
 * line match.
 */
async function clearDarwinProfileLock(profileDir, host) {
  const lock = join(profileDir, "SingletonLock");
  let lockPid = null;
  try {
    const target = await host.readlink(lock);
    const pid = Number(target.slice(target.lastIndexOf("-") + 1));
    if (Number.isFinite(pid) && pid > 0) lockPid = pid;
  } catch {
    // no lock at all
  }

  const owners = await findProfileOwners(profileDir, host);
  if (owners === null) {
    // The process table could not be read. Without it there is nothing to
    // signal safely, and removing the lock could strand a browser that still
    // holds it — so only a lock whose named pid is already dead may go.
    return lockPid !== null && !(await host.isAlive(lockPid)) ? removeSingletonFiles(profileDir) : false;
  }
  if ((await terminateProfileOwners(owners, host)).length > 0) return false;

  return removeSingletonFiles(profileDir);
}

/** Delete the Singleton* files; true when that is done. */
async function removeSingletonFiles(profileDir) {
  await Promise.all(
    ["SingletonLock", "SingletonSocket", "SingletonCookie"].map((name) =>
      rm(join(profileDir, name), { force: true }),
    ),
  );
  return true;
}

/** @internal exported for the Windows lock test. */
export async function clearProfileLock(profileDir, host = HOST) {
  if (host.platform === "win32") {
    const killed = await killWindowsProfileOwners(profileDir);
    await Promise.all(
      ["lockfile", "SingletonLock", "SingletonSocket", "SingletonCookie"].map((name) =>
        rm(join(profileDir, name), { force: true }),
      ),
    );
    return killed > 0;
  }
  if (host.platform === "darwin") {
    return clearDarwinProfileLock(profileDir, host);
  }
  const lock = join(profileDir, "SingletonLock");
  let target;
  try {
    target = await readlink(lock);
  } catch {
    return false; // no lock at all
  }

  const pid = Number(target.slice(target.lastIndexOf("-") + 1));
  if (Number.isFinite(pid) && pid > 0 && (await ownsOurProfile(pid, profileDir))) {
    try {
      process.kill(pid, "SIGTERM");
      // Give it a moment to release the lock on its own.
      await new Promise((resolve) => setTimeout(resolve, 500));
    } catch {
      // already gone
    }
  }

  await Promise.all(
    ["SingletonLock", "SingletonSocket", "SingletonCookie"].map((name) =>
      rm(join(profileDir, name), { force: true }),
    ),
  );
  return true;
}

// ── X display (Xvfb) handling ───────────────────────────────────────────────
// A visible (non-headless) browser draws into an X server, and on a machine
// with no display — a container, CI runner, headless server — $DISPLAY is
// unset, so Chrome aborts with "Missing X server or $DISPLAY". Rather than
// fail, the absence is detected through the environment (the $DISPLAY
// variable plus the socket it names) and a virtual framebuffer (Xvfb) is
// started automatically. A user-provided display is always preferred and is
// never touched.

const X11_UNIX_DIR = "/tmp/.X11-unix";
const X11_LOCK_DIR = "/tmp";

/**
 * Read the pid recorded in `/tmp/.Xn-lock`. X leaves this file behind even
 * after the server dies, so the socket alone is not proof that the display is
 * usable (#91).
 */
async function readXLockPid(num, lockDir = X11_LOCK_DIR) {
  try {
    const raw = await readFile(join(lockDir, `.X${num}-lock`), "utf8");
    const pid = Number(raw.trim().split(/\s+/)[0]);
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

/** Is a pid still alive? `kill(pid, 0)` does not send a signal. */
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM means the process exists but belongs to another user.
    return error?.code === "EPERM";
  }
}

/** A local X socket is only usable when its lock pid is alive (or no lock). */
async function displaySocketAlive(num, x11Dir = X11_UNIX_DIR, lockDir = X11_LOCK_DIR) {
  if (!(await exists(join(x11Dir, `X${num}`)))) return false;
  const pid = await readXLockPid(num, lockDir);
  if (pid === null) return true;
  return isProcessAlive(pid);
}

/**
 * Does this $DISPLAY value name a usable X server right now?
 *
 * The env var is the primary signal, but a set-but-stale value (a dead
 * session, a wiped /tmp) would read as "X is here" when it is not — so a
 * local display must also have its socket file present AND a live lock pid.
 * A display with a host part names a *remote* X server whose socket is not
 * local; trust it as-is instead of shadowing it with a local Xvfb.
 */
async function displayUsable(display, x11Dir = X11_UNIX_DIR, lockDir = X11_LOCK_DIR) {
  if (typeof display !== "string" || display === "") return false;
  const [host, numPart] = display.split(":");
  const num = Number((numPart ?? "").split(".")[0]);
  if (!Number.isInteger(num)) return false;
  if (host) return true;
  return await displaySocketAlive(num, x11Dir, lockDir);
}

/**
 * Find an Xvfb an earlier launch already started, so it can be reused.
 *
 * Every CLI run is a fresh process with a fresh environment, so a display
 * this machine started earlier is invisible through $DISPLAY here. Without
 * this check a crash-and-relaunch cycle would spawn a fresh Xvfb on every
 * attempt, one display number per cycle, until the numbers ran out.
 *
 * @returns {Promise<string | null>} the display name (":N") when a live Xvfb
 *   with a matching X socket exists, else null.
 */
async function findLiveXvfbDisplay() {
  let sockets;
  try {
    sockets = await readdir(X11_UNIX_DIR);
  } catch {
    return null; // no X runtime dir at all
  }
  const liveDisplays = new Set();
  try {
    const entries = await readdir("/proc");
    await Promise.all(
      entries
        .filter((entry) => /^\d+$/.test(entry))
        .map(async (pid) => {
          try {
            const argv = (await readFile(`/proc/${pid}/cmdline`, "utf8")).split("\0");
            const idx = argv.findIndex((arg) => arg === "Xvfb" || arg.endsWith("/Xvfb"));
            const match = idx >= 0 ? argv[idx + 1]?.match(/^:(\d+)$/) : null;
            if (match) liveDisplays.add(match[1]);
          } catch {
            // exited under us, or another user's process
          }
        }),
    );
  } catch {
    return null; // no procfs to walk (non-Linux) — nothing to reuse
  }
  for (const socket of sockets) {
    const match = socket.match(/^X(\d+)$/);
    if (match && liveDisplays.has(match[1])) return `:${match[1]}`;
  }
  return null;
}

/** Pick a display number whose socket does not exist yet. */
async function pickFreeDisplayNumber(x11Dir = X11_UNIX_DIR, lockDir = X11_LOCK_DIR) {
  const taken = new Set();
  try {
    const sockets = await readdir(x11Dir);
    for (const socket of sockets) {
      const match = socket.match(/^X(\d+)$/);
      if (!match) continue;
      const num = Number(match[1]);
      // A leftover socket from a dead X server is not "taken" (#91); counting
      // it would drift new displays to a fresh number on every restart.
      if (await displaySocketAlive(num, x11Dir, lockDir)) taken.add(num);
    }
  } catch {
    // no X runtime dir yet — nothing taken
  }
  for (const num of [99, 98, 97, 96, 95]) if (!taken.has(num)) return num;
  for (let num = 1; num < 128; num++) if (!taken.has(num)) return num;
  throw new Error("no free X display number available");
}

/**
 * Start Xvfb on the given display number and wait for its X socket to come
 * up.
 *
 * @returns {Promise<{ display: string, pid: number }>}
 */
async function spawnXvfb(num) {
  const xvfb = await which("Xvfb");
  if (!xvfb) {
    throw new Error(
      "no X display (DISPLAY is not set) and no Xvfb binary on PATH. " +
        "Install xvfb (e.g. `apt-get install -y xvfb`) or run the browser " +
        "headless instead (EGO_LINUX_HEADLESS=1).",
    );
  }
  const display = `:${num}`;
  const child = spawn(
    xvfb,
    [display, "-screen", "0", "1280x900x24", "-nolisten", "tcp", "-ac"],
    { detached: true, stdio: "ignore" },
  );
  child.unref();
  const socket = join(X11_UNIX_DIR, `X${num}`);
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (await exists(socket)) return { display, pid: child.pid };
    if (child.exitCode !== null) break; // Xvfb died before its socket appeared
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Xvfb ${display} did not create its X socket within 10000ms`);
}

/**
 * Make sure a visible browser has an X display to draw into.
 *
 * Preference order: (1) a $DISPLAY that already names a live socket — the
 * user's real session, never touched; (2) an Xvfb an earlier launch started
 * on this machine (see findLiveXvfbDisplay); (3) a fresh Xvfb on a free
 * display number. Headless launches skip this entirely.
 *
 * A *remote* display (host part in $DISPLAY) can be trusted as "usable" but
 * not verified from inside a container — the browser launch itself is the
 * real test. Callers that already know the environment display failed pass
 * `ignoreEnvDisplay` so this function moves straight to Xvfb instead of
 * handing the same broken display back.
 *
 * @param {{ ignoreEnvDisplay?: boolean }} [options]
 * @returns {Promise<{ display: string, pid: number | null, launched: boolean }>}
 *   `launched` is true only when this call started the X server itself; the
 *   caller records that in the browser state so stopBrowser knows which
 *   displays are ours to terminate.
 */
export async function ensureXDisplay({ ignoreEnvDisplay = false } = {}) {
  // Windows and macOS have a desktop session and no X server: Chrome opens a
  // real window directly (the v0.4.0 Windows adaptation, and the same shape on
  // macOS). Returning a pseudo display keeps the headed path alive without ever
  // touching Xvfb (issue: post-merge cold start failed with "no X display ... no
  // Xvfb binary on PATH").
  //
  // macOS is the same shape as Windows in this dimension: the GUI is
  // Aqua/Quartz, `$DISPLAY` is never exported, Xvfb does not exist in that
  // ecosystem, and Chrome draws through Cocoa/WindowServer rather than X11
  // (#65). The pseudo value is harmless — `DISPLAY` is only handed to the child
  // inside spawnAndAwait(), and Chrome never reads it on darwin.
  if (process.platform === "win32" || process.platform === "darwin") {
    return { display: process.env.DISPLAY || `${process.platform}-desktop`, pid: null, launched: false };
  }
  if (!ignoreEnvDisplay && (await displayUsable(process.env.DISPLAY))) {
    return { display: process.env.DISPLAY, pid: null, launched: false };
  }
  const reused = await findLiveXvfbDisplay();
  if (reused) return { display: reused, pid: null, launched: false };
  const { display, pid } = await spawnXvfb(await pickFreeDisplayNumber());
  return { display, pid, launched: true };
}

/**
 * Spawn the browser and wait for its DevTools endpoint.
 *
 * @param {string[] | null} args - full Chrome argv (null for headless is
 *   not used; headless simply passes its own flag list).
 * @param {{ display: string, launched: boolean } | null} plan - which display
 *   the browser should draw into; null means "inherit the environment".
 * @returns {Promise<{ port: number, wsUrl: string, pid: number } | null>}
 *   null when no endpoint answered within the timeout; the attempt's process
 *   is guaranteed to be dead on return, so a caller may retry immediately.
 */
async function spawnAndAwait(binary, args, plan, lastError) {
  const child = spawn(binary, args, {
    detached: true,
    stdio: "ignore",
    // Xvfb lives on a display number this process just chose, so the browser
    // must be told where to draw explicitly — the caller's environment may
    // still carry no DISPLAY at all.
    env: plan && process.platform !== "darwin" ? { ...process.env, DISPLAY: plan.display } : process.env,
  });
  child.unref();
  try {
    const { port, wsUrl } = await waitForEndpoint(PROFILE_DIR);
    return { port, wsUrl, pid: child.pid };
  } catch (error) {
    lastError.error = error;
    // The endpoint never came up. Before the caller retries, make sure this
    // attempt's process is really gone: a half-dead Chrome would keep holding
    // the profile lock and block the next spawn.
    if (child.exitCode === null) {
      try {
        process.kill(child.pid, "SIGTERM");
      } catch {
        // already gone
      }
      if (!(await waitForProcessExit(child.pid, 3000))) {
        try {
          process.kill(child.pid, "SIGKILL");
        } catch {
          // already gone
        }
      }
    }
    return null;
  }
}

/**
 * Parse the major version out of `chrome --version` / `chromium --version`
 * output ("Google Chrome 154.0.1.2", "Chromium 155.0.8059.79", ...). Returns
 * null when the text does not look like a Chrome version.
 */
export function parseChromeVersionMajor(text) {
  if (typeof text !== "string") return null;
  const match = text.match(/(?:Chrome|Chromium|HeadlessChrome)[\/ ](\d+)/i);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  return Number.isFinite(major) && major > 0 ? major : null;
}

/**
 * Probe the resolved browser binary for its major version so the headless UA
 * override agrees with Client Hints (`navigator.userAgentData`). Issue #79: an
 * external Chromium advertises e.g. 155 via UA-CH while the old hardcoded UA
 * said 152 — a self-contradictory fingerprint. Best effort only: on Windows
 * `chrome.exe --version` would open a window, so probing is skipped there and
 * the fallback value is used.
 */
const chromeVersionCache = new Map();
async function detectChromeVersionMajor(binary) {
  if (process.platform === "win32") return null;
  if (chromeVersionCache.has(binary)) return chromeVersionCache.get(binary);
  const major = await new Promise((resolve) => {
    execFile(binary, ["--version"], { timeout: 2000, windowsHide: true }, (error, stdout, stderr) => {
      if (error) return resolve(null);
      resolve(parseChromeVersionMajor(`${stdout}\n${stderr}`));
    });
  }).catch(() => null);
  chromeVersionCache.set(binary, major);
  return major;
}

function headlessUserAgent(major) {
  return `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}

async function launch({ headless }) {
  const binary = await resolveBinary();
  const uaMajor = headless ? ((await detectChromeVersionMajor(binary)) ?? 152) : null;
  await mkdir(PROFILE_DIR, { recursive: true });
  // Ours now exists, so it cannot be mistaken for an orphan below.
  await reapOrphanedBrowsers();

  const args = [
    ...LAUNCH_FLAGS,
    `${PROFILE_FLAG}${PROFILE_DIR}`,
    "--remote-debugging-port=0",
    ...(headless ? [
      "--headless=new",
      // Headless fingerprint stripping (issue #2): the `-headless` UA and
      // navigator.webdriver flag both mark us as automation to high-risk
      // sites (Douyin/Doubao reject agent sessions otherwise). Only inject on
      // the headless path so a headed window keeps its real UA. The major
      // version is probed from the resolved binary so the UA string matches
      // Client Hints (issue #79); 152 is only the fallback when probing fails.
      "--disable-blink-features=AutomationControlled",
      `--user-agent=${headlessUserAgent(uaMajor)}`,
    ] : []),
    // Optional HTTP proxy for the agent browser, e.g. EGO_LINUX_PROXY=http://host:7890
    // (WSL2 -> Windows Clash). Explicit flags are used instead of relying on
    // http_proxy env propagation: the CLI's own fetch/CDP traffic must never go
    // through the proxy, and loopback/private ranges are always bypassed so CDP
    // and local test pages keep working.
    ...(process.env.EGO_LINUX_PROXY
      ? [
          `--proxy-server=${process.env.EGO_LINUX_PROXY}`,
          "--proxy-bypass-list=<-loopback>;127.0.0.1;localhost;[::1];172.16.0.0/12;10.0.0.0/8;*.local",
        ]
      : []),
    // User-configured extra Chrome args, bridged from the plugin's `chromeArgs`
    // settings field via resolveEgoEnv(). Filtered against CHROME_BLOCKED
    // (mirrored here — the runtime must not import from lib/) so a saved value
    // cannot break CDP control / profile isolation / proxy bypass.
    ...filterChromeArgs(process.env.EGO_LINUX_EXTRA_ARGS ?? ""),
  ];

  // Display strategy for a visible browser:
  //
  // 1. The environment's display goes first — the user's session wins. A
  //    remote display (host:screen) cannot be verified from inside a
  //    container, so the launch itself is the test.
  // 2. If that attempt fails to bring the browser up — unreachable remote X,
  //    dead socket, whatever the cause — fall back to a virtual framebuffer
  //    and retry immediately.
  // 3. If there is no usable display at all, go straight to Xvfb.
  //
  // Headless needs no display at all.
  const initial = headless ? null : await ensureXDisplay();

  // Pre-spawn cleanup lives inside the attempt because a retry must redo it:
  // a failed attempt can leave a profile lock and a stale port file behind.
  const lastError = { error: null };
  const attempt = async (plan) => {
    await neutralizeZoom(PROFILE_DIR);
    await clearStaleCrashMark(PROFILE_DIR);
    await clearProfileLock(PROFILE_DIR);
    // A stale port file would be read as this launch's port.
    await rm(join(PROFILE_DIR, PORT_FILE), { force: true });
    return spawnAndAwait(binary, args, plan, lastError);
  };

  let plan = initial;
  let result = await attempt(plan);
  let xvfb = plan?.launched ? plan : null;

  if (!result && plan && !plan.launched) {
    // Windows has no X server and no Xvfb: the "virtual framebuffer" fallback
    // below can only fail there, and it fails slowly (spawnXvfb waits for a
    // socket that never appears). Fail fast with the real launch error instead;
    // the caller retries the launch (the usual cause is the previous Chrome
    // still exiting and holding the profile).
    if (process.platform === "win32" || process.platform === "darwin") {
      throw new Error(
        `browser failed to come up on display ${plan.display}: ${lastError.error?.message ?? "unknown error"}`,
      );
    }
    // The environment display did not bring the browser up. Retry right away
    // on a virtual framebuffer — never hand the same broken display back.
    process.stderr.write(
      `ego: browser did not come up on display ${plan.display}; falling back to Xvfb\n`,
    );
    plan = await ensureXDisplay({ ignoreEnvDisplay: true });
    xvfb = plan.launched ? plan : null;
    result = await attempt(plan);
  }
  if (!result) {
    throw new Error(
      plan
        ? `browser failed to come up on display ${plan.display}: ${lastError.error?.message}`
        : (lastError.error?.message ?? "browser failed to come up"),
    );
  }

  await writeBrowserState({
    port: result.port,
    wsUrl: result.wsUrl,
    pid: result.pid,
    binary,
    headless,
    profileDir: PROFILE_DIR,
    // Only recorded when *we* started the X server: stopBrowser terminates
    // what is ours and leaves any user display alone.
    ...(xvfb ? { xvfb: { pid: xvfb.pid, display: xvfb.display } } : {}),
  });
  return { port: result.port, wsUrl: result.wsUrl, launched: true };
}

/**
 * Return a live browser-level CDP endpoint, reusing the browser this machine
 * already has open when possible. Each heredoc runs in its own short-lived Node
 * process, so the browser — not this process — is what has to persist.
 */
export async function ensureBrowser({ headless = false } = {}) {
  if (process.env.EGO_LINUX_CDP_URL) {
    return { wsUrl: process.env.EGO_LINUX_CDP_URL, launched: false };
  }

  const state = await readBrowserState();
  if (state?.port) {
    const wsUrl = await probe(state.port);
    if (wsUrl) return { port: state.port, wsUrl, launched: false };
  }
  return launch({ headless });
}

/**
 * Ask the browser to close itself, over CDP.
 *
 * SIGTERM is recorded by Chrome as a crash: the profile keeps `exit_type:
 * "Crashed"`, and every later launch greets the user with "Chrome didn't shut
 * down correctly — Restore pages?". Browser.close is the graceful path, so the
 * profile records a clean exit and there is nothing left to restore.
 */
async function closeBrowserGracefully(port, timeoutMs = 5000) {
  const wsUrl = await probe(port);
  if (!wsUrl) return false;

  return new Promise((resolve) => {
    let socket = null;
    let sent = false;
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket?.close();
      } catch {
        // already closing
      }
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), timeoutMs);

    try {
      socket = new WebSocket(wsUrl);
    } catch {
      finish(false);
      return;
    }
    socket.onopen = () => {
      sent = true;
      socket.send(JSON.stringify({ id: 1, method: "Browser.close" }));
    };
    // Chrome answers and then drops the socket as it goes away; whichever lands
    // first means the request was taken. A close *before* the request went out
    // is a failed connection, not a shutdown.
    socket.onmessage = () => finish(true);
    socket.onclose = () => finish(sent);
    socket.onerror = () => finish(false);
  });
}

/** Wait for a pid to disappear — a browser still exiting still holds the profile lock. */
async function waitForProcessExit(pid, timeoutMs = 5000, host = HOST) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!host.isAlive(pid)) return true;
    await host.sleep(100);
  }
  return false;
}

/** Terminate the backing browser and forget it. */
export async function stopBrowser({
  stateFile = BROWSER_STATE_FILE,
  profileDir = PROFILE_DIR,
  host = HOST,
  termWaitMs = 5000,
} = {}) {
  const state = await readBrowserState(stateFile);
  let stopped = false;

  if (state?.port) stopped = await closeBrowserGracefully(state.port);
  // Answering the request is not the same as acting on it. A browser that
  // stayed up has to be signalled anyway — otherwise --stop removes the state
  // file that is the only handle on it and leaves it running, unreachable.
  if (stopped && state?.pid && !(await waitForProcessExit(state.pid, termWaitMs, host))) stopped = false;

  // The blunt instrument, only when the browser did not take the polite request.
  if (!stopped && state?.pid) {
    try {
      host.kill(state.pid, "SIGTERM");
      // The signal is not proof of exit: only a confirmed exit may forget the
      // browser, or the state file that names a survivor gets deleted and the
      // orphan is unreachable from then on (#123, #125).
      stopped = await waitForProcessExit(state.pid, termWaitMs, host);
    } catch (error) {
      stopped = error?.code === "ESRCH"; // already gone; any other error means still alive
    }
  }

  // An X server we started for a display-less machine is dead weight once the
  // browser is gone; a user display (reused, not launched by us) stays up.
  if (state?.xvfb?.pid) {
    try {
      host.kill(state.xvfb.pid, "SIGTERM");
    } catch {
      // already gone
    }
  }

  // Only a confirmed stop may forget the browser. A browser that survived the
  // polite close and the SIGTERM keeps its state file — that file is the only
  // handle left on it — and its profile stays untouched while it lives.
  if (stopped || !state?.pid) {
    await rm(stateFile, { force: true });
    // A SIGTERMed Chrome does not always release its profile lock, which would
    // block the next launch. After a graceful close there is nothing left to
    // clear, and this is a no-op.
    await clearProfileLock(profileDir, host);
  }
  // A stopped browser must not resurrect its tabs on the next cold start
  // (issue #67): only touch the restore files when nothing is running, so a
  // --stop that failed to terminate the browser never edits its live profile.
  if (stopped || !state) await clearSessionRestore(profileDir);
  return stopped;
}

/**
 * Forget the tab session so a crashed profile cannot resurrect old tabs.
 *
 * Chrome's session-restore data lives in `<profile>/Default/Sessions/`. A stop
 * that Chrome records as a crash leaves it behind, and the next launch — even
 * with `--hide-crash-restore-bubble` — silently reopens every tab from the
 * previous run. Those pages are not in state.spaces, so no pruning pass ever
 * sees them: the idle reaper frees memory only for Chrome to bring it all back
 * on the next cold start (issue #67).
 *
 * The agent profile is single-purpose and logins live in `Network/Cookies`, so
 * dropping the tab-restore directory costs nothing but the stale tabs.
 * Exported for tests.
 */
export async function clearSessionRestore(profileDir) {
  await rm(join(profileDir, "Default", "Sessions"), { recursive: true, force: true });
}

export async function browserStatus() {
  const state = await readBrowserState();
  if (!state?.port) return { running: false };
  const wsUrl = await probe(state.port);
  return wsUrl ? { running: true, ...state, wsUrl } : { running: false, ...state };
}

/**
 * The one line `--stop` prints for a result. `stopped` is stopBrowser()'s
 * return; `stillRunning` must be browserStatus().running taken after the call,
 * so a browser that survived the graceful close and the SIGTERM is reported
 * instead of a lock that was never cleared (#125).
 */
export function stopMessage(stopped, stillRunning) {
  if (stopped) return "backing browser stopped; the next run launches a fresh one";
  if (stillRunning) {
    return "the backing browser did not exit; its state file is kept so the next --stop can find it";
  }
  return "no backing browser was running; profile lock cleared";
}

/** Internal seams for unit tests (not part of the runtime API). */
export const __test = {
  LAUNCH_FLAGS,
  displayUsable,
  pickFreeDisplayNumber,
  installPathCandidates,
  PROFILE_DIR,
  ownsOurProfile,
  clearProfileLock,
  reapOrphanedBrowsers,
  stopBrowser,
};

