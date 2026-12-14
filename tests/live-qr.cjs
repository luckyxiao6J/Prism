const fs = require('node:fs')
const path = require('node:path')
const tmp = path.join(process.cwd(), 'data', 'temp')
fs.mkdirSync(tmp, { recursive: true })
process.env.TEMP = tmp; process.env.TMP = tmp
const api = require('NeteaseCloudMusicApi')
;(async () => {
  const key = await api.login_qr_key({ timeout: 15000, timestamp: Date.now() })
  const value = key.body.data?.unikey
  if (typeof value !== 'string' || !value) throw new Error('KEY_MISSING')
  const image = await api.login_qr_create({ key: value, qrimg: true })
  if (!image.body.data?.qrimg?.startsWith('data:image/png;base64,')) throw new Error('IMAGE_MISSING')
  const status = await api.login_qr_check({ key: value, timeout: 15000, timestamp: Date.now() })
  console.log(JSON.stringify({ qrGenerated: true, imageFormat: 'PNG base64', statusCode: status.body.code, expectedWaiting: status.body.code === 801 }))
})().catch(() => { console.error('LIVE_QR_REQUEST_FAILED (network or upstream API)'); process.exitCode = 1 })
