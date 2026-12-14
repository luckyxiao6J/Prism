import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AuthService } from '../src/main/auth-service.ts'

const profile = { userId: 42, nickname: 'Test Listener', avatarUrl: 'https://p1.music.126.net/avatar.jpg' }
function setup(codes = [801]) {
  let cookie = null
  let time = 10000
  const api = {
    async login_qr_key() { return { body: { data: { unikey: 'private-key' } } } },
    async login_qr_create() { return { body: { data: { qrimg: 'data:image/png;base64,TEST' } } } },
    async login_qr_check() { return { body: { code: codes.shift() ?? 801, cookie: 'MUSIC_U=private-cookie' } } },
    async login_status() { return { body: { data: { code: 200, profile } } } }
  }
  const store = { async read() { return cookie }, async write(value) { cookie = value }, async clear() { cookie = null } }
  return {
    api, store,
    service: new AuthService(api, store, async () => 'data:image/png;base64,AVATAR', () => time),
    advance(ms = 3000) { time += ms }
  }
}

test('801 -> 802 -> 803 persists credentials and returns only public profile', async () => {
  const { service, store, advance } = setup([801, 802, 803])
  const ticket = await service.create(1)
  assert.equal('key' in ticket, false)
  assert.equal((await service.check(1, ticket.sessionId)).code, 801)
  advance()
  assert.equal((await service.check(1, ticket.sessionId)).code, 802)
  advance()
  const result = await service.check(1, ticket.sessionId)
  assert.equal(result.code, 803)
  assert.equal(result.profile.nickname, profile.nickname)
  assert.equal('cookie' in result, false)
  assert.equal(await store.read(), 'MUSIC_U=private-cookie')
})
test('cancellation, expiry and window ownership reject stale tickets', async () => {
  const { service, advance } = setup()
  const first = await service.create(1)
  assert.equal((await service.check(2, first.sessionId)).code, 800)
  service.cancel(1, first.sessionId)
  assert.equal((await service.check(1, first.sessionId)).code, 800)
  const next = await service.create(1)
  advance(180001)
  assert.equal((await service.check(1, next.sessionId)).code, 800)
})
test('server expiry and empty successful cookie never create a session', async () => {
  const { service, api, store } = setup([800])
  const first = await service.create(1)
  assert.equal((await service.check(1, first.sessionId)).code, 800)
  api.login_qr_check = async () => ({ body: { code: 803, cookie: '' } })
  const second = await service.create(1)
  await assert.rejects(service.check(1, second.sessionId), /凭证为空/)
  assert.equal(await store.read(), null)
})
test('network failures preserve saved login and logout clears it', async () => {
  const { service, api, store } = setup([803])
  const ticket = await service.create(1)
  await service.check(1, ticket.sessionId)
  assert.equal((await service.restore()).nickname, profile.nickname)
  api.login_status = async () => { throw new Error('offline') }
  await assert.rejects(service.restore(), /offline/)
  assert.notEqual(await store.read(), null)
  await service.logout()
  assert.equal(await service.restore(), null)
})
test('slow old create request cannot replace a newer QR ticket', async () => {
  const { service, api } = setup()
  const original = api.login_qr_key
  let release
  api.login_qr_key = () => new Promise(resolve => { release = resolve })
  const old = service.create(1)
  api.login_qr_key = original
  const current = await service.create(1)
  release({ body: { data: { unikey: 'old-key' } } })
  await assert.rejects(old, /取消/)
  assert.equal((await service.check(1, current.sessionId)).code, 801)
})
test('overlapping checks are blocked and cancelled responses cannot persist cookies', async () => {
  const { service, api, store } = setup()
  let release
  api.login_qr_check = () => new Promise(resolve => { release = resolve })
  const ticket = await service.create(1)
  const pending = service.check(1, ticket.sessionId)
  await assert.rejects(service.check(1, ticket.sessionId), /稍候/)
  service.cancel(1, ticket.sessionId)
  release({ body: { code: 803, cookie: 'must-not-save' } })
  assert.equal((await pending).code, 800)
  assert.equal(await store.read(), null)
})
