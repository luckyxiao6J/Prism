import { BrowserWindow, app, ipcMain, screen } from 'electron'
import type { Display, IpcMainEvent, IpcMainInvokeEvent, Point } from 'electron'
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { lyricPreferences } from '../shared/desktop-lyrics'
import type { DesktopLyricFrame, DesktopLyricStatus } from '../shared/desktop-lyrics'

type Placement = Point & { snapped?: boolean; centered?: boolean }
// Electron's native integer converter rejects negative zero at a monitor origin.
const dip = (coordinate: number) => Math.round(coordinate) + 0
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

export function registerDesktopLyrics(owner: BrowserWindow) {
  const file = join(app.getPath('userData'), 'desktop-lyrics.json')
  let saved: { preferences?: unknown; position?: Placement } = {}
  try { saved = JSON.parse(readFileSync(file, 'utf8')) ?? {} } catch { /* first launch */ }
  let preferences = lyricPreferences(saved.preferences)
  let position = Number.isFinite(saved.position?.x) && Number.isFinite(saved.position?.y) ? saved.position : undefined
  let overlay: BrowserWindow | undefined
  let ready = false
  let frame: DesktopLyricFrame | undefined
  let dragging: Point | undefined
  let snapTimer: ReturnType<typeof setInterval> | undefined
  let interactive = false

  const persist = () => {
    try {
      writeFileSync(file + '.tmp', JSON.stringify({ preferences, position }))
      renameSync(file + '.tmp', file)
    } catch (error) { console.warn('Unable to save desktop lyrics preferences', error) }
  }
  const status = (): DesktopLyricStatus => ({ open: !!overlay, preferences })
  const notify = () => { if (!owner.isDestroyed()) owner.webContents.send('desktop-lyrics:status', status()) }
  const paint = () => { if (ready && overlay) overlay.webContents.send('desktop-lyrics:paint', preferences, frame) }
  const stopSnap = () => { clearInterval(snapTimer); snapTimer = undefined }

  function dimensions(display: Display) {
    const clear = preferences.mode === 'clear'
    const hasSong = frame?.hasSong === true
    return {
      width: Math.min(display.workArea.width, clear ? 1080 : hasSong ? 470 : 242),
      height: Math.min(display.workArea.height, clear ? Math.max(138, preferences.size + 91) : hasSong ? Math.max(102, preferences.size + 62) : 79)
    }
  }

  function fitted(display: Display, point?: Placement) {
    const area = display.workArea
    const size = dimensions(display)
    const centered = area.x + Math.round((area.width - size.width) / 2)
    return {
      ...size,
      x: point && !point.snapped ? dip(clamp(point.centered ? point.x - size.width / 2 : point.x, area.x, area.x + area.width - size.width)) : centered,
      y: clamp(point?.snapped || (!point && preferences.snap && preferences.mode === 'island') ? area.y : point?.y ?? area.y + area.height - size.height - 36,
        area.y, area.y + area.height - size.height)
    }
  }

  function fitWindow() {
    if (!overlay || dragging) return
    stopSnap()
    const display = position ? screen.getDisplayNearestPoint(position) : screen.getDisplayMatching(owner.getBounds())
    overlay.setBounds(fitted(display, position))
  }

  function acceptPointer(value: boolean) {
    if (!overlay || interactive === value) return
    interactive = value
    if (value) overlay.setIgnoreMouseEvents(false)
    else overlay.setIgnoreMouseEvents(true, { forward: true })
  }

  function show() {
    if (overlay) return
    const display = position ? screen.getDisplayNearestPoint(position) : screen.getDisplayMatching(owner.getBounds())
    const window = overlay = new BrowserWindow({
      ...fitted(display, position),
      title: 'Prism 桌面歌词', transparent: true, backgroundColor: '#00000000',
      frame: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, resizable: false,
      show: false, focusable: false, minimizable: false, maximizable: false, fullscreenable: false,
      webPreferences: { preload: join(__dirname, '../preload/desktop-lyrics.js'), nodeIntegration: false, contextIsolation: true, sandbox: true }
    })
    window.setIgnoreMouseEvents(true, { forward: true })
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', event => event.preventDefault())
    window.webContents.once('render-process-gone', () => { if (!window.isDestroyed()) window.destroy() })
    window.on('closed', () => {
      stopSnap()
      overlay = undefined
      ready = false
      frame = undefined
      dragging = undefined
      interactive = false
      notify()
    })
    const url = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
    const load = url
      ? window.loadURL(new URL('desktop-lyrics.html', url).href)
      : window.loadFile(join(__dirname, '../renderer/desktop-lyrics.html'))
    void load.catch(() => { if (!window.isDestroyed()) window.destroy() })
    notify()
  }

  function configure(patch: unknown) {
    const previous = preferences
    preferences = lyricPreferences(patch, previous)
    if (preferences.locked) dragging = undefined
    if (preferences.snap !== previous.snap && preferences.mode === 'island') {
      if (preferences.snap) {
        const display = screen.getDisplayMatching(overlay?.getBounds() ?? owner.getBounds())
        position = { x:display.workArea.x + Math.round(display.workArea.width / 2), y:display.workArea.y, snapped:true, centered:true }
      } else {
        position = position && !position.snapped ? position : undefined
      }
    }
    if (preferences.mode !== previous.mode || preferences.size !== previous.size || preferences.snap !== previous.snap) fitWindow()
    if (preferences.locked !== previous.locked) acceptPointer(false)
    persist()
    notify()
    paint()
    return status()
  }

  function moveDrag(action: string, reduced: boolean) {
    if (!overlay || preferences.locked) return
    const cursor = screen.getCursorScreenPoint()
    if (action === 'start') {
      stopSnap()
      const [x, y] = overlay.getPosition()
      dragging = { x: cursor.x - x, y: cursor.y - y }
      acceptPointer(true)
      return
    }
    if (!dragging) return
    const target = { x: cursor.x - dragging.x, y: cursor.y - dragging.y }
    if (action === 'move') {
      const size = dimensions(screen.getDisplayNearestPoint(cursor))
      overlay.setBounds({ ...size, x: dip(target.x), y: dip(target.y) })
      return
    }
    dragging = undefined
    acceptPointer(false)
    const display = screen.getDisplayNearestPoint(cursor)
    const snapped = action === 'end' && preferences.snap && preferences.mode === 'island' && cursor.y <= display.workArea.y + 72
    const destination = fitted(display, { ...target, snapped })
    position = { x: destination.x + Math.round(destination.width / 2), y: destination.y, snapped, centered:true }
    persist()
    if (!snapped || reduced) {
      overlay.setBounds(destination)
      return
    }
    const [startX, startY] = overlay.getPosition()
    const start = performance.now()
    snapTimer = setInterval(() => {
      if (!overlay) { stopSnap(); return }
      const time = Math.min(1, (performance.now() - start) / 300)
      const distance = time === 1 ? 0 : (1 + 8 * time) * Math.exp(-8 * time)
      // Reuse the same bounds on every frame so fractional-DPI conversion
      // cannot feed a rounded native size back into the next move.
      overlay.setBounds({
        width: destination.width, height: destination.height,
        x: dip(destination.x + (startX - destination.x) * distance),
        y: dip(destination.y + (startY - destination.y) * distance)
      })
      if (time === 1) { stopSnap(); fitWindow() }
    }, 16)
  }

  const authorized = (event: IpcMainEvent | IpcMainInvokeEvent, target?: BrowserWindow) =>
    !!target && !target.isDestroyed() && event.sender === target.webContents &&
    !!event.senderFrame && event.senderFrame === event.sender.mainFrame
  const ownerHandlers = {
    'desktop-lyrics:get': () => status(),
    'desktop-lyrics:show': (open: unknown) => {
      if (open === true) show()
      if (open === false) overlay?.destroy()
      return status()
    },
    'desktop-lyrics:configure': configure
  }
  for (const [channel, handler] of Object.entries(ownerHandlers)) {
    ipcMain.handle(channel, (event, value: unknown) => {
      if (authorized(event, owner)) return handler(value)
    })
  }
  const receiveFrame = (event: IpcMainEvent, value: DesktopLyricFrame) => {
    if (!overlay || !authorized(event, owner)) return
    const changedSize = preferences.mode === 'island' && !!frame?.hasSong !== value.hasSong
    frame = value
    if (changedSize && !snapTimer) fitWindow()
    paint()
  }
  const receiveOverlay = (event: IpcMainEvent, action: string, value: unknown, reduced: boolean) => {
    if (!authorized(event, overlay)) return
    switch (action) {
      case 'ready':
        ready = true
        paint()
        overlay?.showInactive()
        break
      case 'hover':
        if (!dragging) acceptPointer(value === true)
        break
      case 'drag':
        if (value === 'start' || value === 'move' || value === 'end' || value === 'cancel') moveDrag(value, reduced === true)
        break
      case 'playback':
        if (!owner.isDestroyed() && (value === 'previous' || value === 'toggle' || value === 'next')) {
          owner.webContents.send('desktop-lyrics:playback', value)
        }
        break
      case 'configure': configure(value); break
      case 'close': overlay?.destroy(); break
    }
  }
  ipcMain.on('desktop-lyrics:frame', receiveFrame)
  ipcMain.on('desktop-lyrics:overlay', receiveOverlay)
  screen.on('display-removed', fitWindow)
  screen.on('display-metrics-changed', fitWindow)
  owner.once('closed', () => {
    overlay?.destroy()
    for (const channel of Object.keys(ownerHandlers)) ipcMain.removeHandler(channel)
    ipcMain.off('desktop-lyrics:frame', receiveFrame)
    ipcMain.off('desktop-lyrics:overlay', receiveOverlay)
    screen.off('display-removed', fitWindow)
    screen.off('display-metrics-changed', fitWindow)
  })
}
