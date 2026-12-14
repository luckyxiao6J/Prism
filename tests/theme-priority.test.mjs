import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveThemeCover } from '../src/renderer/src/themePriority.ts'
import { useThemeContextStore } from '../src/renderer/src/useThemeContextStore.ts'
import { useConnectionStore } from '../src/renderer/src/useConnectionStore.ts'
import { MusicService } from '../src/main/music-service.ts'
const contexts = { netease: { accountId:'n',likedCover:'n-liked',browsing:{id:'1',cover:'n-browsing'} }, qq: {accountId:'q',likedCover:'q-liked'} }
test('playing dominates both browsing and platform switches, including missing art',()=>{
 for(const platform of ['netease','qq'])assert.deepEqual(resolveThemeCover({cover:'playing'},platform,contexts),{cover:'playing',reason:'playing'})
 assert.equal(resolveThemeCover({cover:''},'qq',contexts).cover,'')
})
test('browsing and liked fallback use only active platform context',()=>{
 assert.deepEqual(resolveThemeCover(null,'netease',contexts),{cover:'n-browsing',reason:'browsing'})
 assert.deepEqual(resolveThemeCover(null,'qq',contexts),{cover:'q-liked',reason:'liked'})
 assert.equal(resolveThemeCover(null,'apple',contexts).cover,'')
})
test('store switches context, clears account data, never touches current playback',()=>{
 const store=useThemeContextStore.getState();store.setPlatformContext('netease',contexts.netease);store.setPlatformContext('qq',contexts.qq);useConnectionStore.getState().setActivePlatform('qq')
 let state=useThemeContextStore.getState();assert.equal(resolveThemeCover(null,useConnectionStore.getState().activePlatform,state.contexts).cover,'q-liked')
 state.setBrowsingContext('qq',{id:'2',cover:'q-browse'});state=useThemeContextStore.getState();assert.equal(resolveThemeCover(null,'qq',state.contexts).cover,'q-browse')
 state.setPlatformContext('qq',{accountId:'new',likedCover:'new-liked'});state=useThemeContextStore.getState();assert.equal(state.contexts.qq.browsing,undefined)
 state.setPlatformContext('qq',null);assert.equal(resolveThemeCover(null,'qq',useThemeContextStore.getState().contexts).cover,'')
})
test('liked theme reads first song metadata and requests at most one song detail',async()=>{
 const calls=[];const service=new MusicService({playlist_detail:async options=>{calls.push(['playlist',options]);return{body:{code:200,playlist:{trackIds:[{id:42},{id:43}],coverImgUrl:'https://p1.music.126.net/playlist.jpg'}}}},song_detail:async options=>{calls.push(['song',options]);return{body:{code:200,songs:[{al:{picUrl:'https://p1.music.126.net/first.jpg'}}]}}}},{read:async()=>'cookie'})
 assert.equal(await service.playlistThemeCover(1),'https://p1.music.126.net/first.jpg');assert.equal(calls[0][1].n,1);assert.equal(calls[1][1].ids,'42')
})
