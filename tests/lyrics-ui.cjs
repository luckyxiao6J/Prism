const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
console.log = () => {}
const report = {}
function finish(error) {
  if (error) report.error = error.message || String(error)
  fs.writeFileSync(path.join(root, 'data/lyrics-ui.json'), JSON.stringify(report, null, 2))
  app.exit(error ? 1 : 0)
}
setTimeout(() => finish('timeout'), 55000)
app.on('browser-window-created', (_, win) => win.webContents.setBackgroundThrottling(false))
require(path.join(root, 'out/main/index.js'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
;(async () => {
  await app.whenReady()
  let win
  async function wait(expression) {
    for (let i = 0; i < 150; i++) {
      if (await win.webContents.executeJavaScript(expression)) return
      await delay(100)
    }
    throw new Error('Condition failed: ' + expression)
  }
  for (let i = 0; i < 100; i++) {
    win = BrowserWindow.getAllWindows()[0]
    if (win && !win.webContents.isLoading()) break
    await delay(100)
  }
  await wait("Boolean(document.querySelector('.sidebar-playlist'))")
  await win.webContents.executeJavaScript(`
    const NativeAudio = window.Audio;
    window.Audio = function(...args) { const audio = new NativeAudio(...args); window.actualAudio = audio; return audio; };
    document.querySelector('.sidebar-playlist').click();
  `)
  await wait("Boolean(document.querySelector('.track-play-button'))")
  await win.webContents.executeJavaScript("document.querySelector('.track-play-button').click()")
  await wait('window.actualAudio?.currentTime > 0.1')
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=展开正在播放]').click()")
  await delay(700)
  await win.webContents.executeJavaScript("document.querySelector('.now-playing-artwork').click()")
  await wait("document.querySelectorAll('[data-lyric-index]').length > 2")
  report.realLyricRows = await win.webContents.executeJavaScript("document.querySelectorAll('[data-lyric-index]').length")
  await win.webContents.executeJavaScript("window.actualAudio.pause(); window.actualAudio.currentTime = 60")
  await wait("Boolean(document.querySelector('[data-lyric-index][aria-current=true]'))")
  await delay(700)
  report.forward = await win.webContents.executeJavaScript(`({
    index: Number(document.querySelector('[data-lyric-index][aria-current=true]').dataset.lyricIndex),
    translation: new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.lyrics-track')).transform).m42,
    highlighted: document.querySelector('[aria-current=true][data-lyric-index]').classList.contains('lyric-emphasis')
  })`)
  await win.webContents.executeJavaScript("window.actualAudio.currentTime = 15")
  await delay(700)
  report.backward = await win.webContents.executeJavaScript("Number(document.querySelector('[data-lyric-index][aria-current=true]')?.dataset.lyricIndex ?? -1)")
  if (!report.forward.highlighted || report.forward.translation >= 0 || report.backward >= report.forward.index) throw new Error('Lyric synchronization check failed')
  await win.webContents.executeJavaScript("document.querySelector('dialog [aria-label=下一首]').click()")
  await wait("document.querySelector('.now-playing-metadata h3')?.textContent === 'Everything I Am'")
  await wait("document.querySelectorAll('[data-lyric-index]').length > 2")
  report.nextSongLyrics = true
  finish()
})().catch(finish)
