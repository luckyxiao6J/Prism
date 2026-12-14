import test from 'node:test'
import assert from 'node:assert/strict'
import { MusicService } from '../src/main/music-service.ts'
test('forwards requested level and reports actual fallback quality',async()=>{
 let request;const service=new MusicService({song_url_v1:async params=>{request=params;return{body:{code:200,data:[{id:42,url:'https://m8.music.126.net/song.mp3',level:'standard'}]}}}},{read:async()=>'MUSIC_U=test'});const result=await service.playbackUrl(42,'lossless');assert.equal(request.level,'lossless');assert.equal(result.quality,'standard');assert.match(result.message,/所选音质不可用/);await assert.rejects(()=>service.playbackUrl(42,'invalid'))
})
test('history survives a module reload through local storage',async()=>{
 const values=new Map();globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 const {useSearchHistoryStore:first}=await import('../src/renderer/src/useSearchHistoryStore.ts?persist-first');first.getState().addSearch('海阔天空');
 const {useSearchHistoryStore:second}=await import('../src/renderer/src/useSearchHistoryStore.ts?persist-second');assert.deepEqual(second.getState().searchHistory,['海阔天空']);second.getState().clearHistory();assert.equal(values.get('prism.search-history'),'[]');delete globalThis.localStorage
})
