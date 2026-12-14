const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
const resultFile = path.join(root, 'data/account-ui-result.json')
console.log = (...args) => fs.appendFileSync(path.join(root, 'data/account-ui-debug.log'), args.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n')
let phase = 'startup'
const watchdog = setTimeout(() => { fs.writeFileSync(resultFile, JSON.stringify({ error: 'UI timeout', phase })); app.exit(1) }, 55000)
app.on('browser-window-created', (_event, window) => {
  window.on('show', () => window.hide())
  window.webContents.setBackgroundThrottling(false)
})
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
require(path.join(root, 'out/main/index.js'))
;(async () => {
  await app.whenReady()
  phase = 'window'
  let window
  for (let i = 0; i < 200; i++) {
    window = BrowserWindow.getAllWindows()[0]
    if (window && !window.webContents.isLoading() && window.webContents.getURL().includes('index.html')) break
    await delay(100)
  }
  if (!window) throw new Error('Window missing')
  phase = 'account-data'
  let ready = false
  for (let i = 0; i < 350; i++) {
    ready = await window.webContents.executeJavaScript("Boolean(document.querySelector('.user-playlists .sidebar-playlist') && document.querySelector('.vip-data-panel details'))")
    if (ready) break
    await delay(100)
  }
  if (!ready) throw new Error('Account UI missing; inspect local debug log')
  const result = await window.webContents.executeJavaScript(`({
    profileShown: Boolean(document.querySelector('.account-info p')?.textContent),
    playlistCount: document.querySelectorAll('.sidebar-playlist').length,
    likedShown: [...document.querySelectorAll('.sidebar-playlist')].some(x => x.textContent.includes('我喜欢的音乐')),
    vipDataShown: document.querySelector('.vip-data-panel pre')?.textContent.includes('redVipLevel'),
    errors: [...document.querySelectorAll('.account-data-error')].map(x => x.textContent)
  })`)
  await window.webContents.executeJavaScript("document.querySelector('.sidebar-playlist').click()")
  result.playlistNavigationWorks = await window.webContents.executeJavaScript("document.querySelector('main h1')?.textContent === '我喜欢的音乐'")
  fs.writeFileSync(resultFile, JSON.stringify(result, null, 2))
})().catch(error => fs.writeFileSync(resultFile, JSON.stringify({ error: error.message, phase })))
.finally(() => { clearTimeout(watchdog); app.quit() })
