//! Mirror URLs and harness version for first-run provisioning.

/// Default Node LTS satisfying repo engines (`>=24.9.0`).
pub const DEFAULT_NODE_VERSION: &str = "24.24.0";

/// Lowest accepted Node 24 minor; matches workspace `engines.node`.
pub const MIN_NODE_MINOR_FOR_24: u64 = 9;

/// Major versions at or above this are accepted without a minor floor.
pub const MIN_UNRESTRICTED_NODE_MAJOR: u64 = 25;

/// pnpm version aligned with root packageManager.
pub const DEFAULT_PNPM_VERSION: &str = "11.29.1";

/// Host port range start for `dsh web`.
pub const DEFAULT_WEB_PORT: u16 = 17_890;

/// Bundled harness resource directory name inside Tauri resources.
pub const BUNDLED_HARNESS_DIR: &str = "harness-source";

/// Fixed first-run toolchain resource bundled beside the Harness source.
pub const BUNDLED_TOOLCHAIN_DIR: &str = "toolchain";

/// Production-only pnpm content-addressable store copied with each Harness tree.
pub const OFFLINE_PNPM_STORE_DIR: &str = ".yourbuddy-pnpm-store";

/// Compressed production store shipped in the application resource.
pub const OFFLINE_PNPM_STORE_ARCHIVE: &str = "yourbuddy-pnpm-store.tar.gz";

/// Pinned macOS arm64 Node archive and its official SHA-256 digest.
pub const BUNDLED_NODE_ARCHIVE: &str = "node-v24.24.0-darwin-arm64.tar.gz";
pub const BUNDLED_NODE_SHA256: &str =
    "a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14";

/// Pinned pnpm package and its registry SHA-512 digest (hex encoded).
pub const BUNDLED_PNPM_ARCHIVE: &str = "pnpm-11.29.1.tgz";
pub const BUNDLED_PNPM_SHA512: &str = "c13adfdbf6ba9addb9714ca4dc9538819d49c16ed3f142ff1d509c259df825378f6884aa6c673b0c67ded5d08e7ca5e052393a4d638f72ef3981472989836c73";

/// Parent for bundle-specific writable harness trees under app data.
pub const HARNESS_VERSIONS_DIR: &str = "harness-versions";

/// China-friendly Node mirror (override with `DSH_NODE_MIRROR`).
pub fn node_mirror_base() -> String {
    std::env::var("DSH_NODE_MIRROR").unwrap_or_else(|_| "https://npmmirror.com/mirrors/node".into())
}

/// npm/pnpm registry (override with `DSH_NPM_REGISTRY`).
pub fn npm_registry() -> String {
    std::env::var("DSH_NPM_REGISTRY").unwrap_or_else(|_| "https://registry.npmmirror.com".into())
}

/// When set to `local`, use monorepo checkout instead of bundled tree.
pub fn dev_launch_mode() -> Option<String> {
    std::env::var("DSH_DESKTOP_LAUNCH").ok()
}
