import test from 'node:test'
import assert from 'node:assert/strict'
import { AccountService } from '../src/main/account-service.ts'
const login_status=async()=>({body:{code:200,data:{code:200,profile:{userId:1}}}})
const reply=name=>({body:{code:200,playlist:{id:99,name,trackCount:0}}})
test('creation sends private/public flags and returns a real playlist summary',async()=>{
 const requests=[];const service=new AccountService({login_status,playlist_create:async options=>{requests.push(options);return reply(options.name)}},{read:async()=>'cookie'},()=>{});
 const created=await service.createPlaylist({name:'  夜晚  ',isPrivate:true});assert.equal(created.id,99);assert.equal(created.name,'夜晚');assert.equal(created.isLiked,false);assert.equal(requests[0].privacy,'10');assert.equal(requests[0].cookie,'cookie');await service.createPlaylist({name:'白天',isPrivate:false});assert.equal(requests[1].privacy,'0')
})
test('invalid names and anonymous sessions never create playlists',async()=>{
 let calls=0;const service=new AccountService({login_status,playlist_create:async()=>{calls++;return reply('x')}},{read:async()=>null},()=>{});
 for(const input of [null,{name:'',isPrivate:true},{name:'x'.repeat(41),isPrivate:true},{name:'x',isPrivate:'yes'}])await assert.rejects(()=>service.createPlaylist(input));await assert.rejects(()=>service.createPlaylist({name:'x',isPrivate:true}));assert.equal(calls,0)
})
test('in-flight double submission is rejected and errors unlock the form',async()=>{
 let resolve;let calls=0;const service=new AccountService({login_status,playlist_create:async()=>{calls++;if(calls===1)return new Promise(r=>resolve=r);return reply('second')}},{read:async()=>'cookie'},()=>{});
 const pending=service.createPlaylist({name:'first',isPrivate:true});while(!resolve)await new Promise(r=>setTimeout(r,0));await assert.rejects(()=>service.createPlaylist({name:'duplicate',isPrivate:true}));resolve({body:{code:500}});await assert.rejects(()=>pending);assert.equal((await service.createPlaylist({name:'second',isPrivate:true})).id,99);assert.equal(calls,2)
})
