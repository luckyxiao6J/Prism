import { app, BrowserWindow, dialog, nativeImage } from 'electron'
import { registerDesktopLyrics } from './desktop-lyrics'
import { registerAuth } from './auth'
import { registerWindowControls } from './window-controls'
import { configureMediaNetwork } from './media-network'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'

app.setName('Prism')

if (app.isPackaged) {
  const dataRoot = 'D:\\DevTools\\glass-music-data\\Prism'
  mkdirSync(dataRoot, { recursive: true })
  app.setPath('userData', dataRoot)
  app.setPath('sessionData', join(dataRoot, 'session'))
  app.setAppLogsPath(join(dataRoot, 'logs'))
  const crashDirectory = join(dataRoot, 'crashes')
  mkdirSync(crashDirectory, { recursive: true })
  app.setPath('crashDumps', crashDirectory)
} else {
  const localData = join(app.getAppPath(), 'data', 'electron')
  mkdirSync(localData, { recursive: true })
  app.setPath('userData', localData)
}

let mainWindow: BrowserWindow | undefined

function createWindow(): void {
  const window = new BrowserWindow({
    icon: nativeImage.createFromPath(app.isPackaged ? join(__dirname, '../renderer/prism-icon.png') : join(app.getAppPath(), 'src/renderer/public/prism-icon.png')),
    width: 1280,
    height: 840,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#252527',
    title: '澄音 · Prism',
    show: false,
    autoHideMenuBar: true,
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  })

  registerDesktopLyrics(window)
  mainWindow = window
  window.once('closed', () => { mainWindow = undefined })
  const sendWindowState = () => { if (!window.webContents.isDestroyed()) window.webContents.send('window:maximized', window.isMaximized()) }
  window.on('maximize', sendWindowState)
  window.on('unmaximize', sendWindowState)
  configureMediaNetwork(window.webContents.session)
  window.once('ready-to-show', () => window.show())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

const ownsInstance = app.requestSingleInstanceLock()
if (!ownsInstance) {
  app.quit()
} else {
app.on('second-instance', () => {
  const window = mainWindow
  if (window) { if (window.isMinimized()) window.restore(); window.show(); window.focus() }
})
app.whenReady().then(async () => {
  await registerAuth()
  registerWindowControls()
  app.setAppUserModelId('com.prism.music')
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
}).catch(() => {
  dialog.showErrorBox('启动失败', '登录模块初始化失败，请检查 D 盘项目依赖和数据目录权限。')
  app.quit()
})

}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
