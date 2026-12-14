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
