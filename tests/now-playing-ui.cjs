const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
console.log = () => {}
const report = {}
const finish = error => {
  if (error) report.error = error.message || String(error)
  fs.writeFileSync(path.join(root, 'data/now-playing-ui.json'), JSON.stringify(report, null, 2))
  app.exit(error ? 1 : 0)
}
setTimeout(() => finish('timeout'), 55000)
app.on('browser-window-created', (_, win) => { win.webContents.setBackgroundThrottling(false) })
require(path.join(root, 'out/main/index.js'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
;(async () => {
  await app.whenReady()
  let win
  async function wait(expression) {
    for (let i = 0; i < 120; i++) {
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
    window.audioCount = 0;
    const NativeAudio = window.Audio;
    window.Audio = function(...args) { window.audioCount++; const audio = new NativeAudio(...args); window.actualAudio = audio; return audio; };
    document.querySelector('.sidebar-playlist').click();
  `)
  await wait("Boolean(document.querySelector('.track-play-button'))")
  await win.webContents.executeJavaScript("document.querySelector('.track-play-button').click()")
  await wait('window.actualAudio?.currentTime > 0.1 && !window.actualAudio.paused')
  const before = await win.webContents.executeJavaScript('window.audioCount')
  win.showInactive()
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=展开正在播放]').focus(); document.querySelector('[aria-label=展开正在播放]').click()")
  await wait("Boolean(document.querySelector('dialog[open]'))")
  await delay(700)
  report.firstLayer = await win.webContents.executeJavaScript(`({
    lyricsHidden: !document.querySelector('#now-playing-lyrics'),
    closeFocused: document.activeElement?.getAttribute('aria-label') === '收起播放页',
    coverWidth: document.querySelector('.now-playing-artwork').getBoundingClientRect().width
  })`)
  await win.webContents.executeJavaScript("document.querySelector('.now-playing-artwork').click()")
  await delay(650)
  report.secondLayer = await win.webContents.executeJavaScript(`(() => {
    const cover = document.querySelector('.now-playing-artwork').getBoundingClientRect();
    const lyrics = document.querySelector('#now-playing-lyrics').getBoundingClientRect();
    return { coverWidth: cover.width, lyricsRightOfCover: lyrics.left > cover.right, demoDisclosure: document.querySelector('.lyrics-preview-label').textContent.includes('示例') };
  })()`)
  fs.writeFileSync(path.join(root, 'data/now-playing-expanded.png'), (await win.webContents.capturePage()).toPNG())
  win.setSize(900, 620)
  await delay(650)
  report.minimumWindow = await win.webContents.executeJavaScript(`(() => {
    const control = document.querySelector('.now-playing-controls').getBoundingClientRect();
    const cover = document.querySelector('.now-playing-artwork').getBoundingClientRect();
    return { controlsInside: control.bottom <= innerHeight && control.left >= 0, coverAboveControls: cover.bottom < control.top, noHorizontalOverflow: document.querySelector('dialog').scrollWidth <= innerWidth };
  })()`)
  await win.webContents.executeJavaScript("document.querySelector('.now-playing-artwork').click()")
  await delay(650)
  report.returnToFirst = await win.webContents.executeJavaScript("!document.querySelector('#now-playing-lyrics')")
  await win.webContents.executeJavaScript("document.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true }))")
  await wait("!document.querySelector('dialog')")
  report.focusRestored = await win.webContents.executeJavaScript("document.activeElement?.getAttribute('aria-label') === '展开正在播放'")
  win.webContents.debugger.attach('1.3')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [
    { name: 'prefers-reduced-motion', value: 'reduce' },
    { name: 'prefers-reduced-transparency', value: 'reduce' }
  ] })
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=展开正在播放]').click()")
  await wait("Boolean(document.querySelector('dialog[open]'))")
  report.reducedEffects = await win.webContents.executeJavaScript(`({
    motion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    opaqueBackdrop: getComputedStyle(document.querySelector('.now-playing-backdrop')).display === 'none'
  })`)
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=收起播放页]').click()")
  await wait("!document.querySelector('dialog')")
  report.noDuplicateAudio = await win.webContents.executeJavaScript(`window.audioCount === ${before} && !window.actualAudio.paused`)
  const image = await win.webContents.capturePage()
  fs.writeFileSync(path.join(root, 'data/now-playing-preview.png'), image.toPNG())
  finish()
})().catch(finish)
