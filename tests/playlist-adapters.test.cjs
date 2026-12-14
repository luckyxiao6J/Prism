const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const values=new Map();global.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)}
const output=path.join(process.cwd(),'data/playlist-adapter-unit.cjs')
require('esbuild').buildSync({stdin:{contents:"export { createPlaylistRouter } from './createPlaylistRouter';export { useLocalPlaylistStore } from './useLocalPlaylistStore'",resolveDir:path.join(process.cwd(),'src/renderer/src'),loader:'ts'},bundle:true,platform:'node',format:'cjs',external:['zustand','zustand/middleware'],outfile:output})
const {createPlaylistRouter:route,useLocalPlaylistStore:store}=require(output)
test('local adapter creates UUIDs and persists without IPC or cloud refresh',async()=>{
 let cloud=0;const result=await route({name:'本地收藏',source:'local'},{bridge:{createPlaylist:()=>{throw Error('Local reached network')}},refreshCloud:()=>cloud++});assert.equal(result.kind,'local');assert.match(result.playlist.id,/^[a-f0-9-]{36}$/);assert.deepEqual(result.playlist.songs,[]);assert.equal(result.playlist.source,'local');assert.equal(cloud,0);assert.equal(JSON.parse(values.get('prism.local-playlists')).state.playlists[0].name,'本地收藏');delete require.cache[require.resolve(output)];assert.equal(require(output).useLocalPlaylistStore.getState().playlists[0].id,result.playlist.id)
})
test('netease adapter refreshes once only after successful creation',async()=>{
 let refresh=0,input;const result=await route({name:' 云端收藏 ',source:'netease'},{bridge:{createPlaylist:async value=>{input=value;return{ok:true,data:{id:99,name:value.name,trackCount:0,isLiked:false}}}},refreshCloud:()=>refresh++});assert.equal(result.kind,'netease');assert.equal(refresh,1);assert.deepEqual(input,{name:'云端收藏',isPrivate:true});await assert.rejects(()=>route({name:'fail',source:'netease'},{bridge:{createPlaylist:async()=>({ok:false,error:'失败'})},refreshCloud:()=>refresh++}));assert.equal(refresh,1)
})
test('four unimplemented adapters resolve after one second with a friendly message',async()=>{
 const before=store.getState().playlists.length,start=Date.now();const results=await Promise.all(['qq','kugou','spotify','apple'].map(source=>route({name:'演示',source},{bridge:{createPlaylist:()=>{throw Error('Mock reached network')}}})));assert.ok(Date.now()-start>=950);assert.ok(results.every(result=>result.kind==='pending'&&result.message==='平台接口正在接入中，敬请期待'));assert.equal(store.getState().playlists.length,before)
})
test('mock cancellation cleans its timeout and invalid names never dispatch',async()=>{
 const controller=new AbortController(),pending=route({name:'取消',source:'qq'},{signal:controller.signal});controller.abort();await assert.rejects(()=>pending,{name:'AbortError'});await assert.rejects(()=>route({name:' ',source:'local'}));await assert.rejects(()=>route({name:'x'.repeat(41),source:'local'}))
})
