import test from 'node:test'
import assert from 'node:assert/strict'
import { MusicService } from '../src/main/music-service.ts'
test('lyric service returns original and translation from the same authenticated response',async()=>{
 let params
 const service=new MusicService({lyric:async options=>{params=options;return {body:{code:200,lrc:{lyric:'[00:01]Hello'},tlyric:{lyric:'[00:01]你好'}}}}},{read:async()=>'saved-cookie'})
 assert.deepEqual(await service.lyrics(123),{lrc:'[00:01]Hello',tlyric:'[00:01]你好',instrumental:false})
 assert.equal(params.id,123);assert.equal(params.cookie,'saved-cookie')
 const missing=new MusicService({lyric:async()=>({body:{code:200,nolyric:true}})},{read:async()=>'cookie'})
 assert.deepEqual(await missing.lyrics(1),{lrc:'',tlyric:'',instrumental:true})
})


test('new lyric API forwards authenticated YRC and its translation in one call',async()=>{
 let params,legacy=0
 const service=new MusicService({lyric_new:async options=>{params=options;return{body:{code:200,lrc:{lyric:'[00:01]Hello'},yrc:{lyric:'[1000,1000](1000,1000,0)Hello'},ytlrc:{lyric:'[00:01]你好'}}}},lyric:async()=>{legacy++;return{body:{code:200}}}},{read:async()=>'saved-cookie'})
 const result=await service.lyrics(123)
 assert.equal(result.yrc,'[1000,1000](1000,1000,0)Hello');assert.equal(result.ytlrc,'[00:01]你好')
 assert.equal(params.id,123);assert.equal(params.cookie,'saved-cookie');assert.equal(legacy,0)
})
test('new lyric API failure falls back once to ordinary LRC',async()=>{
 let calls=0
 const service=new MusicService({lyric_new:async()=>{throw new Error('upstream')},lyric:async()=>{calls++;return{body:{code:200,lrc:{lyric:'[00:01]Hello'}}}}},{read:async()=>'test-cookie'})
 assert.equal((await service.lyrics(1)).lrc,'[00:01]Hello');assert.equal(calls,1)
})
test('optional rich source receives only the song ID and never the saved credentials',async()=>{
 const seen=[];const service=new MusicService({lyric:async()=>({body:{code:200,lrc:{lyric:'[00:01]Hello'}}})},{read:async()=>'private-test-cookie'},undefined,async(...args)=>{seen.push(args);return '<tt><body/></tt>'})
 const result=await service.lyrics(42);assert.deepEqual(seen,[[42]]);assert.equal(result.ttml,'<tt><body/></tt>');assert.equal(result.lrc,'[00:01]Hello')
})
test('rich source outage preserves the normal provider lyrics',async()=>{
 const service=new MusicService({lyric:async()=>({body:{code:200,lrc:{lyric:'[00:01]Hello'}}})},{read:async()=>'saved-test-cookie'},undefined,async()=>{throw Error('offline')})
 assert.deepEqual(await service.lyrics(42),{lrc:'[00:01]Hello',tlyric:'',instrumental:false})
})

test('concurrent lyric views share one request and preserve timed lyrics in cache',async()=>{
 let calls=0,rich=0,release
 const gate=new Promise(resolve=>release=resolve)
 const service=new MusicService({lyric:async()=>{calls++;await gate;return {body:{code:200,lrc:{lyric:'[00:01]Hello'}}}}},{read:async()=>'cookie'},undefined,async()=>{rich++;return '<tt/>'})
 const a=service.lyrics(42),b=service.lyrics(42)
 release()
 const [one,two]=await Promise.all([a,b])
 assert.deepEqual(one,two)
 assert.deepEqual(await service.lyrics(42),one)
 assert.equal(calls,1);assert.equal(rich,1)
})
test('failed lyrics retry and account changes invalidate successful lyrics',async()=>{
 let calls=0,cookie='one'
 const service=new MusicService({lyric:async()=>{calls++;if(calls===1)throw Error('offline');return {body:{code:200,lrc:{lyric:'[00:01]Hello'}}}}},{read:async()=>cookie})
 await assert.rejects(service.lyrics(42))
 await service.lyrics(42)
 await service.lyrics(42)
 assert.equal(calls,2)
 cookie='two'
 await service.lyrics(42)
 assert.equal(calls,3)
})
test('playback starts lyric preloading without waiting and the view shares its pending request',async()=>{
 let calls=0,release
 const gate=new Promise(resolve=>release=resolve)
 const service=new MusicService({
  lyric:async()=>{calls++;await gate;return {body:{code:200,lrc:{lyric:'[00:01]Hello'}}}},
  song_url_v1:async()=>({body:{code:200,data:[{id:42,url:'https://m7.music.126.net/song.mp3'}]}})
 },{read:async()=>'MUSIC_U=test'})
 const url=await service.playbackUrl(42)
 assert.equal(url.url,'https://m7.music.126.net/song.mp3')
 assert.equal(calls,1)
 const view=service.lyrics(42)
 release()
 assert.equal((await view).lrc,'[00:01]Hello')
 assert.equal(calls,1)
})
