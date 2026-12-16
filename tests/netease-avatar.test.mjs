import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadNeteaseAvatar } from '../src/main/netease-avatar.ts'
test('avatar uses a small HTTPS image with Referer and validated CDN redirects', async () => {
 let options
 const value = await loadNeteaseAvatar('http://p1.music.126.net/avatar.jpg', async (url, config) => {
  assert.equal(new URL(url).protocol,'https:');assert.equal(new URL(url).searchParams.get('param'),'96y96');options=config
  return { data:Buffer.from([1,2,3]),headers:{'content-type':'image/jpeg; charset=binary'} }
 })
 assert.equal(value,'data:image/jpeg;base64,AQID');assert.equal(options.headers.Referer,'https://music.163.com/');assert.equal(options.maxRedirects,3)
 const redirect={protocol:'https:',hostname:'p2.music.126.net',headers:{}};options.beforeRedirect(redirect)
 assert.equal(redirect.headers.Referer,'https://music.163.com/');assert.throws(()=>options.beforeRedirect({protocol:'https:',hostname:'example.com',headers:{}}))
})
test('proxy failures retain the validated public avatar URL', async () => {
 const value=await loadNeteaseAvatar('https://p1.music.126.net/avatar.jpg',async()=>{throw Error('timeout')})
 assert.equal(value,'https://p1.music.126.net/avatar.jpg?param=96y96')
})
test('invalid hosts and non-image replies do not become profile pictures', async () => {
 for(const url of ['','file:///a','https://music.126.net.evil.test/a','https://example.com/a'])assert.equal(await loadNeteaseAvatar(url,async()=>{throw Error('must not fetch')}),'')
 assert.equal(await loadNeteaseAvatar('https://p1.music.126.net/a',async()=>({data:Buffer.from('html'),headers:{'content-type':'text/html'}})),'')
})
test('Netease CDN image/jpg is normalized to the standard JPEG media type',async()=>{
 const value=await loadNeteaseAvatar('https://p1.music.126.net/photo.jpg',async()=>({data:Buffer.from([255,216,255]),headers:{'content-type':'image/jpg; charset=binary'}}))
 assert.equal(value,'data:image/jpeg;base64,/9j/')
})
