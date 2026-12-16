import test from 'node:test'
import assert from 'node:assert/strict'
import axios from 'axios'
import {createNcblEndpoint} from '../src/main/netease-ncbl.ts'
import {diagnosticJson} from '../src/main/diagnostic-json.ts'

test('NCBL uses complete cookie, PC headers and two acknowledged encrypted uploads',async()=>{
 const original=axios.post,calls=[]
 axios.post=async(url,payload,options)=>{
  calls.push({url,payload,options})
  const filename=payload.toString('latin1').match(/filename="([^"]+)"/)[1]
  return {status:200,data:{code:200,data:{successfiles:[filename]}}}
 }
 try{
  const result=await createNcblEndpoint(process.cwd())({id:123,time:30,total:210,cookie:'MUSIC_U=fixture; original_field=retained; os=android'})
  assert.equal(calls.length,2);assert.equal(result.body.accepted,true);assert.equal(result.body.verified,false)
  for(const call of calls){
   assert.match(call.url,/clientlog3\.music\.163\.com\/api\/clientlog\/encrypt\/upload/)
   assert.match(call.options.headers.Cookie,/original_field=retained/)
   assert.match(call.options.headers.Cookie,/os=pc/)
   assert.match(call.options.headers['User-Agent'],/NeteaseMusicDesktop/)
   assert.equal(call.options.headers.Origin,'https://music.163.com')
   assert.equal(call.options.headers.Referer,'https://music.163.com/')
   assert.equal(call.payload.includes(Buffer.from('NCBL')),true)
  }
 }finally{axios.post=original}
})

test('NCBL does not accept code 200 without the uploaded filename in successfiles',async()=>{
 const original=axios.post;let count=0
 axios.post=async()=>{count++;return{status:200,data:{code:200,data:{successfiles:[]}}}}
 try{const result=await createNcblEndpoint(process.cwd())({id:123,time:30,total:210,cookie:'MUSIC_U=fixture'});assert.equal(result.body.code,502);assert.equal(count,1)}finally{axios.post=original}
})

test('diagnostics redact credentials and signed playback URLs',()=>{
 const text=diagnosticJson({cookie:'private',token:'private',userid:123,url:'https://example.com/play?vkey=private&songmid=public'})
 assert.doesNotMatch(text,/private/);assert.match(text,/songmid=public/)
})
