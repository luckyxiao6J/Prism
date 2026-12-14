import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AccountService, redact } from '../src/main/account-service.ts'

function setup() {
  const calls = [], logs = []
  const cookie = 'MUSIC_U=secret; __csrf=private'
  const api = {
    async login_status(params) { calls.push(['status', params]); return { body: { data: { code: 200, profile: { userId: 42 } } } } },
    async user_playlist(params) {
      calls.push(['playlist', params])
      return { body: { code: 200, more: false, playlist: [
        { id: 1, name: 'Favorite', specialType: 5, creator: { userId: 42 }, trackCount: 20 },
        { id: 2, name: 'Created', creator: { userId: 42 }, trackCount: 10 },
        { id: 3, name: 'Subscribed', creator: { userId: 99 } }
      ] } }
    },
    async vip_info(params) {
      calls.push(['vip', params])
      return { body: { code: 200, data: { redVipLevel: 7, associator: { vipCode: 230, expireTime: 123 }, cookie: 'hidden' } } }
    }
  }
  const store = { async read() { return cookie } }
  const service = new AccountService(api, store, (...args) => logs.push(JSON.stringify(args)))
  return { api, store, service, calls, logs, cookie }
}
test('both real API methods always receive saved cookie and validated UID', async () => {
  const s = setup()
  const playlists = await s.service.playlists()
  const vip = await s.service.vip()
  assert.equal(playlists.liked.id, 1)
  assert.deepEqual(playlists.created.map(p => p.id), [2])
  for (const [method, params] of s.calls) {
    assert.equal(params.cookie, s.cookie)
    if (method !== 'status') assert.equal(params.uid, 42)
  }
  assert.equal(vip.raw.redVipLevel, 7)
  assert.equal(vip.raw.cookie, '[REDACTED]')
  assert.equal(s.logs.some(log => log.includes('MUSIC_U=secret')), false)
})

test('playlist artwork metadata uses HTTPS CDN URLs and rejects other schemes',async()=>{
 const s=setup()
 s.api.user_playlist=async()=>({body:{code:200,more:false,playlist:[
  {id:1,name:'Favorite',specialType:5,creator:{userId:42},coverImgUrl:'http://p1.music.126.net/cover.jpg?param=100y100',description:'真实歌单描述'},
  {id:2,name:'Created',creator:{userId:42},coverImgUrl:'javascript:alert(1)'}
 ]}})
 const library=await s.service.playlists()
 assert.equal(library.liked.cover,'https://p1.music.126.net/cover.jpg?param=600y600')
 assert.equal(library.liked.description,'真实歌单描述')
 assert.equal(library.created[0].cover,'')
})
test('pagination forwards cookie every time and deduplicates playlists', async () => {
  const s = setup()
  s.api.user_playlist = async params => {
    s.calls.push(['playlist', params])
    return { body: { code: 200, more: params.offset === 0, playlist: [
      { id: 7, name: 'Same item', creator: { userId: 42 } }
    ] } }
  }
  const result = await s.service.playlists()
  assert.equal(result.created.length, 1)
  assert.deepEqual(s.calls.filter(([m]) => m === 'playlist').map(([, p]) => [p.offset, p.cookie]), [[0, s.cookie], [100, s.cookie]])
})
test('missing cookie stops before any upstream call', async () => {
  const s = setup()
  s.store.read = async () => null
  await assert.rejects(s.service.playlists(), /尚未登录/)
  await assert.rejects(s.service.vip(), /尚未登录/)
  assert.equal(s.calls.length, 0)
})
test('expired login and API error codes do not produce empty success', async () => {
  const s = setup()
  s.api.login_status = async () => ({ body: { data: { code: 200, profile: null } } })
  await assert.rejects(s.service.playlists(), /失效/)
  const t = setup()
  t.api.user_playlist = async () => ({ body: { code: 301 } })
  await assert.rejects(t.service.playlists(), /失效/)
})
test('VIP failure does not prevent playlist results or imply nonmembership', async () => {
  const s = setup()
  s.api.vip_info = async () => { throw { response: { status: 503, data: { code: 503, cookie: 'never-log' } }, config: { headers: { cookie: s.cookie } } } }
  const [playlists, vip] = await Promise.allSettled([s.service.playlists(), s.service.vip()])
  assert.equal(playlists.status, 'fulfilled')
  assert.equal(vip.status, 'rejected')
  assert.equal(s.logs.some(log => log.includes('never-log') || log.includes('MUSIC_U=secret')), false)
})
test('raw membership fields survive and secrets are recursively redacted', () => {
  assert.deepEqual(redact({ data: { MUSIC_U: 'secret', associator: { vipCode: 230 } } }), { data: { MUSIC_U: '[REDACTED]', associator: { vipCode: 230 } } })
})

test('rejected HTTP/API authentication errors ask for login again', async () => {
  const s = setup()
  s.api.vip_info = async () => { throw { body: { code: 301, cookie: 'hidden' } } }
  await assert.rejects(s.service.vip(), /失效/)
  assert.equal(s.logs.some(line => line.includes('MUSIC_U=secret')), false)
})
