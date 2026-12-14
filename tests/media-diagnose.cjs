const { app, BrowserWindow, safeStorage } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
app.setPath('userData', path.join(root, 'data/electron'))
process.env.TEMP = path.join(root, 'data/temp')
process.env.TMP = process.env.TEMP
const report = { network: [] }
const output = path.join(root, 'data/media-diagnose.json')
const timer = setTimeout(() => finish('timeout'), 45000)
function finish(error) {
  if (error) report.error = String(error)
  fs.writeFileSync(output, JSON.stringify(report, null, 2))
  clearTimeout(timer)
  app.exit()
}
app.whenReady().then(async () => {
  const api = require('NeteaseCloudMusicApi')
  const saved = JSON.parse(fs.readFileSync(path.join(root, 'data/auth.json'), 'utf8'))
  const cookie = safeStorage.decryptString(Buffer.from(saved.encryptedCookie, 'base64'))
  const detail = await api.song_detail({ ids: '18969097', cookie })
  const song = detail.body.songs[0]
  report.album = song.al
  const musicU = cookie.split(';').map(x => x.trim()).find(x => x.startsWith('MUSIC_U='))?.slice(8)
  const response = await api.song_url_v1({ id: song.id, level: 'standard', cookie: { MUSIC_U: musicU, os: 'pc' }, os: 'pc', ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36', timeout: 12000 })
  const source = response.body.data[0].url
  report.audioHost = source ? new URL(source).hostname : null
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } })
  win.webContents.session.webRequest.onCompleted(details => {
    report.network.push({ host: new URL(details.url).hostname, type: details.resourceType, status: details.statusCode })
  })
  win.webContents.session.webRequest.onErrorOccurred(details => {
    report.network.push({ host: new URL(details.url).hostname, type: details.resourceType, error: details.error })
  })
  await win.loadFile(path.join(root, 'out/renderer/index.html'))
  report.media = await win.webContents.executeJavaScript(`(async () => {
    const audio = new Audio(); window.testAudio = audio;
    const audioResult = await new Promise(resolve => {
      const timer = setTimeout(() => resolve({ timeout: true, state: audio.readyState }), 12000);
      audio.onerror = () => { clearTimeout(timer); resolve({ code: audio.error?.code, message: audio.error?.message }); };
      audio.onplaying = () => { clearTimeout(timer); resolve({ playing: true, duration: audio.duration }); };
      audio.src = ${JSON.stringify(source?.replace(/^http:/, 'https:'))};
      audio.play().catch(e => { clearTimeout(timer); resolve({ name: e.name, message: e.message }); });
    });
    const imageResult = await new Promise(resolve => {
      const image = new Image(); const timer = setTimeout(() => resolve({ timeout: true }), 8000);
      image.onload = () => { clearTimeout(timer); resolve({ width: image.naturalWidth }); };
      image.onerror = () => { clearTimeout(timer); resolve({ error: true }); };
      image.referrerPolicy = 'no-referrer'; image.src = ${JSON.stringify(song.al?.picUrl?.replace(/^http:/, 'https:'))};
    });
    return { audioResult, imageResult };
  })()`)
  finish()
}).catch(error => finish(error.message || JSON.stringify({ status: error.status, code: error.body?.code })))
