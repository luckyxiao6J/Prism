import type { AuthBridge } from '../../shared/auth'
declare global {
  interface Window { musicAuth: AuthBridge; windowControls: import('../../shared/window').WindowControlsBridge }
}
export {}
