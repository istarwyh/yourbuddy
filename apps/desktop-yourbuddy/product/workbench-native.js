/** Adapt the shared desktop cards to the app-origin Electron preload. */
const desktop = () => window.yourBuddyDesktop
export const isDesktopEnvironmentAvailable = () => desktop() !== undefined
export const isDesktopNetworkProxyAvailable = isDesktopEnvironmentAvailable
export const openMacosPermissionSettings = id => desktop().openSettings(id)
export const requestMacosPermission = id => desktop().requestPermission(id)
export const requestMacosPermissions = () => desktop().permissions()
export const requestShellEnvironmentPreview = draft => desktop().previewEnvironment(draft)
export const requestShellEnvironmentSave = draft => desktop().saveEnvironment(draft)
export const requestShellEnvironmentSnapshot = () => desktop().environment()
export const requestDesktopRestart = () => desktop().restart()
export const requestDesktopCaCertificateSelection = () => desktop().selectCa()
export const requestDesktopNetworkProxySave = draft => desktop().saveProxy(draft)
export const requestDesktopNetworkProxySnapshot = () => desktop().proxy()
export const requestDesktopNetworkProxyTest = draft => desktop().testProxy(draft)
