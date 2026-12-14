const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const root = process.cwd()
app.setPath('userData', path.join(root, 'data', 'smoke-profile'))
const resultPath = path.join(root, 'tests', 'electron-login-result.json')
let phase = 'initializing'
const watchdog = setTimeout(() => { fs.writeFileSync(resultPath, JSON.stringify({ error: 'Electron integration timeout', phase })); app.exit(1) }, 45000)
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
app.on('browser-window-created', (_event, window) => { window.on('show', () => window.hide()) })
require(path.join(root, 'out', 'main', 'index.js'))
;(async () => {
  await app.whenReady()
  phase = 'waiting-window'
  let window
  for (let i = 0; i < 150; i++) {
    window = BrowserWindow.getAllWindows()[0]
    if (window && !window.webContents.isLoading() && window.webContents.getURL().includes('index.html')) break
    await delay(100)
  }
  phase = 'waiting-welcome'; if (window) window.webContents.setBackgroundThrottling(false)
  if (!window) throw new Error('Window creation failed')
  let ready = false
  for (let i = 0; i < 150; i++) {
    ready = await window.webContents.executeJavaScript("Boolean(window.musicAuth && document.querySelector('.platform-card'))")
    if (ready) break
    await delay(100)
  }
  phase = 'opening-dialog'
  if (!ready) throw new Error('Welcome page or preload missing')
  await window.webContents.executeJavaScript("document.querySelector('.platform-card').click()")
  phase = 'waiting-qr'
  let rendered = false
  for (let i = 0; i < 250; i++) {
    rendered = await window.webContents.executeJavaScript("Boolean(document.querySelector('.qr-live-frame img')?.complete && document.querySelector('.qr-live-frame img')?.naturalWidth > 0)")
    if (rendered) break
    await delay(100)
  }
  if (!rendered) {
    const status = await window.webContents.executeJavaScript("document.querySelector('.qr-error')?.textContent || document.querySelector('.login-status')?.textContent")
    throw new Error('QR render failed: ' + status)
  }
  phase = 'polling'
  await delay(3500)
  const status = await window.webContents.executeJavaScript("document.querySelector('.login-status')?.textContent")
  const screenshot = await window.webContents.capturePage()
  fs.writeFileSync(path.join(root, 'tests', 'login-preview.png'), screenshot.toPNG())
  await window.webContents.executeJavaScript("document.querySelector('.dialog-close').click()")
  await delay(100)
  const closed = await window.webContents.executeJavaScript("!document.querySelector('dialog').open && !document.querySelector('.qr-live-frame')")
  fs.writeFileSync(resultPath, JSON.stringify({ preloadReady: ready, realQrRendered: rendered, status, closeUnmountsPollingComponent: closed }, null, 2))
})().catch(error => {
  fs.writeFileSync(resultPath, JSON.stringify({ error: error.message }))
  process.exitCode = 1
}).finally(() => { clearTimeout(watchdog); app.quit() })
