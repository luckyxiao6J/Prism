import test from 'node:test'
import assert from 'node:assert/strict'
import { ScrobbleService } from '../src/main/scrobble-service.ts'
import { usePlayerStore as store } from '../src/renderer/src/usePlayerStore.ts'

test('scrobble forwards saved cookie, seconds and browser headers; logs business JSON',async()=>{
 const calls=[],logs=[]
 const service=new ScrobbleService({song_detail:async()=>({body:{songs:[{id:123,dt:210000,name:'test'}]}}),scrobble_v1:async p=>{calls.push(p);return {body:{code:200,accepted:true,token:'secret'}}}},{read:async()=>'MUSIC_U=test-cookie'},(...args)=>logs.push(args))
 assert.deepEqual(await service.report({id:123,time:30.9}),{code:200})
 assert.equal(calls[0].sourceid,123);assert.equal(calls[0].source,'song');assert.equal(calls[0].total,210);assert.equal(calls[0].cookie,'MUSIC_U=test-cookie');assert.equal(calls[0].time,30);assert.equal(calls[0].id,123)
 assert.equal(calls[0].headers.Referer,'https://music.163.com/');assert.match(calls[0].ua,/Windows/)
 assert.match(JSON.stringify(logs),/200/);assert.doesNotMatch(JSON.stringify(logs),/secret|test-cookie/)
})
test('invalid inputs and missing login never reach API; rejected replies are logged safely',async()=>{
 let calls=0;const logs=[]
 const api={song_detail:async()=>({body:{songs:[{id:1,dt:210000}]}}),scrobble_v1:async()=>{calls++;throw {body:{code:301,cookie:'secret'},config:{headers:{Cookie:'secret'}}}}}
 const service=new ScrobbleService(api,{read:async()=>'cookie'},(...x)=>logs.push(x))
 for(const input of [null,{id:0,time:30},{id:1,time:29},{id:1,time:NaN},{id:1,time:Infinity}])await assert.rejects(service.report(input))
 await assert.rejects(new ScrobbleService(api,{read:async()=>null}).report({id:1,time:30}));assert.equal(calls,0)
 await assert.rejects(service.report({id:1,time:30}));assert.equal(calls,1)
 assert.match(JSON.stringify(logs),/301/);assert.doesNotMatch(JSON.stringify(logs),/secret/)
})

test('HTTP/business 200 without NCBL file acknowledgements is not accepted',async()=>{
 const service=new ScrobbleService({song_detail:async()=>({body:{songs:[{id:1,dt:210000}]}}),
  scrobble_v1:async()=>({status:200,body:{code:200,msg:'PLV upload failed'}})}, {read:async()=>'MUSIC_U=fixture'},()=>{})
 await assert.rejects(service.report({id:1,time:35}))
})
test('threshold locks before IPC and only resets at playback boundaries; late completion cannot lock a new song',async()=>{
 const calls=[];let complete
 globalThis.window={musicAuth:{scrobble:(id,time)=>{calls.push({id,time});return new Promise(r=>complete=r)},getSongUrl:async id=>({ok:true,data:{url:'https://example.com/'+id,message:''}})}}
 const song={id:1,name:'test',artists:'artist',cover:'',url:'https://example.com/1'}
 store.getState().setCurrentSong(song)
 const seq=store.getState().playbackSequence
 await store.getState().scrobble(29.99,1,seq);assert.equal(calls.length,0)
 const pending=store.getState().scrobble(30.8,1,seq);assert.equal(store.getState().hasScrobbled,true)
 await store.getState().scrobble(31,1,seq);assert.equal(calls.length,1);assert.equal(calls[0].time,30)
 store.getState().setCurrentSong({...song,id:2});complete({ok:true,data:{code:200}});await pending
 assert.equal(store.getState().hasScrobbled,false)
 await store.getState().scrobble(35,1,seq);assert.equal(calls.length,1)
 globalThis.window.musicAuth.scrobble=async()=>({ok:false,error:'network'})
 const next=store.getState().playbackSequence
 await store.getState().scrobble(30,2,next);assert.equal(store.getState().hasScrobbled,true)
 store.getState().clearCurrentSong();assert.equal(store.getState().hasScrobbled,false)
 store.getState().setCurrentSong(song);await store.getState().playNext();assert.equal(store.getState().hasScrobbled,false)
})
