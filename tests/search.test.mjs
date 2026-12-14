import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeSongs, buildSearchResults, sourceOrder } from '../src/shared/search.ts'
import { MusicService } from '../src/main/music-service.ts'
const track = { id: 1, name: 'Hello', artists: 'Artist', duration: 200, album: 'Album', cover: '' }
test('five-source demo joins real identity while retaining provenance', () => {
 const rows = buildSearchResults([track], 'Hello'); assert.equal(rows.length, 5); assert.deepEqual(Object.keys(rows[0].availableSources), sourceOrder); assert.equal(rows[0].availableSources.netease.demo, false); assert.equal(rows[0].availableSources.apple.demo, true)
})
test('normalization merges spacing/case, preserves performers and longer versions', () => {
 const rows = mergeSongs([{ platform: 'netease', demo: false, track },{ platform: 'qq', demo: true, track: {...track,name:' HELLO ',duration:202} },{ platform:'apple',demo:true,track:{...track,artists:'Another artist'} },{ platform:'spotify',demo:true,track:{...track,duration:220} }]);assert.equal(rows.length,3);assert.ok(rows[0].availableSources.qq)
})
test('real search validates input, forwards cookie and safely maps artwork', async () => {
 let options;const api={cloudsearch:async params=>{options=params;return{body:{code:200,result:{songs:[{id:42,name:'Hello',ar:[{name:'Artist'}],al:{name:'Album',picUrl:'http://p1.music.126.net/art.jpg'},dt:200000},{id:-1}]}}}}};const service=new MusicService(api,{read:async()=>'test-cookie'});const songs=await service.search(' Hello ');assert.equal(options.keywords,'Hello');assert.equal(options.cookie,'test-cookie');assert.equal(options.type,1);assert.equal(songs.length,1);assert.equal(songs[0].cover,'https://p1.music.126.net/art.jpg');assert.equal(songs[0].duration,200);await assert.rejects(()=>service.search(''));await assert.rejects(()=>service.search('a'.repeat(121)))
})
test('search handles empty, unauthenticated and failed upstream responses', async () => {
 const service=new MusicService({cloudsearch:async()=>({body:{code:200,result:{songCount:0}}})},{read:async()=>null});assert.deepEqual(await service.search('unknown'),[]);const failed=new MusicService({cloudsearch:async()=>({body:{code:500}})},{read:async()=>null});await assert.rejects(()=>failed.search('x'))
})
