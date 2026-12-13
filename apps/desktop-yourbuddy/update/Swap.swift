// Detached macOS installer. The Desktop process owns the staging directory and boot receipt.
import AppKit
import Darwin

private enum HandoffError: Error {
    case arguments, parentStillRunning, anotherLaunch, changedBundle, changedVersion, rolledBack
}

private func alive(_ pid: pid_t) -> Bool {
    kill(pid, 0) == 0 || errno != ESRCH
}

private struct Receipt: Decodable {
    let installed, target: String
    let attempted, workspaceMounted: Bool
}

private struct ApplicationInfo: Decodable {
    let CFBundleIdentifier, CFBundleShortVersionString: String
}

private struct Handoff {
    enum Action: String { case quit, restart, restore }

    let parent: pid_t
    let current, staged, receipt: URL
    let installed, target: String
    let action: Action

    init(_ args: [String]) throws {
        guard args.count == 8, let pid = pid_t(args[1]), pid > 1,
              let command = Action(rawValue: args[7]) else { throw HandoffError.arguments }
        parent = pid
        current = URL(fileURLWithPath: args[2], isDirectory: true)
        staged = URL(fileURLWithPath: args[3], isDirectory: true)
        receipt = URL(fileURLWithPath: args[4])
        installed = args[5]
        target = args[6]
        action = command
    }

    private var mounted: Bool {
        guard let data = try? Data(contentsOf: receipt),
              let record = try? JSONDecoder().decode(Receipt.self, from: data) else { return false }
        return record.installed == installed && record.target == target && record.attempted && record.workspaceMounted
    }

    // Bundle caches path metadata across the exchange. Read the two actual plists at every handoff.
    private func info(_ path: URL) throws -> ApplicationInfo {
        let data = try Data(contentsOf: path.appendingPathComponent("Contents/Info.plist"))
        return try PropertyListDecoder().decode(ApplicationInfo.self, from: data)
    }

    @MainActor private func exchange(from: String, to: String) throws {
        let path = current.resolvingSymlinksInPath().path
        for app in NSWorkspace.shared.runningApplications where app.processIdentifier > 0 {
            if app.bundleURL?.resolvingSymlinksInPath().path == path && alive(app.processIdentifier) {
                throw HandoffError.anotherLaunch
            }
        }
        let source = try info(current)
        let destination = try info(staged)
        guard source.CFBundleIdentifier == destination.CFBundleIdentifier else { throw HandoffError.changedBundle }
        guard source.CFBundleShortVersionString == from, destination.CFBundleShortVersionString == to else {
            throw HandoffError.changedVersion
        }
        guard renamex_np(current.path, staged.path, UInt32(RENAME_SWAP)) == 0 else {
            throw NSError(domain: NSPOSIXErrorDomain, code: Int(errno))
        }
    }

    @MainActor private func launch() async throws -> pid_t {
        let configuration = NSWorkspace.OpenConfiguration()
        configuration.allowsRunningApplicationSubstitution = false
        configuration.addsToRecentItems = false
        configuration.promptsUserIfNeeded = false
        let environment = ProcessInfo.processInfo.environment
        if environment["YOURBUDDY_DATA_DIR"] != nil {
            configuration.environment = environment.filter {
                ["YOURBUDDY_DATA_DIR", "HOME", "CFFIXED_USER_HOME"].contains($0.key)
            }
        }
        let application = try await NSWorkspace.shared.openApplication(at: current, configuration: configuration)
        return application.processIdentifier
    }

    // The old build does not acknowledge a reverse update. Never monitor or undo this launch.
    @MainActor private func restore() async throws {
        try exchange(from: target, to: installed)
        _ = try await launch()
    }

    @MainActor func run() async throws {
        let deadline = ProcessInfo.processInfo.systemUptime + 120
        while alive(parent) {
            guard ProcessInfo.processInfo.systemUptime < deadline else { throw HandoffError.parentStillRunning }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        if action == .restore { return try await restore() }
        do {
            try exchange(from: installed, to: target)
        } catch {
            if action == .restart, (try? info(current).CFBundleShortVersionString) == installed {
                _ = try? await launch()
            }
            throw error
        }
        guard action == .restart else { return }
        let pid = try? await launch()
        if let pid, pid > 0 {
            let deadline = ProcessInfo.processInfo.systemUptime + 180
            while alive(pid) && !mounted {
                // A slow live app owns its work and will acknowledge or recover on a later launch.
                guard ProcessInfo.processInfo.systemUptime < deadline else { return }
                try await Task.sleep(nanoseconds: 250_000_000)
            }
        }
        guard !mounted else { return }
        try await restore()
        throw HandoffError.rolledBack
    }
}

do {
    try await Handoff(CommandLine.arguments).run()
} catch {
    FileHandle.standardError.write(Data("YourBuddy update: \(error)\n".utf8))
    exit(EXIT_FAILURE)
}
