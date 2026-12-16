import type { AuthBridge } from '../../shared/auth'
declare global {
  interface Window { desktopLyricOverlay: import('../../shared/desktop-lyrics').DesktopLyricOverlay; desktopLyrics: import('../../shared/desktop-lyrics').DesktopLyricController; musicAuth: AuthBridge; windowControls: import('../../shared/window').WindowControlsBridge }
}
export {}
