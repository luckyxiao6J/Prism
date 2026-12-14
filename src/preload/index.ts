import { contextBridge, ipcRenderer } from 'electron'
import type { AuthBridge } from '../shared/auth'

// Expose specific operations only; never expose ipcRenderer or credentials.
const auth: AuthBridge = {
  createQr: () => ipcRenderer.invoke('auth:qr-create'),
  checkQr: sessionId => ipcRenderer.invoke('auth:qr-check', sessionId),
  cancelQr: sessionId => ipcRenderer.invoke('auth:qr-cancel', sessionId),
  restore: () => ipcRenderer.invoke('auth:restore'),
  createPlaylist: input => ipcRenderer.invoke('account:create-playlist', input),
  addSongToPlaylist: input => ipcRenderer.invoke('account:add-playlist-song', input),
  getPlaylists: () => ipcRenderer.invoke('account:playlists'),
  getVipInfo: () => ipcRenderer.invoke('account:vip'),
  getPlaylistThemeCover: id => ipcRenderer.invoke('music:playlist-theme-cover', id),
  getDailyRecommendations: (limit = 20) => ipcRenderer.invoke('music:daily-recommendations', limit),
  getPlaylistTracks: id => ipcRenderer.invoke('music:playlist-tracks', id),
  searchCatalog: (query,type) => ipcRenderer.invoke('music:search-catalog',{query,type}),
  openNeteaseArtist: id => ipcRenderer.invoke('music:open-artist',id),
  addSongsToPlaylist: input => ipcRenderer.invoke('account:add-playlist-songs',input),
  searchSongs: query => ipcRenderer.invoke('music:search', query),
  openMusicSource: (platform, query) => ipcRenderer.invoke('music:open-source', { platform, query }),
  getSongUrl: (id, quality) => ipcRenderer.invoke('music:song-url', id, quality),
  getLyrics: id => ipcRenderer.invoke('music:lyrics', id),
  scrobble: (id, time) => ipcRenderer.invoke('music:scrobble', { id, time }),
  logout: (platform = 'netease') => ipcRenderer.invoke('auth:logout', platform)
}
contextBridge.exposeInMainWorld('musicAuth', Object.freeze(auth))

const windowControls: import('../shared/window').WindowControlsBridge = {
 minimize: () => ipcRenderer.invoke('window:minimize'),
 toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
 close: () => ipcRenderer.invoke('window:close'),
 isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
 onMaximizedChange: listener => {
  const receive = (_event: Electron.IpcRendererEvent, maximized: boolean) => listener(maximized)
  ipcRenderer.on('window:maximized', receive)
  return () => { ipcRenderer.removeListener('window:maximized', receive) }
 }
}
contextBridge.exposeInMainWorld('windowControls', Object.freeze(windowControls))
