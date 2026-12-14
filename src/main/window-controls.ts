import { BrowserWindow, ipcMain } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'
export function registerWindowControls() {
 const target = (event: IpcMainInvokeEvent) => {
  const window = BrowserWindow.fromWebContents(event.sender)
  if (!window || !event.senderFrame || event.senderFrame !== event.sender.mainFrame) throw new Error('Untrusted window control request')
  return window
 }
 ipcMain.handle('window:minimize', event => { target(event).minimize() })
 ipcMain.handle('window:toggle-maximize', event => { const window=target(event); if(window.isMaximized())window.unmaximize();else window.maximize();return window.isMaximized() })
 ipcMain.handle('window:close', event => { target(event).close() })
 ipcMain.handle('window:is-maximized', event => target(event).isMaximized())
}
