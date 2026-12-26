window.__ModuleLoader__.load({
	id: "dsh-ego-browser",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// src/client/spaces-model.ts
		const BLANK = /^(about:blank)?$/;
		function isBlank(page) {
			return BLANK.test(page.url ?? "");
		}
		/**
		* The page a space is "on". The agent's own page wins; otherwise the page that
		* streamed most recently; otherwise (nothing streamed yet) the newest real page,
		* because the worker lists pages in creation order and a space's first page is
		* usually its blank anchor.
		*/
		function leadPage(pages) {
			const active = pages.find((page) => page.active === true);
			if (active) return active;
			let freshest;
			for (const page of pages) if ((page.lastActive ?? 0) > (freshest?.lastActive ?? 0)) freshest = page;
			if (freshest) return freshest;
			for (let i = pages.length - 1; i >= 0; i--) if (!isBlank(pages[i])) return pages[i];
			return pages[pages.length - 1];
		}
		const DEFAULT_ID = "~default";
		const OTHER_ID = "~other";
		/** Stable card order: creation order (numeric id), then named spaces, then loose pages. */
		function compareGroups(a, b) {
			const rank = (group) => group.kind === "other" ? 2 : /^\d+$/.test(group.id) ? 0 : 1;
			if (rank(a) !== rank(b)) return rank(a) - rank(b);
			if (rank(a) === 0) return Number(a.id) - Number(b.id);
			return a.name.localeCompare(b.name);
		}
		function groupPages(pages, now, liveWindowMs) {
			if (pages.length === 0) return [];
			const anyTagged = pages.some((page) => page.space !== void 0);
			const buckets = /* @__PURE__ */ new Map();
			for (const page of pages) {
				const tag = page.space;
				const key = tag ? tag.id : anyTagged ? OTHER_ID : DEFAULT_ID;
				let bucket = buckets.get(key);
				if (!bucket) {
					bucket = tag ? {
						id: tag.id,
						name: tag.name,
						ownership: tag.ownership ?? null,
						kind: "space",
						pages: []
					} : {
						id: key,
						name: "",
						ownership: null,
						kind: anyTagged ? "other" : "default",
						pages: []
					};
					buckets.set(key, bucket);
				}
				bucket.pages.push(page);
			}
			const groups = [];
			for (const bucket of buckets.values()) {
				const lastActive = bucket.pages.reduce((latest, page) => Math.max(latest, page.lastActive ?? 0), 0);
				groups.push({
					id: bucket.id,
					name: bucket.name,
					ownership: bucket.ownership,
					kind: bucket.kind,
					pages: bucket.pages,
					lead: leadPage(bucket.pages),
					lastActive,
					live: lastActive > 0 && now - lastActive <= liveWindowMs,
					captcha: bucket.pages.some((page) => page.humanCheck?.detected === true)
				});
			}
			return groups.sort(compareGroups);
		}
		/**
		* Friendly card title. DSH names a space `dsh-agent` (shared) or
		* `dsh-agent-<session>` (one per conversation); anything else (a space the
		* agent or user named) is shown as written.
		*/
		function spaceLabel(group, strings) {
			if (group.kind === "default") return strings.defaultName;
			if (group.kind === "other") return strings.otherName;
			if (group.name === "dsh-agent") return strings.defaultName;
			const session = /^dsh-agent-([A-Za-z0-9_-]{1,16})$/.exec(group.name);
			if (session) return strings.session(session[1]);
			return group.name || strings.defaultName;
		}
		/** A page that has not been given an address yet: nothing to show, so no picture to wait for. */
		function isBlankPage(url) {
			return url === void 0 || url === "" || url === "about:blank";
		}
		/** `example.com/docs` for a web page; empty for a blank one. */
		function pageSubtitle(url) {
			if (isBlankPage(url)) return "";
			try {
				const parsed = new URL(url);
				if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return url;
				const path = parsed.pathname === "/" ? "" : parsed.pathname;
				return parsed.host.replace(/^www\./, "") + path + parsed.search;
			} catch {
				return url;
			}
		}
		/** A card's still is out of date when its page navigated or retitled. */
		function thumbKey(page) {
			return `${page.url ?? ""}\u0000${page.title ?? ""}`;
		}
		/**
		* How many stills the panel keeps before dropping the oldest. The budget
		* grows with the live page count: evicting the still of a page that is
		* still live would make the panel request it again immediately, which
		* evicts another — an endless evict→refetch loop (M3). The host caps the
		* list it serves, so the budget stays bounded.
		*/
		function stillBudget(pageCount, minimum) {
			return Math.max(minimum, Math.max(0, pageCount));
		}
		/**
		* Whether a card's still must be (re)requested for a navigation key. A page
		* whose still was already fetched for this key is skipped even when the LRU
		* budget evicted its bitmap: eviction frees memory only, not the knowledge
		* that the page was captured — re-requesting it would evict another and
		* start the evict→refetch loop again (M3).
		*/
		function stillNeedsFetch(state, pageKey, now, retryMs) {
			if (state.fetchedKey === pageKey) return false;
			if (state.pendingKey === pageKey) return false;
			if (state.failed && state.failed.key === pageKey && now - state.failed.at < retryMs) return false;
			return true;
		}
		/**
		* Where the panel lands the first time it knows how many pages the conversation
		* has: the live view for one, the card overview for several. Decided once — a
		* page opening later must not yank the user out of the one they are watching.
		*/
		function initialView(pageCount) {
			return pageCount > 1 ? "grid" : "focus";
		}
		/**
		* The suffix the host appends to the shared space name to give a conversation
		* its own space (`dsh-agent-<suffix>`). It mirrors `spaceNameForSession` in
		* `src/index.ts` — the host half cannot be imported into the browser bundle, so
		* `tests/spaces-model.test.ts` pins the two together.
		*/
		function sessionSpaceSuffix(sessionId) {
			if (!sessionId) return "";
			return String(sessionId).replace(/^session-/, "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 8);
		}
		/**
		* Split the spaces into this conversation's and the rest.
		*
		* Isolation lives in the agent's tool calls (every session drives its own
		* `dsh-agent-<id>` space), but the worker lists every page of the browser. The
		* panel therefore narrows itself: it shows its conversation's space and keeps
		* the others one tap away.
		*/
		function scopeGroups(groups, sessionId, defaultSpace = "dsh-agent", sessionScoped) {
			const suffix = sessionSpaceSuffix(sessionId);
			const only = groups.length === 1 ? groups[0] : null;
			if (only && only.kind === "default") return {
				mine: only,
				others: [],
				scoped: false
			};
			if (suffix === "") return {
				mine: null,
				others: [],
				scoped: false
			};
			const prefix = `${defaultSpace}-`;
			const tagged = groups.filter((group) => group.kind === "space");
			const own = tagged.find((group) => group.name === `${prefix}${suffix}`);
			const shared = tagged.find((group) => typeof defaultSpace === "number" ? group.id === String(defaultSpace) : group.name === defaultSpace);
			const mine = (sessionScoped === false || sessionScoped === void 0 && !tagged.some((group) => group.name.startsWith(prefix)) ? shared : own) ?? null;
			return {
				mine,
				others: tagged.filter((group) => group !== mine),
				scoped: true
			};
		}
		/** The pages the panel treats as "its own": the scope's space, or every page when nothing can be attributed. */
		function scopePages(scope, allPages) {
			if (!scope.scoped) return scope.mine ? scope.mine.pages : allPages;
			return scope.mine ? scope.mine.pages : [];
		}
		/** The agent touched the page within the live window. */
		function isPageLive(page, now, liveWindowMs) {
			const at = page.lastActive ?? 0;
			return at > 0 && now - at <= liveWindowMs;
		}
		/** The emulated viewport a page reports, or `null` when it has none (or garbage). */
		function pageFit(page) {
			const fit = page.fit;
			if (!fit) return null;
			const width = Number(fit.width);
			const height = Number(fit.height);
			if (!(width > 0) || !(height > 0)) return null;
			const scale = Number(fit.deviceScaleFactor);
			return scale > 0 ? {
				width: Math.round(width),
				height: Math.round(height),
				deviceScaleFactor: scale
			} : {
				width: Math.round(width),
				height: Math.round(height)
			};
		}
		/**
		* The viewport to emulate for a stage of this CSS size, or `null` while the
		* stage is hidden or too small to be a browser (a collapsed sidebar measures 0).
		*/
		function fitTarget(stageWidth, stageHeight) {
			if (!Number.isFinite(stageWidth) || !Number.isFinite(stageHeight)) return null;
			const width = Math.round(stageWidth);
			const height = Math.round(stageHeight);
			if (width < 240 || height < 160) return null;
			return {
				width,
				height
			};
		}
		/**
		* Whether a page's current emulation already matches the stage. Sub-pixel
		* jitter while the sidebar is dragged must not re-lay-out the page every frame.
		*/
		function fitIsCurrent(fit, target, tolerance = 2) {
			return fit !== null && Math.abs(fit.width - target.width) <= tolerance && Math.abs(fit.height - target.height) <= tolerance;
		}
		/**
		* A fit lives only while its page is watched live in the panel: the panel hands
		* the page back its own size when you leave it (another page, the overview, the
		* panel closing). Without this a page would stay laid out at a stale sidebar
		* width — and the agent would keep working in it — long after the panel is gone.
		*
		* @param watching - the page shown live right now, `null` in the overview.
		* @param own - pages this panel has laid out at its own size.
		* @returns the pages to give their own size back.
		*/
		function fitsToRelease(watching, own) {
			return [...own].filter((id) => id !== watching);
		}
		// src/client/index.ts
		const egoRouteBase = (function() {
			try {
				const base = document.querySelector("base[href]");
				if (!base) return "";
				const path = new URL(base.getAttribute("href") || "./", document.baseURI).pathname.replace(/\/+$/, "");
				return path === "/" ? "" : path;
			} catch (e) {
				return "";
			}
		})();
		const egoRoute = function(path) {
			return egoRouteBase + path;
		};
		const fetchEgo = function(path, init) {
			return fetch(egoRoute(path), init);
		};
		var React = require("react");
		var createSnapshotStore = require("@deepseek-ai/dsh-client-store").createSnapshotStore;
		var useSyncExternalStore = React.useSyncExternalStore;
		var useRef = React.useRef;
		function bindSnapshotSelector(source) {
			var subscribe = function(fn) {
				return source.subscribe(fn);
			};
			var getSnapshot = function() {
				return source.getSnapshot();
			};
			return function useSelector(sel, eq) {
				var snapshot = useSyncExternalStore(subscribe, getSnapshot);
				var prevSnapshotRef = useRef();
				var prevSelectedRef = useRef();
				if (prevSnapshotRef.current !== snapshot) {
					prevSnapshotRef.current = snapshot;
					prevSelectedRef.current = sel(snapshot);
				}
				return prevSelectedRef.current;
			};
		}
		var EGO_REMOTE_NAMESPACE = "egoBrowser";
		var EGO_RPC_TIMEOUT_MS = 2e3;
		var HOST_STATUS_THROTTLE_MS = 4e3;
		var LOGIN_PAIR_WINDOW_MS = 2e4;
		var egoConnection = null;
		var hostStatusStore = createSnapshotStore({
			executor: null,
			login: null,
			watch: null,
			loaded: false
		});
		var useHostStatus = bindSnapshotSelector(hostStatusStore);
		var hostStatusInFlight = null;
		var hostStatusLastAt = 0;
		/** Call one `egoBrowser/*` Remote endpoint; null when the channel is unavailable. */
		function egoRpc(endpoint, args) {
			var connection = egoConnection;
			if (!connection || !connection.rpc || typeof connection.rpc.call !== "function") return Promise.resolve(null);
			var call;
			try {
				call = connection.rpc.call("/api", EGO_REMOTE_NAMESPACE + "/" + endpoint, { args: args || {} }).then(function(result) {
					return result && result.ok === true ? result.value : null;
				}).catch(function() {
					return null;
				});
			} catch (e) {
				return Promise.resolve(null);
			}
			return new Promise(function(resolve) {
				var settled = false;
				var timer = window.setTimeout(function() {
					if (settled) return;
					settled = true;
					resolve(null);
				}, EGO_RPC_TIMEOUT_MS);
				call.then(function(value) {
					if (settled) return;
					settled = true;
					window.clearTimeout(timer);
					resolve(value);
				}, function() {
					if (settled) return;
					settled = true;
					window.clearTimeout(timer);
					resolve(null);
				});
			});
		}
		/**
		* Refresh the host-status snapshot. Throttled unless forced: the worker's
		* `spaces` push arrives every ~500 ms, and one Remote call per frame would
		* be worse than the polling this replaces.
		*/
		function refreshHostStatus(force) {
			if (hostStatusInFlight) return hostStatusInFlight;
			if (force !== true && Date.now() - hostStatusLastAt < HOST_STATUS_THROTTLE_MS) return Promise.resolve(null);
			hostStatusLastAt = Date.now();
			hostStatusInFlight = egoRpc("status", {}).then(function(value) {
				hostStatusInFlight = null;
				if (!value) return null;
				hostStatusStore.update(function(s) {
					s.executor = value.executor || null;
					s.login = value.login || null;
					s.watch = value.watch || null;
					s.loaded = true;
				});
				if (typeof value.relay === "boolean") frameRelaySet(value.relay !== true);
				return value;
			}, function() {
				hostStatusInFlight = null;
				return null;
			});
			return hostStatusInFlight;
		}
		/** One watch-lease transition (`start` | `switch` | `stop`). */
		function egoWatch(action, body) {
			var request = { action };
			if (body && typeof body.clientId === "string" && body.clientId !== "") request.clientId = body.clientId;
			if (body && typeof body.targetId === "string" && body.targetId !== "") request.targetId = body.targetId;
			if (body && Number.isFinite(body.maxWidth) && body.maxWidth > 0) request.maxWidth = body.maxWidth;
			if (body && body.activate === true) request.activate = true;
			return egoRpc("watch", { egoWatchRequest: request }).then(function(value) {
				if (value) return value;
				return fetchEgo("/api/ego/watch-fallback", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(request)
				}).then(function(res) {
					return res.json().catch(function() {
						return { ok: false };
					});
				}).catch(function() {
					return { ok: false };
				});
			});
		}
		/**
		* The bridge reports `paired` as "the extension talked to us in the last
		* 20 s". Without a poller the snapshot has to carry that freshness stamp
		* itself, so a stale snapshot cannot claim a pairing that went quiet.
		*/
		function loginPaired(login) {
			if (!login || login.paired !== true) return false;
			var seen = Number(login.lastSeenAt);
			if (!Number.isFinite(seen) || seen <= 0) return true;
			return Date.now() - seen < LOGIN_PAIR_WINDOW_MS;
		}
		const inject = [
			"slots",
			"locale",
			"connection"
		];
		var SETTINGS_NS = "ego-browser";
		var en = {
			title: "ego-browser",
			sectionNav: "Agent Browser",
			intro: "All Agent Browser settings, grouped by purpose. Open a group to edit it in the drawer.",
			isolateSpaces: "Space isolation",
			isolateSpacesHint: "Disabled: use persistent disk profile, logins stay across restarts. Enabled: memory-only sandbox per task.",
			isolateSpacesOff: "Disabled (persistent profile, keep logins)",
			isolateSpacesOn: "Enabled (isolated memory sandbox)",
			toolProfile: "Tool profile",
			toolProfileHint: "Full registers every ego_* tool. Lite registers a compact core set to reduce context; Auto starts with 8 core tools and adds the rest after the first ego_* call.",
			toolProfileFull: "Full (all tools)",
			toolProfileLite: "Lite (core tools only)",
			idleTimeoutMin: "Idle auto-stop (minutes)",
			idleTimeoutMinHint: "Stop the backing browser after N minutes without an ego_* call (0 = off). It cold-starts on the next call (~2-4s). Watching the panel does not count as activity.",
			disableFrameRelay: "Disable live frame relay",
			disableFrameRelayHint: "No picture is relayed at all: no ego-cast worker, no CDP/WGC screencast capture, no ffmpeg pull, and the watch panel opens no stream. ego_* tools keep working normally.",
			disableFrameRelayOff: "Off (live view enabled)",
			disableFrameRelayOn: "On (no picture pushed to this page)",
			residentExecutor: "Resident executor",
			residentExecutorHint: "Reuse one long-lived `ego-browser --serve` process across ego_* calls: the first call pays startup, later calls skip it (~16ms). A dead resident falls back to a fresh spawn automatically.",
			residentExecutorOff: "Off (spawn per call)",
			residentExecutorOn: "On (resident process)",
			residentIdleMin: "Resident idle stop (minutes)",
			residentIdleMinHint: "Stop the resident process after N minutes without an ego_* call (0 = keep it until the plugin unmounts). The browser itself is not affected.",
			relayDisabledTitle: "Live frame relay is disabled",
			relayDisabledBody: "Turn off \"Disable live frame relay\" in Settings → Plugins → ego-browser to see the live view here.",
			minUnit: "min",
			loginImportTitle: "Import logins from system browser",
			loginImportIntro: "Copy login cookies from your daily Chrome/Edge/Brave into the agent browser (CDP passthrough — no offline decryption). Probe first, then import with an explicit domain list.",
			loginImportSource: "Source",
			loginImportDomains: "Domains (comma-separated; empty = ALL)",
			loginImportDomainsHint: "e.g. bilibili.com, zhihu.com — subdomains included. Prefer an explicit list over importing everything.",
			loginImportCloseSource: "Close the source browser first if it is running (windows restore on next launch)",
			loginImportProbe: "Probe",
			loginImportRun: "Import",
			loginImportBusy: "Working… (a running source browser may need to close first)",
			loginImportProbeResult: "Importable: {matched} cookies across {domains} domains (read {total} total) — nothing was written.",
			loginImportResult: "Imported {written} cookies across {domains} domains from {source}. They persist across restarts.",
			loginImportClosed: " (source browser was closed and can be reopened)",
			chromePath: "Browser binary path",
			chromePathHint: "Path to the Chrome/Chromium/Edge binary. Empty = auto-detect.",
			useMockKeychain: "macOS cookie fix (--use-mock-keychain)",
			useMockKeychainHint: "macOS only. Chrome 156+/macOS 26+ can stop writing cookies to disk (logins vanish after a browser restart, issue #93); this flag makes Chrome use its mock/test Keychain so the jar flushes again — the write lands ~60s later, not instantly. It weakens at-rest cookie encryption, so keep it off unless you hit that bug. Requires a browser cold start (run `ego-browser --stop` or restart DSH).",
			useMockKeychainOff: "Off (default; login Keychain)",
			useMockKeychainOn: "On (mock Keychain — fixes macOS cookie loss)",
			headless: "Headless browser",
			headlessHint: "Run the agent browser with no window and no Dock icon (on macOS every headed Chrome gets a Dock icon and can steal focus). Use “Pop out window” in the Agent Browser panel to take over visually. Takes effect on the next browser cold start (run `ego-browser --stop` or restart DSH).",
			headlessOff: "Off (default; visible window)",
			headlessOn: "On (no window, no Dock icon)",
			captureBackend: "Capture backend",
			streamProfile: "Quality profile",
			cdpFps: "CDP FPS",
			cdpQuality: "CDP JPEG quality",
			cdpMaxWidth: "CDP max width",
			cdpBackstopIntervalMs: "CDP recovery interval",
			ffmpegFps: "FFmpeg FPS",
			ffmpegMaxWidth: "FFmpeg max width",
			ffmpegBitrateKbps: "FFmpeg bitrate",
			ffmpegEncoder: "FFmpeg encoder",
			ffmpegPath: "FFmpeg binary path",
			githubMirror: "GitHub mirror",
			fpsUnit: "fps",
			pxUnit: "px",
			kbpsUnit: "kbps",
			msUnit: "ms",
			ffmpegTitle: "FFmpeg installation",
			ffmpegReady: "Ready",
			ffmpegMissing: "No compatible FFmpeg found",
			ffmpegChecking: "Checking local FFmpeg…",
			ffmpegDownloading: "Downloading FFmpeg…",
			ffmpegVerifying: "Verifying download…",
			ffmpegExtracting: "Extracting FFmpeg…",
			ffmpegProbing: "Checking capture capabilities…",
			ffmpegUnsupported: "FFmpeg capture is unsupported on this platform",
			ffmpegFailed: "FFmpeg installation failed",
			ffmpegSource: "Source",
			ffmpegVersion: "Version",
			ffmpegInstall: "Download FFmpeg",
			ffmpegReinstall: "Reinstall",
			ffmpegRecheck: "Recheck",
			ffmpegRequired: "FFmpeg (install required)",
			githubMirrorHint: "Replaces https://github.com for GitHub downloads, for example https://gh-proxy.com/github.com.",
			egoCliArgs: "Extra ego-browser CLI args",
			egoCliArgsHint: "Appended to `ego-browser nodejs` argv. Takes effect on the next ego_* call. Blocked: --status/--stop/--open/--spaces/--help (they exit before the heredoc runs). Use --headless via the headless env instead.",
			chromeArgs: "Extra Chrome launch args",
			chromeArgsHint: "Appended to the Chrome launch argv. Takes effect on the next browser cold start (the browser is a singleton — run `ego-browser --stop` or restart DSH to relaunch). Blocked: --user-data-dir/--remote-debugging-port/--remote-allow-origins/--headless/--no-startup-window/--proxy-server (use EGO_LINUX_PROXY for the proxy).",
			offLabel: "Off",
			onLabel: "On",
			toolProfileAuto: "Auto (core first, rest on first use)",
			savedHint: "Saved",
			saveFailed: "Save failed",
			drawerClose: "Close",
			drawerHint: "Changes apply after Save.",
			sessionScopedSpaces: "Per-session task spaces",
			sessionScopedSpacesHint: "Give each DSH session its own task space (dsh-agent-<session>) so concurrent sessions and subagents do not share tabs or steal each other's active tab. Off = one shared space.",
			rulesPrompt: "Inject operating rules",
			rulesPromptHint: "Inject a compact browser operating-rules section into the system prompt after the first ego_* call (default on). Off keeps the prompt smaller.",
			tuiAutoOpenPanel: "Auto-open TUI browser panel",
			tuiAutoOpenPanelHint: "Open the TUI Agent Browser panel on the first ego_* call. Default off; activity still appears in the badge and status.",
			trajectory: "Record tool trajectories",
			trajectoryHint: "Write per-session JSONL tool-call trajectories under ~/.dsh/plugin-data/ego-browser/trajectories. Default off.",
			recordText: "Record raw input text",
			recordTextHint: "Include raw ego_fill/ego_key text in trajectories. Default off; such text is recorded as <redacted>.",
			viewportWidth: "Viewport width",
			viewportWidthHint: "Fixed CSS viewport width for agent pages, e.g. 1440. 0 = use the browser window size.",
			viewportHeight: "Viewport height",
			viewportHeightHint: "Fixed CSS viewport height for agent pages, e.g. 900. 0 = use the browser window size.",
			deviceScaleFactor: "Device pixel ratio",
			deviceScaleFactorHint: "Device pixel ratio for the fixed viewport. 0 = the browser default. It changes what the page sees (DPR media queries, srcset), not the watch-panel sharpness.",
			catBrowser: "Browser",
			catBrowserDesc: "Launch mode, binary path and extra arguments",
			catSession: "Sessions & tools",
			catSessionDesc: "Space isolation, tool surface and prompt rules",
			catLifecycle: "Performance & recycling",
			catLifecycleDesc: "Resident executor and idle recycling",
			catCapture: "Watch panel & quality",
			catCaptureDesc: "Frame relay, capture backend and CDP / FFmpeg parameters",
			catViewport: "Page viewport",
			catViewportDesc: "Fixed viewport size and device pixel ratio",
			catData: "Login & data",
			catDataDesc: "Login import and tool-call trajectories",
			subCdp: "CDP capture parameters",
			subFfmpeg: "FFmpeg capture parameters",
			groupsHint: "Pick a group to view and edit its settings in a drawer.",
			changedCount: "{n} unsaved",
			save: "Save",
			saving: "Saving…",
			discard: "Discard",
			unsaved: "Unsaved",
			readOnly: "Settings are read-only in this deployment.",
			namespaceUnavailable: "The ego-browser configuration channel is unavailable. Please retry later.",
			retry: "Retry",
			expand: "Show settings",
			collapse: "Hide settings"
		};
		var zh = {
			title: "ego-browser",
			sectionNav: "Agent 浏览器",
			intro: "Agent 浏览器设置按用途分组；打开分组，在右侧抽屉里管理。",
			isolateSpaces: "任务空间沙盒隔离",
			isolateSpacesHint: "默认关闭：使用磁盘持久化 Profile，任务中登录的账号跨电脑重启永久保留；开启后使用内存临时沙盒隔离，任务结束不落盘。",
			isolateSpacesOff: "关闭（持久化登录态，跨电脑重启不丢失）",
			isolateSpacesOn: "开启（严格沙盒隔离，任务结束不落盘）",
			toolProfile: "工具精简模式",
			toolProfileHint: "Full 注册全部 ego_* 工具；Lite 只注册核心工具集以减少上下文；Auto 常驻 8 个核心工具，首次调用 ego_* 后补齐其余。",
			toolProfileFull: "完整（全部工具）",
			toolProfileLite: "精简（仅核心工具）",
			idleTimeoutMin: "空闲自动回收（分钟）",
			idleTimeoutMinHint: "N 分钟没有任何 ego_* 调用后自动关闭后台浏览器进程（0 = 关闭）。下次调用自动冷启动（约 2-4 秒）。观看观察窗不算活动。",
			disableFrameRelay: "禁用画面回传",
			disableFrameRelayHint: "完全不回传画面：不启动 ego-cast worker，不做 CDP/WGC 屏幕采集与 ffmpeg 拉流，观察窗不再建立任何拉流连接。ego_* 工具本身照常可用。",
			disableFrameRelayOff: "关闭（保留实时画面）",
			disableFrameRelayOn: "开启（不回传任何画面）",
			residentExecutor: "常驻执行进程",
			residentExecutorHint: "复用同一个 ego-browser --serve 进程执行 ego_* 调用：首次调用支付启动开销，之后每次约 16ms；常驻进程失效时自动回退到一次性 spawn。",
			residentExecutorOff: "关闭（每次调用独立 spawn）",
			residentExecutorOn: "开启（常驻进程）",
			residentIdleMin: "常驻空闲停止（分钟）",
			residentIdleMinHint: "N 分钟没有 ego_* 调用后停止常驻进程（0 = 一直保留到插件卸载）。不影响浏览器本体。",
			relayDisabledTitle: "画面回传已禁用",
			relayDisabledBody: "在「设置 → 插件 → ego-browser」中关闭「禁用画面回传」后，这里才会显示实时画面。",
			minUnit: "分钟",
			loginImportTitle: "从系统浏览器导入登录态",
			loginImportIntro: "把你日常 Chrome/Edge/Brave 里的登录 cookie 复制进 agent 浏览器（CDP 透传，不做离线解密）。建议先「探测」看可导入项，再按域名导入。",
			loginImportSource: "来源",
			loginImportDomains: "域名（逗号分隔，留空 = 全部）",
			loginImportDomainsHint: "例如 bilibili.com, zhihu.com — 含子域名。建议明确列出，不要全量导入。",
			loginImportCloseSource: "源浏览器运行中则先优雅关闭（窗口下次启动可恢复）",
			loginImportProbe: "探测",
			loginImportRun: "导入",
			loginImportBusy: "正在处理…（运行中的源浏览器可能需要先关闭）",
			loginImportProbeResult: "可导入 {matched} 条 cookie（{domains} 个域名，共读取 {total} 条）——尚未写入。",
			loginImportResult: "已从{source}导入 {written} 条 cookie（{domains} 个域名），跨重启保留。",
			loginImportClosed: "（源浏览器已关闭，可重新打开）",
			chromePath: "浏览器路径",
			chromePathHint: "Chrome/Chromium/Edge 可执行文件路径。留空 = 自动检测。",
			useMockKeychain: "macOS Cookie 落盘修复（--use-mock-keychain）",
			useMockKeychainHint: "仅 macOS。Chrome 156+/macOS 26+ 可能不再把 cookie 写入磁盘（浏览器重启后登录态丢失，issue #93）；开启后 Chrome 改用 mock/test Keychain，cookie jar 恢复落盘——写入约 60 秒后才出现，不是立即。会降低静态 cookie 加密强度，未遇到该问题请保持关闭。需要浏览器冷启动（`ego-browser --stop` 或重启 DSH）。",
			useMockKeychainOff: "关闭（默认；使用登录 Keychain）",
			useMockKeychainOn: "开启（mock Keychain，修复 macOS cookie 丢失）",
			headless: "无头浏览器",
			headlessHint: "后台浏览器不显示窗口、也不在 Dock 出现（macOS 上每个有头 Chrome 都会冒出一个 Dock 图标，还可能抢焦点）。需要接管时在观察窗点「弹出窗口」。下次浏览器冷启动生效（`ego-browser --stop` 或重启 DSH）。",
			headlessOff: "关闭（默认；显示窗口）",
			headlessOn: "开启（无窗口、无 Dock 图标）",
			captureBackend: "捕获后端",
			streamProfile: "画质档位",
			cdpFps: "CDP 帧率",
			cdpQuality: "CDP JPEG 质量",
			cdpMaxWidth: "CDP 最大宽度",
			cdpBackstopIntervalMs: "CDP 恢复截图间隔",
			ffmpegFps: "FFmpeg 帧率",
			ffmpegMaxWidth: "FFmpeg 最大宽度",
			ffmpegBitrateKbps: "FFmpeg 码率",
			ffmpegEncoder: "FFmpeg 编码器",
			ffmpegPath: "FFmpeg 路径",
			githubMirror: "GitHub 镜像源",
			fpsUnit: "fps",
			pxUnit: "px",
			kbpsUnit: "kbps",
			msUnit: "ms",
			ffmpegTitle: "FFmpeg 安装",
			ffmpegReady: "已就绪",
			ffmpegMissing: "未找到兼容的 FFmpeg",
			ffmpegChecking: "正在检测本机 FFmpeg…",
			ffmpegDownloading: "正在下载 FFmpeg…",
			ffmpegVerifying: "正在校验下载文件…",
			ffmpegExtracting: "正在解压 FFmpeg…",
			ffmpegProbing: "正在检查捕获能力…",
			ffmpegUnsupported: "当前平台不支持 FFmpeg 捕获",
			ffmpegFailed: "FFmpeg 安装失败",
			ffmpegSource: "来源",
			ffmpegVersion: "版本",
			ffmpegInstall: "下载 FFmpeg",
			ffmpegReinstall: "重新下载",
			ffmpegRecheck: "重新检测",
			ffmpegRequired: "FFmpeg（需要安装）",
			githubMirrorHint: "替换 https://github.com，例如 https://gh-proxy.com/github.com。",
			egoCliArgs: "ego-browser CLI 附加参数",
			egoCliArgsHint: "追加到 `ego-browser nodejs` argv。下一次 ego_* 工具调用即生效。禁止：--status/--stop/--open/--spaces/--help（会在 heredoc 执行前退出）。--headless 请走 headless 环境变量。",
			chromeArgs: "Chrome 启动附加参数",
			chromeArgsHint: "追加到 Chrome 启动 argv。仅在浏览器下次冷启动时生效（浏览器是单例常驻——需运行 `ego-browser --stop` 或重启 DSH 才会重新启动）。禁止：--user-data-dir/--remote-debugging-port/--remote-allow-origins/--headless/--no-startup-window/--proxy-server（代理请用 EGO_LINUX_PROXY）。",
			offLabel: "关闭",
			onLabel: "开启",
			toolProfileAuto: "自动（先核心工具，首次使用后补齐）",
			savedHint: "已保存",
			saveFailed: "保存失败",
			drawerClose: "关闭",
			drawerHint: "修改在保存后生效。",
			sessionScopedSpaces: "每会话独立任务空间",
			sessionScopedSpacesHint: "开启时每个 DSH 会话使用自己的任务空间（dsh-agent-<session>），并发会话和子代理不会互抢标签页；关闭 = 所有会话共用一个空间。",
			rulesPrompt: "注入操作规则",
			rulesPromptHint: "首次调用 ego_* 后，把精简的浏览器操作规则注入系统提示词（默认开启）。关闭可减小提示词；工具说明与失败提示仍生效。",
			tuiAutoOpenPanel: "TUI 自动打开面板",
			tuiAutoOpenPanelHint: "在 TUI 宿主中，首次调用 ego_* 时自动打开 Agent 浏览器面板（默认关闭；仍会在角标和状态中显示活动）。",
			trajectory: "记录工具调用轨迹",
			trajectoryHint: "把每个会话的工具调用写成 JSONL，存到 ~/.dsh/plugin-data/ego-browser/trajectories（默认关闭）。",
			recordText: "轨迹记录输入文本",
			recordTextHint: "在轨迹中记录 ego_fill / ego_key 的原始文本（默认关闭，此时记为 <redacted>）。",
			viewportWidth: "视口宽度",
			viewportWidthHint: "固定给 agent 页面的 CSS 视口宽度（如 1440）。0 = 使用浏览器窗口大小。",
			viewportHeight: "视口高度",
			viewportHeightHint: "固定给 agent 页面的 CSS 视口高度（如 900）。0 = 使用浏览器窗口大小。",
			deviceScaleFactor: "设备像素比",
			deviceScaleFactorHint: "固定视口的 devicePixelRatio。0 = 浏览器默认。它只改变页面看到的 DPR（媒体查询、srcset），不会提高观察窗截图的清晰度。",
			catBrowser: "浏览器",
			catBrowserDesc: "启动方式、浏览器路径与附加参数",
			catSession: "会话与工具",
			catSessionDesc: "空间隔离、工具面与提示词规则",
			catLifecycle: "性能与回收",
			catLifecycleDesc: "常驻执行进程与空闲回收",
			catCapture: "观察窗与画质",
			catCaptureDesc: "画面回传、捕获后端与 CDP / FFmpeg 参数",
			catViewport: "页面视口",
			catViewportDesc: "固定视口大小与设备像素比",
			catData: "登录与数据",
			catDataDesc: "登录态导入与工具调用轨迹",
			subCdp: "CDP 采集参数",
			subFfmpeg: "FFmpeg 采集参数",
			groupsHint: "选择一个分组，在右侧抽屉里查看和修改设置。",
			changedCount: "{n} 项未保存",
			save: "保存",
			saving: "保存中…",
			discard: "放弃",
			unsaved: "未保存",
			readOnly: "当前部署下设置只读。",
			namespaceUnavailable: "ego-browser 配置通道不可用，请稍后重试。",
			retry: "重试",
			expand: "展开设置",
			collapse: "收起设置"
		};
		var _egoLocale = (function() {
			try {
				return (navigator.language || "").startsWith("zh") ? "zh" : "en";
			} catch {
				return "en";
			}
		})();
		var watchEn = {
			title: "Agent Browser",
			titleLive: "Agent Browser · Live",
			liveView: "Live view",
			pinned: "Pinned",
			realtime: "Live",
			noScreenshot: "(no screenshot — about:blank or browser not rendering)",
			captureUnavailable: "Live view is not available",
			captureHint: "The agent browser window may be minimized or closed. ego_* tools still work.",
			captureRestore: "Restore window",
			captureRetry: "Reconnect",
			noActivePages: "No active browser pages",
			noActiveHint: "Pages will appear here as the agent browses with ego_*",
			openExternal: "Open in browser",
			raiseWindow: "Pop out window",
			raiseWindowHint: "Raise the agent browser as a real window (a headless instance is replaced by a visible one on the same profile)",
			sizeSyncHint: "Unlocked: resizing this panel resizes the REAL agent browser window (CDP window bounds). Click again to lock.",
			sizePresets: "Size presets",
			sizePresetsHint: "Set the agent browser window to a fixed aspect ratio",
			refreshPage: "Refresh",
			refreshHint: "Reload the current agent page",
			openUrl: "Open URL…",
			openUrlHint: "Open a URL in the current agent page",
			openUrlPrompt: "Enter a URL to open in the agent browser",
			maximizeWindow: "Maximize",
			maximizeHint: "Maximize the real agent browser window",
			actionFailed: "Action failed",
			resizeHint: "Drag to resize the agent browser window",
			sizeApiOutdated: "Size API not loaded — restart DSH to pick up the new host build",
			executorResident: "resident",
			executorStarting: "resident · starting",
			executorOneShot: "one-shot",
			executorParked: "resident parked",
			chromeLoginConnect: "Connect Chrome login",
			chromeLoginReuse: "Reuse Chrome login",
			chromeLoginWaiting: "Waiting for Chrome…",
			chromeLoginHint: "Import cookies from your daily Chrome (extension bridge)",
			chromeLoginNoPage: "Open the target site first",
			chromeLoginDone: "Imported {n} cookies · {domain}",
			chromeLoginFailed: "Import failed",
			chromeLoginTimeout: "Chrome extension did not respond",
			chromeLoginPairTitle: "Connect Chrome login state",
			chromeLoginPairStep1: "1. chrome://extensions → Developer mode → Load unpacked",
			chromeLoginPairStep2: "2. Open the extension popup and enter this pairing code:",
			chromeLoginPairStep3: "3. Pair and keep Chrome open; afterwards one click imports the current site’s cookies.",
			chromeLoginCopyPath: "Copy extension path",
			chromeLoginPathHint: "Plugin folder / extension",
			chromeLoginNewCode: "New code",
			chromeLoginPaired: "Chrome paired — close this panel and click the button again.",
			chromeLoginClose: "Close",
			noUrl: "No URL to open",
			closeTab: "Close tab",
			newWindow: "New window",
			back: "Back",
			forward: "Forward",
			go: "Go",
			newTab: "(new tab)",
			history: "Browsing history",
			historyHide: "Hide history",
			historyShow: "Show history",
			noHistory: "No browsing history",
			current: "current",
			refresh: "Refresh",
			dragHint: "Drag to move panel",
			loginTitle: "Log in in the agent browser window (use the Pop out window button in this panel if you cannot find it)",
			loginBtn: "Logged in, save",
			loginSaving: "Saving…",
			loginSaved: "Saved {n} sessions",
			loginNotConnected: "Browser not connected",
			loginFailed: "Save failed",
			loginDismiss: "Dismiss",
			captchaTitle: "⚠️ CAPTCHA detected",
			captchaHint: "Complete the check in the page below; the agent continues once it passes",
			captchaDismiss: "Dismiss",
			hintReset: "Reset · scroll to pan · Ctrl+scroll to zoom · double-click to reset",
			hintPan: "Ctrl+scroll to zoom · Ctrl+drag to pan · double-click to reset",
			hintScroll: "Ctrl+drag to pan · scroll to pan",
			hintNotCaptured: "Not captured · operation not delivered · click again to recover",
			failed: "failed",
			stale: "⚠ Not captured",
			captured: "Captured",
			fabTitle: "Agent Browser live view",
			settingsTitle: "Show settings",
			settingsHide: "Hide settings",
			relayDisabledTitle: "Live frame relay is disabled",
			relayDisabledBody: "Turn off “Disable live frame relay” in Settings → Plugins → ego-browser to see the live view here. No stream is opened meanwhile.",
			pagesTitle: "Pages",
			pagesShow: "All pages",
			backToPage: "Back to page",
			moreMenu: "More",
			menuPage: "Page",
			menuWindow: "Window",
			menuBrowser: "Browser",
			menuSizeSync: "Sync panel size to window",
			fitLabel: "Fill vertically",
			fitRestore: "Restore",
			dockExpand: "Fullscreen panel",
			dockRestore: "Exit fullscreen",
			blankTitle: "New tab",
			blankHint: "Type an address above, or let the agent open a page",
			blankAddress: "Enter an address",
			openingTitle: "Opening the page…",
			captchaPopout: "Can’t finish it here? Pop out the window",
			captchaElsewhere: "A tab is waiting for you to pass a human check",
			captchaGo: "Go there",
			fitHint: "Fill the panel top to bottom; the page gets narrower",
			fitActiveHint: "Give the page its own size back",
			fitTooSmall: "The panel is too small to fill vertically",
			followAgent: "The agent moved on · Follow",
			expandCard: "Fill vertically",
			fitNeedsCdp: "Fill vertically needs CDP capture",
			cardOpen: "Open {name}",
			cardAddress: "Address of {name}",
			othersTitle: "Other conversations",
			spaceDefault: "Default space",
			spaceSession: "Session {id}",
			spaceOther: "Other pages",
			spaceLive: "Live",
			spaceVerify: "Verify",
			releaseBrowser: "Release browser",
			releaseConfirm: "Click again to release",
			releaseHint: "Stops the agent browser; it restarts on the next use",
			releaseDone: "Browser released",
			releaseNothing: "No browser is running",
			releaseFailed: "Could not release the browser",
			ownerAgent: "Agent is driving",
			ownerUser: "You are driving",
			ownerHandedOff: "Handed to you"
		};
		var watchDict = {
			en: watchEn,
			zh: {
				title: "Agent 浏览器",
				titleLive: "Agent 浏览器 · 实时",
				liveView: "只读观察窗",
				pinned: "已固定查看",
				realtime: "正在实时浏览",
				noScreenshot: "（暂无截图 — about:blank 或浏览器未渲染）",
				captureUnavailable: "实时画面暂不可用",
				captureHint: "agent 浏览器窗口可能已最小化或关闭；ego_* 工具仍然可用。",
				captureRestore: "恢复窗口",
				captureRetry: "重新连接",
				noActivePages: "暂无活跃浏览器页",
				noActiveHint: "当 agent 开始用 ego_* 操作网页时，这里会实时显示",
				openExternal: "在浏览器中打开",
				raiseWindow: "弹出窗口",
				raiseWindowHint: "把 agent 浏览器弹出为真实窗口（无头实例会被同 Profile 的有头实例替换，标签页保留）",
				sizeSyncHint: "解锁后拖动面板会直接改变 agent 浏览器真实窗口大小（CDP 窗口 bounds）；再点一下锁定。",
				sizePresets: "尺寸预设",
				sizePresetsHint: "按固定比例设置 agent 浏览器窗口",
				refreshPage: "刷新",
				refreshHint: "重新加载当前 agent 页面",
				openUrl: "打开网址…",
				openUrlHint: "在当前 agent 页面打开网址",
				openUrlPrompt: "输入要在 agent 浏览器打开的网址",
				maximizeWindow: "最大化",
				maximizeHint: "最大化真实 agent 浏览器窗口",
				actionFailed: "操作失败",
				resizeHint: "拖动调整 agent 浏览器窗口大小",
				sizeApiOutdated: "尺寸接口未就绪：请重启 DSH 以加载最新 host 构建",
				executorResident: "常驻",
				executorStarting: "常驻·启动中",
				executorOneShot: "一次性",
				executorParked: "常驻已停用",
				chromeLoginConnect: "连接 Chrome 登录态",
				chromeLoginReuse: "复用 Chrome 登录态",
				chromeLoginWaiting: "等待 Chrome…",
				chromeLoginHint: "从日常 Chrome 导入 cookie（扩展桥接）",
				chromeLoginNoPage: "请先打开目标网站",
				chromeLoginDone: "已导入 {n} 条 · {domain}",
				chromeLoginFailed: "导入失败",
				chromeLoginTimeout: "Chrome 扩展未响应",
				chromeLoginPairTitle: "连接 Chrome 登录态",
				chromeLoginPairStep1: "1. 打开 chrome://extensions → 开发者模式 → Load unpacked",
				chromeLoginPairStep2: "2. 打开扩展弹窗，输入下面这组配对码：",
				chromeLoginPairStep3: "3. 配对后保持 Chrome 运行；之后点按钮即可导入当前网站 cookie。",
				chromeLoginCopyPath: "复制扩展路径",
				chromeLoginPathHint: "插件目录 / extension",
				chromeLoginNewCode: "重新生成",
				chromeLoginPaired: "Chrome 已配对——关闭此面板再点按钮即可。",
				chromeLoginClose: "关闭",
				noUrl: "无可打开的地址",
				closeTab: "关闭标签",
				newWindow: "新建窗口",
				back: "后退",
				forward: "前进",
				go: "访问",
				newTab: "(新标签页)",
				history: "历史浏览轨迹",
				historyHide: "收起历史轨迹",
				historyShow: "历史浏览轨迹",
				noHistory: "暂无浏览记录",
				current: "当前",
				refresh: "刷新",
				dragHint: "拖动移动面板",
				loginTitle: "需要账号登录时，请在 agent 浏览器窗口完成登录（找不到窗口就点本面板的「弹出窗口」按钮把它抬到最前）。",
				loginBtn: "已登录，保存",
				loginSaving: "保存中…",
				loginSaved: "已保存 {n} 条会话",
				loginNotConnected: "未连接浏览器",
				loginFailed: "保存失败",
				loginDismiss: "关闭提示",
				captchaTitle: "⚠️ 检测到人机验证",
				captchaHint: "在下方页面完成验证，agent 会继续",
				captchaDismiss: "关闭提示",
				hintReset: "已复位 · 滚轮滚动页面 · Ctrl+滚轮缩放 · 双击复位",
				hintPan: "Ctrl+滚轮缩放 · Ctrl+拖动平移 · 双击复位",
				hintScroll: "Ctrl+拖动平移 · 滚轮滚动页面",
				hintNotCaptured: "画面未接管 · 本次操作未送达 · 再点一次即可恢复",
				failed: "失败",
				stale: "⚠ 未接管",
				captured: "已接管",
				fabTitle: "Agent 浏览器实时视图",
				settingsTitle: "展开设置",
				settingsHide: "收起设置",
				relayDisabledTitle: "画面回传已禁用",
				relayDisabledBody: "在「设置 → 插件 → ego-browser」中关闭「禁用画面回传」后，这里才会显示实时画面。禁用期间不会建立任何拉流连接。",
				pagesTitle: "页面",
				pagesShow: "全部页面",
				backToPage: "返回页面",
				moreMenu: "更多",
				menuPage: "页面",
				menuWindow: "窗口",
				menuBrowser: "浏览器",
				menuSizeSync: "面板大小同步到窗口",
				fitLabel: "纵向填充",
				fitRestore: "还原大小",
				dockExpand: "面板全屏",
				dockRestore: "退出全屏",
				blankTitle: "新标签页",
				blankHint: "在上方输入网址，或让 agent 打开页面",
				blankAddress: "输入网址",
				openingTitle: "正在打开页面…",
				captchaPopout: "这里验证不了？弹出窗口处理",
				captchaElsewhere: "有标签页在等你完成人机验证",
				captchaGo: "去验证",
				fitHint: "纵向填满侧栏，页面会变窄",
				fitActiveHint: "恢复页面原来的大小",
				fitTooSmall: "侧栏太小，无法纵向填充",
				followAgent: "Agent 去了别的页面 · 跟随",
				expandCard: "纵向填充",
				fitNeedsCdp: "纵向填充需要 CDP 采集",
				cardOpen: "打开 {name}",
				cardAddress: "{name} 的网址",
				othersTitle: "其他会话",
				spaceDefault: "默认空间",
				spaceSession: "会话 {id}",
				spaceOther: "其他页面",
				spaceLive: "实时",
				spaceVerify: "待验证",
				releaseBrowser: "释放浏览器",
				releaseConfirm: "再点一次确认释放",
				releaseHint: "停止 agent 浏览器，下次用到时自动重启",
				releaseDone: "已释放浏览器",
				releaseNothing: "浏览器没有在运行",
				releaseFailed: "释放失败",
				ownerAgent: "智能体操作中",
				ownerUser: "由你操作",
				ownerHandedOff: "已交给你"
			}
		};
		function wt(key, params = void 0) {
			var text = (watchDict[_egoLocale] || watchEn)[key] || watchEn[key] || key;
			if (params) for (var k in params) text = text.replace(new RegExp("{" + k + "}", "g"), String(params[k]));
			return text;
		}
		var frameRelayDisabled = false;
		var frameRelayListeners = [];
		function frameRelaySet(disabled) {
			disabled = disabled === true;
			if (disabled === frameRelayDisabled) return;
			frameRelayDisabled = disabled;
			for (var i = 0; i < frameRelayListeners.length; i++) try {
				frameRelayListeners[i](disabled);
			} catch (e) {}
		}
		function frameRelaySubscribe(cb) {
			frameRelayListeners.push(cb);
			return function() {
				var i = frameRelayListeners.indexOf(cb);
				if (i >= 0) frameRelayListeners.splice(i, 1);
			};
		}
		function frameRelayOff(status) {
			if (!status || typeof status !== "object" || status.frameRelay !== false) return false;
			frameRelaySet(true);
			return true;
		}
		var SIZE_SYNC_KEY = "dsh-ego:size-sync";
		function sizeSyncStored() {
			try {
				return window.localStorage.getItem(SIZE_SYNC_KEY) === "1";
			} catch (e) {
				return false;
			}
		}
		function sizeSyncStore(enabled) {
			try {
				window.localStorage.setItem(SIZE_SYNC_KEY, enabled ? "1" : "0");
			} catch (e) {}
		}
		function createWindowSizeSync() {
			var enabled = false;
			var element = null;
			var observer = null;
			var timer = null;
			var inFlight = false;
			var baseWidth = 0;
			var pointerDown = false;
			var dragUntil = 0;
			var lastAt = 0;
			function onPointerDown() {
				pointerDown = true;
			}
			function onPointerUp() {
				if (!pointerDown) return;
				pointerDown = false;
				dragUntil = Date.now() + 350;
				if (enabled) schedule();
			}
			function panelWidth() {
				return Math.round(element && element.clientWidth || 0);
			}
			function send() {
				timer = null;
				if (!enabled || !element) return;
				var w = panelWidth();
				if (w < 120) return;
				var now = Date.now();
				if (!pointerDown && now > dragUntil) {
					baseWidth = w;
					return;
				}
				var delta = w - baseWidth;
				if (Math.abs(delta) < 12) return;
				if (now - lastAt < 200) {
					schedule();
					return;
				}
				if (inFlight) {
					schedule();
					return;
				}
				inFlight = true;
				lastAt = now;
				var sentBase = w;
				fetchEgo("/api/ego/window-size", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ delta })
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					});
				}).then(function(parsed) {
					if (parsed && parsed.ok === true) baseWidth = sentBase;
				}).catch(function() {
					return null;
				}).finally(function() {
					inFlight = false;
				});
			}
			function schedule() {
				if (timer !== null) return;
				timer = setTimeout(send, 180);
			}
			function attach(el) {
				element = el || null;
				if (!enabled) return;
				if (observer !== null) {
					observer.disconnect();
					observer = null;
				}
				if (element && typeof ResizeObserver !== "undefined") try {
					observer = new ResizeObserver(function() {
						if (enabled) schedule();
					});
					observer.observe(element);
				} catch (e) {
					observer = null;
				}
				if (baseWidth === 0) baseWidth = panelWidth();
			}
			function setEnabled(next) {
				enabled = next === true;
				sizeSyncStore(enabled);
				if (!enabled) {
					if (timer !== null) {
						clearTimeout(timer);
						timer = null;
					}
					if (observer !== null) {
						observer.disconnect();
						observer = null;
					}
					document.removeEventListener("pointerdown", onPointerDown, true);
					document.removeEventListener("pointerup", onPointerUp, true);
					return;
				}
				baseWidth = panelWidth();
				lastAt = 0;
				document.addEventListener("pointerdown", onPointerDown, true);
				document.addEventListener("pointerup", onPointerUp, true);
				if (element) attach(element);
			}
			function dispose() {
				if (timer !== null) {
					clearTimeout(timer);
					timer = null;
				}
				if (observer !== null) {
					observer.disconnect();
					observer = null;
				}
				document.removeEventListener("pointerdown", onPointerDown, true);
				document.removeEventListener("pointerup", onPointerUp, true);
				element = null;
			}
			return {
				isEnabled: function() {
					return enabled;
				},
				setEnabled,
				attach,
				dispose
			};
		}
		function settingsDraftFromConfig(config, ffmpegStatus) {
			var c = config || {};
			var canSelectFfmpeg = !!(ffmpegStatus && ffmpegStatus.canSelectFfmpeg);
			function flag(value, fallback) {
				if (typeof value === "boolean") return value;
				if (value === "true" || value === 1 || value === "1") return true;
				if (value === "false" || value === 0 || value === "0") return false;
				return fallback;
			}
			return {
				isolateSpaces: flag(c.isolateSpaces, false),
				sessionScopedSpaces: flag(c.sessionScopedSpaces, true),
				toolProfile: c.toolProfile === "auto" ? "auto" : c.toolProfile === "lite" ? "lite" : "full",
				rulesPrompt: flag(c.rulesPrompt, true),
				tuiAutoOpenPanel: flag(c.tuiAutoOpenPanel, false),
				idleTimeoutMin: String(c.idleTimeoutMin ?? 0),
				disableFrameRelay: flag(c.disableFrameRelay, false),
				residentExecutor: flag(c.residentExecutor, false),
				residentIdleMin: String(c.residentIdleMin ?? 30),
				chromePath: c.chromePath || "",
				useMockKeychain: flag(c.useMockKeychain, false),
				headless: flag(c.headless, false),
				captureBackend: c.captureBackend === "ffmpeg" && !canSelectFfmpeg ? "cdp" : c.captureBackend || "auto",
				streamProfile: c.streamProfile || "balanced",
				cdpFps: String(c.cdpFps ?? 20),
				cdpQuality: String(c.cdpQuality ?? 55),
				cdpMaxWidth: String(c.cdpMaxWidth ?? 1280),
				cdpBackstopIntervalMs: String(c.cdpBackstopIntervalMs ?? 3e3),
				ffmpegFps: String(c.ffmpegFps ?? 20),
				ffmpegMaxWidth: String(c.ffmpegMaxWidth ?? 1280),
				ffmpegBitrateKbps: String(c.ffmpegBitrateKbps ?? 4e3),
				ffmpegEncoder: c.ffmpegEncoder || "auto",
				ffmpegPath: c.ffmpegPath || "",
				githubMirror: c.githubMirror || "",
				egoCliArgs: c.egoCliArgs || "",
				chromeArgs: c.chromeArgs || "",
				viewportWidth: String(c.viewportWidth ?? 0),
				viewportHeight: String(c.viewportHeight ?? 0),
				deviceScaleFactor: String(c.deviceScaleFactor ?? 0),
				trajectory: flag(c.trajectory, false),
				recordText: flag(c.recordText, false)
			};
		}
		function initialSettingsState() {
			return {
				status: "idle",
				available: false,
				writable: false,
				draft: settingsDraftFromConfig({}, { canSelectFfmpeg: true }),
				ffmpegStatus: {
					state: "checking",
					canDownload: false,
					canSelectFfmpeg: false
				},
				dirty: false,
				changedKeys: [],
				applyState: { kind: "idle" },
				errorMessage: void 0,
				_open: false
			};
		}
		function EgoBrowserSettingsController() {
			this.store = createSnapshotStore(initialSettingsState());
			this.loaded = false;
			this.generation = 0;
			this.staged = /* @__PURE__ */ new Map();
			this.ffmpegTimer = null;
			this.load();
		}
		EgoBrowserSettingsController.prototype.load = function() {
			var self = this;
			var gen = ++this.generation;
			this.store.update(function(s) {
				s.status = "loading";
			});
			fetchEgo("/ego/api/get", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: "{}"
			}).then(function(res) {
				if (!res.ok) return null;
				return res.json().catch(function() {
					return null;
				});
			}).then(function(parsed) {
				if (gen !== self.generation) return;
				if (!parsed || parsed.ok !== true || !parsed.value) {
					self.store.update(function(s) {
						s.status = "ready";
						s.available = false;
						s.writable = false;
					});
					return;
				}
				var config = parsed.value.config || {};
				var ffmpegStatus = parsed.value.ffmpegStatus || {
					state: "missing",
					canDownload: false,
					canSelectFfmpeg: false
				};
				self.loaded = true;
				frameRelaySet(config.disableFrameRelay);
				self.staged.clear();
				self.store.update(function(s) {
					s.status = "ready";
					s.available = true;
					s.writable = true;
					s.draft = settingsDraftFromConfig(config, ffmpegStatus);
					s.changedKeys = [];
					s.ffmpegStatus = ffmpegStatus;
					s.dirty = false;
					s.applyState = { kind: "idle" };
				});
				if (isFfmpegBusy(ffmpegStatus.state)) self._scheduleFfmpegPoll();
			}).catch(function() {
				if (gen !== self.generation) return;
				self.store.update(function(s) {
					s.status = "ready";
					s.available = false;
					s.writable = false;
				});
			});
		};
		EgoBrowserSettingsController.prototype.edit = function(field, text) {
			var self = this;
			this.staged.set(field, text);
			var patch = {};
			patch[field] = text;
			this.store.update(function(s) {
				s.draft = Object.assign({}, s.draft, patch);
				s.dirty = true;
				s.changedKeys = Array.from(self.staged.keys());
				s.applyState = { kind: "idle" };
			});
		};
		EgoBrowserSettingsController.prototype._setFfmpegStatus = function(status) {
			var self = this;
			if (!status) return;
			this.store.update(function(s) {
				s.ffmpegStatus = status;
				if (!status.canSelectFfmpeg && s.draft.captureBackend === "ffmpeg") s.draft = Object.assign({}, s.draft, { captureBackend: "cdp" });
			});
			if (isFfmpegBusy(status.state)) self._scheduleFfmpegPoll();
		};
		EgoBrowserSettingsController.prototype._scheduleFfmpegPoll = function() {
			var self = this;
			if (this.ffmpegTimer !== null) return;
			this.ffmpegTimer = setTimeout(function() {
				self.ffmpegTimer = null;
				self._ffmpegRequest("ffmpeg-status");
			}, 700);
		};
		EgoBrowserSettingsController.prototype._ffmpegRequest = function(method, body) {
			var self = this;
			return fetchEgo("/ego/api/" + method, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body || {})
			}).then(function(res) {
				return res.json().catch(function() {
					return null;
				});
			}).then(function(parsed) {
				if (!parsed || parsed.ok !== true || !parsed.value) throw new Error(parsed && parsed.error ? parsed.error.message : "FFmpeg request failed");
				self._setFfmpegStatus(parsed.value.ffmpegStatus);
				return parsed.value.ffmpegStatus;
			}).catch(function(error) {
				self.store.update(function(s) {
					s.applyState = {
						kind: "error",
						message: error instanceof Error ? error.message : String(error)
					};
				});
			});
		};
		EgoBrowserSettingsController.prototype.checkFfmpeg = function() {
			this._ffmpegRequest("ffmpeg-check");
		};
		EgoBrowserSettingsController.prototype.installFfmpeg = function() {
			var self = this;
			var snapshot = this.store.getSnapshot();
			this._ffmpegRequest("ffmpeg-install", { githubMirror: snapshot.draft.githubMirror || "" }).then(function() {
				self._scheduleFfmpegPoll();
			});
		};
		EgoBrowserSettingsController.prototype.discard = function() {
			if (this.staged.size === 0) {
				this.store.update(function(s) {
					s.applyState = { kind: "idle" };
				});
				return;
			}
			this.staged.clear();
			this.store.update(function(s) {
				s.changedKeys = [];
			});
			this.load();
		};
		EgoBrowserSettingsController.prototype.save = function() {
			this._doSave();
		};
		EgoBrowserSettingsController.prototype._doSave = function() {
			var self = this;
			var gen = ++this.generation;
			var patch = {};
			var NUMERIC_FIELDS = {
				idleTimeoutMin: {
					min: 0,
					max: 1440,
					def: 0
				},
				residentIdleMin: {
					min: 0,
					max: 1440,
					def: 30
				},
				cdpFps: {
					min: 5,
					max: 30,
					def: 20
				},
				cdpQuality: {
					min: 1,
					max: 100,
					def: 55
				},
				cdpMaxWidth: {
					min: 320,
					max: 1920,
					def: 1280
				},
				cdpBackstopIntervalMs: {
					min: 1e3,
					max: 1e4,
					def: 3e3
				},
				ffmpegFps: {
					min: 5,
					max: 30,
					def: 20
				},
				ffmpegMaxWidth: {
					min: 320,
					max: 1920,
					def: 1280
				},
				ffmpegBitrateKbps: {
					min: 500,
					max: 2e4,
					def: 4e3
				},
				viewportWidth: {
					min: 0,
					max: 3840,
					def: 0
				},
				viewportHeight: {
					min: 0,
					max: 2160,
					def: 0
				},
				deviceScaleFactor: {
					min: 0,
					max: 4,
					def: 0
				}
			};
			this.staged.forEach(function(v, k) {
				var spec = NUMERIC_FIELDS[k];
				if (spec) {
					var n = String(v).trim() === "" ? NaN : Number(v);
					if (!Number.isFinite(n)) n = spec.def;
					patch[k] = Math.max(spec.min, Math.min(spec.max, n));
				} else patch[k] = v;
			});
			if (Object.keys(patch).length === 0) {
				this.staged.clear();
				this.store.update(function(s) {
					s.dirty = false;
					s.changedKeys = [];
					s.applyState = { kind: "idle" };
				});
				return;
			}
			this.store.update(function(s) {
				s.applyState = { kind: "saving" };
			});
			fetchEgo("/ego/api/set", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ patch })
			}).then(function(res) {
				return res.json().catch(function() {
					return null;
				});
			}).then(function(parsed) {
				if (gen !== self.generation) return;
				if (!parsed || parsed.ok !== true || !parsed.value) {
					self.store.update(function(s) {
						s.applyState = {
							kind: "error",
							message: parsed && parsed.error ? parsed.error.message : "Save failed"
						};
					});
					return;
				}
				var config = parsed.value.config || {};
				var ffmpegStatus = parsed.value.ffmpegStatus || self.store.getSnapshot().ffmpegStatus;
				frameRelaySet(config.disableFrameRelay);
				self.staged.clear();
				self.store.update(function(s) {
					s.applyState = { kind: "saved" };
					s.draft = settingsDraftFromConfig(config, ffmpegStatus);
					s.changedKeys = [];
					if (ffmpegStatus) s.ffmpegStatus = ffmpegStatus;
					s.dirty = false;
				});
			}).catch(function(err) {
				if (gen !== self.generation) return;
				self.store.update(function(s) {
					s.applyState = {
						kind: "error",
						message: err instanceof Error ? err.message : String(err)
					};
				});
			});
		};
		EgoBrowserSettingsController.prototype.toggle = function() {
			this.store.update(function(s) {
				s._open = !s._open;
			});
		};
		var h = React.createElement;
		var SETTINGS_CARD_STYLE_ID = "dsh-ego-card-css";
		var SETTINGS_CARD_CSS = `
.dsh-ego-card{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);border-radius:12px;list-style:none;transition:border-color .16s,background .16s}
.dsh-ego-card:hover{border-color:var(--dsw-alias-label-dimmed)}
.dsh-ego-card--open{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-label-dimmed)}
.dsh-ego-card__header{appearance:none;width:100%;font:inherit;color:inherit;text-align:left;cursor:pointer;background:0 0;border:0;border-radius:12px;align-items:center;gap:12px;padding:14px 16px;display:flex}
.dsh-ego-card__header:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-ego-card__head-text{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex}
.dsh-ego-card__name{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;line-height:1.4}
.dsh-ego-card__desc{color:var(--dsw-alias-label-tertiary);font-size:13px;line-height:1.5}
.dsh-ego-card__pending{white-space:nowrap;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);border-radius:999px;flex:none;padding:1px 8px;font-size:11px;font-weight:500;line-height:17px}
.dsh-ego-card__chevron{color:var(--dsw-alias-label-tertiary);flex:none;transition:transform .16s;display:inline-flex;align-items:center}
.dsh-ego-card__chevron--open{transform:rotate(180deg)}
.dsh-ego-card__body{border-top:1px solid var(--dsw-alias-border-l2);margin:0 16px;padding:12px 0 4px}
.dsh-ego-card__notice{color:var(--dsw-alias-label-tertiary);margin:0 0 8px;font-size:12px;line-height:1.5}
.dsh-ego-card__saved{color:var(--dsw-alias-state-success-primary);margin:0 0 12px;font-size:12px;line-height:1.5}
.dsh-ego-card__failed{color:var(--dsw-alias-label-error);margin:0 0 12px;font-size:12px;line-height:1.5;min-width:0}
.dsh-ego-card__form{display:flex;flex-direction:column;gap:12px}
.dsh-ego-card__field{display:flex;flex-direction:column;gap:4px}
.dsh-ego-card__field-label{display:block;font-size:13px;font-weight:500;color:var(--dsw-alias-label-primary)}
.dsh-ego-card__field-row{display:flex;align-items:center;gap:8px}
.dsh-ego-card__input{width:100%;padding:6px 10px;font-size:13px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);box-sizing:border-box;font-family:inherit}
.dsh-ego-card__input:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px;border-color:var(--dsw-alias-brand-primary)}
.dsh-ego-card__input:disabled{opacity:.55;cursor:not-allowed}
.dsh-ego-card__input--narrow{width:120px;flex:none}
.dsh-ego-card__unit{font-size:12px;color:var(--dsw-alias-label-tertiary);flex:none}
.dsh-ego-card__hint{font-size:12px;color:var(--dsw-alias-label-tertiary);margin:0;line-height:1.5}
.dsh-ego-card__ffmpeg{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:8px}
.dsh-ego-card__ffmpeg-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dsh-ego-card__ffmpeg-status{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.dsh-ego-card__ffmpeg-actions{display:flex;gap:8px;flex-wrap:wrap}
.dsh-ego-card__progress{height:6px;border-radius:999px;background:var(--dsw-alias-bg-module-platform);overflow:hidden}
.dsh-ego-card__progress-bar{height:100%;background:var(--dsw-alias-brand-primary);transition:width .2s}
.dsh-ego-card__footer{border-top:1px solid var(--dsw-alias-border-l2);justify-content:flex-end;align-items:center;gap:8px;padding:12px 0 4px;display:flex}
.dsh-ego-card__btn{appearance:none;font:inherit;cursor:pointer;border:1px solid #0000;border-radius:8px;padding:5px 14px;font-size:13px;font-weight:500;line-height:20px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-module-platform);transition:background .16s,opacity .16s}
.dsh-ego-card__btn:disabled{cursor:not-allowed;opacity:.5}
.dsh-ego-card__btn--primary{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-layer-1)}
.dsh-ego-card__btn--primary:disabled{background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary)}
.dsh-ego-card__btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-ego-cat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:10px 0 14px}
.dsh-ego-cat{appearance:none;font:inherit;color:inherit;text-align:left;cursor:pointer;position:relative;display:flex;flex-direction:column;gap:6px;padding:12px 22px 12px 14px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-layer-3);transition:border-color .16s,background .16s}
.dsh-ego-cat:hover{border-color:var(--dsw-alias-label-dimmed);background:var(--dsw-alias-bg-layer-2)}
.dsh-ego-cat:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-ego-cat__top{display:flex;align-items:center;gap:6px;min-width:0}
.dsh-ego-cat__title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary);flex:1;min-width:0}
.dsh-ego-cat__desc{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dsh-ego-cat__chev{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:18px;line-height:1;color:var(--dsw-alias-label-tertiary)}
.dsh-ego-cat__badge{white-space:nowrap;font-size:11px;font-weight:500;line-height:17px;padding:1px 8px;border-radius:999px;color:var(--dsw-alias-state-business-primary,#4176e6);background:var(--dsw-alias-state-business-tertiary,rgba(65,118,230,.14))}
.dsh-ego-drawer{position:fixed;inset:0;z-index:30;display:flex;justify-content:flex-end}
.dsh-ego-drawer__mask{position:absolute;inset:0;background:rgba(0,0,0,.42)}
.dsh-ego-drawer__panel{position:relative;display:flex;flex-direction:column;width:min(480px,94vw);height:100%;background:var(--dsw-alias-bg-layer-2);border-left:1px solid var(--dsw-alias-border-l2);box-shadow:-18px 0 48px rgba(0,0,0,.32);outline:none;animation:dshEgoDrawerIn .2s cubic-bezier(.2,.8,.2,1)}
@keyframes dshEgoDrawerIn{from{transform:translateX(28px);opacity:.5}to{transform:none;opacity:1}}
@media(prefers-reduced-motion:reduce){.dsh-ego-drawer__panel{animation:none}}
.dsh-ego-drawer__head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 20px 12px;border-bottom:1px solid var(--dsw-alias-border-l2)}
.dsh-ego-drawer__heading{min-width:0}
.dsh-ego-drawer__title{font-size:16px;font-weight:600;color:var(--dsw-alias-label-primary);line-height:1.4}
.dsh-ego-drawer__desc{margin-top:2px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dsh-ego-drawer__close{appearance:none;flex:none;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font-size:20px;line-height:1;cursor:pointer}
.dsh-ego-drawer__close:hover{background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary)}
.dsh-ego-drawer__close:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.dsh-ego-drawer__body{flex:1;min-height:0;overflow:auto;padding:12px 20px 20px;display:flex;flex-direction:column;gap:12px}
.dsh-ego-drawer__section-title{border-top:1px solid var(--dsw-alias-border-l2);margin:4px 0 0;padding-top:12px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.dsh-ego-drawer__foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding:12px 20px;border-top:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}
.dsh-ego-drawer__foot .dsh-ego-card__failed,.dsh-ego-drawer__foot .dsh-ego-card__saved{margin:0 auto 0 0;min-width:0}
`;
		var CHEVRON_SVG = "<svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 9l6 6 6-6\"/></svg>";
		function SettingsField(props) {
			var id = props.id;
			var label = props.label;
			var hint = props.hint;
			var value = props.value;
			var disabled = props.disabled;
			var onEdit = props.onEdit;
			var numeric = props.numeric;
			var narrow = props.narrow;
			var unit = props.unit;
			var inputEl = props.options ? h("select", {
				id,
				className: "dsh-ego-card__input",
				value,
				disabled,
				onChange: function(e) {
					onEdit(e.target.value);
				}
			}, props.options.map(function(option) {
				var spec = typeof option === "string" ? {
					value: option,
					label: option
				} : option;
				return h("option", {
					key: spec.value,
					value: spec.value,
					disabled: !!spec.disabled
				}, spec.label);
			})) : h("input", {
				id,
				className: "dsh-ego-card__input" + (narrow ? " dsh-ego-card__input--narrow" : ""),
				type: numeric ? "number" : "text",
				...numeric ? {
					inputMode: "numeric",
					min: props.min,
					max: props.max,
					step: props.step
				} : {},
				value,
				disabled,
				placeholder: props.placeholder,
				onChange: function(e) {
					onEdit(e.target.value);
				}
			});
			return h("div", { className: "dsh-ego-card__field" }, h("label", {
				className: "dsh-ego-card__field-label",
				htmlFor: id
			}, label), narrow ? h("div", { className: "dsh-ego-card__field-row" }, inputEl, unit ? h("span", { className: "dsh-ego-card__unit" }, unit) : null) : inputEl, hint ? h("p", { className: "dsh-ego-card__hint" }, hint) : null);
		}
		function LoginImportBlock(props) {
			var t = props.t;
			var useState = React.useState;
			var _source = useState("auto"), source = _source[0], setSource = _source[1];
			var _domains = useState(""), domains = _domains[0], setDomains = _domains[1];
			var _close = useState(false), closeSource = _close[0], setCloseSource = _close[1];
			var _run = useState(false), running = _run[0], setRunning = _run[1];
			var _res = useState(null), result = _res[0], setResult = _res[1];
			function run(dryRun) {
				setRunning(true);
				setResult(null);
				fetchEgo("/api/ego/login-import", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						source,
						domains: domains.split(",").map(function(s) {
							return s.trim();
						}).filter(Boolean),
						closeSource,
						dryRun
					})
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					});
				}).then(function(j) {
					setRunning(false);
					setResult(j || {
						ok: false,
						error: "no response"
					});
				}).catch(function(e) {
					setRunning(false);
					setResult({
						ok: false,
						error: String(e)
					});
				});
			}
			var resultText = null;
			var resultOk = false;
			if (result) {
				resultOk = result.ok === true;
				if (resultOk) {
					var domainCount = (result.domains || []).length;
					resultText = (result.dryRun ? t("loginImportProbeResult") : t("loginImportResult")).replace("{matched}", String(result.matched ?? 0)).replace("{written}", String(result.written ?? 0)).replace("{domains}", String(domainCount)).replace("{total}", String(result.totalRead ?? 0)).replace("{source}", String(result.source || "")) + (result.closedSource ? t("loginImportClosed") : "");
				} else resultText = result.error || "failed";
				if (result.warning) resultText += " · " + result.warning;
			}
			return h("div", { className: "dsh-ego-card__ffmpeg" }, h("div", { className: "dsh-ego-card__ffmpeg-title" }, t("loginImportTitle")), h("div", { className: "dsh-ego-card__hint" }, t("loginImportIntro")), h("div", { className: "dsh-ego-card__field-row" }, h("select", {
				className: "dsh-ego-card__input dsh-ego-card__input--narrow",
				value: source,
				disabled: running,
				onChange: function(e) {
					setSource(e.target.value);
				}
			}, [
				"auto",
				"chrome",
				"edge",
				"brave"
			].map(function(v) {
				return h("option", {
					key: v,
					value: v
				}, v === "auto" ? t("loginImportSource") + ": auto" : v);
			})), h("input", {
				className: "dsh-ego-card__input",
				type: "text",
				value: domains,
				disabled: running,
				placeholder: t("loginImportDomains"),
				onChange: function(e) {
					setDomains(e.target.value);
				}
			})), h("div", { className: "dsh-ego-card__hint" }, t("loginImportDomainsHint")), h("label", {
				className: "dsh-ego-card__hint",
				style: {
					display: "flex",
					gap: "6px",
					alignItems: "center",
					cursor: "pointer"
				}
			}, h("input", {
				type: "checkbox",
				checked: closeSource,
				disabled: running,
				onChange: function(e) {
					setCloseSource(e.target.checked);
				}
			}), t("loginImportCloseSource")), h("div", { className: "dsh-ego-card__ffmpeg-actions" }, h("button", {
				type: "button",
				className: "dsh-ego-card__btn",
				disabled: running,
				onClick: function() {
					run(true);
				}
			}, t("loginImportProbe")), h("button", {
				type: "button",
				className: "dsh-ego-card__btn dsh-ego-card__btn--primary",
				disabled: running,
				onClick: function() {
					run(false);
				}
			}, t("loginImportRun"))), running ? h("div", {
				className: "dsh-ego-card__ffmpeg-status",
				role: "status"
			}, t("loginImportBusy")) : null, resultText ? h("div", {
				className: resultOk ? "dsh-ego-card__saved" : "dsh-ego-card__failed",
				role: "status"
			}, resultText) : null);
		}
		var SETTINGS_GROUPS = [
			{
				id: "browser",
				title: "catBrowser",
				desc: "catBrowserDesc",
				sections: [{ keys: [
					"headless",
					"chromePath",
					"useMockKeychain",
					"chromeArgs",
					"egoCliArgs"
				] }]
			},
			{
				id: "session",
				title: "catSession",
				desc: "catSessionDesc",
				sections: [{ keys: [
					"isolateSpaces",
					"sessionScopedSpaces",
					"toolProfile",
					"rulesPrompt",
					"tuiAutoOpenPanel"
				] }]
			},
			{
				id: "lifecycle",
				title: "catLifecycle",
				desc: "catLifecycleDesc",
				sections: [{ keys: [
					"residentExecutor",
					"residentIdleMin",
					"idleTimeoutMin"
				] }]
			},
			{
				id: "capture",
				title: "catCapture",
				desc: "catCaptureDesc",
				sections: [
					{ keys: [
						"disableFrameRelay",
						"captureBackend",
						"streamProfile"
					] },
					{
						title: "subCdp",
						keys: [
							"cdpFps",
							"cdpQuality",
							"cdpMaxWidth",
							"cdpBackstopIntervalMs"
						]
					},
					{
						title: "subFfmpeg",
						keys: [
							"ffmpegFps",
							"ffmpegMaxWidth",
							"ffmpegBitrateKbps",
							"ffmpegEncoder",
							"ffmpegPath",
							"githubMirror"
						],
						extra: "ffmpeg"
					}
				]
			},
			{
				id: "viewport",
				title: "catViewport",
				desc: "catViewportDesc",
				sections: [{ keys: [
					"viewportWidth",
					"viewportHeight",
					"deviceScaleFactor"
				] }]
			},
			{
				id: "data",
				title: "catData",
				desc: "catDataDesc",
				sections: [{ extra: "loginImport" }, { keys: ["trajectory", "recordText"] }]
			}
		];
		function settingsGroupKeys(group) {
			var keys = [];
			for (var i = 0; i < group.sections.length; i++) {
				var sectionKeys = group.sections[i].keys;
				if (sectionKeys) keys = keys.concat(sectionKeys);
			}
			return keys;
		}
		function boolOptions(offKey, onKey) {
			return [{
				value: "false",
				labelKey: offKey
			}, {
				value: "true",
				labelKey: onKey
			}];
		}
		var SETTINGS_FIELDS = {
			headless: {
				label: "headless",
				hint: "headlessHint",
				bool: true,
				options: boolOptions("headlessOff", "headlessOn")
			},
			chromePath: {
				label: "chromePath",
				hint: "chromePathHint",
				placeholder: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
			},
			useMockKeychain: {
				label: "useMockKeychain",
				hint: "useMockKeychainHint",
				bool: true,
				options: boolOptions("useMockKeychainOff", "useMockKeychainOn")
			},
			chromeArgs: {
				label: "chromeArgs",
				hint: "chromeArgsHint",
				placeholder: "--disable-features=Translate --window-size=1024,768"
			},
			egoCliArgs: {
				label: "egoCliArgs",
				hint: "egoCliArgsHint",
				placeholder: "--sdk-path /path/to/harness.js"
			},
			isolateSpaces: {
				label: "isolateSpaces",
				hint: "isolateSpacesHint",
				bool: true,
				options: boolOptions("isolateSpacesOff", "isolateSpacesOn")
			},
			sessionScopedSpaces: {
				label: "sessionScopedSpaces",
				hint: "sessionScopedSpacesHint",
				bool: true,
				options: boolOptions("offLabel", "onLabel")
			},
			toolProfile: {
				label: "toolProfile",
				hint: "toolProfileHint",
				options: [
					{
						value: "full",
						labelKey: "toolProfileFull"
					},
					{
						value: "lite",
						labelKey: "toolProfileLite"
					},
					{
						value: "auto",
						labelKey: "toolProfileAuto"
					}
				]
			},
			rulesPrompt: {
				label: "rulesPrompt",
				hint: "rulesPromptHint",
				bool: true,
				options: boolOptions("offLabel", "onLabel")
			},
			tuiAutoOpenPanel: {
				label: "tuiAutoOpenPanel",
				hint: "tuiAutoOpenPanelHint",
				bool: true,
				options: boolOptions("offLabel", "onLabel")
			},
			residentExecutor: {
				label: "residentExecutor",
				hint: "residentExecutorHint",
				bool: true,
				options: boolOptions("residentExecutorOff", "residentExecutorOn")
			},
			residentIdleMin: {
				label: "residentIdleMin",
				hint: "residentIdleMinHint",
				numeric: true,
				unit: "minUnit",
				min: 0,
				max: 1440,
				step: 1
			},
			idleTimeoutMin: {
				label: "idleTimeoutMin",
				hint: "idleTimeoutMinHint",
				numeric: true,
				unit: "minUnit",
				min: 0,
				max: 1440,
				step: 1
			},
			disableFrameRelay: {
				label: "disableFrameRelay",
				hint: "disableFrameRelayHint",
				bool: true,
				options: boolOptions("disableFrameRelayOff", "disableFrameRelayOn")
			},
			captureBackend: {
				label: "captureBackend",
				options: function(ffmpegStatus) {
					return [
						"auto",
						"cdp",
						{
							value: "ffmpeg",
							label: "ffmpeg",
							labelKey: ffmpegStatus.canSelectFfmpeg ? null : "ffmpegRequired",
							disabled: !ffmpegStatus.canSelectFfmpeg
						}
					];
				}
			},
			streamProfile: {
				label: "streamProfile",
				options: [
					"low",
					"balanced",
					"high"
				]
			},
			cdpFps: {
				label: "cdpFps",
				numeric: true,
				unit: "fpsUnit",
				min: 5,
				max: 30,
				step: 1
			},
			cdpQuality: {
				label: "cdpQuality",
				numeric: true,
				min: 1,
				max: 100,
				step: 1
			},
			cdpMaxWidth: {
				label: "cdpMaxWidth",
				numeric: true,
				unit: "pxUnit",
				min: 320,
				max: 1920,
				step: 40
			},
			cdpBackstopIntervalMs: {
				label: "cdpBackstopIntervalMs",
				numeric: true,
				unit: "msUnit",
				min: 1e3,
				max: 1e4,
				step: 100
			},
			ffmpegFps: {
				label: "ffmpegFps",
				numeric: true,
				unit: "fpsUnit",
				min: 5,
				max: 30,
				step: 1
			},
			ffmpegMaxWidth: {
				label: "ffmpegMaxWidth",
				numeric: true,
				unit: "pxUnit",
				min: 320,
				max: 1920,
				step: 40
			},
			ffmpegBitrateKbps: {
				label: "ffmpegBitrateKbps",
				numeric: true,
				unit: "kbpsUnit",
				min: 500,
				max: 2e4,
				step: 250
			},
			ffmpegEncoder: {
				label: "ffmpegEncoder",
				options: [
					"auto",
					"software",
					"h264_mf",
					"h264_nvenc",
					"h264_qsv",
					"h264_amf",
					"h264_videotoolbox",
					"h264_vaapi"
				]
			},
			ffmpegPath: {
				label: "ffmpegPath",
				placeholder: "ffmpeg"
			},
			githubMirror: {
				label: "githubMirror",
				hint: "githubMirrorHint",
				placeholder: "https://gh-proxy.com/github.com"
			},
			viewportWidth: {
				label: "viewportWidth",
				hint: "viewportWidthHint",
				numeric: true,
				unit: "pxUnit",
				min: 0,
				max: 3840,
				step: 10
			},
			viewportHeight: {
				label: "viewportHeight",
				hint: "viewportHeightHint",
				numeric: true,
				unit: "pxUnit",
				min: 0,
				max: 2160,
				step: 10
			},
			deviceScaleFactor: {
				label: "deviceScaleFactor",
				hint: "deviceScaleFactorHint",
				numeric: true,
				min: 0,
				max: 4,
				step: .25
			},
			trajectory: {
				label: "trajectory",
				hint: "trajectoryHint",
				bool: true,
				options: boolOptions("offLabel", "onLabel")
			},
			recordText: {
				label: "recordText",
				hint: "recordTextHint",
				bool: true,
				options: boolOptions("offLabel", "onLabel")
			}
		};
		function settingsFieldElement(key, state, controller, busy, ffmpegStatus, t) {
			var spec = SETTINGS_FIELDS[key];
			if (!spec) return null;
			var props = {
				key: "ego-field-" + key,
				id: "plugin-config-ego-browser-" + key.toLowerCase(),
				label: t(spec.label),
				hint: spec.hint ? t(spec.hint) : void 0,
				disabled: busy
			};
			if (spec.numeric) {
				props.value = state.draft[key];
				props.numeric = true;
				props.narrow = true;
				if (spec.unit) props.unit = t(spec.unit);
				props.min = spec.min;
				props.max = spec.max;
				props.step = spec.step;
				props.onEdit = function(v) {
					controller.edit(key, v);
				};
				return h(SettingsField, props);
			}
			if (spec.options) {
				var raw = typeof spec.options === "function" ? spec.options(ffmpegStatus) : spec.options;
				props.value = state.draft[key] == null ? "" : String(state.draft[key]);
				props.options = raw.map(function(option) {
					if (typeof option === "string") return {
						value: option,
						label: option
					};
					return {
						value: option.value,
						label: option.labelKey ? t(option.labelKey) : option.label,
						disabled: !!option.disabled
					};
				});
				props.onEdit = function(v) {
					controller.edit(key, spec.bool ? v === "true" : v);
				};
				return h(SettingsField, props);
			}
			props.value = state.draft[key] == null ? "" : String(state.draft[key]);
			if (spec.placeholder) props.placeholder = spec.placeholder;
			props.onEdit = function(v) {
				controller.edit(key, v);
			};
			return h(SettingsField, props);
		}
		function EgoSettingsDrawer(props) {
			var t = props.t;
			var panelRef = React.useRef(null);
			React.useEffect(function() {
				if (panelRef.current && typeof panelRef.current.focus === "function") try {
					panelRef.current.focus({ preventScroll: true });
				} catch (err) {
					panelRef.current.focus();
				}
			}, []);
			return h("div", {
				className: "dsh-ego-drawer",
				role: "presentation"
			}, h("div", {
				className: "dsh-ego-drawer__mask",
				onClick: props.onClose,
				"aria-hidden": "true"
			}), h("aside", {
				ref: panelRef,
				className: "dsh-ego-drawer__panel",
				role: "dialog",
				"aria-modal": "true",
				"aria-label": props.title,
				tabIndex: -1,
				onKeyDown: function(e) {
					if (e.key === "Escape") {
						e.stopPropagation();
						props.onClose();
					}
				}
			}, h("div", { className: "dsh-ego-drawer__head" }, h("div", { className: "dsh-ego-drawer__heading" }, h("div", { className: "dsh-ego-drawer__title" }, props.title), props.desc ? h("div", { className: "dsh-ego-drawer__desc" }, props.desc) : null), h("button", {
				type: "button",
				className: "dsh-ego-drawer__close",
				"aria-label": t("drawerClose"),
				title: t("drawerClose"),
				onClick: props.onClose
			}, "×")), h("div", { className: "dsh-ego-drawer__body" }, props.children), h("div", { className: "dsh-ego-drawer__foot" }, props.footer)));
		}
		function EgoBrowserForm(props) {
			var t = props.t;
			var controller = props.controller;
			var useSnapshot = props.useSnapshot;
			var state = useSnapshot(function(s) {
				return s;
			});
			if (state.status === "idle") controller.load();
			var groupState = React.useState(null);
			var openGroupId = groupState[0];
			var setOpenGroupId = groupState[1];
			var applyState = state.applyState || { kind: "idle" };
			var saving = applyState.kind === "saving";
			var saved = applyState.kind === "saved";
			var errorText = applyState.kind === "error" ? applyState.message : void 0;
			var body = null;
			if (!state.available) body = h("div", { className: "dsh-ego-card__body" }, h("p", {
				className: "dsh-ego-card__notice",
				role: "status"
			}, t("namespaceUnavailable")), h("div", { className: "dsh-ego-card__footer" }, h("button", {
				type: "button",
				className: "dsh-ego-card__btn",
				onClick: function() {
					controller.load();
				}
			}, t("retry"))));
			else {
				var busy = !state.writable || saving;
				var ffmpegStatus = state.ffmpegStatus || {
					state: "checking",
					canDownload: false,
					canSelectFfmpeg: false
				};
				var ffmpegBusy = isFfmpegBusy(ffmpegStatus.state);
				var ffmpegLabelKey = ffmpegStatus.state === "ready" ? "ffmpegReady" : ffmpegStatus.state === "checking" ? "ffmpegChecking" : ffmpegStatus.state === "downloading" ? "ffmpegDownloading" : ffmpegStatus.state === "verifying" ? "ffmpegVerifying" : ffmpegStatus.state === "extracting" ? "ffmpegExtracting" : ffmpegStatus.state === "probing" ? "ffmpegProbing" : ffmpegStatus.state === "unsupported" ? "ffmpegUnsupported" : ffmpegStatus.state === "failed" ? "ffmpegFailed" : "ffmpegMissing";
				var progress = ffmpegStatus.progress;
				var progressText = progress ? formatBytes(progress.receivedBytes || 0) + (progress.totalBytes ? " / " + formatBytes(progress.totalBytes) : "") + (progress.percent !== null && progress.percent !== void 0 ? " (" + progress.percent + "%)" : "") : "";
				var saveDisabled = !state.dirty || saving || !state.writable;
				var discardDisabled = !state.dirty || saving;
				var changedKeys = state.changedKeys || [];
				var statusNode = function() {
					if (errorText !== void 0) return h("p", {
						className: "dsh-ego-card__failed",
						role: "status"
					}, errorText);
					if (saved) return h("p", {
						className: "dsh-ego-card__saved",
						role: "status"
					}, t("savedHint"));
					return null;
				};
				var actionNodes = function() {
					return [h("button", {
						key: "discard",
						type: "button",
						className: "dsh-ego-card__btn",
						disabled: discardDisabled,
						onClick: function() {
							controller.discard();
						}
					}, t("discard")), h("button", {
						key: "save",
						type: "button",
						className: "dsh-ego-card__btn dsh-ego-card__btn--primary",
						disabled: saveDisabled,
						onClick: function() {
							controller.save();
						}
					}, saving ? t("saving") : t("save"))];
				};
				var ffmpegBlock = h("div", { className: "dsh-ego-card__ffmpeg" }, h("div", { className: "dsh-ego-card__ffmpeg-title" }, t("ffmpegTitle")), h("div", {
					className: "dsh-ego-card__ffmpeg-status",
					role: "status"
				}, t(ffmpegLabelKey) + (ffmpegStatus.reason ? ": " + ffmpegStatus.reason : "") + (progressText ? " " + progressText : "")), progress && progress.percent !== null && progress.percent !== void 0 ? h("div", { className: "dsh-ego-card__progress" }, h("div", {
					className: "dsh-ego-card__progress-bar",
					style: { width: progress.percent + "%" }
				})) : null, ffmpegStatus.path ? h("div", { className: "dsh-ego-card__ffmpeg-status" }, t("ffmpegSource") + ": " + (ffmpegStatus.source || "-") + " · " + ffmpegStatus.path) : null, ffmpegStatus.version ? h("div", { className: "dsh-ego-card__ffmpeg-status" }, t("ffmpegVersion") + ": " + ffmpegStatus.version) : null, h("div", { className: "dsh-ego-card__ffmpeg-actions" }, h("button", {
					type: "button",
					className: "dsh-ego-card__btn",
					disabled: ffmpegBusy,
					onClick: function() {
						controller.checkFfmpeg();
					}
				}, t("ffmpegRecheck")), ffmpegStatus.canDownload ? h("button", {
					type: "button",
					className: "dsh-ego-card__btn dsh-ego-card__btn--primary",
					disabled: ffmpegBusy,
					onClick: function() {
						controller.installFfmpeg();
					}
				}, ffmpegStatus.source === "managed" ? t("ffmpegReinstall") : t("ffmpegInstall")) : null));
				var renderDrawerContent = function(group) {
					var nodes = [];
					for (var si = 0; si < group.sections.length; si++) {
						var section = group.sections[si];
						if (section.title) nodes.push(h("div", {
							key: "section-" + si,
							className: "dsh-ego-drawer__section-title"
						}, t(section.title)));
						if (section.keys) for (var ki = 0; ki < section.keys.length; ki++) nodes.push(settingsFieldElement(section.keys[ki], state, controller, busy, ffmpegStatus, t));
						if (section.extra === "ffmpeg") nodes.push(h(React.Fragment, { key: "ffmpeg-install" }, ffmpegBlock));
						if (section.extra === "loginImport") nodes.push(h(React.Fragment, { key: "login-import" }, h(LoginImportBlock, { t })));
					}
					return nodes;
				};
				var cards = SETTINGS_GROUPS.map(function(group) {
					var keys = settingsGroupKeys(group);
					var changed = 0;
					for (var i = 0; i < keys.length; i++) if (changedKeys.indexOf(keys[i]) !== -1) changed++;
					return h("button", {
						key: group.id,
						type: "button",
						className: "dsh-ego-cat" + (changed > 0 ? " dsh-ego-cat--dirty" : ""),
						"aria-haspopup": "dialog",
						onClick: function() {
							setOpenGroupId(group.id);
						}
					}, h("span", { className: "dsh-ego-cat__top" }, h("span", { className: "dsh-ego-cat__title" }, t(group.title)), changed > 0 ? h("span", { className: "dsh-ego-cat__badge" }, t("changedCount").replace("{n}", String(changed))) : null), h("span", { className: "dsh-ego-cat__desc" }, t(group.desc)), h("span", {
						className: "dsh-ego-cat__chev",
						"aria-hidden": "true"
					}, "›"));
				});
				var openGroup = null;
				for (var gi = 0; gi < SETTINGS_GROUPS.length; gi++) if (SETTINGS_GROUPS[gi].id === openGroupId) openGroup = SETTINGS_GROUPS[gi];
				body = h("div", { className: "dsh-ego-card__body" }, !state.writable ? h("p", {
					className: "dsh-ego-card__notice",
					role: "status"
				}, t("readOnly")) : null, h("p", { className: "dsh-ego-card__notice" }, t("groupsHint")), h("div", { className: "dsh-ego-cat-grid" }, cards), h("div", { className: "dsh-ego-card__footer" }, statusNode(), actionNodes()));
				if (openGroup) body = h(React.Fragment, null, body, h(EgoSettingsDrawer, {
					t,
					title: t(openGroup.title),
					desc: t(openGroup.desc),
					onClose: function() {
						setOpenGroupId(null);
					},
					footer: [statusNode(), actionNodes()]
				}, renderDrawerContent(openGroup)));
			}
			return body;
		}
		/**
		* 设置分区卡片（DSH <= 0.1.6 的 `settings.plugin.item` 视图）：
		* 折叠头 + 表单体。0.1.7 起该 slot 退役，此组件仅在宿主仍在声明它时注册。
		*/
		function EgoBrowserCard(props) {
			var t = props.t;
			var controller = props.controller;
			var useSnapshot = props.useSnapshot;
			var state = useSnapshot(function(s) {
				return s;
			});
			if (state.status === "idle") controller.load();
			var degraded = state.status === "ready" && !state.available;
			var open = state._open || degraded;
			var header = h("button", {
				type: "button",
				className: "dsh-ego-card__header",
				"aria-expanded": open,
				"aria-label": t(open ? "collapse" : "expand") + ": " + t("title"),
				onClick: function() {
					if (!degraded) controller.toggle();
				}
			}, h("span", { className: "dsh-ego-card__head-text" }, h("span", { className: "dsh-ego-card__name" }, t("title")), h("span", { className: "dsh-ego-card__desc" }, t("intro"))), state.dirty ? h("span", { className: "dsh-ego-card__pending" }, t("unsaved")) : null, h("span", {
				className: "dsh-ego-card__chevron" + (open ? " dsh-ego-card__chevron--open" : ""),
				dangerouslySetInnerHTML: { __html: CHEVRON_SVG }
			}));
			return h("li", { className: "dsh-ego-card" + (open ? " dsh-ego-card--open" : "") }, header, open ? h(EgoBrowserForm, {
				t,
				controller,
				useSnapshot
			}) : null);
		}
		/**
		* 设置页导航行上「ego-browser」栏的内联图标（`settings.section.icon`）：
		* 宿主按行 id 用 renderSlot 的 `only` 过滤选中本条目，返回同款浏览器
		* 图形；SVG 用 currentColor，自动跟随导航行的激活/未激活配色。
		* 老宿主不声明该槽时此组件永远不会被注册。
		*/
		function EgoBrowserSectionIcon() {
			return h("span", { dangerouslySetInnerHTML: { __html: ICON_AGENT_BROWSER } });
		}
		/**
		* 设置页「ego-browser」分区的正文（`settings.section`，issue #135）：
		* 直接渲染完整表单并保持展开 —— 用户点的是导航栏里的一栏，预期是
		* "看到并能改配置"，不该再点一次折叠头。
		*
		* 不复用 EgoBrowserCard：那张卡是 `settings.plugin.item` 的折叠态条目，
		* 外层是 `<li>`（放进设置页正文会是一个没有 `<ul>` 的列表项）。这里只
		* 复刻它的"idle 时触发 load"这一步，表单本体仍是同一个 EgoBrowserForm。
		*/
		function EgoBrowserSettingsSection(props) {
			if (typeof props.t !== "function" || !props.controller || typeof props.useSnapshot !== "function") return h("p", { className: "dsh-ego-card__desc" }, "dsh-ego-browser: settings are unavailable in this host — open 插件 › dsh-ego-browser › ego-browser to edit the config.");
			return h(EgoBrowserSettingsBody, props);
		}
		/** Body of the settings-page section; rendered only with a complete face. */
		function EgoBrowserSettingsBody(props) {
			var t = props.t;
			var controller = props.controller;
			var useSnapshot = props.useSnapshot;
			if (useSnapshot(function(s) {
				return s;
			}).status === "idle") controller.load();
			return h("div", { className: "dsh-ego-card dsh-ego-card--open" }, h("div", {
				className: "dsh-ego-card__header",
				role: "presentation"
			}, h("span", { className: "dsh-ego-card__head-text" }, h("span", { className: "dsh-ego-card__name" }, t("title")), h("span", { className: "dsh-ego-card__desc" }, t("intro")))), h(EgoBrowserForm, {
				t,
				controller,
				useSnapshot
			}));
		}
		/**
		* 插件页的配置视图（DSH 0.1.7+ 的 `plugins.row.config`）：
		* `summary` 是行详情缺包描述时的回退；`page` 渲染带保存控件的完整表单。
		* 标题、图标与面包屑由页面自绘，所以这里不再画折叠头。
		*/
		function EgoBrowserConfigView(props) {
			if (props.view === "summary") return props.t("intro");
			if (props.form) return h(EgoHostConfigForm, {
				t: props.t,
				form: props.form
			});
			return h(EgoBrowserForm, {
				t: props.t,
				controller: props.controller,
				useSnapshot: props.useSnapshot
			});
		}
		var HOST_FORM_HIDDEN = [
			"castFpsCap",
			"screencastQuality",
			"screencastMaxWidth",
			"backstopIntervalMs"
		];
		var HOST_FORM_PLACEHOLDER = {
			chromePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
			ffmpegPath: "ffmpeg",
			githubMirror: "https://gh-proxy.com/github.com",
			egoCliArgs: "--sdk-path /path/to/harness.js",
			chromeArgs: "--disable-features=Translate --window-size=1024,768"
		};
		/**
		* 由宿主 `ConfigPageForm` 驱动的配置表单（DSH 0.1.7+）。值取自
		* `form.state.value`（宿主已接受的那一份），保存时把改动过的字段拼成
		* `SettingsPathOpView[]` 交给 `form.mutate(ops, revision)` —— 这条路经
		* loader 的 volatile 提交，改完立即生效。自家的 `/ego/api/set` 网关在
		* 0.1.7 上只会"报告成功但值不变"，所以只在没有 `form` 时回退到它。
		*/
		function EgoHostConfigForm(props) {
			var t = props.t;
			var form = props.form;
			var snap = form.state;
			var useState = React.useState;
			var useEffect = React.useEffect;
			var _draft = useState(null), draft = _draft[0], setDraft = _draft[1];
			var _busy = useState(false), busy = _busy[0], setBusy = _busy[1];
			var _result = useState(null), result = _result[0], setResult = _result[1];
			var _base = useState(null), base = _base[0], setBase = _base[1];
			var _reload = useState(0), reload = _reload[0], setReload = _reload[1];
			useEffect(function() {
				var alive = true;
				fetchEgo("/ego/api/get", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: "{}"
				}).then(function(r) {
					return r.json();
				}).then(function(json) {
					if (!alive) return;
					var config = json && json.value && json.value.config;
					if (config) setBase(config);
				}).catch(function() {});
				return function() {
					alive = false;
				};
			}, [reload]);
			var hostValues = snap && snap.value || {};
			var values = Object.assign({}, base || {}, hostValues);
			var ready = !!(snap && (snap.status === "ready" || base !== null));
			var writable = !!(snap && snap.writable);
			var effective = draft === null ? values : draft;
			var keys = Object.keys(values).filter(function(k) {
				return HOST_FORM_HIDDEN.indexOf(k) === -1;
			});
			function edit(key, value) {
				var next = Object.assign({}, effective);
				next[key] = value;
				setResult(null);
				setDraft(next);
			}
			function changedOps() {
				var ops = [];
				for (var i = 0; i < keys.length; i++) {
					var k = keys[i];
					if (JSON.stringify(effective[k]) !== JSON.stringify(values[k])) ops.push({
						op: "set",
						path: [k],
						value: effective[k]
					});
				}
				return ops;
			}
			function save() {
				var ops = changedOps();
				if (ops.length === 0) {
					setDraft(null);
					return;
				}
				setBusy(true);
				setResult(null);
				Promise.resolve(form.mutate(ops, snap && snap.revision)).then(function(accepted) {
					setBusy(false);
					setDraft(null);
					setResult({ ok: accepted !== false });
					setReload(function(n) {
						return n + 1;
					});
				}).catch(function(err) {
					setBusy(false);
					setResult({
						ok: false,
						message: err instanceof Error ? err.message : String(err)
					});
				});
			}
			if (!ready) return h("div", { className: "dsh-ego-card__body" }, h("p", {
				className: "dsh-ego-card__notice",
				role: "status"
			}, snap && snap.status === "unavailable" ? t("namespaceUnavailable") : t("saving")));
			var fields = keys.map(function(key) {
				var value = effective[key];
				var label = t(key);
				var hint = t(key + "Hint");
				var fieldId = "plugin-config-ego-browser-" + key.toLowerCase();
				var fieldHint = hint === key + "Hint" ? void 0 : hint;
				if (typeof value === "boolean") return h(SettingsField, {
					id: fieldId,
					label,
					hint: fieldHint,
					value: value ? "true" : "false",
					options: [{
						value: "false",
						label: t("offLabel")
					}, {
						value: "true",
						label: t("onLabel")
					}],
					disabled: busy || !writable,
					onEdit: function(v) {
						edit(key, v === "true");
					}
				});
				if (typeof value === "number") return h(SettingsField, {
					id: fieldId,
					label,
					hint: fieldHint,
					value: String(value),
					numeric: true,
					narrow: true,
					disabled: busy || !writable,
					onEdit: function(v) {
						var n = Number(v);
						edit(key, Number.isFinite(n) ? n : value);
					}
				});
				return h(SettingsField, {
					id: fieldId,
					label,
					hint: fieldHint,
					value: String(value == null ? "" : value),
					placeholder: HOST_FORM_PLACEHOLDER[key],
					disabled: busy || !writable,
					onEdit: function(v) {
						edit(key, v);
					}
				});
			});
			var dirty = changedOps().length > 0;
			var status = null;
			if (busy) status = t("saving");
			else if (result && result.ok) status = t("savedHint");
			else if (result && result.ok === false) status = result.message || t("saveFailed");
			else if (!writable) status = t("readOnly");
			else if (dirty) status = t("unsaved");
			return h("div", { className: "dsh-ego-card__body" }, !writable ? h("p", {
				className: "dsh-ego-card__notice",
				role: "status"
			}, t("readOnly")) : null, h("div", { className: "dsh-ego-card__form" }, fields), h("div", { className: "dsh-ego-card__footer" }, status ? h("p", {
				className: "dsh-ego-card__hint",
				role: "status"
			}, status) : null, h("div", { className: "dsh-ego-card__actions" }, h("button", {
				type: "button",
				className: "dsh-ego-card__btn",
				disabled: busy || !dirty,
				onClick: function() {
					setDraft(null);
					setResult(null);
				}
			}, t("discard")), h("button", {
				type: "button",
				className: "dsh-ego-card__btn dsh-ego-card__btn--primary",
				disabled: busy || !dirty || !writable,
				onClick: save
			}, busy ? t("saving") : t("save")))));
		}
		function isFfmpegBusy(state) {
			return [
				"checking",
				"downloading",
				"verifying",
				"extracting",
				"probing"
			].includes(state);
		}
		function formatBytes(value) {
			if (!Number.isFinite(value) || value <= 0) return "0 B";
			if (value < 1048576) return (value / 1024).toFixed(1) + " KiB";
			return (value / 1048576).toFixed(1) + " MiB";
		}
		const SPACES_ROUTE = egoRoute("/api/ego/spaces");
		const EGO_CLOSE_ROUTE = egoRoute("/api/ego/close");
		const VIDEO_ROUTE = egoRoute("/api/ego/video");
		function createKeyboardProxy(send) {
			var input = document.createElement("textarea");
			input.className = "dsh-ego-keyboard-proxy";
			input.tabIndex = -1;
			input.setAttribute("autocomplete", "off");
			input.setAttribute("autocapitalize", "off");
			input.setAttribute("spellcheck", "false");
			input.style.cssText = "position:fixed;z-index:2147483647;width:1px;height:1px;opacity:.01;pointer-events:none;resize:none;padding:0;border:0;left:0;top:0;";
			document.body.appendChild(input);
			var composing = false;
			var armed = false;
			var activeTargetId = null;
			var pressed = /* @__PURE__ */ new Map();
			var lastCompositionText = "", lastCompositionAt = 0, lastPasteText = "", lastPasteAt = 0;
			var blurCount = 0, lastBlurAt = 0;
			var modifiers = function(e) {
				return (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
			};
			var keyId = function(e) {
				return e.code || e.key;
			};
			var keyPayload = function(e) {
				return {
					key: e.key,
					code: e.code || "",
					modifiers: modifiers(e),
					autoRepeat: !!e.repeat,
					windowsVirtualKeyCode: Number(e.keyCode || e.which || 0)
				};
			};
			var isDshInput = function(target) {
				if (!target || target === input) return false;
				var tag = target.tagName;
				if (tag === "INPUT" || tag === "TEXTAREA") return true;
				if (target.isContentEditable) return true;
				return false;
			};
			var releaseAllKeys = function() {
				for (const record of pressed.values()) send(record.targetId, "keyUp", Object.assign({}, record.payload, { autoRepeat: false }));
				pressed.clear();
			};
			input.addEventListener("compositionstart", function(e) {
				composing = true;
				e.stopPropagation();
			});
			input.addEventListener("compositionend", function(e) {
				composing = false;
				e.stopPropagation();
				if (e.data && activeTargetId) {
					lastCompositionText = e.data;
					lastCompositionAt = Date.now();
					send(activeTargetId, "insertText", { text: e.data });
				}
				window.setTimeout(function() {
					input.value = "";
				}, 0);
			});
			input.addEventListener("beforeinput", function(e) {
				e.stopPropagation();
				if (composing || /Composition/i.test(e.inputType || "")) return;
				if (e.data && e.data === lastCompositionText && Date.now() - lastCompositionAt < 100) {
					e.preventDefault();
					return;
				}
				if (e.data && e.data === lastPasteText && Date.now() - lastPasteAt < 100) {
					e.preventDefault();
					return;
				}
				if (e.data && activeTargetId) {
					e.preventDefault();
					send(activeTargetId, "insertText", { text: e.data });
					input.value = "";
				}
			});
			input.addEventListener("paste", function(e) {
				var text = e.clipboardData && e.clipboardData.getData("text/plain");
				if (!text) return;
				e.preventDefault();
				e.stopPropagation();
				lastPasteText = text;
				lastPasteAt = Date.now();
				if (activeTargetId) send(activeTargetId, "insertText", { text });
				input.value = "";
			});
			input.addEventListener("keydown", function(e) {
				e.stopPropagation();
				if (composing || e.key === "Process" || e.key === "Dead") return;
				if (e.getModifierState && e.getModifierState("AltGraph") && e.key.length === 1) return;
				var isShortcut = e.ctrlKey || e.metaKey || e.altKey;
				var isControl = e.key.length > 1;
				if (!isShortcut && !isControl) return;
				if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "v") return;
				if (!activeTargetId) return;
				e.preventDefault();
				var payload = keyPayload(e);
				pressed.set(keyId(e), {
					targetId: activeTargetId,
					payload
				});
				send(activeTargetId, "keyDown", payload);
			});
			input.addEventListener("keyup", function(e) {
				e.stopPropagation();
				var id = keyId(e);
				var record = pressed.get(id);
				if (!record) return;
				e.preventDefault();
				pressed.delete(id);
				send(record.targetId, "keyUp", keyPayload(e));
			});
			input.addEventListener("blur", function() {
				if (!armed || !activeTargetId) return;
				var now = Date.now();
				if (now - lastBlurAt < 1e3) {
					blurCount++;
					if (blurCount > 3) return;
				} else blurCount = 0;
				lastBlurAt = now;
				window.setTimeout(function() {
					if (armed && activeTargetId) try {
						input.focus({ preventScroll: true });
					} catch (err) {
						input.focus();
					}
				}, 0);
			});
			var onDocKeyDown = function(e) {
				if (!armed || !activeTargetId) return;
				if (e.target === input) return;
				if (composing || e.key === "Process" || e.key === "Dead") return;
				if (e.getModifierState && e.getModifierState("AltGraph") && e.key.length === 1) return;
				if (isDshInput(e.target) && document.activeElement === e.target) return;
				var isShortcut = e.ctrlKey || e.metaKey || e.altKey;
				var isControl = e.key.length > 1;
				if (!isShortcut && !isControl) {
					e.preventDefault();
					e.stopPropagation();
					send(activeTargetId, "insertText", { text: e.key });
					return;
				}
				if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "v") return;
				e.preventDefault();
				e.stopPropagation();
				var payload = keyPayload(e);
				pressed.set(keyId(e), {
					targetId: activeTargetId,
					payload
				});
				send(activeTargetId, "keyDown", payload);
			};
			var onDocKeyUp = function(e) {
				if (!armed || !activeTargetId) return;
				if (e.target === input) return;
				var id = keyId(e);
				var record = pressed.get(id);
				if (!record) return;
				e.preventDefault();
				e.stopPropagation();
				pressed.delete(id);
				send(record.targetId, "keyUp", keyPayload(e));
			};
			var onDocPointerDown = function(e) {
				if (armed && isDshInput(e.target) && e.target !== input) {
					armed = false;
					releaseAllKeys();
				}
			};
			document.addEventListener("keydown", onDocKeyDown, true);
			document.addEventListener("keyup", onDocKeyUp, true);
			document.addEventListener("pointerdown", onDocPointerDown, true);
			return {
				focusAt: function(e, targetId) {
					if (activeTargetId && targetId !== activeTargetId) releaseAllKeys();
					activeTargetId = targetId;
					armed = true;
					blurCount = 0;
					input.style.left = Math.max(0, e.clientX) + "px";
					input.style.top = Math.max(0, e.clientY) + "px";
					try {
						input.focus({ preventScroll: true });
					} catch (err) {
						input.focus();
					}
				},
				dispose: function() {
					armed = false;
					document.removeEventListener("keydown", onDocKeyDown, true);
					document.removeEventListener("keyup", onDocKeyUp, true);
					document.removeEventListener("pointerdown", onDocPointerDown, true);
					releaseAllKeys();
					input.remove();
				}
			};
		}
		function createMsePlayer(video, generation, mime, onFailure) {
			if (!window.MediaSource || !window.MediaSource.isTypeSupported(mime)) {
				onFailure("当前浏览器不支持此 H.264 流");
				return function() {};
			}
			var mediaSource = new MediaSource();
			var objectUrl = URL.createObjectURL(mediaSource);
			var abort = new AbortController();
			var sourceBuffer = null, queue = [], queuedBytes = 0, disposed = false, reader = null, reading = false;
			var MAX_QUEUED_VIDEO_BYTES = 4194304;
			video.src = objectUrl;
			video.muted = true;
			video.autoplay = true;
			video.playsInline = true;
			function appendNext() {
				if (disposed || !sourceBuffer || sourceBuffer.updating || queue.length === 0) return;
				var chunk = queue.shift();
				queuedBytes -= chunk.byteLength;
				try {
					sourceBuffer.appendBuffer(chunk);
				} catch (error) {
					onFailure(error.message);
				}
			}
			function pump() {
				if (disposed || reading || !reader || queuedBytes >= MAX_QUEUED_VIDEO_BYTES) return;
				reading = true;
				reader.read().then(function(part) {
					reading = false;
					if (disposed) return;
					if (part.done) {
						onFailure("视频流已断开");
						return;
					}
					queue.push(part.value);
					queuedBytes += part.value.byteLength;
					appendNext();
					pump();
				}).catch(function(error) {
					reading = false;
					if (!disposed && error.name !== "AbortError") onFailure(error.message);
				});
			}
			mediaSource.addEventListener("sourceopen", function() {
				if (disposed) return;
				try {
					sourceBuffer = mediaSource.addSourceBuffer(mime);
				} catch (error) {
					onFailure(error.message);
					return;
				}
				sourceBuffer.mode = "segments";
				sourceBuffer.addEventListener("updateend", function() {
					if (video.buffered.length) {
						var end = video.buffered.end(video.buffered.length - 1);
						if (end - video.currentTime > .8) video.currentTime = Math.max(0, end - .15);
						if (!sourceBuffer.updating && video.buffered.start(0) < end - 3) try {
							sourceBuffer.remove(video.buffered.start(0), end - 2);
						} catch (e) {}
					}
					appendNext();
					pump();
				});
				fetch(VIDEO_ROUTE + "?generation=" + encodeURIComponent(generation), { signal: abort.signal }).then(function(res) {
					if (!res.ok || !res.body) throw new Error("视频流连接失败 (" + res.status + ")");
					reader = res.body.getReader();
					pump();
				}).catch(function(error) {
					if (!disposed && error.name !== "AbortError") onFailure(error.message);
				});
			});
			return function() {
				disposed = true;
				abort.abort();
				queue = [];
				queuedBytes = 0;
				try {
					video.pause();
					video.removeAttribute("src");
					video.load();
				} catch (e) {}
				try {
					URL.revokeObjectURL(objectUrl);
				} catch (e) {}
			};
		}
		const ACTIVE_WINDOW_MS = 3e3;
		const ICON_AGENT_BROWSER = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="1.2" y="2.4" width="13.6" height="11.2" rx="2.4" stroke="currentColor" stroke-width="1.2"/><path d="M1.4 5.9h13.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><circle cx="3.7" cy="4.15" r="0.6" fill="currentColor"/><circle cx="5.5" cy="4.15" r="0.6" fill="currentColor"/><path d="M8.2 7.0L12.6 10.6L10.6 10.9L11.7 13.2L10.6 13.8L9.5 11.5L8.0 13.1Z" fill="currentColor"/></svg>`;
		const ICON_REFRESH = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4.5V9h-4.5"/></svg>`;
		const ICON_CLOCK = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 2"/></svg>`;
		const ICON_OPEN_EXTERNAL = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/></svg>`;
		const ICON_POPOUT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="14" height="12" rx="2.2"/><path d="M9 21h12V9"/><path d="M9 15l6-6"/></svg>`;
		const ICON_LOCK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="10" rx="2.2"/><path d="M8 10V8a4 4 0 0 1 8 0v2"/></svg>`;
		const ICON_ASPECT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.2"/><path d="M3 10h18"/><path d="M8 5v5"/></svg>`;
		const ICON_LINK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2"/></svg>`;
		const ICON_MAXIMIZE = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H3v5"/><path d="M16 3h5v5"/><path d="M8 21H3v-5"/><path d="M16 21h5v-5"/></svg>`;
		const ICON_DOCK_EXPAND = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6"/><path d="M10 20H4v-6"/><path d="M20 4l-7 7"/><path d="M4 20l7-7"/></svg>`;
		const ICON_DOCK_RESTORE = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10h-6V4"/><path d="M4 14h6v6"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>`;
		const ICON_SPACES = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>`;
		const ICON_PLUS = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`;
		const ICON_CHEVRON_LEFT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`;
		const ICON_KEY = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="3.2"/><path d="M10.3 12.7L20 3"/><path d="M17 6l2 2"/><path d="M14.5 8.5l2 2"/></svg>`;
		const ICON_MORE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>`;
		const ICON_CLOSE = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>`;
		const ICON_CHEVRON_RIGHT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>`;
		const ICON_CHEVRON_DOWN = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l7 7 7-7"/></svg>`;
		const ICON_FIT = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3.5h14"/><path d="M5 20.5h14"/><path d="M12 7.5v9"/><path d="M9 10l3-3 3 3"/><path d="M9 14l3 3 3-3"/></svg>`;
		const ICON_POWER = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v8"/><path d="M7 6.7a7.6 7.6 0 1 0 10 0"/></svg>`;
		function svgIcon(svg) {
			return React.createElement("span", {
				className: "dsh-ego-side-btnico",
				dangerouslySetInnerHTML: { __html: svg }
			});
		}
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(SETTINGS_NS, {
				zh,
				en
			}), "ego-browser: settings dictionaries");
			ctx.effect(() => {
				if (typeof document === "undefined") return;
				if (document.getElementById(SETTINGS_CARD_STYLE_ID) !== null) return;
				var tag = document.createElement("style");
				tag.id = SETTINGS_CARD_STYLE_ID;
				tag.dataset.plugin = "ego-browser";
				tag.textContent = SETTINGS_CARD_CSS;
				document.head.appendChild(tag);
				return function() {
					tag.remove();
				};
			}, "ego-browser: settings card css");
			var controller = new EgoBrowserSettingsController();
			var useSnapshot = bindSnapshotSelector(controller.store);
			ctx.effect(() => {
				var pending = false;
				var refresh = function() {
					if (pending) return;
					pending = true;
					queueMicrotask(function() {
						pending = false;
						if (controller.loaded) controller.load();
					});
				};
				var dispose = ctx.on("connection/reset", refresh);
				return function() {
					dispose();
				};
			}, "ego-browser: settings invalidation");
			var configFace = {
				controller,
				useSnapshot
			};
			var tSettings = typeof ctx.locale.bind === "function" ? ctx.locale.bind(SETTINGS_NS) : function(key) {
				return String(key);
			};
			ctx.slots.inject("plugins.row.config", function* () {
				var bundles = ["@dsh-external/ego-browser", "dsh-ego-browser"];
				for (var bi = 0; bi < bundles.length; bi++) yield ctx.slots.register({
					name: "plugins.row.config",
					key: bundles[bi] + "#ego-browser",
					locale: SETTINGS_NS,
					inject: function() {
						return configFace;
					}
				}, EgoBrowserConfigView);
			});
			ctx.slots.inject("settings.plugin.item", function* () {
				yield ctx.slots.register({
					name: "settings.plugin.item",
					key: SETTINGS_NS,
					order: 60,
					locale: SETTINGS_NS,
					inject: function() {
						return configFace;
					}
				}, EgoBrowserCard);
			});
			ctx.slots.inject("settings.section", function() {
				return ctx.slots.register({
					name: "settings.section",
					id: "ego-browser",
					order: 40,
					label: function() {
						return tSettings("sectionNav");
					},
					locale: SETTINGS_NS,
					inject: function() {
						return configFace;
					}
				}, EgoBrowserSettingsSection);
			});
			ctx.slots.inject("settings.section.icon", function() {
				return ctx.slots.register({
					name: "settings.section.icon",
					id: "ego-browser",
					order: 0
				}, EgoBrowserSectionIcon);
			});
			var getOptionalService = function(name) {
				try {
					return typeof ctx.get === "function" ? ctx.get(name) : void 0;
				} catch (e) {
					return;
				}
			};
			egoConnection = getOptionalService("connection") || null;
			refreshHostStatus(true);
			ctx.effect(function() {
				var off = ctx.on("connection/reset", function() {
					refreshHostStatus(true);
				});
				return function() {
					off();
				};
			}, "ego-browser: host status invalidation");
			ctx.effect(function() {
				if (typeof window === "undefined") return;
				var onFocus = function() {
					refreshHostStatus(true);
				};
				window.addEventListener("focus", onFocus);
				return function() {
					window.removeEventListener("focus", onFocus);
				};
			}, "ego-browser: host status focus refresh");
			var betterSidebarService = getOptionalService("betterSidebar");
			var disposeActive = null;
			var activatePanel = function(effectCtx, kind, factory) {
				if (disposeActive) {
					var old = disposeActive;
					disposeActive = null;
					try {
						old();
					} catch (e) {}
				}
				disposeActive = effectCtx.effect(function() {
					return factory();
				}, "ego-browser watch panel (" + kind + ")");
			};
			if (betterSidebarService !== void 0) activatePanel(ctx, "betterSidebar", function() {
				return mountSidebarTab(ctx, betterSidebarService);
			});
			else if (typeof ctx.inject === "function") ctx.inject(["betterSidebar"], function(sidebarCtx) {
				var svc;
				try {
					svc = typeof sidebarCtx.get === "function" ? sidebarCtx.get("betterSidebar") : sidebarCtx.betterSidebar;
				} catch (e) {
					svc = void 0;
				}
				if (!svc) return;
				activatePanel(sidebarCtx, "betterSidebar", function() {
					return mountSidebarTab(sidebarCtx, svc);
				});
			});
			if (typeof ctx.inject === "function") ctx.inject(["sidebarRight", "sidebarRightTabs"], function(nativeCtx) {
				var sidebar = typeof nativeCtx.get === "function" ? nativeCtx.get("sidebarRight") : void 0;
				var tabs = typeof nativeCtx.get === "function" ? nativeCtx.get("sidebarRightTabs") : void 0;
				if (!sidebar || !tabs) return;
				activatePanel(nativeCtx, "native", function() {
					return mountNativeSidebarTab(nativeCtx, sidebar, tabs);
				});
			});
		}
		var INPUT_ROUTE = egoRoute("/api/ego/input");
		var FLUSH_ROUTE = egoRoute("/api/ego/flush");
		var FRAME_FOLLOW_MIN_MS = 350;
		var THUMB_ROUTE = "/api/ego/thumb";
		var THUMB_WIDTH = 400;
		var THUMB_WIDTH_STACK = 640;
		var THUMB_CONCURRENCY = 2;
		var THUMB_TIMEOUT_MS = 12e3;
		var THUMB_RETRY_MS = 2e4;
		var THUMB_MAX = 24;
		var GRID_FRAME_MIN_MS = 1e3;
		var VIEWPORT_ROUTE = "/api/ego/viewport";
		var RELEASE_ROUTE = "/api/ego/release";
		var FIT_DEBOUNCE_MS = 220;
		var FIT_HOLD_MS = 2500;
		var SELECT_GRACE_MS = 3e3;
		var TAB_CSS = `
.dsh-ego-side-root {
  display: flex; flex-direction: column; height: 100%; min-height: 0;
  overflow: hidden; color: inherit; background: transparent;
  position: relative;
  /* DSH host theme tokens (--dsw-alias-*) with static fallbacks, so the panel
     follows the app light/dark theme exactly like the settings card does.
     The dark media query only flips the fallbacks (hosts without the theme
     layer, e.g. TUI webviews); when the host theme is present the aliases
     switch by themselves via body[data-ds-dark-theme]. */
  --ego-surface: var(--dsw-alias-bg-layer-1, #ffffff);
  --ego-toolbar: var(--dsw-alias-bg-module-platform, #f9fafb);
  --ego-text: var(--dsw-alias-label-primary, #0f1115);
  --ego-text-2: var(--dsw-alias-label-secondary, #60656d);
  --ego-accent: var(--dsw-alias-state-business-primary, #4176e6);
  --ego-on-accent: var(--dsw-alias-label-primary-foreground, #ffffff);
  --ego-hover: var(--dsw-alias-interactive-bg-hover, rgba(38,49,72,.06));
  --ego-border: var(--dsw-alias-border-l3, rgba(0,0,0,.12));
  --ego-border-soft: var(--dsw-alias-border-l2, rgba(0,0,0,.10));
  --ego-success: var(--dsw-alias-state-success-primary, #22c55e);
  --ego-warn: var(--dsw-alias-state-warn-primary, #f59e0b);
  --ego-warn-label: var(--dsw-alias-state-warn-label, #dd8629);
  --ego-warn-bg: var(--dsw-alias-state-warn-tertiary, #fef5e7);
  --ego-danger: var(--dsw-alias-state-error-primary, #ec1313);
  --ego-danger-bg: var(--dsw-alias-interactive-bg-hover-danger, rgba(236,19,19,.05));
  --ego-business-bg: var(--dsw-alias-state-business-tertiary, #e4edfd);
  --ego-mask: var(--dsw-alias-bg-mask-3, rgba(0,0,0,.52));
  --ego-on-mask: var(--dsw-static-neutral-bluish-00, #fff);
  --ego-stage-bg: var(--ego-toolbar);
  --ego-accent-tint: rgba(65,118,230,.10);
  --ego-success-glow: rgba(34,197,94,.50);
  --ego-success-glow-soft: rgba(34,197,94,.15);
  --ego-success-glow-strong: rgba(34,197,94,.90);
  --ego-accent-glow: rgba(65,118,230,.50);
  --ego-warm-tint: rgba(245,158,11,.10);
  --ego-warm-strong: rgba(245,158,11,.45);
  --ego-handle-hint: rgba(128,128,128,.26);
  --ego-stage-shadow: 0 1px 2px rgba(15,17,21,.05), 0 4px 14px rgba(15,17,21,.07);
  --ego-pop-shadow: 0 4px 16px rgba(15,17,21,.10), 0 8px 32px rgba(15,17,21,.08);
  --ego-radius-s: 5px; --ego-radius-m: 7px; --ego-radius-l: 10px;
  --ego-ease: cubic-bezier(.2, .8, .2, 1);
  --ego-card-shadow: 0 1px 2px rgba(15,17,21,.07);
  --ego-card-shadow-hover: 0 3px 9px rgba(15,17,21,.10);
  --ego-fs-micro: 10px; --ego-fs-meta: 11px; --ego-fs-body: 12px; --ego-fs-title: 13px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
}
@supports (color: color-mix(in srgb, red 10%, white)) {
  .dsh-ego-side-root {
    --ego-stage-bg: color-mix(in srgb, var(--ego-text) 4%, var(--ego-surface));
    --ego-accent-tint: color-mix(in srgb, var(--ego-accent) 10%, transparent);
    --ego-success-glow: color-mix(in srgb, var(--ego-success) 50%, transparent);
    --ego-success-glow-soft: color-mix(in srgb, var(--ego-success) 15%, transparent);
    --ego-success-glow-strong: color-mix(in srgb, var(--ego-success) 90%, transparent);
    --ego-accent-glow: color-mix(in srgb, var(--ego-accent) 50%, transparent);
    --ego-warm-tint: color-mix(in srgb, var(--ego-warn) 12%, transparent);
    --ego-warm-strong: color-mix(in srgb, var(--ego-warn) 45%, transparent);
    --ego-handle-hint: color-mix(in srgb, var(--ego-text-2) 26%, transparent);
  }
}
@media (prefers-color-scheme: dark) {
  .dsh-ego-side-root {
    --ego-surface: var(--dsw-alias-bg-layer-1, #232324);
    --ego-toolbar: var(--dsw-alias-bg-module-platform, #353438);
    --ego-text: var(--dsw-alias-label-primary, #f9fafb);
    --ego-text-2: var(--dsw-alias-label-tertiary, #adb2b8);
    --ego-accent: var(--dsw-alias-state-business-primary, #679efe);
    --ego-on-accent: var(--dsw-alias-label-primary-foreground, #0f1115);
    --ego-hover: var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,.08));
    --ego-border: var(--dsw-alias-border-l3, rgba(255,255,255,.16));
    --ego-border-soft: var(--dsw-alias-border-l2, rgba(255,255,255,.12));
    --ego-warn-bg: var(--dsw-alias-state-warn-tertiary, #27241f);
    --ego-danger: var(--dsw-alias-state-error-primary, #f25a5a);
    --ego-danger-bg: var(--dsw-alias-interactive-bg-hover-danger, rgba(242,90,90,.15));
    --ego-business-bg: var(--dsw-alias-state-business-tertiary, #34415b);
    --ego-accent-tint: rgba(103,158,254,.14);
    --ego-stage-shadow: 0 1px 2px rgba(0,0,0,.45), 0 6px 18px rgba(0,0,0,.35);
    --ego-pop-shadow: 0 4px 16px rgba(0,0,0,.45), 0 10px 36px rgba(0,0,0,.40);
    --ego-card-shadow: 0 1px 2px rgba(0,0,0,.25);
    --ego-card-shadow-hover: 0 3px 9px rgba(0,0,0,.35);
  }
}
.dsh-ego-side-root * { box-sizing: border-box; }

/* ---- header: title + page count + menu ---- */
.dsh-ego-side-head {
  display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 8px 0 12px;
  flex-shrink: 0; color: var(--ego-text);
}
.dsh-ego-side-title {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px;
  font-size: var(--ego-fs-title); font-weight: 600; letter-spacing: .1px;
  white-space: nowrap; color: var(--ego-text);
}
.dsh-ego-side-title svg { width: 16px; height: 16px; flex-shrink: 0; color: var(--ego-text-2); }
.dsh-ego-side-title-txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dsh-ego-side-iconbtn {
  background: transparent; border: none; cursor: pointer;
  width: 28px; height: 28px; border-radius: var(--ego-radius-s); padding: 0; flex: none;
  display: flex; align-items: center; justify-content: center;
  color: var(--ego-text-2);
  transition: background .15s ease, color .15s ease, transform .1s ease;
}
.dsh-ego-side-iconbtn:hover { background: var(--ego-hover); color: var(--ego-text); }
.dsh-ego-side-iconbtn:active { transform: scale(.94); }
.dsh-ego-side-iconbtn.on { background: var(--ego-accent-tint); color: var(--ego-accent); }
.dsh-ego-side-iconbtn:focus-visible, .dsh-ego-side-tabsbtn:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }
.dsh-ego-side-tabsbtn {
  flex: none; display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 8px;
  border: 0; border-radius: var(--ego-radius-m); background: var(--ego-hover); color: var(--ego-text);
  font: inherit; font-size: var(--ego-fs-body); font-weight: 600; font-variant-numeric: tabular-nums;
  cursor: pointer; transition: background .15s ease, color .15s ease, transform .1s ease;
}
.dsh-ego-side-tabsbtn:hover { background: var(--ego-accent-tint); color: var(--ego-accent); }
.dsh-ego-side-tabsbtn:active { transform: scale(.96); }
.dsh-ego-side-tabsbtn.on { background: var(--ego-accent-tint); color: var(--ego-accent); }

/* ---- guide strips (captcha) ---- */
.dsh-ego-side-login, .dsh-ego-side-captcha {
  display: flex; align-items: center; gap: 8px; margin: 0 10px 8px; padding: 6px 10px;
  border-radius: var(--ego-radius-m); font-size: var(--ego-fs-meta); line-height: 1.4;
}
.dsh-ego-side-login {
  border: 1px solid var(--ego-warn); background: var(--ego-warn-bg);
}
.dsh-ego-side-captcha {
  flex-direction: column; align-items: stretch; gap: 4px; padding: 8px 8px 10px 12px;
  border: 1px solid var(--ego-danger); background: var(--ego-danger-bg);
  border-color: color-mix(in srgb, var(--ego-danger) 45%, transparent);
}
.dsh-ego-side-captcha-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dsh-ego-side-captcha-title { min-width: 0; font-weight: 600; color: var(--ego-danger); }
.dsh-ego-side-captcha-txt { color: var(--ego-text); text-wrap: pretty; }
.dsh-ego-side-captcha .dsh-ego-side-guideclose { margin-left: auto; }
.dsh-ego-side-guidebtn {
  align-self: flex-start; height: 26px; margin-top: 4px; padding: 0 12px; border: 0; border-radius: var(--ego-radius-m);
  background: var(--ego-accent); color: var(--ego-on-accent); font: inherit; font-size: var(--ego-fs-meta); font-weight: 600;
  white-space: nowrap; cursor: pointer; transition: filter .15s ease, transform .1s ease;
}
.dsh-ego-side-guidelink {
  align-self: flex-start; margin-top: 2px; padding: 0; border: 0; background: transparent; font: inherit;
  font-size: var(--ego-fs-meta); color: var(--ego-text-2); text-decoration: underline; text-underline-offset: 2px; cursor: pointer;
  transition: color .15s ease;
}
.dsh-ego-side-guidelink:hover { color: var(--ego-text); }
.dsh-ego-side-guidelink:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 2px; border-radius: var(--ego-radius-s); }
.dsh-ego-side-guidebtn:hover { filter: brightness(1.08); }
.dsh-ego-side-guidebtn:active { transform: scale(.96); }
.dsh-ego-side-guidebtn:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 2px; }
.dsh-ego-side-login .dsh-ego-side-login-txt { flex: 1; min-width: 0; }
.dsh-ego-side-login .dsh-ego-side-login-txt b { color: var(--ego-warn-label); }
.dsh-ego-side-login-btn {
  flex: none; background: var(--ego-accent); color: var(--ego-on-accent); border: none;
  border-radius: var(--ego-radius-s);
  font-size: var(--ego-fs-meta); padding: 4px 10px; cursor: pointer; white-space: nowrap;
  transition: filter .15s ease;
}
.dsh-ego-side-login-btn:hover { filter: brightness(.95); }
.dsh-ego-side-login-btn.saving { opacity: .55; pointer-events: none; }
.dsh-ego-side-login-note { flex: none; font-size: var(--ego-fs-micro); opacity: .6; white-space: nowrap; }
.dsh-ego-side-captcha-kind {
  flex: none; font-size: var(--ego-fs-micro); padding: 2px 8px; border-radius: var(--ego-radius-s);
  background: var(--ego-danger); color: #fff; text-transform: uppercase; letter-spacing: .3px;
}
.dsh-ego-side-guideclose {
  flex: none; width: 22px; height: 22px; padding: 0; border: 0; border-radius: var(--ego-radius-s); background: transparent;
  display: inline-flex; align-items: center; justify-content: center; color: var(--ego-text-2); cursor: pointer;
  transition: background .15s ease, color .15s ease;
}
.dsh-ego-side-guideclose:hover { background: var(--ego-hover); color: var(--ego-text); }
.dsh-ego-side-guideclose:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }
.dsh-ego-side-guideclose .dsh-ego-side-btnico { width: 12px; height: 12px; opacity: 1; }

/* ---- toolbar: history, address, fit, new page ---- */
.dsh-ego-side-nav {
  display: flex; align-items: center; gap: 2px; padding: 0 8px 8px; flex-shrink: 0;
}
.dsh-ego-side-navbtn {
  flex: 0 0 auto; min-width: 28px; height: 30px; padding: 0 6px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: var(--ego-radius-m); background: transparent;
  color: var(--ego-text-2); font-size: 17px; cursor: pointer;
  transition: background .15s ease, color .15s ease, transform .1s ease;
}
.dsh-ego-side-navbtn:hover:not(:disabled) { background: var(--ego-hover); color: var(--ego-text); }
.dsh-ego-side-navbtn:active:not(:disabled) { transform: scale(.94); }
.dsh-ego-side-navbtn:disabled { opacity: .35; cursor: default; }
.dsh-ego-side-address {
  flex: 1 1 auto; min-width: 60px; height: 30px; padding: 0 12px; margin: 0 2px;
  border: 1px solid transparent; border-radius: var(--ego-radius-m);
  background: var(--ego-hover); color: var(--ego-text);
  font: inherit; font-size: var(--ego-fs-meta); outline: none; text-overflow: ellipsis;
  transition: background .18s ease, border-color .18s ease, box-shadow .18s ease;
}
.dsh-ego-side-address::placeholder { color: var(--ego-text-2); }
.dsh-ego-side-address:focus { background: var(--ego-surface); border-color: var(--ego-accent); box-shadow: 0 0 0 3px var(--ego-accent-tint); }
.dsh-ego-side-navbtn:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: -2px; }
.dsh-ego-side-fitbtn.on { background: var(--ego-accent-tint); color: var(--ego-accent); }
.dsh-ego-side-fitbtn.on:hover:not(:disabled) { background: var(--ego-accent-tint); color: var(--ego-accent); }
/* A page as a small browser window: bar on top, picture below, one border. */
.dsh-ego-frame {
  display: flex; flex-direction: column; min-width: 0; overflow: hidden;
  border: 1px solid var(--ego-border-soft); border-radius: var(--ego-radius-l);
  background: var(--ego-surface); box-shadow: var(--ego-card-shadow);
  transition: box-shadow .3s var(--ego-ease), border-color .2s ease;
}
.dsh-ego-frame-bar {
  display: flex; align-items: center; gap: 2px; flex: none; height: 40px; padding: 0 5px;
  background: var(--ego-toolbar); border-bottom: 1px solid var(--ego-border-soft);
}
/* "+" at the end of the toolbar: a new page. */
.dsh-ego-side-newtab {
  flex: 0 0 auto; width: 30px; height: 30px; padding: 0;
  display: inline-flex; align-items: center; justify-content: center;
  border: 0; border-radius: var(--ego-radius-s); background: transparent;
  color: var(--ego-text-2); cursor: pointer;
  transition: background .15s ease, color .15s ease, transform .1s ease;
}
.dsh-ego-side-newtab:hover { background: var(--ego-accent-tint); color: var(--ego-accent); }
.dsh-ego-side-newtab:active { transform: scale(.94); }
.dsh-ego-side-newtab:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }

/* ---- main body ---- */
.dsh-ego-side-body { flex: 1; min-height: 0; overflow-y: auto; padding: 10px; background: var(--ego-surface); display: flex; flex-direction: column; }
.dsh-ego-side-empty { padding: 32px 16px; text-align: center; font-size: var(--ego-fs-body); color: var(--ego-text-2); line-height: 1.7; }
.dsh-ego-side-empty::before {
  content: ''; display: block; width: 36px; height: 36px; margin: 0 auto 10px;
  opacity: .35; background: currentColor;
  /* URL-encoded copy of the canonical agent-browser glyph (spaces encoded so
     source-level icon audits keep counting only the two real icons). */
  -webkit-mask: url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2016%2016'%3E%3Crect%20x='1.2'%20y='2.4'%20width='13.6'%20height='11.2'%20rx='2.4'%20fill='none'%20stroke='black'%20stroke-width='1.2'/%3E%3Cpath%20d='M1.4%205.9h13.2'%20stroke='black'%20stroke-width='1.2'%20stroke-linecap='round'/%3E%3Ccircle%20cx='3.7'%20cy='4.15'%20r='0.6'/%3E%3Ccircle%20cx='5.5'%20cy='4.15'%20r='0.6'/%3E%3Cpath%20d='M8.2%207.0L12.6%2010.6L10.6%2010.9L11.7%2013.2L10.6%2013.8L9.5%2011.5L8.0%2013.1Z'/%3E%3C/svg%3E") no-repeat center / contain;
  mask: url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2016%2016'%3E%3Crect%20x='1.2'%20y='2.4'%20width='13.6'%20height='11.2'%20rx='2.4'%20fill='none'%20stroke='black'%20stroke-width='1.2'/%3E%3Cpath%20d='M1.4%205.9h13.2'%20stroke='black'%20stroke-width='1.2'%20stroke-linecap='round'/%3E%3Ccircle%20cx='3.7'%20cy='4.15'%20r='0.6'/%3E%3Ccircle%20cx='5.5'%20cy='4.15'%20r='0.6'/%3E%3Cpath%20d='M8.2%207.0L12.6%2010.6L10.6%2010.9L11.7%2013.2L10.6%2013.8L9.5%2011.5L8.0%2013.1Z'/%3E%3C/svg%3E") no-repeat center / contain;
}
.dsh-ego-side-empty-title { font-size: var(--ego-fs-title); font-weight: 600; color: var(--ego-text); }
.dsh-ego-side-empty-hint { margin-top: 2px; font-size: var(--ego-fs-meta); }

/* ---- live view: stage, page box, overlays ---- */
.dsh-ego-side-liveview { display: flex; flex-direction: column; min-height: 0; overflow: hidden; position: relative; flex: 1; }
.dsh-ego-side-btnico { display: inline-flex; width: 14px; height: 14px; align-items: center; justify-content: center; opacity: .85; }
.dsh-ego-side-btnico svg { display: block; }
.dsh-ego-side-back {
  height: 26px; padding: 0 8px;
  background: transparent; border: 1px solid transparent;
  border-radius: var(--ego-radius-s); cursor: pointer;
  font-size: var(--ego-fs-meta); font-weight: 500;
  display: inline-flex; align-items: center; gap: 5px;
  transition: background .14s ease, color .14s ease, transform .08s ease;
  color: var(--ego-text-2); white-space: nowrap;
}
.dsh-ego-side-back:hover { background: var(--ego-hover); color: var(--ego-text); }
.dsh-ego-side-back:disabled { opacity: .4; cursor: default; pointer-events: none; }
.dsh-ego-side-back:active { transform: scale(.98); }
.dsh-ego-side-back:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }
/* The stage is a size container: the page box inside it is sized from the
   stage in container units, so it keeps the page's own aspect ratio with no
   letterbox. Fitted to the panel, that ratio is the stage's own and the page
   fills it edge to edge; otherwise it sits at the top like a preview. */
.dsh-ego-side-stage {
  --ego-pad: 8px;
  position: relative; display: flex; flex-direction: column; align-items: center;
  flex: 1; min-height: 0; overflow: hidden; container-type: size;
  background: var(--ego-stage-bg); border-top: 1px solid var(--ego-border-soft);
}
.dsh-ego-side-stage.dsh-ego-fitted { --ego-pad: 0px; }
.dsh-ego-side-capture-error {
  position: absolute; inset: 12px; z-index: 20;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 16px; text-align: center;
  background: color-mix(in srgb, var(--ego-surface) 92%, transparent);
  border: 1px solid var(--ego-border); border-radius: var(--ego-radius-l);
}
.dsh-ego-side-capture-title { font-size: var(--ego-fs-body); font-weight: 600; color: var(--ego-text); }
.dsh-ego-side-capture-msg { max-width: 36em; font-size: var(--ego-fs-meta); color: var(--ego-text-2); line-height: 1.5; word-break: break-word; }
.dsh-ego-side-capture-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
/* The handles hold the stage's visible edges while the tab list scrolls under them. */
.dsh-ego-side-resizes { position: sticky; top: 0; z-index: 10; flex: none; align-self: stretch; height: 0; }
.dsh-ego-side-resize { position: absolute; background: transparent; }
.dsh-ego-side-resize-right { top: 0; right: 0; width: 10px; height: 100cqh; cursor: col-resize; }
.dsh-ego-side-resize-bottom { left: 0; right: 0; top: calc(100cqh - 10px); height: 10px; cursor: row-resize; }
.dsh-ego-side-resize-corner {
  right: 0; top: calc(100cqh - 18px); width: 18px; height: 18px; cursor: nwse-resize;
}
/* No permanent colour band: a whisper of affordance on hover, and a slightly
   warmer hint while size-sync is unlocked. The handles themselves stay
   transparent so the frame edge looks clean. */
.dsh-ego-side-stage:hover .dsh-ego-side-resize-right {
  background: linear-gradient(to left, var(--ego-handle-hint), transparent);
}
.dsh-ego-side-stage:hover .dsh-ego-side-resize-bottom {
  background: linear-gradient(to top, var(--ego-handle-hint), transparent);
}
.dsh-ego-side-stage:hover .dsh-ego-side-resize-corner { background: var(--ego-handle-hint); }
.dsh-ego-size-unlocked .dsh-ego-side-resize-right {
  background: linear-gradient(to left, var(--ego-warm-tint), transparent);
}
.dsh-ego-size-unlocked .dsh-ego-side-resize-bottom {
  background: linear-gradient(to top, var(--ego-warm-tint), transparent);
}
.dsh-ego-size-unlocked .dsh-ego-side-resize-corner { background: var(--ego-warm-tint); }
.dsh-ego-side-resize:hover { background: var(--ego-warm-strong) !important; }
.dsh-ego-side-state-dot {
  display: inline-block; width: 7px; height: 7px; border-radius: 50%;
  background: var(--ego-text-2); opacity: .45; flex-shrink: 0;
}
.dsh-ego-side-state-dot.live {
  background: var(--ego-success); opacity: 1; box-shadow: 0 0 5px var(--ego-success-glow);
  animation: dsh-ego-side-breathe 2.4s ease-in-out infinite;
}
.dsh-ego-side-state-dot.pin { background: var(--ego-accent); opacity: 1; box-shadow: 0 0 5px var(--ego-accent-glow); }
@keyframes dsh-ego-side-breathe {
  0%, 100% { box-shadow: 0 0 2px var(--ego-success-glow-soft); opacity: .55; }
  50%      { box-shadow: 0 0 10px var(--ego-success-glow-strong); opacity: 1; }
}
.dsh-ego-side-liveimg {
  width: 100%; height: 100%; max-width: 100%; max-height: 100%;
  border-radius: var(--ego-radius-l); display: block;
  object-fit: contain;
  border: 1px solid var(--ego-border-soft);
  box-shadow: var(--ego-stage-shadow);
  user-select: none; -webkit-user-select: none; touch-action: none;
  will-change: transform; cursor: grab;
}
/* #81: the semantic <img> keeps layout + pointer/zoom; the two overlay layers
   carry the visible pixels and only swap once the next frame has decoded. */
/* The page on show: toolbar over picture. Fitted to the panel it has no frame. */
.dsh-ego-side-livecard {
  --ego-bar-h: 0px;
  flex: none; margin-top: var(--ego-pad);
  width: min(calc(100cqw - 2 * var(--ego-pad)), calc((100cqh - 2 * var(--ego-pad) - var(--ego-bar-h)) * var(--ego-ar, 1.6)));
}
.dsh-ego-side-livecard.withbar { --ego-bar-h: 76px; }
.dsh-ego-side-livecard.fill { width: 100%; height: 100%; }
.dsh-ego-fitted .dsh-ego-side-livecard, .dsh-ego-side-livecard.fill { border: 0; border-radius: 0; box-shadow: none; }
.dsh-ego-side-livebox {
  position: relative; flex: none; min-height: 0; width: 100%; height: auto;
  aspect-ratio: var(--ego-ar, 1.6); background: var(--ego-surface); overflow: hidden;
}
.dsh-ego-side-livebox .dsh-ego-side-liveimg { border: 0; box-shadow: none; border-radius: 0; }
.dsh-ego-side-ghost {
  position: absolute; z-index: 5; width: 18px; height: 18px; margin: -9px 0 0 -9px;
  border-radius: 50%; border: 2px solid #4da3ff; pointer-events: none;
  box-shadow: 0 0 0 4px rgba(77, 163, 255, .14);
  background: rgba(77, 163, 255, .18);
  will-change: transform, opacity;
  contain: layout paint;
  animation: dsh-ego-ghost-pulse 1.6s ease-out forwards;
}
.dsh-ego-side-ghost.hover { width: 12px; height: 12px; margin: -6px 0 0 -6px; border-color: #8fb9ff; }
@keyframes dsh-ego-ghost-pulse {
  0% { transform: scale(.55); opacity: .95; }
  22% { transform: scale(1); opacity: .9; }
  100% { transform: scale(1.35); opacity: 0; }
}
.dsh-ego-side-liveimg-semantic { opacity: 0; }
.dsh-ego-fitcta-btn {
  display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 14px; border: 0; border-radius: var(--ego-radius-m);
  background: var(--ego-accent-tint); color: var(--ego-accent); font: inherit; font-size: var(--ego-fs-meta); font-weight: 600;
  cursor: pointer; transition: background .15s ease, color .15s ease, transform .1s ease;
}
.dsh-ego-fitcta-btn:hover { background: var(--ego-accent); color: var(--ego-on-accent); }
.dsh-ego-fitcta-btn:active { transform: scale(.96); }
.dsh-ego-fitcta-btn:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 2px; }
.dsh-ego-side-livebuf {
  position: absolute; inset: 0; width: 100%; height: 100%;
  display: block; object-fit: contain; opacity: 0;
  pointer-events: none; will-change: opacity;
}
.dsh-ego-side-livebuf.dsh-ego-side-livebuf-on { opacity: 1; }
.dsh-ego-blank {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  padding: 16px; text-align: center; color: var(--ego-text-2);
}
.dsh-ego-blank.fill { width: 100%; height: 100%; margin-top: 0; aspect-ratio: auto; border-radius: 0; border: 0; box-shadow: none; }
.dsh-ego-blank-ico svg { width: 28px; height: 28px; display: block; opacity: .45; }
.dsh-ego-blank.opening .dsh-ego-blank-ico { animation: dsh-ego-blank-pulse 1.6s ease-in-out infinite; }
.dsh-ego-blank-title { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--ego-fs-body); font-weight: 600; color: var(--ego-text); }
.dsh-ego-blank-hint { max-width: 26em; font-size: var(--ego-fs-meta); line-height: 1.5; text-wrap: balance; word-break: break-word; }
.dsh-ego-blank .dsh-ego-fitcta-btn { margin-top: 6px; }
@keyframes dsh-ego-blank-pulse { 0%, 100% { opacity: .25; } 50% { opacity: .6; } }
/* Floating chip over the stage: "agent moved on" / "back to live". */
.dsh-ego-followchip {
  position: absolute; z-index: 25; bottom: 14px; left: 50%; transform: translateX(-50%); max-width: calc(100% - 20px);
  display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px; border: 0; border-radius: var(--ego-radius-m);
  background: var(--ego-mask); color: var(--ego-on-mask); font: inherit; font-size: var(--ego-fs-meta); font-weight: 600;
  white-space: nowrap; cursor: pointer; box-shadow: var(--ego-pop-shadow);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  animation: dsh-ego-toast-in .22s var(--ego-ease) both;
}
.dsh-ego-followchip:hover { filter: brightness(1.12); }
.dsh-ego-followchip:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 2px; }
/* Short-lived notices (action failed, released, zoom hints). */
.dsh-ego-toast.up { bottom: 52px; }
.dsh-ego-toast {
  position: absolute; z-index: 60; left: 50%; bottom: 14px; transform: translateX(-50%); max-width: calc(100% - 24px);
  padding: 7px 14px; border-radius: var(--ego-radius-m); pointer-events: none;
  background: var(--ego-mask); color: var(--ego-on-mask); font-size: var(--ego-fs-meta); font-weight: 500;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; box-shadow: var(--ego-pop-shadow);
  -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  animation: dsh-ego-toast-in .22s var(--ego-ease) both;
}
@keyframes dsh-ego-toast-in { from { opacity: 0; transform: translateX(-50%) translateY(6px); } to { opacity: 1; transform: translateX(-50%); } }

/* ---- history overlay (covers the body area) ---- */
.dsh-ego-side-history {
  flex: 1; min-height: 0; display: flex; flex-direction: column;
  overflow: hidden; background: var(--ego-surface);
}
.dsh-ego-side-historyhead {
  padding: 4px 10px 6px 8px; display: flex; align-items: center; gap: 6px;
  border-bottom: 1px solid var(--ego-border-soft); flex-shrink: 0;
}
.dsh-ego-side-historytitle { font-size: var(--ego-fs-meta); font-weight: 600; color: var(--ego-text-2); }
.dsh-ego-side-historylist { overflow-y: auto; padding: 6px; }
.dsh-ego-side-hitem {
  display: flex; gap: 8px; align-items: center; padding: 6px; border-radius: var(--ego-radius-m);
  cursor: pointer; transition: background .15s ease;
}
.dsh-ego-side-hitem:hover { background: var(--ego-hover); }
.dsh-ego-side-hitem.active { background: var(--ego-business-bg); }
.dsh-ego-side-hthumb {
  width: 52px; height: 38px; border-radius: var(--ego-radius-s); object-fit: cover; background: var(--ego-hover);
  flex-shrink: 0; border: 1px solid var(--ego-border-soft);
}
.dsh-ego-side-hinfo { min-width: 0; flex: 1; }
.dsh-ego-side-htitle { font-size: var(--ego-fs-meta); font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-ego-side-hurl { font-size: var(--ego-fs-micro); opacity: .5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-ego-side-hactive { color: var(--ego-success); font-size: var(--ego-fs-micro); }
.dsh-ego-side-hnone { padding: 16px 8px; text-align: center; font-size: var(--ego-fs-meta); opacity: .4; }

/* ---- "more" menu ---- */
.dsh-ego-menu {
  position: absolute; z-index: 90; top: 42px; right: 8px; width: min(268px, calc(100% - 16px));
  max-height: calc(100% - 52px); overflow-y: auto; scrollbar-width: thin; padding: 6px;
  border: 1px solid var(--ego-border-soft); border-radius: var(--ego-radius-l);
  background: var(--ego-surface); color: var(--ego-text); box-shadow: var(--ego-pop-shadow);
  transform-origin: top right; animation: dsh-ego-menu-in .16s var(--ego-ease) both;
}
@keyframes dsh-ego-menu-in { from { opacity: 0; transform: scale(.96) translateY(-4px); } to { opacity: 1; transform: none; } }
.dsh-ego-menu-sec {
  padding: 8px 10px 3px; font-size: var(--ego-fs-meta); font-weight: 600; letter-spacing: .5px;
  text-transform: uppercase; color: var(--ego-text-2);
}
.dsh-ego-menu-item {
  appearance: none; border: 0; margin: 0; width: 100%; height: 32px; padding: 0 10px;
  display: flex; align-items: center; gap: 10px; border-radius: var(--ego-radius-s);
  background: transparent; color: var(--ego-text); font: inherit; font-size: var(--ego-fs-body);
  text-align: left; cursor: pointer; transition: background .12s ease, color .12s ease;
}
.dsh-ego-menu-item:hover:not(:disabled) { background: var(--ego-hover); }
.dsh-ego-menu-item:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: -2px; }
.dsh-ego-menu-item:disabled { opacity: .4; cursor: default; }
.dsh-ego-menu-item .dsh-ego-side-btnico { color: var(--ego-text-2); opacity: 1; }
.dsh-ego-menu-item-txt { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ego-menu-item.danger { color: var(--ego-danger); }
.dsh-ego-menu-item.danger .dsh-ego-side-btnico { color: inherit; }
.dsh-ego-menu-item.danger.confirm { background: var(--ego-danger-bg); font-weight: 600; }
.dsh-ego-menu-switch {
  flex: none; position: relative; width: 26px; height: 16px; border-radius: 999px; background: var(--ego-border);
  transition: background .18s ease;
}
.dsh-ego-menu-switch::after {
  content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%;
  background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .18s var(--ego-ease);
}
.dsh-ego-menu-switch.on { background: var(--ego-accent); }
.dsh-ego-menu-switch.on::after { transform: translateX(10px); }
.dsh-ego-menu-row { padding: 6px 10px 4px; font-size: var(--ego-fs-meta); color: var(--ego-text-2); }
.dsh-ego-menu-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 10px 8px; }
.dsh-ego-chip {
  height: 24px; padding: 0 10px; border: 1px solid var(--ego-border-soft); border-radius: var(--ego-radius-s);
  background: transparent; color: var(--ego-text-2); font: inherit; font-size: var(--ego-fs-meta);
  cursor: pointer; transition: background .12s ease, color .12s ease;
}
.dsh-ego-chip:hover:not(:disabled) { background: var(--ego-hover); color: var(--ego-text); }
.dsh-ego-chip:disabled { opacity: .4; cursor: default; }
.dsh-ego-chip:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }
.dsh-ego-menu-foot { padding: 8px 10px 4px; font-size: var(--ego-fs-meta); line-height: 1.5; color: var(--ego-text-2); }

/* ---- Chrome-login pairing popover ---- */
.dsh-ego-side-pairbox {
  position: absolute; top: 48px; right: 10px; z-index: 95;
  width: min(320px, calc(100% - 20px));
  padding: 14px;
  border: 1px solid var(--ego-border-soft); border-radius: var(--ego-radius-l);
  background: var(--ego-surface); color: var(--ego-text);
  box-shadow: var(--ego-pop-shadow);
  display: flex; flex-direction: column; gap: 6px;
  font-size: var(--ego-fs-meta); line-height: 1.55;
}
.dsh-ego-side-pairhead { display: flex; align-items: center; gap: 8px; font-weight: 500; font-size: var(--ego-fs-title); color: var(--ego-text); }
.dsh-ego-side-pairhead > span:first-child { flex: 1; }
.dsh-ego-side-pairclose {
  border: 0; background: transparent; color: var(--ego-text-2); opacity: .7;
  font-size: 16px; line-height: 1; cursor: pointer; padding: 0 2px;
}
.dsh-ego-side-pairclose:hover { opacity: 1; background: var(--ego-hover); border-radius: 50%; }
.dsh-ego-side-pairstep { opacity: .8; }
.dsh-ego-side-paircode {
  font-size: 24px; font-weight: 700; letter-spacing: 6px;
  color: var(--ego-accent); text-align: center; padding: 2px 0 4px;
  font-variant-numeric: tabular-nums;
}
.dsh-ego-side-pairpath {
  font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: var(--ego-fs-micro);
  opacity: .65; word-break: break-all;
  background: var(--ego-hover); color: var(--ego-text-2); border-radius: var(--ego-radius-s); padding: 4px 6px;
}

/* ---- page overview: one card per page of this conversation ---- */
.dsh-ego-over {
  flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin;
  display: flex; flex-direction: column; gap: 16px; padding: 8px 12px 20px;
  background: var(--ego-surface); animation: dsh-ego-grid-in .24s var(--ego-ease) both;
}
.dsh-ego-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 140px), 1fr));
  gap: 16px 12px; align-content: start; align-items: start;
}
.dsh-ego-sibling-tabs .dsh-ego-grid { grid-template-columns: minmax(0, 1fr); gap: 20px; }
.dsh-ego-sibling-tabs .dsh-ego-tile-img { object-fit: contain; }
/* The tabs sit under the page on show. The stage scrolls to reach them, and the page box stops at
   72% of the stage's height so the first row always peeks out, however wide the panel gets. */
.dsh-ego-side-stage:has(.dsh-ego-sibling-tabs) { overflow-y: auto; }
.dsh-ego-side-stage:has(.dsh-ego-sibling-tabs) .dsh-ego-side-livecard {
  width: min(calc(100cqw - 2 * var(--ego-pad)), calc((72cqh - 2 * var(--ego-pad) - var(--ego-bar-h)) * var(--ego-ar, 1.6)));
}
.dsh-ego-sibling-tabs { flex: none; width: 100%; padding: 20px var(--ego-pad) 16px; }
/* A wide panel (the host's fullscreen) has room for more columns. */
@container (min-width: 720px) {
  .dsh-ego-sibling-tabs .dsh-ego-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); }
}
.dsh-ego-tile { position: relative; min-width: 0; }
.dsh-ego-tile-main {
  appearance: none; border: 0; margin: 0; padding: 0; background: transparent; font: inherit; color: inherit; text-align: left;
  display: flex; flex-direction: column; gap: 2px; width: 100%; min-width: 0; cursor: pointer; outline: none;
  -webkit-tap-highlight-color: transparent;
}
.dsh-ego-tile-main[aria-disabled="true"] { cursor: default; }
.dsh-ego-tile-shot {
  position: relative; display: block; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; margin-bottom: 6px;
  border-radius: var(--ego-radius-l); background: var(--ego-toolbar);
  border: 1px solid var(--ego-border-soft); box-shadow: var(--ego-card-shadow);
  transition: transform .3s var(--ego-ease), box-shadow .3s var(--ego-ease), border-color .2s ease;
}
.dsh-ego-tile:not(.readonly):hover .dsh-ego-tile-shot { transform: translateY(-3px); box-shadow: var(--ego-card-shadow-hover); }
.dsh-ego-tile-main:active .dsh-ego-tile-shot { transform: translateY(-1px) scale(.98); transition-duration: .12s; }
.dsh-ego-tile-main:focus-visible .dsh-ego-tile-shot { outline: 2px solid var(--ego-accent); outline-offset: 3px; }
.dsh-ego-tile.current .dsh-ego-tile-shot { border-color: var(--ego-accent); box-shadow: 0 0 0 1px var(--ego-accent), var(--ego-card-shadow); }
.dsh-ego-tile-img {
  position: absolute; inset: 0; width: 100%; height: 100%; display: block;
  object-fit: cover; object-position: top center; background: var(--ego-surface);
  animation: dsh-ego-still-in .35s ease both;
}
.dsh-ego-tile-ph {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  color: var(--ego-text-2); opacity: .4;
}
.dsh-ego-tile-ph svg { width: 30px; height: 30px; }
.dsh-ego-tile-chip {
  position: absolute; z-index: 1; height: 20px; padding: 0 8px; border-radius: var(--ego-radius-s);
  display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
  background: var(--ego-mask); color: var(--ego-on-mask);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  font-size: var(--ego-fs-micro); font-weight: 600; letter-spacing: .1px;
}
.dsh-ego-tile-warn { left: 8px; bottom: 8px; }
.dsh-ego-tile-warn::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--ego-warn); }
.dsh-ego-tile-title {
  display: block; min-width: 0; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--ego-fs-body); font-weight: 600; color: var(--ego-text);
}
/* The agent is working on this page right now. */
.dsh-ego-tile-dot {
  display: inline-block; width: 6px; height: 6px; margin: 0 6px 1px 0; border-radius: 50%; vertical-align: middle;
  background: var(--ego-success); box-shadow: 0 0 5px var(--ego-success-glow);
  animation: dsh-ego-side-breathe 2.4s ease-in-out infinite;
}
.dsh-ego-tile-url {
  display: block; min-width: 0; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--ego-fs-meta); color: var(--ego-text-2);
}
/* Tab card: toolbar, picture, name. */
.dsh-ego-tile-framed:hover .dsh-ego-frame { box-shadow: var(--ego-card-shadow-hover); }
.dsh-ego-tile-pic { position: relative; aspect-ratio: 16 / 10; overflow: hidden; background: var(--ego-toolbar); }
.dsh-ego-tile-framed .dsh-ego-tile-main:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: -3px; }
.dsh-ego-tile-caption { display: block; padding: 8px 2px 0; text-align: center; cursor: pointer; }
.dsh-ego-side-livecap { align-self: stretch; margin: 0 var(--ego-pad); cursor: default; }
.dsh-ego-side-closebtn:hover:not(:disabled) { background: var(--ego-danger); color: #fff; }
/* Reveal card actions on hover or keyboard focus. */
.dsh-ego-tile-act {
  position: absolute; z-index: 2; top: 8px; width: 24px; height: 24px; padding: 0; border: 0; border-radius: var(--ego-radius-s);
  display: inline-flex; align-items: center; justify-content: center; cursor: pointer;
  background: var(--ego-mask); color: var(--ego-on-mask);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  transition: opacity .16s ease, transform .2s var(--ego-ease), background .15s ease;
}
.dsh-ego-tile-expand, .dsh-ego-tile-close { right: 8px; }
.dsh-ego-tile:has(.dsh-ego-tile-expand) .dsh-ego-tile-close { right: 38px; }
.dsh-ego-tile-act { opacity: 0; transform: scale(.88); pointer-events: none; }
.dsh-ego-tile:hover .dsh-ego-tile-act, .dsh-ego-tile:focus-within .dsh-ego-tile-act {
  opacity: 1; transform: none; pointer-events: auto;
}
@media (hover: none) { .dsh-ego-tile-close { opacity: 1; transform: none; pointer-events: auto; } }
.dsh-ego-tile-act:hover { background: var(--ego-accent); color: var(--ego-on-accent); }
.dsh-ego-tile-close:hover { background: var(--ego-danger); color: #fff; }
.dsh-ego-tile-act:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 2px; opacity: 1; transform: none; }
.dsh-ego-tile-act .dsh-ego-side-btnico { width: 12px; height: 12px; opacity: 1; }
.dsh-ego-tile-act svg { width: 12px; height: 12px; display: block; }
.dsh-ego-tile-add .dsh-ego-tile-shot {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  background: transparent; box-shadow: none; border: 1.5px dashed var(--ego-border); color: var(--ego-text-2);
  transition: transform .3s var(--ego-ease), color .2s ease, border-color .2s ease, background .2s ease;
}
.dsh-ego-tile-add:hover .dsh-ego-tile-shot { color: var(--ego-accent); border-color: var(--ego-accent); background: var(--ego-accent-tint); box-shadow: none; }
.dsh-ego-tile-plus .dsh-ego-side-btnico { width: 20px; height: 20px; opacity: 1; }
.dsh-ego-tile-plus svg { width: 20px; height: 20px; display: block; }
.dsh-ego-tile-addtxt { font-size: var(--ego-fs-meta); font-weight: 500; }

/* Other conversations: one tap away, folded by default. */
.dsh-ego-fold { display: flex; flex-direction: column; gap: 12px; padding-top: 8px; border-top: 1px solid var(--ego-border-soft); }
.dsh-ego-fold-head {
  appearance: none; border: 0; margin: 0; width: 100%; padding: 4px 2px; border-radius: var(--ego-radius-s);
  display: flex; align-items: center; gap: 6px; background: transparent; color: var(--ego-text-2);
  font: inherit; font-size: var(--ego-fs-meta); font-weight: 600; text-align: left; cursor: pointer;
  transition: color .15s ease;
}
.dsh-ego-fold-head:hover { color: var(--ego-text); }
.dsh-ego-fold-head:focus-visible { outline: 2px solid var(--ego-accent); outline-offset: 1px; }
.dsh-ego-fold-chev { display: inline-flex; transition: transform .2s var(--ego-ease); transform: rotate(-90deg); }
.dsh-ego-fold.open .dsh-ego-fold-chev { transform: none; }
.dsh-ego-fold-n { font-variant-numeric: tabular-nums; font-weight: 500; }
.dsh-ego-fold-group { display: flex; flex-direction: column; gap: 10px; }
.dsh-ego-fold-label { display: flex; align-items: center; gap: 7px; min-width: 0; padding: 0 2px; font-size: var(--ego-fs-meta); font-weight: 600; color: var(--ego-text-2); }
.dsh-ego-fold-label span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-ego-owner {
  --c: var(--ego-accent);
  flex: none; width: 8px; height: 8px; border-radius: 50%;
  background: var(--c); box-shadow: 0 0 0 3px var(--ego-owner-halo, transparent);
}
.dsh-ego-owner[data-owner="user"] { --c: var(--ego-text-2); }
.dsh-ego-owner[data-owner="agentDelegatedToUser"] { --c: var(--ego-warn); }
@supports (color: color-mix(in srgb, red 10%, white)) {
  .dsh-ego-owner { --ego-owner-halo: color-mix(in srgb, var(--c) 20%, transparent); }
}

/* Motion: the cards' first entrance (staggered, once per panel), the page
   growing out of the card that was opened (WAAPI in the panel), and hover /
   press feedback. Everything is transform/opacity, interruptible, and
   switched off under reduced motion. */
.dsh-ego-enter .dsh-ego-tile { animation: dsh-ego-tile-in .36s var(--ego-ease) both; animation-delay: calc(min(var(--i, 0), 6) * 45ms); }
@keyframes dsh-ego-tile-in { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes dsh-ego-grid-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes dsh-ego-still-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .dsh-ego-side-guideclose { transition: none; }
  .dsh-ego-over, .dsh-ego-enter .dsh-ego-tile, .dsh-ego-tile-img, .dsh-ego-menu, .dsh-ego-toast, .dsh-ego-followchip { animation: none; }
  .dsh-ego-tile-shot, .dsh-ego-tile-add .dsh-ego-tile-shot, .dsh-ego-tile-act, .dsh-ego-side-newtab, .dsh-ego-side-iconbtn,
  .dsh-ego-side-navbtn, .dsh-ego-side-tabsbtn, .dsh-ego-side-fitbtn, .dsh-ego-fitcta-btn, .dsh-ego-side-address, .dsh-ego-fold-chev,
  .dsh-ego-menu-switch, .dsh-ego-menu-switch::after { transition: none; }
  .dsh-ego-tile:not(.readonly):hover .dsh-ego-tile-shot, .dsh-ego-tile-main:active .dsh-ego-tile-shot,
  .dsh-ego-side-newtab:active, .dsh-ego-side-iconbtn:active, .dsh-ego-side-navbtn:active,
  .dsh-ego-side-tabsbtn:active, .dsh-ego-side-fitbtn:active, .dsh-ego-fitcta-btn:active { transform: none; }
  .dsh-ego-tile-dot, .dsh-ego-side-state-dot.live, .dsh-ego-blank.opening .dsh-ego-blank-ico { animation: none; }
  .dsh-ego-side-guidelink { transition: none; }
}
`;
		function LivePreviewController(ctx) {
			this.ctx = ctx;
			this.store = createSnapshotStore(this._initialState());
			this.noticeSink = null;
			this.frameCache = /* @__PURE__ */ new Map();
			this.pageMeta = /* @__PURE__ */ new Map();
			this.lastList = [];
			this.pinned = null;
			this.currentActiveId = null;
			this.agentActiveId = null;
			this.selectedTabId = null;
			this.zoomState = {
				scale: 1,
				tx: 0,
				ty: 0
			};
			this.liveCount = 0;
			this.emptyReason = "";
			this.disposed = false;
			this.visible = false;
			this.clientId = "sidebar-" + Math.random().toString(36).slice(2);
			this.maxWidthHint = 800;
			this.watchMaxWidth = 0;
			this._maxWidthTimer = null;
			this.watchStarted = false;
			this.watchTargetId = null;
			this.watchStopTimer = null;
			this.watchRequest = null;
			this.backend = "cdp";
			this.streamGeneration = 0;
			this.streamTargetId = null;
			this.streamState = "idle";
			this.streamMessage = "";
			this.streamMime = "video/mp4; codecs=\"avc1.42E01E\"";
			this.liveVideo = null;
			this.videoCleanup = null;
			this.documentVisible = document.visibilityState !== "hidden";
			this.onDocumentVisibility = this._handleDocumentVisibility.bind(this);
			this.sse = null;
			this.reconnectFallbackTimer = null;
			this.lastSawActive = false;
			this.lastFrameAt = 0;
			this.followTimer = null;
			this.pendingLiveFrame = null;
			this.liveFlushRaf = null;
			this.liveImg = null;
			this.liveImgTargetId = null;
			this.liveBuffers = null;
			this.liveBufferIndex = 0;
			this.liveBufferLoading = false;
			this.liveBufferPending = null;
			this.wiringStale = false;
			this._lastUnwiredAt = 0;
			this._wiredRecomputeQueued = false;
			this.historyOpen = false;
			this.viewMode = "auto";
			this.sessionId = null;
			this.groups = [];
			this.scope = {
				mine: null,
				others: [],
				scoped: false
			};
			this.pages = [];
			this.others = [];
			this.othersOpen = false;
			this.selectedAt = 0;
			this.fitMode = false;
			this.fitHold = /* @__PURE__ */ new Map();
			this.fitRequests = /* @__PURE__ */ new Map();
			this.ownFits = /* @__PURE__ */ new Set();
			this.flipFrom = null;
			this.gridEntered = false;
			this.frameTick = 0;
			this._lastGridPushAt = 0;
			this.thumbs = /* @__PURE__ */ new Map();
			this.thumbWidth = THUMB_WIDTH;
			this.thumbsObj = {};
			this.thumbPending = /* @__PURE__ */ new Map();
			this.thumbFailed = /* @__PURE__ */ new Map();
			this.thumbQueue = [];
			this.thumbActive = 0;
			this.thumbDone = /* @__PURE__ */ new Map();
			this.thumbDead = /* @__PURE__ */ new Set();
			this._thumb404Notified = false;
			this._zoomHint = null;
			this._zoomHintTimer = null;
			this._pointerState = null;
			var self = this;
			this.keyboardProxy = createKeyboardProxy(function(targetId, type, params) {
				self.sendInput(targetId, type, params);
			});
			this.dismissedGuides = {
				login: false,
				captcha: false
			};
		}
		LivePreviewController.prototype._initialState = function() {
			return {
				spaces: [],
				pinned: null,
				selectedTabId: null,
				currentTargetId: null,
				currentSpace: null,
				liveCount: 0,
				emptyReason: "",
				busy: false,
				showLoginGuide: false,
				captchaKind: null,
				historyOpen: false,
				view: "focus",
				pages: [],
				others: [],
				scoped: false,
				othersOpen: false,
				agentActiveId: null,
				fitMode: false,
				thumbs: {},
				frameTick: 0,
				zoomHint: null,
				wiringStale: false,
				ghost: null,
				backend: "cdp",
				streamState: "idle",
				streamMessage: "",
				streamGeneration: 0,
				streamMime: "video/mp4; codecs=\"avc1.42E01E\"",
				relayDisabled: false
			};
		};
		LivePreviewController.prototype.subscribe = function(cb) {
			return this.store.subscribe(cb);
		};
		LivePreviewController.prototype.getSnapshot = function() {
			return this.store.getSnapshot();
		};
		LivePreviewController.prototype._recompute = function() {
			this._refreshScope();
			var pages = this.pages;
			var hasPage = pages.some(function(s) {
				return s.url && !s.url.startsWith("about:");
			});
			var captchaHit = pages.find(function(s) {
				return s.humanCheck && s.humanCheck.detected;
			});
			var activeOwn = pages.find(function(s) {
				return s.active === true;
			});
			this.agentActiveId = activeOwn ? activeOwn.targetId : null;
			this.lastSawActive = pages.some(function(s) {
				return Date.now() - (s.lastActive || 0) <= ACTIVE_WINDOW_MS;
			});
			var self = this;
			var currentSpace = null;
			var currentTargetId = null;
			var withStill = function(space) {
				if (!space || space.thumbnail) return space;
				var cached = self.frameCache.get(space.targetId);
				if (cached) return Object.assign({}, space, { thumbnail: cached });
				var still = self.thumbs.get(space.targetId);
				return still ? Object.assign({}, space, { thumbnail: still.url }) : space;
			};
			if (this.pinned) {
				var pinnedId = this.pinned.targetId;
				currentSpace = withStill(this.lastList.find(function(s) {
					return s.targetId === pinnedId;
				}) || this.pinned);
				currentTargetId = pinnedId;
			} else if (this.selectedTabId !== null) {
				currentTargetId = this.selectedTabId;
				currentSpace = withStill(this.lastList.find(function(s) {
					return s.targetId === currentTargetId;
				}) || {
					targetId: currentTargetId,
					provisional: true
				});
			} else {
				var activeMarked = activeOwn;
				if (!activeMarked && pages.length > 0) activeMarked = pages.slice().sort(function(a, b) {
					return (b.lastActive || 0) - (a.lastActive || 0);
				})[0];
				if (activeMarked) {
					currentSpace = withStill(activeMarked);
					currentTargetId = activeMarked.targetId;
				}
			}
			this.currentActiveId = currentTargetId;
			this.wiringStale = currentTargetId != null && this.liveImgTargetId !== currentTargetId;
			if (this.viewMode === "auto" && pages.length > 0) this.viewMode = initialView(pages.length);
			var stale = fitsToRelease(this.visible && !this.historyOpen && this.viewMode !== "grid" && this.backend !== "ffmpeg" ? currentTargetId : null, this.ownFits);
			for (var si = 0; si < stale.length; si++) this._restoreFit(stale[si]);
			this._pruneThumbs();
			var showLogin = hasPage && !captchaHit && !this.dismissedGuides.login;
			var captchaKind = captchaHit && !this.dismissedGuides.captcha ? captchaHit.humanCheck.kind || "captcha" : null;
			this.store.update(function(s) {
				s.spaces = self.lastList;
				s.pinned = self.pinned;
				s.selectedTabId = self.selectedTabId;
				s.currentTargetId = currentTargetId;
				s.currentSpace = currentSpace;
				s.liveCount = self.liveCount;
				s.emptyReason = self.emptyReason;
				s.busy = self.lastSawActive;
				s.showLoginGuide = showLogin;
				s.captchaKind = captchaKind;
				s.historyOpen = self.historyOpen;
				s.zoomHint = self._zoomHint;
				s.wiringStale = self.wiringStale;
				s.backend = self.backend;
				s.streamState = self.streamState;
				s.streamMessage = self.streamMessage;
				s.streamGeneration = self.streamGeneration;
				s.streamMime = self.streamMime;
				s.relayDisabled = frameRelayDisabled;
				s.pages = self.pages;
				s.others = self.others;
				s.scoped = self.scope.scoped;
				s.othersOpen = self.othersOpen;
				s.agentActiveId = self.agentActiveId;
				s.fitMode = self.fitMode;
				s.view = self.viewMode === "grid" ? "grid" : "focus";
				s.thumbs = self.thumbsObj;
				s.frameTick = self.frameTick;
			});
			this._syncWatch(currentTargetId);
			this._ensureThumbs();
		};
		LivePreviewController.prototype.start = function() {
			document.addEventListener("visibilitychange", this.onDocumentVisibility);
			var self = this;
			this.offRelayWatch = frameRelaySubscribe(function(disabled) {
				self._onRelayChange(disabled);
			});
			this._recompute();
			if (this.visible) {
				this.refresh();
				this.openStream();
			}
		};
		LivePreviewController.prototype._onRelayChange = function(disabled) {
			if (this.disposed) return;
			if (disabled) {
				this.closeStream();
				this._destroyVideo();
				this._stopWatch(false);
				this.lastList = [];
				this.pageMeta.clear();
				this.frameCache.clear();
				this._disposeThumbs();
				this.streamState = "idle";
				this.streamMessage = "";
			}
			this._recompute();
			if (!disabled && this.visible) {
				this.refresh();
				this.openStream();
				this._syncWatch(this.currentActiveId);
			}
		};
		LivePreviewController.prototype.dispose = function() {
			this.disposed = true;
			this.releaseFits();
			this.keyboardProxy.dispose();
			if (this.offRelayWatch) {
				try {
					this.offRelayWatch();
				} catch (e) {}
				this.offRelayWatch = null;
			}
			if (this.liveFlushRaf != null) try {
				window.cancelAnimationFrame(this.liveFlushRaf);
			} catch (e) {}
			if (this.followTimer) window.clearTimeout(this.followTimer);
			if (this.reconnectFallbackTimer) window.clearTimeout(this.reconnectFallbackTimer);
			if (this._zoomHintTimer) window.clearTimeout(this._zoomHintTimer);
			if (this._maxWidthTimer) window.clearTimeout(this._maxWidthTimer);
			this._maxWidthTimer = null;
			document.removeEventListener("visibilitychange", this.onDocumentVisibility);
			if (this.watchStopTimer) window.clearTimeout(this.watchStopTimer);
			this._stopWatch(true);
			this._destroyVideo();
			this.closeStream();
			this._disposeThumbs();
		};
		LivePreviewController.prototype._handleDocumentVisibility = function() {
			this.documentVisible = document.visibilityState !== "hidden";
			if (this.documentVisible && this.visible) {
				this.refresh();
				if (!this.sse) this.openStream();
				this._syncWatch(this.currentActiveId);
			}
		};
		LivePreviewController.prototype.setVisible = function(v) {
			this.visible;
			this.visible = v;
			if (v) {
				this.refresh();
				this.openStream();
				this._syncWatch(this.currentActiveId);
			} else {
				this.closeStream();
				this._stopWatch(false);
				this._destroyVideo();
			}
		};
		LivePreviewController.prototype.scheduleMaxWidthRefresh = function() {
			var self = this;
			if (this.disposed || this._maxWidthTimer) return;
			this._maxWidthTimer = window.setTimeout(function() {
				self._maxWidthTimer = null;
				if (self.disposed || !self.visible || !self.watchStarted || self.watchTargetId == null) return;
				var applied = self.watchMaxWidth || 0;
				var next = self.maxWidthHint || 0;
				if (!(applied > 0) || !(next > 0)) return;
				if (Math.abs(next - applied) < applied * .2) return;
				var target = self.watchTargetId;
				self.watchStarted = false;
				self._syncWatch(target);
			}, 700);
		};
		LivePreviewController.prototype._requestWatch = function(action, body) {
			if (this.watchRequest) return null;
			var self = this;
			this.watchRequest = egoWatch(action, body).finally(function() {
				self.watchRequest = null;
			});
			return this.watchRequest;
		};
		LivePreviewController.prototype._applyCaptureStatus = function(status) {
			if (!status || typeof status !== "object") return;
			if (Number.isFinite(status.generation) && status.generation < this.streamGeneration) return;
			if (status.generation === this.streamGeneration && this.streamState === "streaming" && status.state === "starting") return;
			var nextBackend = status.backend || this.backend;
			var nextGeneration = status.generation ?? this.streamGeneration;
			var nextState = status.state || this.streamState;
			var generationChanged = this.streamGeneration !== nextGeneration;
			if ("targetId" in status) this.streamTargetId = status.targetId;
			this.backend = nextBackend;
			this.streamState = nextState;
			this.streamMessage = status.message || status.code || "";
			this.streamGeneration = nextGeneration;
			this.streamMime = status.mime || this.streamMime;
			if (generationChanged || this.backend !== "ffmpeg") this._destroyVideo();
			this._recompute();
			if (nextState === "failed" && !this.captureRetryTimer && this.visible && !this.disposed) {
				var self = this;
				this.captureRetryTimer = window.setTimeout(function() {
					self.captureRetryTimer = null;
					if (self.disposed || !self.visible) return;
					self.watchStarted = false;
					self.watchTargetId = null;
					self.refresh();
				}, 1200);
			}
		};
		LivePreviewController.prototype._syncWatch = function(targetId, activate) {
			if (this.disposed || !this.visible || !targetId) return;
			var self = this;
			if (this.watchStopTimer) {
				window.clearTimeout(this.watchStopTimer);
				this.watchStopTimer = null;
			}
			var action = this.watchStarted ? "switch" : "start";
			if (this.watchStarted && this.watchTargetId === targetId && activate !== true) return;
			var body = {
				clientId: this.clientId,
				targetId,
				maxWidth: this.maxWidthHint,
				...activate === true ? { activate: true } : {}
			};
			var request = this._requestWatch(action, body);
			if (!request) {
				this.watchRequest.finally(function() {
					self._syncWatch(targetId);
				});
				return;
			}
			request.then(function(status) {
				self.watchStarted = status && status.ok !== false;
				self.watchTargetId = status && status.targetId || targetId;
				self.watchMaxWidth = self.maxWidthHint;
				if (self.watchTargetId !== targetId) {
					self.selectedTabId = null;
					self.currentActiveId = self.watchTargetId;
				}
				self._applyCaptureStatus(status);
				if (!self.visible) self._stopWatch(true);
			}).catch(function() {});
		};
		LivePreviewController.prototype._stopWatch = function(immediate) {
			var self = this;
			var stop = function() {
				self.watchStopTimer = null;
				if (!self.watchStarted && !self.watchRequest) return;
				self.watchStarted = false;
				self.watchTargetId = null;
				egoWatch("stop", { clientId: self.clientId }).catch(function() {});
			};
			if (immediate) stop();
			else {
				if (this.watchStopTimer) window.clearTimeout(this.watchStopTimer);
				this.watchStopTimer = window.setTimeout(stop, 1500);
			}
		};
		LivePreviewController.prototype._destroyVideo = function() {
			if (this.videoCleanup) try {
				this.videoCleanup();
			} catch (e) {}
			this.videoCleanup = null;
			this.liveVideo = null;
		};
		LivePreviewController.prototype.setLiveVideo = function(video, targetId) {
			this._destroyVideo();
			this.pendingLiveFrame = null;
			this.liveVideo = video;
			this.liveImg = video;
			this.liveImgTargetId = targetId;
			if (!video || this.streamTargetId !== targetId || this.backend !== "ffmpeg" || this.streamState !== "streaming") return;
			var self = this;
			this.videoCleanup = createMsePlayer(video, this.streamGeneration, this.streamMime, function(message) {
				self.streamState = "failed";
				self.streamMessage = message;
				self._recompute();
			});
		};
		LivePreviewController.prototype.setLiveImg = function(img, targetId) {
			var targetChanged = this.liveImg !== img || this.liveImgTargetId !== targetId;
			this.liveImg = img;
			this.liveImgTargetId = targetId;
			if (targetChanged) {
				this.pendingLiveFrame = null;
				this.liveBufferGeneration = (this.liveBufferGeneration || 0) + 1;
				this.liveBufferPending = null;
				this.liveBufferLoading = false;
				this.liveBufferIndex = 0;
			}
			if (img && targetId != null && targetChanged) {
				var cached = this.frameCache.get(targetId);
				if (cached) try {
					img.src = cached;
				} catch (e) {}
				this._seedLiveBuffers(cached || img.getAttribute("src"));
			}
		};
		LivePreviewController.prototype.setLiveBuffers = function(buffers) {
			this.liveBuffers = buffers && buffers.length === 2 ? buffers : null;
			this.liveBufferIndex = 0;
			this.liveBufferLoading = false;
			this.liveBufferPending = null;
			this.liveBufferGeneration = (this.liveBufferGeneration || 0) + 1;
			if (!this.liveBuffers) return;
			var seed = this.frameCache.get(this.liveImgTargetId) || this.liveImg && this.liveImg.getAttribute("src");
			this._seedLiveBuffers(seed);
		};
		LivePreviewController.prototype._seedLiveBuffers = function(seed) {
			var buffers = this.liveBuffers;
			if (!buffers) return;
			for (var i = 0; i < 2; i++) {
				var el = buffers[i];
				if (!el) continue;
				try {
					el.style.opacity = i === 0 ? "1" : "0";
				} catch (e) {}
				if (seed) try {
					el.src = seed;
				} catch (e) {}
				else try {
					el.removeAttribute("src");
				} catch (e) {}
			}
			this.liveBufferIndex = 0;
		};
		LivePreviewController.prototype._presentLiveFrame = function(dataUrl) {
			if (!dataUrl) return;
			if (!this.liveBuffers) {
				if (this.liveImg) try {
					this.liveImg.src = dataUrl;
				} catch (e) {}
				return;
			}
			if (this.liveBufferLoading) {
				this.liveBufferPending = dataUrl;
				return;
			}
			var nextIndex = 1 - this.liveBufferIndex;
			var next = this.liveBuffers[nextIndex];
			var current = this.liveBuffers[this.liveBufferIndex];
			if (!next) return;
			var self = this;
			var generation = this.liveBufferGeneration || 0;
			var settled = false;
			var settle = function(ok) {
				if (settled) return;
				settled = true;
				if (generation !== (self.liveBufferGeneration || 0) || !self.liveBuffers || self.liveBuffers[nextIndex] !== next) return;
				self.liveBufferLoading = false;
				if (ok) {
					try {
						next.style.opacity = "1";
						if (current) current.style.opacity = "0";
					} catch (e) {}
					self.liveBufferIndex = nextIndex;
				}
				if (self.liveBufferPending) {
					var pending = self.liveBufferPending;
					self.liveBufferPending = null;
					self._presentLiveFrame(pending);
				}
			};
			this.liveBufferLoading = true;
			try {
				next.onload = function() {
					settle(true);
				};
				next.onerror = function() {
					settle(false);
				};
				next.src = dataUrl;
			} catch (e) {
				settle(false);
			}
			try {
				if (next.decode) next.decode().then(function() {
					settle(true);
				}, function() {
					settle(false);
				});
			} catch (e) {}
		};
		LivePreviewController.prototype.refresh = function() {
			var self = this;
			if (frameRelayDisabled) {
				self.lastList = [];
				self.pageMeta.clear();
				self.frameCache.clear();
				self._recompute();
				return;
			}
			(async function() {
				try {
					var res = await fetch(SPACES_ROUTE, { cache: "no-store" });
					var data = null;
					try {
						data = await res.json();
					} catch (e) {}
					if (self.disposed) return;
					if (!res.ok || !data || data.ok !== true) {
						self._renderEmpty(data && data.reason);
						return;
					}
					if (typeof data.defaultSpace === "string" || Number.isSafeInteger(data.defaultSpace)) self.defaultSpace = data.defaultSpace;
					if (typeof data.sessionScopedSpaces === "boolean") self.sessionScopedSpaces = data.sessionScopedSpaces;
					self._applyCaptureStatus(data.capture);
					self._processSpaces(data.spaces);
				} catch (e) {
					self._renderEmpty();
				}
			})();
		};
		LivePreviewController.prototype._renderEmpty = function(reason) {
			this.emptyReason = typeof reason === "string" && reason ? reason : "";
			this.pinned = null;
			this.selectedTabId = null;
			this._processSpaces([]);
		};
		LivePreviewController.prototype._showGhost = function(payload) {
			if (!payload || !Number.isFinite(payload.x) || !Number.isFinite(payload.y)) return;
			var self = this;
			this.ghostSeq = (this.ghostSeq || 0) + 1;
			var seq = this.ghostSeq;
			var vw = Number.isFinite(payload.w) && payload.w > 0 ? payload.w : null;
			var vh = Number.isFinite(payload.h) && payload.h > 0 ? payload.h : null;
			var left = null;
			var top = null;
			try {
				var box = this.liveImg && this.liveImg.parentElement;
				var rect = box ? box.getBoundingClientRect() : null;
				if (rect && rect.width > 0 && rect.height > 0 && vw && vh) {
					var scale = Math.min(rect.width / vw, rect.height / vh);
					var contentW = vw * scale;
					var contentH = vh * scale;
					left = ((rect.width - contentW) / 2 + payload.x * scale) / rect.width * 100;
					top = ((rect.height - contentH) / 2 + payload.y * scale) / rect.height * 100;
				}
			} catch (e) {}
			var ghost = {
				x: payload.x,
				y: payload.y,
				left: left === null ? vw ? Math.max(0, Math.min(1, payload.x / vw)) * 100 : 50 : left,
				top: top === null ? vh ? Math.max(0, Math.min(1, payload.y / vh)) * 100 : 50 : top,
				kind: payload.kind === "click" ? "click" : "hover",
				seq
			};
			this.store.update(function(s) {
				s.ghost = ghost;
			});
			window.setTimeout(function() {
				if (seq !== self.ghostSeq) return;
				self.store.update(function(s) {
					s.ghost = null;
				});
			}, 1600);
		};
		LivePreviewController.prototype._processSpaces = function(spaces) {
			if (this.disposed) return;
			this.lastList = Array.isArray(spaces) ? spaces : [];
			this._applyFitHolds();
			for (var i = 0; i < this.lastList.length; i++) {
				var s = this.lastList[i];
				var prev = this.pageMeta.get(s.targetId) || { targetId: s.targetId };
				var meta = {
					url: s.url,
					title: s.title,
					targetId: s.targetId
				};
				if (Number.isFinite(s.viewportW)) meta.vw = s.viewportW;
				else if (prev.vw !== void 0) meta.vw = prev.vw;
				if (Number.isFinite(s.viewportH)) meta.vh = s.viewportH;
				else if (prev.vh !== void 0) meta.vh = prev.vh;
				this.pageMeta.set(s.targetId, meta);
			}
			var liveIds = new Set(this.lastList.map(function(s) {
				return s.targetId;
			}));
			var pm = this.pageMeta;
			pm.forEach(function(_, id) {
				if (!liveIds.has(id)) pm.delete(id);
			});
			var fc = this.frameCache;
			fc.forEach(function(_, id) {
				if (!liveIds.has(id)) fc.delete(id);
			});
			var holds = this.fitHold;
			holds.forEach(function(_, id) {
				if (!liveIds.has(id)) holds.delete(id);
			});
			if (this.selectedTabId !== null && !liveIds.has(this.selectedTabId) && Date.now() - this.selectedAt > SELECT_GRACE_MS) this.selectedTabId = null;
			this.liveCount = this.lastList.length;
			if (this.liveCount > 0) this.emptyReason = "";
			this._recompute();
		};
		LivePreviewController.prototype.openStream = function() {
			if (this.disposed || !this.visible || frameRelayDisabled) return;
			var self = this;
			refreshHostStatus(true).then(function(snapshot) {
				if (self.disposed || !self.visible || frameRelayDisabled) return;
				var status = snapshot && snapshot.watch;
				if (frameRelayOff(status)) {
					self.closeStream();
					self._destroyVideo();
					self._recompute();
					return;
				}
				self._applyCaptureStatus(status);
				self._connectStream();
			}).catch(function() {
				if (!self.disposed && self.visible && !frameRelayDisabled) self._connectStream();
			});
		};
		LivePreviewController.prototype._connectStream = function() {
			if (this.disposed || frameRelayDisabled || this.sse) return;
			var self = this;
			this.closeStream();
			try {
				this.sse = new EventSource(egoRoute("/api/ego/stream"));
			} catch (e) {
				return;
			}
			this.sse.addEventListener("frame", function(ev) {
				try {
					var m = JSON.parse(ev.data);
					if (!m || !m.targetId || !m.data) return;
					if (Number.isFinite(m.vw) && Number.isFinite(m.vh)) {
						var cur = self.pageMeta.get(m.targetId) || { targetId: m.targetId };
						self.pageMeta.set(m.targetId, Object.assign({}, cur, {
							vw: m.vw,
							vh: m.vh
						}));
					}
					self.applyFrame(m.targetId, "data:image/jpeg;base64," + m.data, m.vw, m.vh);
				} catch (e) {}
			});
			this.sse.addEventListener("spaces", function(ev) {
				if (self.disposed) return;
				try {
					var list = JSON.parse(ev.data);
					if (Array.isArray(list)) {
						self._processSpaces(list);
						refreshHostStatus();
					}
				} catch (e) {}
			});
			this.sse.addEventListener("capture-status", function(ev) {
				try {
					self._applyCaptureStatus(JSON.parse(ev.data));
				} catch (e) {}
			});
			this.sse.addEventListener("cursor", function(ev) {
				try {
					self._showGhost(JSON.parse(ev.data));
				} catch (e) {}
			});
			this.sse.onerror = function() {
				if (self.reconnectFallbackTimer) return;
				self.reconnectFallbackTimer = window.setTimeout(function() {
					self.reconnectFallbackTimer = null;
					if (self.disposed || !self.visible) return;
					self.refresh();
				}, 1500);
			};
		};
		LivePreviewController.prototype.closeStream = function() {
			try {
				if (this.sse) this.sse.close();
			} catch (e) {}
			this.sse = null;
		};
		LivePreviewController.prototype.applyFrame = function(targetId, dataUrl, vw, vh) {
			if (this.disposed) return;
			var firstFrame = !this.frameCache.has(targetId);
			this.frameCache.delete(targetId);
			this.frameCache.set(targetId, dataUrl);
			var MAX_CACHED_FRAMES = 12;
			if (this.frameCache.size > MAX_CACHED_FRAMES) {
				var self = this;
				this.frameCache.forEach(function(_, id) {
					if (self.frameCache.size <= MAX_CACHED_FRAMES) return;
					if (id === targetId || id === self.liveImgTargetId) return;
					self.frameCache.delete(id);
				});
			}
			if (Number.isFinite(vw) && Number.isFinite(vh)) {
				var cur = this.pageMeta.get(targetId) || { targetId };
				this.pageMeta.set(targetId, Object.assign({}, cur, {
					vw,
					vh
				}));
			}
			if (this.viewMode === "grid") this._noteGridFrame();
			else if (firstFrame && targetId === this.currentActiveId) this._recompute();
			if (this.backend === "cdp" && this.liveImg && this.liveImgTargetId === targetId) {
				var self2 = this;
				this.pendingLiveFrame = dataUrl;
				if (!this.liveFlushRaf && !this.disposed) this.liveFlushRaf = window.requestAnimationFrame(function() {
					self2.liveFlushRaf = null;
					if (self2.disposed || !self2.liveImg || self2.pendingLiveFrame == null) return;
					var frameUrl = self2.pendingLiveFrame;
					self2.pendingLiveFrame = null;
					self2._presentLiveFrame(frameUrl);
				});
				return;
			}
			if (!this.pinned && this.selectedTabId === null && targetId === this.agentActiveId) {
				var now = Date.now();
				if (now - this.lastFrameAt >= FRAME_FOLLOW_MIN_MS) {
					this.lastFrameAt = now;
					if (this.followTimer) window.clearTimeout(this.followTimer);
					var self3 = this;
					this.followTimer = window.setTimeout(function() {
						if (self3.disposed || self3.pinned || self3.selectedTabId !== null) return;
						if (self3.liveImg && self3.liveImgTargetId === targetId) return;
						if (!self3.pageMeta.get(targetId)) return;
						self3.currentActiveId = targetId;
						self3._recompute();
					}, 0);
				}
			}
		};
		LivePreviewController.prototype.sendInput = function(targetId, type, params) {
			if (!!!targetId || this.disposed || type !== "mouseReleased" && type !== "keyUp" && !this.visible) return;
			var self = this;
			fetch(INPUT_ROUTE, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(Object.assign({
					targetId,
					type
				}, params))
			}).then(function(res) {
				if (res.status === 409) {
					self.liveImgTargetId = null;
					self._pointerState = null;
					self.refresh();
				}
			}).catch(function() {});
		};
		LivePreviewController.prototype.noteViewport = function(targetId, width, height) {
			if (!targetId || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return;
			var prev = this.pageMeta.get(targetId) || { targetId };
			this.pageMeta.set(targetId, Object.assign({}, prev, {
				vw: Math.round(width),
				vh: Math.round(height)
			}));
			this._recompute();
		};
		LivePreviewController.prototype.browserXY = function(e) {
			if (this.liveImgTargetId == null || !this.liveImg) return null;
			var m = this.pageMeta.get(this.liveImgTargetId);
			var vw = m && m.vw, vh = m && m.vh;
			if (!Number.isFinite(vw) || !Number.isFinite(vh)) return null;
			var img = this.liveImg;
			var rect = img.getBoundingClientRect();
			var natW = img.naturalWidth || img.videoWidth || rect.width;
			var natH = img.naturalHeight || img.videoHeight || rect.height;
			if (!natW || !natH) return null;
			var scale = Math.min(rect.width / natW, rect.height / natH);
			var contentW = natW * scale;
			var contentH = natH * scale;
			var ox = (rect.width - contentW) / 2;
			var oy = (rect.height - contentH) / 2;
			var rx = e.clientX - rect.left - ox;
			var ry = e.clientY - rect.top - oy;
			return {
				x: rx / contentW * vw,
				y: ry / contentH * vh
			};
		};
		LivePreviewController.prototype.pinTo = function(space) {
			if (this.disposed) return;
			this.pinned = space;
			this.selectedTabId = null;
			this.viewMode = "focus";
			this._recompute();
		};
		LivePreviewController.prototype.unpin = function() {
			this.pinned = null;
			this._recompute();
		};
		LivePreviewController.prototype.closeTab = function(targetId) {
			var self = this;
			return (async function() {
				var parsed = null;
				try {
					var res = await fetchEgo(EGO_CLOSE_ROUTE, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify({ targetId })
					});
					try {
						parsed = await res.json();
					} catch (e) {}
					if (!res.ok || !parsed || parsed.ok !== true) {
						self._notice(parsed && parsed.error || wt("actionFailed"));
						return { ok: false };
					}
				} catch (e) {
					self._notice(wt("actionFailed"));
					return { ok: false };
				}
				if (self.selectedTabId === targetId) {
					self.selectedTabId = null;
					self.pinned = null;
				}
				self.refresh();
				return { ok: true };
			})();
		};
		LivePreviewController.prototype.toggleHistory = function() {
			this.historyOpen = !this.historyOpen;
			this._recompute();
		};
		LivePreviewController.prototype._notice = function(text) {
			if (this.disposed || !this.noticeSink) return;
			try {
				this.noticeSink(text);
			} catch (e) {}
		};
		LivePreviewController.prototype.openPage = function(targetId, fromRect, opts) {
			if (this.disposed || !targetId) return;
			this.flipFrom = fromRect ? {
				rect: fromRect,
				at: Date.now()
			} : null;
			this.viewMode = "focus";
			this.selectedTabId = targetId;
			this.selectedAt = Date.now();
			this.pinned = null;
			this.historyOpen = false;
			this.fitMode = !!(opts && opts.fit === true);
			this._recompute();
			this._syncWatch(targetId, true);
		};
		LivePreviewController.prototype.showGrid = function() {
			if (this.disposed) return;
			this.viewMode = "grid";
			this.historyOpen = false;
			this.fitMode = false;
			this._recompute();
		};
		LivePreviewController.prototype.showFocus = function() {
			if (this.disposed) return;
			this.viewMode = "focus";
			this._recompute();
		};
		LivePreviewController.prototype.followAgent = function() {
			if (this.disposed) return;
			this.selectedTabId = null;
			this.pinned = null;
			this._recompute();
		};
		LivePreviewController.prototype.toggleOthers = function() {
			this.othersOpen = !this.othersOpen;
			this._recompute();
		};
		LivePreviewController.prototype.setSessionId = function(sessionId) {
			if (this.disposed || typeof sessionId !== "string" || sessionId === "" || sessionId === this.sessionId) return;
			this.sessionId = sessionId;
			this.viewMode = "auto";
			this.selectedTabId = null;
			this.pinned = null;
			this.historyOpen = false;
			this.othersOpen = false;
			this.fitMode = false;
			this._recompute();
		};
		LivePreviewController.prototype._refreshScope = function() {
			this.groups = groupPages(this.lastList, Date.now(), ACTIVE_WINDOW_MS);
			this.scope = scopeGroups(this.groups, this.sessionId, this.defaultSpace, this.sessionScopedSpaces);
			this.pages = scopePages(this.scope, this.lastList);
			this.others = this.scope.others;
		};
		LivePreviewController.prototype.fitPage = function(targetId, fit) {
			var self = this;
			if (fit) this.ownFits.add(targetId);
			var body = fit ? {
				targetId,
				...fit
			} : {
				targetId,
				clear: true
			};
			var request = (this.fitRequests.get(targetId) || Promise.resolve()).then(async function() {
				if (fit && (self.disposed || !self.ownFits.has(targetId))) return { ok: true };
				try {
					var res = await fetchEgo(VIEWPORT_ROUTE, {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: JSON.stringify(body),
						keepalive: !fit
					});
					var parsed = await res.json().catch(function() {
						return null;
					});
					if (res.ok && parsed && parsed.ok === true) {
						if (!self.disposed) {
							var applied = fit ? pageFit({ fit: {
								...parsed.viewport,
								deviceScaleFactor: parsed.deviceScaleFactor
							} }) : null;
							self.fitHold.set(targetId, {
								fit: applied,
								at: Date.now()
							});
							self._applyFitHolds();
							if (applied) self.noteViewport(targetId, applied.width, applied.height);
							else self._recompute();
						}
						return { ok: true };
					}
					return {
						ok: false,
						status: res.status,
						error: parsed && parsed.error
					};
				} catch (error) {
					return { ok: false };
				}
			}).then(function(result) {
				if (self.fitRequests.get(targetId) === request) {
					self.fitRequests.delete(targetId);
					if (!result.ok && fit && !self.disposed && self.currentActiveId === targetId) self.setFitMode(false);
				}
				return result;
			});
			this.fitRequests.set(targetId, request);
			return request;
		};
		LivePreviewController.prototype.setFitMode = function(on) {
			if (this.disposed || this.fitMode === on) return;
			this.fitMode = on;
			this._recompute();
		};
		LivePreviewController.prototype._restoreFit = function(targetId) {
			this.ownFits.delete(targetId);
			return this.fitPage(targetId, null);
		};
		LivePreviewController.prototype.releaseFits = function() {
			var self = this;
			this.fitMode = false;
			this.ownFits.forEach(function(id) {
				self._restoreFit(id);
			});
			if (!this.disposed) this._recompute();
		};
		LivePreviewController.prototype._applyFitHolds = function() {
			if (this.fitHold.size === 0) return;
			var self = this;
			var now = Date.now();
			this.lastList = this.lastList.map(function(page) {
				var hold = self.fitHold.get(page.targetId);
				if (!hold) return page;
				var reported = pageFit(page);
				if ((hold.fit === null ? reported === null : fitIsCurrent(reported, hold.fit)) || now - hold.at > FIT_HOLD_MS) {
					self.fitHold.delete(page.targetId);
					return page;
				}
				return Object.assign({}, page, hold.fit ? {
					fit: hold.fit,
					viewportW: hold.fit.width,
					viewportH: hold.fit.height
				} : { fit: null });
			});
		};
		LivePreviewController.prototype.noteReleased = function() {
			if (this.disposed) return;
			this.lastList = [];
			this.pageMeta.clear();
			this.frameCache.clear();
			this.fitHold.clear();
			this.ownFits.clear();
			this.fitMode = false;
			this._disposeThumbs();
			this.selectedTabId = null;
			this.pinned = null;
			this.watchStarted = false;
			this.watchTargetId = null;
			this._recompute();
		};
		LivePreviewController.prototype._noteGridFrame = function() {
			var now = Date.now();
			if (now - this._lastGridPushAt < GRID_FRAME_MIN_MS) return;
			this._lastGridPushAt = now;
			this.frameTick += 1;
			var self = this;
			this.store.update(function(s) {
				s.frameTick = self.frameTick;
			});
		};
		LivePreviewController.prototype._ensureThumbs = function() {
			if (this.disposed || !this.visible || frameRelayDisabled || this.historyOpen) return;
			var wanted = this.pages.slice();
			if (this.viewMode === "grid" && this.othersOpen) this.others.forEach(function(group) {
				wanted = wanted.concat(group.pages);
			});
			for (var i = 0; i < wanted.length; i++) {
				var page = wanted[i];
				if (!page || page.targetId === this.currentActiveId) continue;
				if (!page.url || page.url === "about:blank") continue;
				if (this.thumbDead.has(page.targetId)) continue;
				var key = thumbKey(page);
				if (!stillNeedsFetch({
					fetchedKey: this.thumbDone.get(page.targetId),
					pendingKey: this.thumbPending.get(page.targetId),
					failed: this.thumbFailed.get(page.targetId)
				}, key, Date.now(), THUMB_RETRY_MS)) continue;
				this.thumbPending.set(page.targetId, key);
				this.thumbQueue.push({
					targetId: page.targetId,
					key,
					width: this.thumbWidth
				});
			}
			this._drainThumbs();
		};
		LivePreviewController.prototype.setThumbWidth = function(width) {
			if (this.disposed || this.thumbWidth === width) return;
			this.thumbWidth = width;
			this._ensureThumbs();
		};
		LivePreviewController.prototype._drainThumbs = function() {
			var self = this;
			while (this.thumbActive < THUMB_CONCURRENCY && this.thumbQueue.length > 0) {
				var job = this.thumbQueue.shift();
				if (this.thumbPending.get(job.targetId) !== job.key) continue;
				this.thumbActive += 1;
				this._fetchThumb(job).then(function() {
					self.thumbActive -= 1;
					self._drainThumbs();
				});
			}
		};
		LivePreviewController.prototype._fetchThumb = function(job) {
			var self = this;
			var abort = typeof AbortController === "function" ? new AbortController() : null;
			var timer = window.setTimeout(function() {
				if (abort) abort.abort();
			}, THUMB_TIMEOUT_MS);
			return fetchEgo(THUMB_ROUTE + "?targetId=" + encodeURIComponent(job.targetId) + "&w=" + job.width, {
				cache: "no-store",
				signal: abort ? abort.signal : void 0
			}).then(function(res) {
				if (!res.ok || !/^image\//.test(res.headers.get("content-type") || "")) {
					var err = /* @__PURE__ */ new Error("no thumbnail");
					err.status = res.status;
					throw err;
				}
				return res.blob();
			}).then(function(blob) {
				if (self.disposed || self.thumbPending.get(job.targetId) !== job.key) return;
				var previous = self.thumbs.get(job.targetId);
				self.thumbs.delete(job.targetId);
				self.thumbs.set(job.targetId, {
					key: job.key,
					url: URL.createObjectURL(blob)
				});
				if (previous) self._revokeLater(previous.url);
				self.thumbDone.set(job.targetId, job.key);
				var budget = stillBudget(self.lastList.length, THUMB_MAX);
				while (self.thumbs.size > budget) {
					var oldest = self.thumbs.keys().next().value;
					self._revokeLater(self.thumbs.get(oldest).url);
					self.thumbs.delete(oldest);
				}
				self.thumbFailed.delete(job.targetId);
				self._rebuildThumbsObj();
				self._recompute();
			}).catch(function(err) {
				if (err && err.status === 404) {
					self.thumbDead.add(job.targetId);
					if (!self._thumb404Notified) {
						self._thumb404Notified = true;
						self._notice(wt("sizeApiOutdated"));
					}
				} else self.thumbFailed.set(job.targetId, {
					key: job.key,
					at: Date.now()
				});
			}).then(function() {
				window.clearTimeout(timer);
				if (self.thumbPending.get(job.targetId) === job.key) self.thumbPending.delete(job.targetId);
			});
		};
		LivePreviewController.prototype._rebuildThumbsObj = function() {
			var obj = {};
			this.thumbs.forEach(function(entry, id) {
				obj[id] = entry.url;
			});
			this.thumbsObj = obj;
		};
		LivePreviewController.prototype._revokeLater = function(url) {
			window.setTimeout(function() {
				try {
					URL.revokeObjectURL(url);
				} catch (e) {}
			}, 1500);
		};
		LivePreviewController.prototype._pruneThumbs = function() {
			if (this.thumbs.size === 0 && this.thumbPending.size === 0 && this.thumbFailed.size === 0 && this.thumbDone.size === 0 && this.thumbDead.size === 0) return;
			var live = new Set(this.lastList.map(function(p) {
				return p.targetId;
			}));
			var self = this;
			var changed = false;
			this.thumbs.forEach(function(entry, id) {
				if (live.has(id)) return;
				self._revokeLater(entry.url);
				self.thumbs.delete(id);
				changed = true;
			});
			this.thumbPending.forEach(function(_, id) {
				if (!live.has(id)) self.thumbPending.delete(id);
			});
			this.thumbFailed.forEach(function(_, id) {
				if (!live.has(id)) self.thumbFailed.delete(id);
			});
			this.thumbDone.forEach(function(_, id) {
				if (!live.has(id)) self.thumbDone.delete(id);
			});
			this.thumbDead.forEach(function(id) {
				if (!live.has(id)) self.thumbDead.delete(id);
			});
			if (changed) this._rebuildThumbsObj();
		};
		LivePreviewController.prototype._disposeThumbs = function() {
			this.thumbs.forEach(function(entry) {
				try {
					URL.revokeObjectURL(entry.url);
				} catch (e) {}
			});
			this.thumbs.clear();
			this.thumbPending.clear();
			this.thumbFailed.clear();
			this.thumbDone.clear();
			this.thumbDead.clear();
			this.thumbQueue = [];
			this.thumbsObj = {};
		};
		LivePreviewController.prototype.dismissGuide = function(which) {
			this.dismissedGuides[which] = true;
			this._recompute();
		};
		LivePreviewController.prototype.flushLogin = function() {
			return (async function() {
				return (await fetch(FLUSH_ROUTE, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: "{}"
				})).json();
			})();
		};
		LivePreviewController.prototype._showHint = function(txt) {
			this._zoomHint = txt;
			this._recompute();
			if (this._zoomHintTimer) window.clearTimeout(this._zoomHintTimer);
			var self = this;
			this._zoomHintTimer = window.setTimeout(function() {
				self._zoomHint = null;
				self._recompute();
			}, 2e3);
		};
		LivePreviewController.prototype.noteWired = function() {
			if (!this.wiringStale) return;
			this.wiringStale = false;
			if (this._wiredRecomputeQueued) return;
			this._wiredRecomputeQueued = true;
			var self = this;
			Promise.resolve().then(function() {
				self._wiredRecomputeQueued = false;
				if (!self.disposed) self._recompute();
			});
		};
		LivePreviewController.prototype._signalUnwired = function() {
			var now = Date.now();
			if (now - this._lastUnwiredAt < 5e3) return;
			this._lastUnwiredAt = now;
			try {
				console.warn("[ego-browser] live view not wired (liveImgTargetId=" + this.liveImgTargetId + ", current=" + this.currentActiveId + ") — input dropped");
			} catch (e) {}
			this._showHint(wt("hintNotCaptured"));
		};
		LivePreviewController.prototype._applyZoom = function() {
			if (!this.liveImg) return;
			this.liveImg.style.transformOrigin = "0 0";
			this.liveImg.style.transform = "translate(" + this.zoomState.tx + "px," + this.zoomState.ty + "px) scale(" + this.zoomState.scale + ")";
		};
		LivePreviewController.prototype.resetZoom = function() {
			this.zoomState = {
				scale: 1,
				tx: 0,
				ty: 0
			};
			this._applyZoom();
			this._showHint(wt("hintReset"));
		};
		LivePreviewController.prototype.handleWheel = function(e) {
			e.preventDefault();
			e.stopPropagation();
			if (e.ctrlKey || e.metaKey) {
				if (!this.liveImg) return;
				var rect = this.liveImg.getBoundingClientRect();
				var mx = e.clientX - rect.left, my = e.clientY - rect.top;
				var next = Math.min(8, Math.max(1, this.zoomState.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
				if (next <= 1) {
					this.resetZoom();
					return;
				}
				this.zoomState.tx = mx - (mx - this.zoomState.tx) * (next / this.zoomState.scale);
				this.zoomState.ty = my - (my - this.zoomState.ty) * (next / this.zoomState.scale);
				this.zoomState.scale = next;
				this._applyZoom();
				this._showHint(wt("hintPan"));
				return;
			}
			var p = this.browserXY(e);
			if (p && this.liveImgTargetId) this.sendInput(this.liveImgTargetId, "mouseWheel", {
				x: p.x,
				y: p.y,
				deltaX: e.deltaX || 0,
				deltaY: e.deltaY || (e.deltaMode === 1 ? 40 : e.deltaY || 100)
			});
			else this._signalUnwired();
		};
		LivePreviewController.prototype.handlePointerDown = function(e) {
			if (e.button !== 0) return;
			this._pointerState = {
				viewPanning: false,
				browserDrag: false,
				sx: e.clientX,
				sy: e.clientY,
				stx: this.zoomState.tx,
				sty: this.zoomState.ty,
				lastDragPos: null,
				downButtons: 0,
				targetId: this.liveImgTargetId
			};
			try {
				e.currentTarget.setPointerCapture(e.pointerId);
			} catch (err) {}
			if (e.ctrlKey || e.metaKey) {
				this._pointerState.viewPanning = true;
				e.currentTarget.style.cursor = "grabbing";
				this._showHint(wt("hintScroll"));
				return;
			}
			this._pointerState.browserDrag = true;
			this.keyboardProxy.focusAt(e, this._pointerState.targetId);
			this._pointerState.downButtons = 1;
			var p = this.browserXY(e);
			if (p) {
				this._pointerState.lastDragPos = p;
				this.sendInput(this._pointerState.targetId, "mousePressed", {
					x: p.x,
					y: p.y,
					button: "left",
					buttons: 1,
					clickCount: 1
				});
			} else this._signalUnwired();
		};
		LivePreviewController.prototype.handlePointerMove = function(e) {
			if (!this._pointerState) {
				var p = this.browserXY(e);
				if (p) this.sendInput(this.liveImgTargetId, "mouseMoved", {
					x: p.x,
					y: p.y,
					buttons: 0
				});
				return;
			}
			if (this._pointerState.viewPanning) {
				this.zoomState.tx = this._pointerState.stx + (e.clientX - this._pointerState.sx);
				this.zoomState.ty = this._pointerState.sty + (e.clientY - this._pointerState.sy);
				this._applyZoom();
				return;
			}
			if (this._pointerState.browserDrag) {
				var p2 = this.browserXY(e);
				if (p2) {
					this.sendInput(this._pointerState.targetId, "mouseMoved", {
						x: p2.x,
						y: p2.y,
						buttons: this._pointerState.downButtons
					});
					this._pointerState.lastDragPos = p2;
				}
			}
		};
		LivePreviewController.prototype.handlePointerUp = function(e) {
			if (!this._pointerState) return;
			if (this._pointerState.viewPanning) {
				if (e.currentTarget) e.currentTarget.style.cursor = "grab";
			}
			if (this._pointerState.browserDrag) {
				if (this._pointerState.lastDragPos && this._pointerState.targetId) this.sendInput(this._pointerState.targetId, "mouseReleased", {
					x: this._pointerState.lastDragPos.x,
					y: this._pointerState.lastDragPos.y,
					button: "left",
					buttons: 0,
					clickCount: 1
				});
			}
			if (e.currentTarget) e.currentTarget.style.cursor = "grab";
			this._pointerState = null;
		};
		LivePreviewController.prototype.handleDoubleClick = function(e) {
			e.preventDefault();
			this.resetZoom();
		};
		function EgoBrowserTab(props) {
			var visible = props.visible;
			var visibleRef = React.useRef(visible);
			visibleRef.current = visible;
			var ctx = props.ctx;
			var controllerRef = React.useRef(null);
			if (controllerRef.current === null) controllerRef.current = new LivePreviewController(ctx);
			var controller = controllerRef.current;
			var sessionId = props.sessionId;
			var mountedSession = props.sidebar && props.sidebar.mounted;
			React.useLayoutEffect(function() {
				if (sessionId) {
					controller.setSessionId(sessionId);
					return;
				}
				if (visible && mountedSession && typeof mountedSession.getSnapshot === "function") controller.setSessionId(mountedSession.getSnapshot());
			}, [
				sessionId,
				visible,
				controller,
				mountedSession
			]);
			var useSnapshotRef = React.useRef(null);
			if (useSnapshotRef.current === null) useSnapshotRef.current = bindSnapshotSelector(controller.store);
			var state = useSnapshotRef.current(function(s) {
				return s;
			});
			var wideThumbs = state.view !== "grid";
			React.useEffect(function() {
				controller.setThumbWidth(wideThumbs ? THUMB_WIDTH_STACK : THUMB_WIDTH);
			}, [wideThumbs, controller]);
			var compactState = React.useState(false);
			var compact = compactState[0];
			var setCompact = compactState[1];
			var addressState = React.useState("");
			var address = addressState[0];
			var setAddress = addressState[1];
			var addressEditingRef = React.useRef(false);
			React.useEffect(function() {
				if (addressEditingRef.current) return;
				setAddress(state.currentSpace && state.currentSpace.url || "");
			}, [state.currentTargetId, state.currentSpace && state.currentSpace.url]);
			var imgRef = React.useRef(null);
			var videoRef = React.useRef(null);
			var stageRef = React.useRef(null);
			var rootRef = React.useRef(null);
			var addressInputRef = React.useRef(null);
			var sizeSyncRef = React.useRef(null);
			if (sizeSyncRef.current === null) {
				sizeSyncRef.current = createWindowSizeSync();
				sizeSyncRef.current.setEnabled(sizeSyncStored());
			}
			var sizeSync = sizeSyncRef.current;
			var sizeSyncState = React.useState(sizeSync.isEnabled());
			var sizeSyncOn = sizeSyncState[0];
			var setSizeSyncOn = sizeSyncState[1];
			var hostStatus = useHostStatus(function(s) {
				return s;
			}, null);
			var residentInfo = hostStatus.executor;
			var login = hostStatus.login;
			var loginExpiryState = React.useState(0);
			var loginExpiryVersion = loginExpiryState[0];
			var setLoginExpiryVersion = loginExpiryState[1];
			React.useEffect(function() {
				if (!loginPaired(login)) return;
				var seen = Number(login && login.lastSeenAt);
				var deadline = Number.isFinite(seen) && seen > 0 ? seen + LOGIN_PAIR_WINDOW_MS : Date.now() + LOGIN_PAIR_WINDOW_MS;
				var timer = window.setTimeout(function() {
					setLoginExpiryVersion(function(v) {
						return v + 1;
					});
					refreshHostStatus(true);
				}, Math.max(0, deadline - Date.now()) + 25);
				return function() {
					window.clearTimeout(timer);
				};
			}, [
				login && login.lastSeenAt,
				login && login.paired,
				loginExpiryVersion
			]);
			var chromeUiState = React.useState({
				busy: false,
				message: "",
				code: "",
				expiresAt: 0
			});
			var chromeUi = chromeUiState[0];
			var setChromeUi = chromeUiState[1];
			var importPollRef = React.useRef(null);
			React.useEffect(function() {
				return function() {
					var poll = importPollRef.current;
					if (poll) {
						poll.active = false;
						if (poll.timer !== null) window.clearTimeout(poll.timer);
						importPollRef.current = null;
					}
				};
			}, []);
			var pairOpenState = React.useState(false);
			var pairOpen = pairOpenState[0];
			var setPairOpen = pairOpenState[1];
			var chromeLogin = {
				phase: login ? login.ok ? "ready" : "error" : "loading",
				paired: loginPaired(login),
				busy: chromeUi.busy,
				message: chromeUi.message,
				code: chromeUi.code,
				expiresAt: chromeUi.expiresAt,
				port: login && login.port || 53820,
				extensionPath: login && login.extensionPath || "",
				tokenPath: login && login.tokenPath || ""
			};
			React.useEffect(function() {
				if (!pairOpen) return;
				var timer = window.setInterval(function() {
					refreshHostStatus(true);
				}, 2e3);
				return function() {
					window.clearInterval(timer);
				};
			}, [pairOpen]);
			var loginDomainFromUrl = function(url) {
				try {
					var host = new URL(url).hostname;
					if (!host || host === "localhost") return host || "";
					var parts = host.split(".");
					return parts.length > 2 ? parts.slice(-2).join(".") : host;
				} catch (e) {
					return "";
				}
			};
			var startChromeLogin = function() {
				if (chromeLogin.busy) return;
				if (!loginPaired(login)) {
					fetchEgo("/api/ego/login-extension/pair-code", {
						method: "POST",
						headers: { "content-type": "application/json" },
						body: "{}"
					}).then(function(r) {
						return r.json();
					}).then(function(json) {
						if (json && json.ok) {
							setPairOpen(true);
							setChromeUi(function(prev) {
								return {
									...prev,
									code: json.code || "",
									expiresAt: json.expiresAt || 0,
									message: ""
								};
							});
							refreshHostStatus(true);
						} else setChromeUi(function(prev) {
							return {
								...prev,
								message: json && json.error || "无法启动 Chrome 登录桥接"
							};
						});
					}).catch(function(err) {
						setChromeUi(function(prev) {
							return {
								...prev,
								message: String(err && err.message || err)
							};
						});
					});
					return;
				}
				var domain = loginDomainFromUrl(state.currentSpace && state.currentSpace.url);
				if (!domain) {
					setChromeUi(function(prev) {
						return {
							...prev,
							message: wt("chromeLoginNoPage")
						};
					});
					return;
				}
				setChromeUi(function(prev) {
					return {
						...prev,
						busy: true,
						message: wt("chromeLoginWaiting")
					};
				});
				fetchEgo("/api/ego/login-extension/import", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ domains: [domain] })
				}).then(function(r) {
					return r.json();
				}).then(function(json) {
					if (!json || json.ok !== true || !json.jobId) throw new Error(json && json.error || "无法启动导入");
					var jobId = json.jobId;
					var prevPoll = importPollRef.current;
					if (prevPoll) {
						prevPoll.active = false;
						if (prevPoll.timer !== null) window.clearTimeout(prevPoll.timer);
					}
					var poll = {
						active: true,
						timer: null
					};
					importPollRef.current = poll;
					var started = Date.now();
					var scheduleTick = function(ms) {
						if (importPollRef.current !== poll || !poll.active) return;
						poll.timer = window.setTimeout(tick, ms);
					};
					var tick = function() {
						if (importPollRef.current !== poll || !poll.active) return;
						fetchEgo("/api/ego/login-extension/status?id=" + encodeURIComponent(jobId), { cache: "no-store" }).then(function(r) {
							return r.json();
						}).then(function(status) {
							if (importPollRef.current !== poll || !poll.active) return;
							if (status && status.state === "done" && status.report) {
								var report = status.report;
								poll.active = false;
								if (importPollRef.current === poll) importPollRef.current = null;
								refreshHostStatus(true);
								setChromeUi(function(prev) {
									return {
										...prev,
										busy: false,
										message: report.ok ? wt("chromeLoginDone").replace("{n}", String(report.written || 0)).replace("{domain}", domain) : report.error || wt("chromeLoginFailed")
									};
								});
							} else if (Date.now() - started > 125e3) {
								poll.active = false;
								if (importPollRef.current === poll) importPollRef.current = null;
								setChromeUi(function(prev) {
									return {
										...prev,
										busy: false,
										message: wt("chromeLoginTimeout")
									};
								});
							} else scheduleTick(800);
						}).catch(function() {
							scheduleTick(1200);
						});
					};
					scheduleTick(500);
				}).catch(function(err) {
					setChromeUi(function(prev) {
						return {
							...prev,
							busy: false,
							message: String(err && err.message || err)
						};
					});
				});
			};
			var menuState = React.useState(false);
			var menuOpen = menuState[0];
			var setMenuOpen = menuState[1];
			var releaseState = React.useState(false);
			var releaseArmed = releaseState[0];
			var setReleaseArmed = releaseState[1];
			var noticeState = React.useState("");
			var sizeNotice = noticeState[0];
			var setSizeNotice = noticeState[1];
			React.useEffect(function() {
				controller.noticeSink = setSizeNotice;
				return function() {
					if (controller.noticeSink === setSizeNotice) controller.noticeSink = null;
				};
			}, [controller, setSizeNotice]);
			var menuRef = React.useRef(null);
			var menuBtnRef = React.useRef(null);
			var fitRef = React.useRef(null);
			var closeMenu = function() {
				setMenuOpen(false);
				setReleaseArmed(false);
			};
			var PRESETS = [
				{
					label: "16:9",
					ratio: 16 / 9
				},
				{
					label: "4:3",
					ratio: 4 / 3
				},
				{
					label: "21:9",
					ratio: 21 / 9
				},
				{
					label: "1:1",
					ratio: 1
				},
				{
					label: "9:16",
					ratio: 9 / 16
				}
			];
			var noteSizeResult = function(status, parsed) {
				if (status === 400 || status === 404) setSizeNotice(wt("sizeApiOutdated"));
				else if (parsed && parsed.ok === true) setSizeNotice("");
			};
			var applyPreset = function(ratio) {
				closeMenu();
				fetchEgo("/api/ego/window-size", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ aspect: ratio })
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						noteSizeResult(r.status, parsed);
						if (parsed && parsed.ok === true && parsed.viewport && controller.liveImgTargetId) controller.noteViewport(controller.liveImgTargetId, parsed.viewport.width, parsed.viewport.height);
						return parsed;
					});
				}).catch(function() {
					return null;
				});
			};
			var panelNavigate = function(url, reload, targetId = currentSpace && currentSpace.targetId) {
				if (!targetId) {
					setSizeNotice(wt("noActivePages"));
					return;
				}
				var body = reload ? {
					targetId,
					reload: true
				} : {
					targetId,
					url
				};
				setSizeNotice("");
				fetchEgo("/api/ego/navigate", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(body)
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						if (r.status === 404) setSizeNotice(wt("sizeApiOutdated"));
						else if (parsed && parsed.ok === true) {
							setSizeNotice("");
							controller.refresh();
						} else setSizeNotice(parsed && parsed.error || wt("actionFailed"));
						return parsed;
					});
				}).catch(function() {
					setSizeNotice(wt("actionFailed"));
				});
			};
			var normalizeAddress = function(value) {
				var url = String(value || "").trim();
				if (url === "") return "";
				if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
				if (!/^(https?:\/\/|about:blank$)/i.test(url)) return "";
				return url;
			};
			var raiseAgentWindow = function() {
				return fetchEgo("/api/ego/raise", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: "{}"
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					});
				}).catch(function() {
					return null;
				});
			};
			var openNewWindow = function(url) {
				setSizeNotice("");
				fetchEgo("/api/ego/open-window", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(Object.assign({ url: url || "about:blank" }, controller.sessionId ? { sessionId: controller.sessionId } : {}))
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						if (parsed && parsed.ok === true && parsed.targetId) {
							setSizeNotice("");
							controller.openPage(parsed.targetId, null);
							controller.refresh();
							if (!url || url === "about:blank") window.setTimeout(function() {
								var el = addressInputRef.current;
								if (el) el.focus();
							}, 80);
						} else setSizeNotice(parsed && parsed.error || wt("actionFailed"));
						return parsed;
					});
				}).catch(function() {
					setSizeNotice(wt("actionFailed"));
				});
			};
			var submitAddress = function() {
				var url = normalizeAddress(address);
				if (url === "") {
					setSizeNotice(wt("noUrl"));
					return;
				}
				addressEditingRef.current = false;
				if (!currentSpace) openNewWindow(url);
				else panelNavigate(url, false);
			};
			var historyAction = function(action, targetId = currentSpace && currentSpace.targetId) {
				if (!targetId) return;
				setSizeNotice("");
				fetchEgo("/api/ego/history", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						targetId,
						action
					})
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						if (parsed && parsed.ok === true) {
							setSizeNotice("");
							controller.refresh();
						} else setSizeNotice(parsed && parsed.error || wt("actionFailed"));
					});
				}).catch(function() {
					setSizeNotice(wt("actionFailed"));
				});
			};
			var openUrlInPanel = function() {
				if (addressInputRef.current) addressInputRef.current.focus();
			};
			var maximizeWindow = function() {
				var targetId = currentSpace && currentSpace.targetId;
				if (!targetId) {
					setSizeNotice(wt("noActivePages"));
					return;
				}
				setSizeNotice("");
				fetchEgo("/api/ego/window-size", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						targetId,
						maximize: true
					})
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						if (r.status === 404) setSizeNotice(wt("sizeApiOutdated"));
						else if (parsed && parsed.ok === true) setSizeNotice("");
						else setSizeNotice(parsed && parsed.error || wt("actionFailed"));
						return parsed;
					});
				}).catch(function() {
					setSizeNotice(wt("actionFailed"));
				});
			};
			var beginResize = function(axis) {
				return function(event) {
					event.preventDefault();
					event.stopPropagation();
					var startX = event.clientX;
					var startY = event.clientY;
					var sentX = 0;
					var sentY = 0;
					var lastAt = 0;
					var inFlight = false;
					var sendStep = function(stepX, stepY) {
						var payload = {};
						if (Math.abs(stepX) >= 1) payload.delta = Math.round(stepX);
						if (Math.abs(stepY) >= 1) payload.dy = Math.round(stepY);
						if (payload.delta === void 0 && payload.dy === void 0) return;
						fetchEgo("/api/ego/window-size", {
							method: "POST",
							headers: { "content-type": "application/json" },
							body: JSON.stringify(payload)
						}).then(function(r) {
							return r.json().catch(function() {
								return null;
							}).then(function(parsed) {
								noteSizeResult(r.status, parsed);
								if (parsed && parsed.ok === true && parsed.viewport && controller.liveImgTargetId) controller.noteViewport(controller.liveImgTargetId, parsed.viewport.width, parsed.viewport.height);
								return parsed;
							});
						}).catch(function() {
							return null;
						}).finally(function() {
							inFlight = false;
						});
					};
					var onMove = function(ev) {
						var dxTotal = axis === "y" ? 0 : ev.clientX - startX;
						var dyTotal = axis === "x" ? 0 : ev.clientY - startY;
						var stepX = dxTotal - sentX;
						var stepY = dyTotal - sentY;
						if (Math.abs(stepX) < 3 && Math.abs(stepY) < 3) return;
						var now = Date.now();
						if (inFlight || now - lastAt < 120) return;
						inFlight = true;
						lastAt = now;
						sentX = dxTotal;
						sentY = dyTotal;
						sendStep(stepX, stepY);
					};
					var onUp = function() {
						document.removeEventListener("pointermove", onMove);
						document.removeEventListener("pointerup", onUp);
						document.removeEventListener("pointercancel", onUp);
					};
					document.addEventListener("pointermove", onMove);
					document.addEventListener("pointerup", onUp);
					document.addEventListener("pointercancel", onUp);
				};
			};
			var bindLiveImg = function(el) {
				imgRef.current = el;
				if (el && state.currentTargetId != null && (controller.liveImg !== el || controller.liveImgTargetId !== state.currentTargetId)) {
					controller.setLiveImg(el, state.currentTargetId);
					controller.noteWired();
				}
				if (sizeSyncOn) sizeSync.attach(el);
			};
			var bindLiveVideo = function(el) {
				videoRef.current = el;
				if (el && state.currentTargetId != null && (controller.liveImg !== el || controller.liveImgTargetId !== state.currentTargetId)) {
					controller.setLiveVideo(el, state.currentTargetId);
					controller.noteWired();
				}
				if (el) controller.setLiveBuffers(null);
				if (sizeSyncOn) sizeSync.attach(el);
			};
			var liveBuffersRef = React.useRef([null, null]);
			var syncLiveBuffersRef = React.useRef(function() {
				var list = liveBuffersRef.current;
				controller.setLiveBuffers(list[0] && list[1] ? [list[0], list[1]] : null);
			});
			var bindLiveBufA = React.useRef(function(el) {
				liveBuffersRef.current[0] = el;
				syncLiveBuffersRef.current();
			});
			var bindLiveBufB = React.useRef(function(el) {
				liveBuffersRef.current[1] = el;
				syncLiveBuffersRef.current();
			});
			React.useEffect(function() {
				controller.start();
				return function() {
					controller.dispose();
				};
			}, [controller]);
			React.useEffect(function() {
				var root = rootRef.current;
				if (!root || !controller) return;
				var dpr = typeof window !== "undefined" && window.devicePixelRatio || 1;
				var update = function() {
					var width = root.clientWidth;
					if (!(width > 0)) return;
					setCompact(width < 380);
					var next = Math.max(480, Math.min(1280, Math.round(width * dpr * 1.15)));
					if (next === controller.maxWidthHint) return;
					controller.maxWidthHint = next;
					controller.scheduleMaxWidthRefresh();
				};
				update();
				var observer = null;
				if (typeof ResizeObserver !== "undefined") try {
					observer = new ResizeObserver(update);
					observer.observe(root);
				} catch (e) {
					observer = null;
				}
				return function() {
					if (observer) try {
						observer.disconnect();
					} catch (e) {}
				};
			}, [visible, controller]);
			React.useEffect(function() {
				controller.setVisible(visible && !document.hidden);
			}, [visible, controller]);
			React.useEffect(function() {
				if (!visible) controller.releaseFits();
			}, [visible, controller]);
			React.useEffect(function() {
				var onVisibility = function() {
					controller.setVisible(!!visibleRef.current && !document.hidden);
				};
				document.addEventListener("visibilitychange", onVisibility);
				return function() {
					document.removeEventListener("visibilitychange", onVisibility);
				};
			}, [controller]);
			React.useEffect(function() {
				if (!visible) sizeSync.attach(null);
				else sizeSync.attach(imgRef.current || videoRef.current);
			}, [
				visible,
				sizeSync,
				state.currentTargetId,
				state.streamGeneration
			]);
			React.useEffect(function() {
				return function() {
					sizeSync.dispose();
				};
			}, [sizeSync]);
			React.useEffect(function() {
				if (imgRef.current && state.currentTargetId != null) controller.setLiveImg(imgRef.current, state.currentTargetId);
				if (videoRef.current && state.currentTargetId != null) controller.setLiveVideo(videoRef.current, state.currentTargetId);
			}, [
				state.currentTargetId,
				state.backend,
				state.streamGeneration,
				state.streamState,
				controller
			]);
			React.useEffect(function() {
				var stage = stageRef.current;
				if (!stage) return;
				var handler = function(e) {
					var hit = e.target;
					if (hit && typeof hit.closest === "function" && hit.closest(".dsh-ego-sibling-tabs, .dsh-ego-blank")) return;
					controller.handleWheel(e);
				};
				stage.addEventListener("wheel", handler, { passive: false });
				return function() {
					stage.removeEventListener("wheel", handler);
				};
			}, [
				controller,
				state.view,
				state.historyOpen,
				state.currentTargetId,
				state.currentSpace,
				state.backend,
				state.streamGeneration
			]);
			React.useEffect(function() {
				if (state.view === "focus") return;
				controller._destroyVideo();
				controller.setLiveImg(null, null);
			}, [state.view, controller]);
			React.useLayoutEffect(function() {
				if (state.view !== "focus") return;
				var from = controller.flipFrom;
				controller.flipFrom = null;
				if (!from || Date.now() - from.at > 1500) return;
				var stage = stageRef.current;
				if (!stage || typeof stage.animate !== "function") return;
				try {
					if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
				} catch (e) {}
				var to = stage.getBoundingClientRect();
				if (!(to.width > 0 && to.height > 0) || !(from.rect.width > 0 && from.rect.height > 0)) return;
				try {
					stage.animate([{
						transformOrigin: "0 0",
						opacity: .55,
						transform: "translate(" + (from.rect.left - to.left) + "px, " + (from.rect.top - to.top) + "px) scale(" + from.rect.width / to.width + ", " + from.rect.height / to.height + ")"
					}, {
						transformOrigin: "0 0",
						opacity: 1,
						transform: "translate(0px, 0px) scale(1, 1)"
					}], {
						duration: 380,
						easing: "cubic-bezier(.2, .8, .2, 1)"
					});
				} catch (e) {}
			}, [state.view, controller]);
			var currentSpace = state.currentSpace;
			var fitInfo = currentSpace ? pageFit(currentSpace) : null;
			var fitted = fitInfo !== null;
			fitRef.current = fitInfo;
			var pageCount = state.pages.length;
			var siblingPages = state.pages.filter(function(page) {
				return page.targetId !== state.currentTargetId;
			});
			var hostPanel = props.sidebar;
			var canDockFull = !!hostPanel && typeof hostPanel.focusedTarget === "function" && typeof hostPanel.toggleFullscreen === "function" && props.floating === false;
			var toggleDockFullscreen = function(e) {
				if (!canDockFull) return;
				try {
					var target = hostPanel.focusedTarget(e.currentTarget);
					if (!target || target.host !== "dock") return;
					if (controller.sessionId && target.sessionId !== controller.sessionId) return;
					hostPanel.toggleFullscreen(target);
				} catch (err) {
					setSizeNotice(wt("actionFailed"));
				}
			};
			var overviewShown = state.view === "grid" && !state.relayDisabled && (pageCount > 0 || state.others.length > 0);
			var watching = !!state.pinned || state.selectedTabId !== null;
			var noteFitResult = function(result) {
				if (result && result.ok) {
					setSizeNotice("");
					return;
				}
				if (result && (result.status === 404 || result.status === 400)) setSizeNotice(wt("sizeApiOutdated"));
				else setSizeNotice(result && result.error || wt("actionFailed"));
			};
			var canFit = state.backend !== "ffmpeg";
			var fitOn = canFit && state.fitMode;
			var toggleFit = function() {
				var targetId = currentSpace && currentSpace.targetId;
				if (!targetId) {
					setSizeNotice(wt("noActivePages"));
					return;
				}
				if (fitOn) {
					controller.setFitMode(false);
					if (fitted || controller.ownFits.has(targetId)) controller._restoreFit(targetId).then(noteFitResult);
					return;
				}
				var stage = stageRef.current;
				if (!stage || !fitTarget(stage.clientWidth, stage.clientHeight)) {
					setSizeNotice(wt("fitTooSmall"));
					return;
				}
				controller.setFitMode(true);
			};
			var fitKey = fitInfo ? fitInfo.width + "x" + fitInfo.height : "";
			React.useEffect(function() {
				if (!fitOn || state.view !== "focus" || state.historyOpen || !visible || state.relayDisabled) return;
				var stage = stageRef.current;
				var targetId = state.currentTargetId;
				if (!stage || !targetId) return;
				var timer = null;
				var send = function() {
					timer = null;
					if (controller.disposed || !controller.visible || !controller.fitMode || controller.historyOpen || controller.currentActiveId !== targetId) return;
					var size = fitTarget(stage.clientWidth, stage.clientHeight);
					if (!size || fitIsCurrent(fitRef.current, size)) return;
					controller.fitPage(targetId, {
						width: size.width,
						height: size.height,
						deviceScaleFactor: window.devicePixelRatio || 1
					}).then(function(result) {
						if (!result.ok && controller.currentActiveId === targetId) noteFitResult(result);
					});
				};
				var schedule = function(immediately) {
					if (timer !== null) window.clearTimeout(timer);
					timer = window.setTimeout(send, immediately ? 0 : FIT_DEBOUNCE_MS);
				};
				var observer = null;
				if (typeof ResizeObserver !== "undefined") {
					var seen = false;
					try {
						observer = new ResizeObserver(function() {
							if (seen) schedule(false);
							else seen = true;
						});
						observer.observe(stage);
					} catch (e) {
						observer = null;
					}
				}
				schedule(true);
				return function() {
					if (timer !== null) window.clearTimeout(timer);
					if (observer) try {
						observer.disconnect();
					} catch (e) {}
				};
			}, [
				fitOn,
				fitKey,
				state.view,
				state.historyOpen,
				state.currentTargetId,
				visible,
				state.relayDisabled,
				controller
			]);
			React.useEffect(function() {
				if (!sizeNotice) return;
				var timer = window.setTimeout(function() {
					setSizeNotice("");
				}, 4200);
				return function() {
					window.clearTimeout(timer);
				};
			}, [sizeNotice]);
			React.useEffect(function() {
				if (!chromeUi.message || chromeUi.busy || pairOpen) return;
				var shown = chromeUi.message;
				var timer = window.setTimeout(function() {
					setChromeUi(function(prev) {
						return prev.message === shown ? {
							...prev,
							message: ""
						} : prev;
					});
				}, 6e3);
				return function() {
					window.clearTimeout(timer);
				};
			}, [
				chromeUi.message,
				chromeUi.busy,
				pairOpen
			]);
			React.useEffect(function() {
				if (!menuOpen) return;
				var onPress = function(event) {
					var target = event.target;
					if (!(target instanceof Node)) return;
					if (menuRef.current && menuRef.current.contains(target) || menuBtnRef.current && menuBtnRef.current.contains(target)) return;
					closeMenu();
				};
				var onKey = function(event) {
					if (event.key !== "Escape") return;
					closeMenu();
					if (menuBtnRef.current) menuBtnRef.current.focus();
				};
				document.addEventListener("pointerdown", onPress, true);
				document.addEventListener("keydown", onKey, true);
				var first = menuRef.current && menuRef.current.querySelector("button:not(:disabled)");
				if (first && typeof first.focus === "function") first.focus();
				return function() {
					document.removeEventListener("pointerdown", onPress, true);
					document.removeEventListener("keydown", onKey, true);
				};
			}, [menuOpen]);
			React.useEffect(function() {
				if (!releaseArmed) return;
				var timer = window.setTimeout(function() {
					setReleaseArmed(false);
				}, 4e3);
				return function() {
					window.clearTimeout(timer);
				};
			}, [releaseArmed]);
			var onMenuKeyDown = function(event) {
				if ([
					"ArrowDown",
					"ArrowUp",
					"Home",
					"End"
				].indexOf(event.key) === -1 || !menuRef.current) return;
				var items = Array.prototype.slice.call(menuRef.current.querySelectorAll("button:not(:disabled)"));
				if (items.length === 0) return;
				event.preventDefault();
				var at = items.indexOf(document.activeElement);
				items[event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? (at + 1) % items.length : at <= 0 ? items.length - 1 : at - 1].focus();
			};
			var releaseBrowser = function() {
				if (!releaseArmed) {
					setReleaseArmed(true);
					return;
				}
				closeMenu();
				fetchEgo(RELEASE_ROUTE, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: "{}"
				}).then(function(r) {
					return r.json().catch(function() {
						return null;
					}).then(function(parsed) {
						if (r.status === 404) setSizeNotice(wt("sizeApiOutdated"));
						else if (parsed && parsed.ok === true) {
							setSizeNotice(parsed.stopped === false ? wt("releaseNothing") : wt("releaseDone"));
							controller.noteReleased();
						} else if (parsed && parsed.frameRelay === false) setSizeNotice(wt("relayDisabledTitle"));
						else setSizeNotice(parsed && parsed.error || wt("releaseFailed"));
					});
				}).catch(function() {
					setSizeNotice(wt("releaseFailed"));
				});
			};
			var openInBrowser = function() {
				var url = currentSpace && currentSpace.url;
				if (url && /^https?:/i.test(url)) window.open(url, "_blank", "noopener");
			};
			var h = React.createElement;
			var icon = svgIcon;
			var streamText = (state.backend === "ffmpeg" ? "FFmpeg · H.264" : "CDP") + " · " + (state.streamState === "failed" ? state.streamMessage || wt("failed") : state.streamState) + (state.currentTargetId ? state.wiringStale ? " · " + wt("stale") : " · " + wt("captured") : "");
			var executorText = residentInfo ? residentInfo.mode === "resident" ? wt("executorResident") + (residentInfo.ageMs ? " " + Math.round(residentInfo.ageMs / 6e4) + "m" : "") : residentInfo.parked ? wt("executorParked") : residentInfo.mode === "starting" ? wt("executorStarting") : wt("executorOneShot") : "";
			var spaceStrings = {
				defaultName: wt("spaceDefault"),
				otherName: wt("spaceOther"),
				session: function(id) {
					return wt("spaceSession", { id });
				}
			};
			var labelOf = function(group) {
				return spaceLabel(group, spaceStrings);
			};
			var ownerKey = function(group) {
				return group.ownership === "user" ? "ownerUser" : group.ownership === "agentDelegatedToUser" ? "ownerHandedOff" : "ownerAgent";
			};
			var rootClass = "dsh-ego-side-root" + (compact ? " dsh-ego-compact" : "");
			var navOutside = !currentSpace || state.backend === "ffmpeg" || fitOn || fitted;
			var liveTitle = currentSpace ? currentSpace.provisional ? wt("openingTitle") : tileTitle(currentSpace) : "";
			var titleText = overviewShown || currentSpace && !navOutside ? wt("pagesTitle") : currentSpace ? liveTitle : wt("title");
			var header = h("div", { className: "dsh-ego-side-head" }, h("span", { className: "dsh-ego-side-title" }, h("span", { dangerouslySetInnerHTML: { __html: ICON_AGENT_BROWSER } }), h("span", {
				className: "dsh-ego-side-title-txt",
				title: titleText
			}, titleText), h("span", {
				className: "dsh-ego-side-state-dot" + (watching ? " pin" : state.busy ? " live" : ""),
				title: watching ? wt("pinned") : state.busy ? wt("realtime") : ""
			})), overviewShown ? null : h("button", {
				type: "button",
				className: "dsh-ego-side-newtab",
				title: wt("newWindow"),
				"aria-label": wt("newWindow"),
				onClick: function() {
					openNewWindow("about:blank");
				}
			}, icon(ICON_PLUS)), canDockFull ? h("button", {
				type: "button",
				className: "dsh-ego-side-iconbtn dsh-ego-dockfull" + (props.dockFullscreen ? " on" : ""),
				title: wt(props.dockFullscreen ? "dockRestore" : "dockExpand"),
				"aria-label": wt(props.dockFullscreen ? "dockRestore" : "dockExpand"),
				"aria-pressed": !!props.dockFullscreen,
				onClick: toggleDockFullscreen
			}, icon(props.dockFullscreen ? ICON_DOCK_RESTORE : ICON_DOCK_EXPAND)) : null, pageCount > 0 || state.others.length > 0 ? h("button", {
				type: "button",
				className: "dsh-ego-side-tabsbtn" + (overviewShown ? " on" : ""),
				title: overviewShown ? wt("backToPage") : wt("pagesShow"),
				"aria-label": overviewShown ? wt("backToPage") : wt("pagesShow"),
				"aria-pressed": overviewShown,
				onClick: function() {
					if (overviewShown) controller.showFocus();
					else controller.showGrid();
				}
			}, icon(ICON_SPACES), pageCount) : null, h("button", {
				ref: menuBtnRef,
				type: "button",
				className: "dsh-ego-side-iconbtn" + (menuOpen ? " on" : ""),
				title: wt("moreMenu"),
				"aria-label": wt("moreMenu"),
				"aria-haspopup": "menu",
				"aria-expanded": menuOpen,
				onClick: function() {
					if (menuOpen) closeMenu();
					else setMenuOpen(true);
				}
			}, icon(ICON_MORE)));
			var menu = null;
			if (menuOpen) {
				var rows = [];
				var section = function(key, label) {
					rows.push(h("div", {
						key,
						className: "dsh-ego-menu-sec",
						role: "presentation"
					}, label));
				};
				var addItem = function(key, o) {
					rows.push(h("button", {
						key,
						type: "button",
						role: o.checked === void 0 ? "menuitem" : "menuitemcheckbox",
						"aria-checked": o.checked === void 0 ? void 0 : o.checked,
						className: "dsh-ego-menu-item" + (o.danger ? " danger" : "") + (o.armed ? " confirm" : ""),
						disabled: !!o.disabled,
						title: o.title || void 0,
						onClick: o.onClick
					}, icon(o.icon), h("span", { className: "dsh-ego-menu-item-txt" }, o.label), o.checked === void 0 ? null : h("span", {
						className: "dsh-ego-menu-switch" + (o.checked ? " on" : ""),
						"aria-hidden": "true"
					})));
				};
				if (!overviewShown) {
					section("s-page", wt("menuPage"));
					addItem("refresh", {
						icon: ICON_REFRESH,
						label: wt("refreshPage"),
						title: wt("refreshHint"),
						disabled: !currentSpace,
						onClick: function() {
							closeMenu();
							panelNavigate("", true);
						}
					});
					addItem("url", {
						icon: ICON_LINK,
						label: wt("openUrl"),
						title: wt("openUrlHint"),
						disabled: !currentSpace,
						onClick: function() {
							closeMenu();
							openUrlInPanel();
						}
					});
					addItem("history", {
						icon: ICON_CLOCK,
						label: state.historyOpen ? wt("historyHide") : wt("historyShow"),
						onClick: function() {
							closeMenu();
							controller.toggleHistory();
						}
					});
					addItem("external", {
						icon: ICON_OPEN_EXTERNAL,
						label: wt("openExternal"),
						disabled: !currentSpace || !/^https?:/i.test(currentSpace.url || ""),
						onClick: function() {
							closeMenu();
							openInBrowser();
						}
					});
				}
				section("s-window", wt("menuWindow"));
				addItem("sync", {
					icon: ICON_ASPECT,
					label: wt("menuSizeSync"),
					title: wt("sizeSyncHint"),
					checked: sizeSyncOn,
					onClick: function() {
						var next = !sizeSyncOn;
						setSizeSyncOn(next);
						sizeSync.setEnabled(next);
						if (next) sizeSync.attach(imgRef.current || videoRef.current);
					}
				});
				rows.push(h("div", {
					key: "ratio-l",
					className: "dsh-ego-menu-row",
					role: "presentation",
					title: wt("sizePresetsHint")
				}, wt("sizePresets")));
				rows.push(h("div", {
					key: "ratio",
					className: "dsh-ego-menu-chips",
					role: "group",
					"aria-label": wt("sizePresets")
				}, PRESETS.map(function(preset) {
					return h("button", {
						key: preset.label,
						type: "button",
						className: "dsh-ego-chip",
						disabled: !currentSpace,
						onClick: function() {
							applyPreset(preset.ratio);
						}
					}, preset.label);
				})));
				addItem("maximize", {
					icon: ICON_MAXIMIZE,
					label: wt("maximizeWindow"),
					title: wt("maximizeHint"),
					disabled: !currentSpace,
					onClick: function() {
						closeMenu();
						maximizeWindow();
					}
				});
				addItem("popout", {
					icon: ICON_POPOUT,
					label: wt("raiseWindow"),
					title: wt("raiseWindowHint"),
					onClick: function() {
						closeMenu();
						raiseAgentWindow();
					}
				});
				section("s-browser", wt("menuBrowser"));
				addItem("login", {
					icon: chromeLogin.paired ? ICON_LOCK : ICON_KEY,
					disabled: chromeLogin.busy,
					title: chromeLogin.message || wt("chromeLoginHint"),
					label: chromeLogin.busy ? wt("chromeLoginWaiting") : chromeLogin.paired ? wt("chromeLoginReuse") : wt("chromeLoginConnect"),
					onClick: function() {
						closeMenu();
						startChromeLogin();
					}
				});
				addItem("release", {
					icon: ICON_POWER,
					label: releaseArmed ? wt("releaseConfirm") : wt("releaseBrowser"),
					danger: true,
					armed: releaseArmed,
					onClick: releaseBrowser
				});
				rows.push(h("div", {
					key: "foot",
					className: "dsh-ego-menu-foot"
				}, releaseArmed ? wt("releaseHint") : streamText + (executorText ? " · " + executorText : "")));
				menu = h("div", {
					className: "dsh-ego-menu",
					role: "menu",
					"aria-label": wt("moreMenu"),
					ref: menuRef,
					onKeyDown: onMenuKeyDown
				}, rows);
			}
			var pairbox = pairOpen ? h("div", { className: "dsh-ego-side-pairbox" }, h("div", { className: "dsh-ego-side-pairhead" }, h("span", null, wt("chromeLoginPairTitle")), h("button", {
				className: "dsh-ego-side-pairclose",
				type: "button",
				title: wt("chromeLoginClose"),
				onClick: function() {
					setPairOpen(false);
				}
			}, "×")), h("div", { className: "dsh-ego-side-pairstep" }, wt("chromeLoginPairStep1")), h("div", { className: "dsh-ego-side-pairstep" }, wt("chromeLoginPairStep2")), h("div", { className: "dsh-ego-side-paircode" }, chromeLogin.code || "······"), h("div", { className: "dsh-ego-side-pairstep" }, wt("chromeLoginPairStep3")), h("div", { className: "dsh-ego-side-pairpath" }, chromeLogin.extensionPath || wt("chromeLoginPathHint")), h("div", { style: {
				display: "flex",
				gap: "6px",
				flexWrap: "wrap"
			} }, h("button", {
				className: "dsh-ego-side-back",
				type: "button",
				onClick: function() {
					try {
						navigator.clipboard.writeText(chromeLogin.extensionPath || "");
					} catch (e) {}
				}
			}, wt("chromeLoginCopyPath")), !chromeLogin.paired ? h("button", {
				className: "dsh-ego-side-back",
				type: "button",
				onClick: startChromeLogin
			}, wt("chromeLoginNewCode")) : null), chromeLogin.paired ? h("div", {
				className: "dsh-ego-side-pairstep",
				style: { color: "var(--ego-success)" }
			}, wt("chromeLoginPaired")) : null) : null;
			var toastText = sizeNotice || state.zoomHint || (!pairOpen ? chromeLogin.message : "");
			var followShown = state.view !== "grid" && state.busy && !!state.agentActiveId && state.agentActiveId !== state.currentTargetId;
			var toast = toastText ? h("div", {
				className: "dsh-ego-toast" + (followShown ? " up" : ""),
				role: "status"
			}, toastText) : null;
			if (state.historyOpen) {
				var sorted = state.pages.slice().sort(function(a, b) {
					return (a.lastActive || 0) - (b.lastActive || 0);
				});
				return h("div", {
					className: rootClass,
					ref: rootRef
				}, header, h("div", { className: "dsh-ego-side-history" }, h("div", { className: "dsh-ego-side-historyhead" }, h("button", {
					className: "dsh-ego-side-back",
					type: "button",
					onClick: function() {
						controller.toggleHistory();
					}
				}, icon(ICON_CHEVRON_LEFT), wt("backToPage")), h("span", { className: "dsh-ego-side-historytitle" }, wt("history"))), h("div", { className: "dsh-ego-side-historylist" }, sorted.length === 0 ? h("div", { className: "dsh-ego-side-hnone" }, wt("noHistory")) : sorted.map(function(s) {
					var still = s.thumbnail || state.thumbs[s.targetId] || controller.frameCache.get(s.targetId);
					return h("div", {
						key: s.targetId,
						className: "dsh-ego-side-hitem" + (s.targetId === state.currentTargetId ? " active" : ""),
						onClick: function() {
							controller.pinTo(s);
							controller.toggleHistory();
						}
					}, still ? h("img", {
						className: "dsh-ego-side-hthumb",
						src: still,
						alt: ""
					}) : h("div", { className: "dsh-ego-side-hthumb" }), h("div", { className: "dsh-ego-side-hinfo" }, h("div", { className: "dsh-ego-side-htitle" }, s.title || s.url || wt("newTab")), h("div", { className: "dsh-ego-side-hurl" }, s.url || "(about:blank)"), s.targetId === state.currentTargetId ? h("div", { className: "dsh-ego-side-hactive" }, "● " + wt("current")) : null));
				}))), menu, pairbox, toast);
			}
			var guides = [];
			if (state.captchaKind) {
				var checkPages = state.pages.filter(function(page) {
					return page.humanCheck && page.humanCheck.detected;
				});
				var checkHere = overviewShown ? null : checkPages.filter(function(page) {
					return page.targetId === state.currentTargetId;
				})[0];
				var checkAway = checkHere ? null : checkPages[0];
				if (checkHere) guides.push(h(EgoCaptchaGuide, {
					key: "captcha",
					here: true,
					kind: checkHere.humanCheck.kind || state.captchaKind,
					controller,
					onRaise: function() {
						raiseAgentWindow();
					}
				}));
				else if (checkAway) guides.push(h(EgoCaptchaGuide, {
					key: "captcha",
					here: false,
					kind: checkAway.humanCheck.kind || state.captchaKind,
					controller,
					onGo: function() {
						controller.openPage(checkAway.targetId, null);
					}
				}));
			}
			var navigateCard = function(page, value) {
				var url = normalizeAddress(value);
				if (url === "") {
					setSizeNotice(wt("noUrl"));
					return "";
				}
				panelNavigate(url, false, page.targetId);
				return url;
			};
			var pageCardProps = {
				state,
				controller,
				labelOf,
				ownerKey,
				onNavigate: navigateCard,
				onHistory: function(page, action) {
					historyAction(action, page.targetId);
				},
				onReload: function(page) {
					panelNavigate("", true, page.targetId);
				},
				onOpen: function(page, rect) {
					if (stageRef.current) stageRef.current.scrollTop = 0;
					controller.openPage(page.targetId, rect);
				},
				onExpand: canFit ? function(page, rect) {
					controller.openPage(page.targetId, rect, { fit: true });
				} : null,
				onClose: function(page) {
					controller.closeTab(page.targetId);
				},
				onNew: function() {
					openNewWindow("about:blank");
				}
			};
			var blankPage = function(mode, ratio) {
				var ttl = mode === "new" ? wt("blankTitle") : mode === "opening" ? wt("openingTitle") : currentSpace && (currentSpace.title || pageSubtitle(currentSpace.url)) || wt("newTab");
				var hint = mode === "new" ? wt("blankHint") : mode === "opening" ? "" : state.streamMessage || wt("noScreenshot");
				return h("div", {
					className: "dsh-ego-side-livebox dsh-ego-blank" + (mode === "opening" ? " opening" : "") + (fitOn ? " fill" : ""),
					role: "status"
				}, h("span", {
					className: "dsh-ego-blank-ico",
					"aria-hidden": "true",
					dangerouslySetInnerHTML: { __html: ICON_AGENT_BROWSER }
				}), h("div", {
					className: "dsh-ego-blank-title",
					title: ttl
				}, ttl), hint ? h("div", { className: "dsh-ego-blank-hint" }, hint) : null, mode === "new" ? h("button", {
					type: "button",
					className: "dsh-ego-fitcta-btn",
					onClick: openUrlInPanel
				}, wt("blankAddress")) : null);
			};
			var siblingsSection = siblingPages.length === 0 ? null : h("section", {
				className: "dsh-ego-sibling-tabs",
				"aria-label": wt("pagesTitle")
			}, h("div", { className: "dsh-ego-grid" }, siblingPages.map(function(page, index) {
				return renderTabCard(pageCardProps, page, index);
			})));
			if (overviewShown) return h("div", {
				className: rootClass,
				ref: rootRef
			}, header, guides, h(EgoPageOverview, pageCardProps), menu, pairbox, toast);
			var navDisabled = !currentSpace && !state.currentTargetId;
			var navBar = h("div", { className: navOutside ? "dsh-ego-side-nav" : "dsh-ego-side-nav dsh-ego-frame-bar" }, h("button", {
				className: "dsh-ego-side-navbtn",
				type: "button",
				title: wt("back"),
				"aria-label": wt("back"),
				disabled: navDisabled,
				onClick: function() {
					historyAction("back");
				}
			}, icon(ICON_CHEVRON_LEFT)), h("button", {
				className: "dsh-ego-side-navbtn",
				type: "button",
				title: wt("forward"),
				"aria-label": wt("forward"),
				disabled: navDisabled,
				onClick: function() {
					historyAction("forward");
				}
			}, icon(ICON_CHEVRON_RIGHT)), h("button", {
				className: "dsh-ego-side-navbtn",
				type: "button",
				title: wt("refreshPage"),
				"aria-label": wt("refreshPage"),
				disabled: navDisabled,
				onClick: function() {
					panelNavigate("", true);
				}
			}, icon(ICON_REFRESH)), h("input", {
				ref: addressInputRef,
				className: "dsh-ego-side-address",
				type: "text",
				spellCheck: false,
				autoComplete: "off",
				"aria-label": wt("go"),
				placeholder: "about:blank",
				title: currentSpace && currentSpace.title || void 0,
				value: address,
				onFocus: function(e) {
					addressEditingRef.current = true;
					try {
						e.target.select();
					} catch (err) {}
				},
				onBlur: function() {
					addressEditingRef.current = false;
				},
				onChange: function(e) {
					setAddress(e.target.value);
				},
				onKeyDown: function(e) {
					if (e.key === "Enter") {
						e.preventDefault();
						submitAddress();
					}
				}
			}), h("button", {
				className: "dsh-ego-side-navbtn dsh-ego-side-fitbtn" + (fitOn ? " on" : ""),
				type: "button",
				title: !canFit ? wt("fitNeedsCdp") : fitOn ? wt("fitActiveHint") : wt("fitHint"),
				"aria-label": wt(fitOn ? "fitRestore" : "fitLabel"),
				"aria-pressed": fitOn,
				disabled: !currentSpace || !canFit,
				onClick: toggleFit
			}, icon(ICON_FIT)), h("button", {
				className: "dsh-ego-side-navbtn dsh-ego-side-closebtn",
				type: "button",
				title: wt("closeTab"),
				"aria-label": wt("closeTab"),
				disabled: !currentSpace,
				onClick: function() {
					if (currentSpace) controller.closeTab(currentSpace.targetId);
				}
			}, icon(ICON_CLOSE)));
			var body;
			if (!currentSpace) body = h("div", { className: "dsh-ego-side-body" }, h("div", { className: "dsh-ego-side-empty" }, h("div", { className: "dsh-ego-side-empty-title" }, state.relayDisabled ? wt("relayDisabledTitle") : wt("noActivePages")), h("div", { className: "dsh-ego-side-empty-hint" }, state.relayDisabled ? wt("relayDisabledBody") : state.emptyReason ? state.emptyReason : wt("noActiveHint"))));
			else {
				var captureError = state.streamState === "failed";
				var frameMeta = controller.pageMeta.get(state.currentTargetId);
				var frameRatio = frameMeta && frameMeta.vw > 0 && frameMeta.vh > 0 ? frameMeta.vw / frameMeta.vh : 0;
				var liveImg = state.backend === "ffmpeg" ? h("video", {
					ref: bindLiveVideo,
					key: "livevideo-" + state.streamGeneration,
					className: "dsh-ego-side-liveimg",
					muted: true,
					autoPlay: true,
					playsInline: true,
					onPointerDown: function(e) {
						controller.handlePointerDown(e);
					},
					onPointerMove: function(e) {
						controller.handlePointerMove(e);
					},
					onPointerUp: function(e) {
						controller.handlePointerUp(e);
					},
					onPointerCancel: function(e) {
						controller.handlePointerUp(e);
					},
					onDoubleClick: function(e) {
						controller.handleDoubleClick(e);
					}
				}) : currentSpace.thumbnail ? h("div", { className: "dsh-ego-side-livebox" }, h("img", {
					ref: bindLiveImg,
					key: "liveimg",
					className: "dsh-ego-side-liveimg dsh-ego-side-liveimg-semantic",
					src: currentSpace.thumbnail,
					alt: "live",
					draggable: false,
					decoding: "async",
					onPointerDown: function(e) {
						controller.handlePointerDown(e);
					},
					onPointerMove: function(e) {
						controller.handlePointerMove(e);
					},
					onPointerUp: function(e) {
						controller.handlePointerUp(e);
					},
					onPointerCancel: function(e) {
						controller.handlePointerUp(e);
					},
					onDoubleClick: function(e) {
						controller.handleDoubleClick(e);
					}
				}), h("img", {
					ref: bindLiveBufA.current,
					key: "livebuf-a",
					className: "dsh-ego-side-liveimg dsh-ego-side-livebuf",
					alt: "",
					draggable: false,
					decoding: "async"
				}), h("img", {
					ref: bindLiveBufB.current,
					key: "livebuf-b",
					className: "dsh-ego-side-liveimg dsh-ego-side-livebuf",
					alt: "",
					draggable: false,
					decoding: "async"
				}), state.ghost ? h("div", {
					key: "ghost-" + state.ghost.seq,
					className: "dsh-ego-side-ghost" + (state.ghost.kind === "hover" ? " hover" : ""),
					style: {
						left: state.ghost.left + "%",
						top: state.ghost.top + "%"
					}
				}) : null) : blankPage(currentSpace.provisional ? "opening" : isBlankPage(currentSpace.url) ? "new" : "quiet", frameRatio);
				var followChip = followShown ? h("button", {
					type: "button",
					className: "dsh-ego-followchip",
					onClick: function() {
						controller.followAgent();
					}
				}, wt("followAgent")) : null;
				var showSiblings = !fitOn && !captureError && siblingPages.length > 0;
				var liveFramed = state.backend === "ffmpeg" ? liveImg : h("div", {
					className: "dsh-ego-side-livecard dsh-ego-frame" + (navOutside ? "" : " withbar") + (fitOn && !currentSpace.thumbnail ? " fill" : ""),
					style: frameRatio > 0 ? { "--ego-ar": frameRatio } : void 0
				}, navOutside ? null : navBar, liveImg);
				body = h("div", { className: "dsh-ego-side-liveview" }, h("div", {
					className: "dsh-ego-side-stage" + (fitted ? " dsh-ego-fitted" : "") + (sizeSyncOn ? " dsh-ego-size-unlocked" : ""),
					ref: stageRef
				}, fitted ? null : h("div", { className: "dsh-ego-side-resizes" }, h("div", {
					className: "dsh-ego-side-resize dsh-ego-side-resize-right",
					title: wt("resizeHint"),
					onPointerDown: beginResize("x")
				}), h("div", {
					className: "dsh-ego-side-resize dsh-ego-side-resize-bottom",
					title: wt("resizeHint"),
					onPointerDown: beginResize("y")
				}), h("div", {
					className: "dsh-ego-side-resize dsh-ego-side-resize-corner",
					title: wt("resizeHint"),
					onPointerDown: beginResize("xy")
				})), liveFramed, navOutside ? null : h("span", { className: "dsh-ego-tile-caption dsh-ego-side-livecap" }, h("span", { className: "dsh-ego-tile-title" }, liveDot(isPageLive(currentSpace, Date.now(), ACTIVE_WINDOW_MS)), liveTitle)), showSiblings ? siblingsSection : null, captureError ? h("div", {
					className: "dsh-ego-side-capture-error",
					role: "status"
				}, h("div", { className: "dsh-ego-side-capture-title" }, wt("captureUnavailable")), h("div", { className: "dsh-ego-side-capture-msg" }, state.streamMessage || wt("captureHint")), h("div", { className: "dsh-ego-side-capture-actions" }, h("button", {
					className: "dsh-ego-side-back",
					type: "button",
					onClick: function() {
						raiseAgentWindow().then(function() {
							controller.refresh();
							if (currentSpace) controller._syncWatch(currentSpace.targetId, true);
						});
					}
				}, wt("captureRestore")), h("button", {
					className: "dsh-ego-side-back",
					type: "button",
					onClick: function() {
						if (currentSpace) panelNavigate(currentSpace.url || "", false);
						controller.refresh();
					}
				}, wt("captureRetry")))) : null), followChip);
			}
			return h("div", {
				className: rootClass,
				ref: rootRef
			}, header, guides, navOutside ? navBar : null, body, menu, pairbox, toast);
		}
		function tilePicture(page, src) {
			return [src ? h("img", {
				key: src.key,
				className: "dsh-ego-tile-img",
				src: src.url,
				alt: "",
				draggable: false,
				decoding: "async"
			}) : h("span", {
				key: "ph",
				className: "dsh-ego-tile-ph",
				"aria-hidden": "true",
				dangerouslySetInnerHTML: { __html: ICON_AGENT_BROWSER }
			}), page.humanCheck && page.humanCheck.detected ? h("span", {
				key: "chip",
				className: "dsh-ego-tile-chip dsh-ego-tile-warn"
			}, wt("spaceVerify")) : null];
		}
		function liveDot(live) {
			return live ? h("i", {
				className: "dsh-ego-tile-dot",
				role: "img",
				"aria-label": wt("spaceLive"),
				title: wt("spaceLive")
			}) : null;
		}
		function tileTitle(page) {
			return page.title || pageSubtitle(page.url) || wt("newTab");
		}
		function tileRect(e, picture) {
			var card = e.currentTarget.closest(".dsh-ego-tile");
			var shot = card && card.querySelector(picture);
			return shot ? shot.getBoundingClientRect() : null;
		}
		function EgoPageCard(props) {
			var page = props.page;
			var title = tileTitle(page);
			return h("div", {
				className: "dsh-ego-tile" + (props.current ? " current" : "") + (props.readOnly ? " readonly" : ""),
				style: { "--i": props.index }
			}, h(props.readOnly ? "div" : "button", {
				type: props.readOnly ? void 0 : "button",
				className: "dsh-ego-tile-main",
				title: page.url ? title + " — " + page.url : title,
				"aria-label": props.readOnly ? void 0 : wt("cardOpen", { name: title }),
				"aria-current": props.current ? "true" : void 0,
				"aria-disabled": props.readOnly ? "true" : void 0,
				onClick: props.readOnly ? void 0 : function(e) {
					props.onOpen(page, tileRect(e, ".dsh-ego-tile-shot"));
				}
			}, h("span", { className: "dsh-ego-tile-shot" }, tilePicture(page, props.src)), h("span", { className: "dsh-ego-tile-title" }, liveDot(props.live), title), h("span", {
				className: "dsh-ego-tile-url",
				title: page.url
			}, pageSubtitle(page.url) || page.url || "\xA0")), props.readOnly || !props.onExpand ? null : h("button", {
				type: "button",
				className: "dsh-ego-tile-act dsh-ego-tile-expand",
				title: wt("expandCard"),
				"aria-label": wt("expandCard") + ": " + title,
				onClick: function(e) {
					props.onExpand(page, tileRect(e, ".dsh-ego-tile-shot"));
				}
			}, svgIcon(ICON_FIT)), props.readOnly ? null : h("button", {
				type: "button",
				className: "dsh-ego-tile-act dsh-ego-tile-close",
				title: wt("closeTab"),
				"aria-label": wt("closeTab") + ": " + title,
				onClick: function() {
					props.onClose(page);
				}
			}, svgIcon(ICON_CLOSE)));
		}
		function EgoTabCard(props) {
			var page = props.page;
			var title = tileTitle(page);
			var typedState = React.useState(null);
			var typed = typedState[0], setTyped = typedState[1];
			var sentState = React.useState(null);
			var sent = sentState[0], setSent = sentState[1];
			React.useEffect(function() {
				if (sent === null) return void 0;
				if (page.url !== sent.from) {
					setSent(null);
					return;
				}
				var timer = window.setTimeout(function() {
					setSent(null);
				}, 4e3);
				return function() {
					window.clearTimeout(timer);
				};
			}, [sent, page.url]);
			var shownUrl = typed !== null ? typed : sent !== null ? sent.url : page.url || "";
			var open = function(e) {
				props.onOpen(page, tileRect(e, ".dsh-ego-tile-pic"));
			};
			var barButton = function(className, label, svg, onClick) {
				return h("button", {
					type: "button",
					className: "dsh-ego-side-navbtn" + className,
					title: label,
					"aria-label": label + ": " + title,
					onClick
				}, svgIcon(svg));
			};
			return h("div", {
				className: "dsh-ego-tile dsh-ego-tile-framed",
				style: { "--i": props.index }
			}, h("div", { className: "dsh-ego-frame" }, h("div", { className: "dsh-ego-frame-bar" }, barButton("", wt("back"), ICON_CHEVRON_LEFT, function() {
				props.onHistory(page, "back");
			}), barButton("", wt("forward"), ICON_CHEVRON_RIGHT, function() {
				props.onHistory(page, "forward");
			}), barButton("", wt("refreshPage"), ICON_REFRESH, function() {
				props.onReload(page);
			}), h("input", {
				className: "dsh-ego-side-address",
				type: "text",
				spellCheck: false,
				autoComplete: "off",
				value: shownUrl,
				placeholder: "about:blank",
				title: page.url || void 0,
				"aria-label": wt("cardAddress", { name: title }),
				onFocus: function(e) {
					setTyped(shownUrl);
					try {
						e.target.select();
					} catch (err) {}
				},
				onChange: function(e) {
					setTyped(e.target.value);
				},
				onBlur: function() {
					setTyped(null);
				},
				onKeyDown: function(e) {
					if (e.key === "Enter") {
						e.preventDefault();
						var url = props.onNavigate(page, e.currentTarget.value);
						if (url) {
							setSent({
								url,
								from: page.url
							});
							setTyped(null);
							e.currentTarget.blur();
						}
					} else if (e.key === "Escape") {
						e.preventDefault();
						setTyped(null);
						e.currentTarget.blur();
					}
				}
			}), props.onExpand ? barButton("", wt("expandCard"), ICON_FIT, function(e) {
				props.onExpand(page, tileRect(e, ".dsh-ego-tile-pic"));
			}) : null, barButton(" dsh-ego-side-closebtn", wt("closeTab"), ICON_CLOSE, function() {
				props.onClose(page);
			})), h("button", {
				type: "button",
				className: "dsh-ego-tile-main dsh-ego-tile-pic",
				title: page.url ? title + " — " + page.url : title,
				"aria-label": wt("cardOpen", { name: title }),
				onClick: open
			}, tilePicture(page, props.src))), h("span", {
				className: "dsh-ego-tile-caption",
				onClick: open
			}, h("span", { className: "dsh-ego-tile-title" }, liveDot(props.live), title)));
		}
		function pageStill(props, page) {
			var frame = props.controller.frameCache.get(page.targetId);
			var thumb = props.state.thumbs[page.targetId];
			return page.targetId === props.state.currentTargetId && frame ? {
				url: frame,
				key: "live"
			} : thumb ? {
				url: thumb,
				key: thumb
			} : frame ? {
				url: frame,
				key: "live"
			} : null;
		}
		function renderPageCard(props, page, index, readOnly) {
			return h(EgoPageCard, {
				key: page.targetId,
				page,
				src: pageStill(props, page),
				index,
				readOnly: readOnly === true,
				current: page.targetId === props.state.currentTargetId,
				live: isPageLive(page, Date.now(), ACTIVE_WINDOW_MS),
				onOpen: props.onOpen,
				onExpand: props.onExpand,
				onClose: props.onClose
			});
		}
		function renderTabCard(props, page, index) {
			return h(EgoTabCard, {
				key: page.targetId,
				page,
				src: pageStill(props, page),
				index,
				live: isPageLive(page, Date.now(), ACTIVE_WINDOW_MS),
				onOpen: props.onOpen,
				onExpand: props.onExpand,
				onClose: props.onClose,
				onNavigate: props.onNavigate,
				onHistory: props.onHistory,
				onReload: props.onReload
			});
		}
		function EgoPageOverview(props) {
			var h = React.createElement;
			var state = props.state;
			var controller = props.controller;
			var enterRef = React.useRef(null);
			if (enterRef.current === null) enterRef.current = !controller.gridEntered;
			React.useEffect(function() {
				controller.gridEntered = true;
			}, [controller]);
			var othersCount = state.others.reduce(function(n, group) {
				return n + group.pages.length;
			}, 0);
			return h("div", {
				className: "dsh-ego-over" + (enterRef.current ? " dsh-ego-enter" : ""),
				role: "region",
				"aria-label": wt("pagesTitle")
			}, h("div", { className: "dsh-ego-grid" }, state.pages.map(function(page, index) {
				return renderPageCard(props, page, index, false);
			}), h("div", {
				className: "dsh-ego-tile dsh-ego-tile-add",
				style: { "--i": state.pages.length }
			}, h("button", {
				type: "button",
				className: "dsh-ego-tile-main",
				"aria-label": wt("newWindow"),
				onClick: props.onNew
			}, h("span", { className: "dsh-ego-tile-shot" }, h("span", { className: "dsh-ego-tile-plus" }, svgIcon(ICON_PLUS)), h("span", { className: "dsh-ego-tile-addtxt" }, wt("newWindow")))))), state.others.length > 0 ? h("div", { className: "dsh-ego-fold" + (state.othersOpen ? " open" : "") }, h("button", {
				type: "button",
				className: "dsh-ego-fold-head",
				"aria-expanded": state.othersOpen,
				onClick: function() {
					controller.toggleOthers();
				}
			}, h("span", { className: "dsh-ego-fold-chev" }, svgIcon(ICON_CHEVRON_DOWN)), h("span", null, wt("othersTitle")), h("span", { className: "dsh-ego-fold-n" }, othersCount)), state.othersOpen ? state.others.map(function(group) {
				return h("div", {
					key: group.id,
					className: "dsh-ego-fold-group"
				}, h("div", {
					className: "dsh-ego-fold-label",
					title: props.labelOf(group)
				}, group.ownership ? h("span", {
					className: "dsh-ego-owner",
					"data-owner": group.ownership,
					title: wt(props.ownerKey(group))
				}) : null, h("span", null, props.labelOf(group))), h("div", { className: "dsh-ego-grid" }, group.pages.map(function(page, index) {
					return renderPageCard(props, page, index, true);
				})));
			}) : null) : null);
		}
		function EgoCaptchaGuide(props) {
			var controller = props.controller;
			var kind = props.kind;
			var h = React.createElement;
			return h("div", {
				className: "dsh-ego-side-captcha",
				role: "alert"
			}, h("div", { className: "dsh-ego-side-captcha-head" }, h("span", { className: "dsh-ego-side-captcha-title" }, wt("captchaTitle")), h("span", { className: "dsh-ego-side-captcha-kind" }, kind), h("button", {
				className: "dsh-ego-side-guideclose",
				type: "button",
				title: wt("captchaDismiss"),
				"aria-label": wt("captchaDismiss"),
				onClick: function() {
					controller.dismissGuide("captcha");
				}
			}, svgIcon(ICON_CLOSE))), h("div", { className: "dsh-ego-side-captcha-txt" }, wt(props.here ? "captchaHint" : "captchaElsewhere")), props.here ? props.onRaise ? h("button", {
				className: "dsh-ego-side-guidelink",
				type: "button",
				title: wt("raiseWindowHint"),
				onClick: props.onRaise
			}, wt("captchaPopout")) : null : h("button", {
				className: "dsh-ego-side-guidebtn",
				type: "button",
				onClick: props.onGo
			}, wt("captchaGo")));
		}
		function startWatchProbe(openWatchTab) {
			var probeDisposed = false;
			var baseline = null;
			(async function() {
				if (probeDisposed) return;
				try {
					var res = await fetch(SPACES_ROUTE, { cache: "no-store" });
					if (!res.ok) return;
					var data = await res.json();
					if (data && data.frameRelay === false) {
						frameRelaySet(true);
						closeProbeSse();
					}
					if (data && typeof data.toolCallCount === "number") baseline = data.toolCallCount;
				} catch (e) {}
			})();
			var probeSse = null;
			var openProbeSse = function() {
				if (probeDisposed || probeSse || frameRelayDisabled) return;
				try {
					probeSse = new EventSource(egoRoute("/api/ego/stream"));
				} catch (e) {
					probeSse = null;
					return;
				}
				probeSse.addEventListener("tool-call", onProbeToolCall);
			};
			var closeProbeSse = function() {
				try {
					if (probeSse) probeSse.close();
				} catch (e) {}
				probeSse = null;
			};
			var onProbeToolCall = function(ev) {
				if (probeDisposed) return;
				try {
					var m = JSON.parse(ev.data);
					if (!m || typeof m.count !== "number") return;
					var sid = typeof m.sessionId === "string" && m.sessionId !== "" ? m.sessionId : void 0;
					if (baseline === null) {
						baseline = m.count;
						if (m.count > 0) openWatchTab(sid);
						return;
					}
					if (m.count > baseline) openWatchTab(sid);
				} catch (e) {}
			};
			openProbeSse();
			var offProbeRelay = frameRelaySubscribe(function(disabled) {
				if (disabled) closeProbeSse();
				else openProbeSse();
			});
			return function() {
				probeDisposed = true;
				if (offProbeRelay) try {
					offProbeRelay();
				} catch (e) {}
				closeProbeSse();
			};
		}
		function mountSidebarTab(ctx, betterSidebar) {
			if (!betterSidebar) return function() {};
			var styleEl = document.createElement("style");
			styleEl.textContent = TAB_CSS;
			document.head.appendChild(styleEl);
			var disposeTab = betterSidebar.registerTab({
				id: "ego-browser:watch",
				title: function() {
					return wt("title");
				},
				order: 70,
				single: true,
				component: EgoBrowserTab
			});
			var autoOpened = {};
			var openWatchTab = function(sessionId) {
				var key = sessionId || "";
				if (autoOpened[key] === true) return;
				autoOpened[key] = true;
				try {
					betterSidebar.openTab({ type: "ego-browser:watch" }, sessionId ? { sessionId } : void 0);
				} catch (e) {}
			};
			var closeProbe = startWatchProbe(openWatchTab);
			return function() {
				closeProbe();
				disposeTab();
				styleEl.remove();
			};
		}
		var NATIVE_WATCH_ID = "dsh-ego-browser:watch";
		var NATIVE_WATCH_KIND = "ego-browser:watch";
		function EgoNativeWatchBody(props) {
			var useTabInfo = props.useTabInfo || props.hooks?.tabInfo;
			var info = useTabInfo && useTabInfo();
			var visible = !!(info && info.tab && info.tab.visible);
			return React.createElement(EgoBrowserTab, {
				visible,
				ctx: props.ctx,
				sessionId: props.sessionId,
				sidebar: props.sidebar,
				dockFullscreen: !!(info && info.sidebar && info.sidebar.fullscreen),
				floating: info && info.panel ? info.panel.isFloating === true : void 0
			});
		}
		function EgoWatchIcon(props) {
			var size = props && typeof props.size === "number" ? props.size : 16;
			var h = React.createElement;
			return h("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				xmlns: "http://www.w3.org/2000/svg",
				className: props && props.className,
				"aria-hidden": "true"
			}, h("rect", {
				x: 1.2,
				y: 2.4,
				width: 13.6,
				height: 11.2,
				rx: 2.4,
				stroke: "currentColor",
				strokeWidth: 1.2
			}), h("path", {
				d: "M1.4 5.9h13.2",
				stroke: "currentColor",
				strokeWidth: 1.2,
				strokeLinecap: "round"
			}), h("circle", {
				cx: 3.7,
				cy: 4.15,
				r: .6,
				fill: "currentColor"
			}), h("circle", {
				cx: 5.5,
				cy: 4.15,
				r: .6,
				fill: "currentColor"
			}), h("path", {
				d: "M8.2 7.0L12.6 10.6L10.6 10.9L11.7 13.2L10.6 13.8L9.5 11.5L8.0 13.1Z",
				fill: "currentColor"
			}));
		}
		function mountNativeSidebarTab(ctx, sidebar, tabs) {
			if (!sidebar || !tabs) return function() {};
			var styleEl = document.createElement("style");
			styleEl.textContent = TAB_CSS;
			document.head.appendChild(styleEl);
			var disposeType = tabs.register({
				id: NATIVE_WATCH_ID,
				kind: NATIVE_WATCH_KIND,
				keepMounted: true,
				priority: "extension",
				title: function() {
					return wt("title");
				},
				guide: [{
					id: "ego-watch",
					order: 90,
					title: function() {
						return wt("title");
					},
					icon: EgoWatchIcon
				}]
			});
			var disposeBody = ctx.slots.register({
				name: "sidebar.right.pane.tab",
				key: NATIVE_WATCH_ID,
				inject: function() {
					return {
						ctx,
						sidebar
					};
				}
			}, EgoNativeWatchBody);
			var autoOpened = {};
			var openWatchTab = function(sessionId) {
				var key = sessionId || "";
				if (autoOpened[key] === true) return;
				var showing;
				try {
					var m = sidebar.mounted;
					showing = m && typeof m.getSnapshot === "function" ? m.getSnapshot() : void 0;
				} catch (e) {
					showing = void 0;
				}
				if (sessionId && showing !== void 0 && showing !== sessionId) return;
				try {
					sidebar.openTab(NATIVE_WATCH_KIND);
					autoOpened[key] = true;
				} catch (e) {}
			};
			var closeProbe = startWatchProbe(openWatchTab);
			return function() {
				closeProbe();
				try {
					disposeBody();
				} catch (e) {}
				try {
					disposeType();
				} catch (e) {}
				styleEl.remove();
			};
		}
		const name = "ego-browser";
		exports.apply = apply;
		exports.inject = inject;
		exports.name = name;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map