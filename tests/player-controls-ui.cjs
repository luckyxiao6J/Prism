const { app, BrowserWindow } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.getAppPath = () => root
console.log = () => {}
const report = {}
const finish = error => {
  if (error) report.error = error.message || String(error)
  fs.writeFileSync(path.join(root, 'data/player-controls-ui.json'), JSON.stringify(report, null, 2))
  app.exit(error ? 1 : 0)
}
setTimeout(() => finish('timeout'), 55000)
app.on('browser-window-created', (_, win) => {
  win.on('show', () => win.hide())
  win.webContents.setBackgroundThrottling(false)
})
require(path.join(root, 'out/main/index.js'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
;(async () => {
  await app.whenReady()
  let win
  async function wait(expression) {
    for (let i = 0; i < 100; i++) {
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
  await win.webContents.executeJavaScript("[...document.querySelectorAll('.track-play-button')].find(x => x.textContent.includes('The Glory')).click()")
  const playing = title => `document.querySelector('.playing-song-copy p')?.textContent === ${JSON.stringify(title)} && window.actualAudio?.currentTime > 0.1 && !window.actualAudio?.paused`
  await wait(playing('The Glory'))
  report.initialVolume = await win.webContents.executeJavaScript('window.actualAudio.volume')
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=下一首]').click()")
  await wait(playing('Everything I Am'))
  report.next = true
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=上一首]').click()")
  await wait(playing('The Glory'))
  report.previous = true
  await win.webContents.executeJavaScript(`
    const slider = document.querySelector('[aria-label=音量]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(slider, '0.35');
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    slider.dispatchEvent(new Event('change', { bubbles: true }));
  `)
  await wait('window.actualAudio.volume === 0.35')
  report.volume = true
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=静音]').click()")
  await wait('window.actualAudio.muted')
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=取消静音]').click()")
  await wait('!window.actualAudio.muted && window.actualAudio.volume === 0.35')
  report.muteRestore = true
  await win.webContents.executeJavaScript(`
    const seekSlider = document.querySelector('[aria-label=播放进度]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(seekSlider, '30');
    seekSlider.dispatchEvent(new Event('input', { bubbles: true }));
    seekSlider.dispatchEvent(new Event('change', { bubbles: true }));
  `)
  await wait('window.actualAudio.currentTime >= 30')
  report.seek = true
  await win.webContents.executeJavaScript("window.actualAudio.currentTime = window.actualAudio.duration - 0.2")
  await wait(playing('Everything I Am'))
  report.autoNextOnEnded = true
  report.volumeAfterNext = await win.webContents.executeJavaScript('window.actualAudio.volume')
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=列表循环]').click(); window.previousAudio = window.actualAudio; window.actualAudio.dispatchEvent(new Event('ended'))")
  await wait("window.actualAudio !== window.previousAudio && " + playing('Everything I Am'))
  report.singleRepeatOnEnded = true
  await win.webContents.executeJavaScript("document.querySelector('[aria-label=下一首]').click(); document.querySelector('[aria-label=下一首]').click(); document.querySelector('[aria-label=下一首]').click()")
  await wait(playing('遗憾'))
  report.rapidNext = true
  finish()
})().catch(finish)
