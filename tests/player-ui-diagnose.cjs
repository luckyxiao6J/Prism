const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
const report = { events: [] }
console.log = () => {}
const output = path.join(root, 'data/player-ui-diagnose.json')
const finish = error => {
  if (error) report.error = error.message || String(error)
  fs.writeFileSync(output, JSON.stringify(report, null, 2))
  app.exit()
}
setTimeout(() => finish('timeout'), 55000)
app.on('browser-window-created', (_, win) => {
  win.on('show', () => win.hide())
  win.webContents.setBackgroundThrottling(false)
  win.webContents.session.webRequest.onCompleted(d => {
    if (d.resourceType === 'media') report.events.push({ host: new URL(d.url).hostname, status: d.statusCode })
  })
  win.webContents.session.webRequest.onErrorOccurred(d => {
    if (d.resourceType === 'media') report.events.push({ host: new URL(d.url).hostname, error: d.error })
  })
})
require(path.join(root, 'out/main/index.js'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
;(async () => {
  await app.whenReady()
  let win
  for (let i = 0; i < 150; i++) {
    win = BrowserWindow.getAllWindows()[0]
    if (win && !win.webContents.isLoading() && await win.webContents.executeJavaScript("Boolean(document.querySelector('.sidebar-playlist'))")) break
    await delay(100)
  }
  await win.webContents.executeJavaScript(`
    window.audioEvents = [];
    const NativeAudio = window.Audio;
    window.Audio = function(...args) {
      const audio = new NativeAudio(...args); window.actualAudio = audio;
      for (const name of ['playing', 'error', 'loadedmetadata']) audio.addEventListener(name, () => window.audioEvents.push({ name, code: audio.error?.code, message: audio.error?.message }));
      return audio;
    };
    document.querySelector('.sidebar-playlist').click();
  `)
  for (let i = 0; i < 300; i++) {
    if (await win.webContents.executeJavaScript("Boolean(document.querySelector('.track-play-button'))")) break
    await delay(100)
  }
  report.results = []
  if (process.env.TEST_FAIL_FIRST_MEDIA === '1') {
    let cancelled = false
    win.webContents.session.webRequest.onBeforeRequest({ urls: ['https://*.music.126.net/*'] }, (details, callback) => {
      if (!cancelled && details.resourceType === 'media') {
        cancelled = true
        report.injectedFailure = true
        callback({ cancel: true })
      } else callback({})
    })
  }
  for (const title of ['The Glory', 'Hey Mama', 'The Glory']) {
  const track = await win.webContents.executeJavaScript(`(() => {
    window.audioEvents = [];
    const button = [...document.querySelectorAll('.track-play-button')].find(x => x.textContent.includes(${JSON.stringify(title)}));
    button?.click(); return { found: Boolean(button) };
  })()`)
  await delay(7000)
  const player = await win.webContents.executeJavaScript(`({
    title: document.querySelector('.playing-song-copy p')?.textContent,
    cover: { exists: Boolean(document.querySelector('img.playing-cover')), width: document.querySelector('img.playing-cover')?.naturalWidth },
    error: document.querySelector('.player-error')?.textContent,
    events: window.audioEvents,
    audio: { time: window.actualAudio?.currentTime, duration: window.actualAudio?.duration, paused: window.actualAudio?.paused }
  })`)
  report.results.push({ track, player })
  }
  finish()
})().catch(finish)
