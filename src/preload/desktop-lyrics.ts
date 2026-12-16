import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopLyricOverlay } from '../shared/desktop-lyrics'

const bridge: DesktopLyricOverlay = {
  ready: () => ipcRenderer.send('desktop-lyrics:overlay', 'ready'),
  receive: callback => { ipcRenderer.on('desktop-lyrics:paint', (_event, preferences, frame) => callback(preferences, frame)) },
  hover: interactive => ipcRenderer.send('desktop-lyrics:overlay', 'hover', interactive),
  drag: (action, reduced) => ipcRenderer.send('desktop-lyrics:overlay', 'drag', action, reduced),
  configure: patch => ipcRenderer.send('desktop-lyrics:overlay', 'configure', patch),
  playback: action => ipcRenderer.send('desktop-lyrics:overlay', 'playback', action),
  close: () => ipcRenderer.send('desktop-lyrics:overlay', 'close')
}
contextBridge.exposeInMainWorld('desktopLyricOverlay', Object.freeze(bridge))
