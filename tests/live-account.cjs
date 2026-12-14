const { app, safeStorage } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const root = process.cwd()
const data = path.join(root, 'data')
app.setPath('userData', path.join(data, 'electron'))
process.env.TEMP = path.join(data, 'temp'); process.env.TMP = process.env.TEMP
const resultFile = path.join(data, 'account-check-result.json')
const logFile = path.join(data, 'account-debug.log')
const watchdog = setTimeout(() => { fs.writeFileSync(resultFile, JSON.stringify({ error: 'Live data check timed out' })); app.exit(1) }, 60000)
let stage = 'initializing'
app.whenReady().then(async () => {
  stage = 'load-service'
  const { AccountService } = require(path.join(data, 'account-check-service.cjs'))
  const api = require('NeteaseCloudMusicApi')
  stage = 'read-session'
  const saved = JSON.parse(fs.readFileSync(path.join(data, 'auth.json'), 'utf8'))
  stage = 'decrypt-session'
  const cookie = safeStorage.decryptString(Buffer.from(saved.encryptedCookie, 'base64'))
  stage = 'request-data'
  const service = new AccountService(api, { async read() { return cookie } }, (...args) =>
    fs.appendFileSync(logFile, args.map(item => typeof item === 'string' ? item : JSON.stringify(item, null, 2)).join(' ') + '\n'))
  fs.writeFileSync(logFile, 'Live account data check — ' + new Date().toISOString() + '\n')
  const [playlists, vip] = await Promise.allSettled([service.playlists(), service.vip()])
  const summary = {
    playlists: playlists.status === 'fulfilled' ? {
      ok: true, likedFound: Boolean(playlists.value.liked),
      likedTrackCount: playlists.value.liked?.trackCount ?? null,
      createdCount: playlists.value.created.length
    } : { ok: false, error: playlists.reason.message },
    vip: vip.status === 'fulfilled' ? {
      ok: true, redVipLevel: vip.value.raw.redVipLevel ?? null,
      redVipAnnualCount: vip.value.raw.redVipAnnualCount ?? null,
      musicPackage: vip.value.raw.musicPackage ?? null,
      associator: vip.value.raw.associator ?? null,
      fields: Object.keys(vip.value.raw)
    } : { ok: false, error: vip.reason.message },
    debugLog: logFile
  }
  fs.writeFileSync(resultFile, JSON.stringify(summary, null, 2))
}).catch(error => { fs.writeFileSync(resultFile, JSON.stringify({ error: 'Live test failed before returning data', stage, code: error.code ?? null, detail: stage === 'decrypt-session' ? 'Saved cookie could not be decrypted' : String(error.message).slice(0, 300) })) })
.finally(() => { clearTimeout(watchdog); app.quit() })
