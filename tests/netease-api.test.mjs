import { test } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { createNeteaseApi, neteaseEndpoints } from '../src/main/netease-api.ts'
process.env.TEMP=path.join(process.cwd(),'data','lazy-api-test');process.env.TMP=process.env.TEMP;fs.mkdirSync(process.env.TEMP,{recursive:true})
test('construction does not load the server, request stack or any endpoint',()=>{
 const loads=[],load=file=>{loads.push(file);throw Error('unexpected load')};load.resolve=()=>path.join(process.cwd(),'fixture','api','package.json')
 const api=createNeteaseApi(process.cwd(),load);assert.equal(loads.length,0);assert.equal(Object.keys(api).length,neteaseEndpoints.length)
})
test('endpoint and request are cached, parameters/cookies retain upstream wrapper semantics',async()=>{
 const loads=[],queries=[];const request=async()=>({code:200})
 const load=file=>{loads.push(file);if(file.endsWith('index.js'))return{cookieToJson:s=>({normalized:s})};if(file.endsWith('request.js'))return request;return async(query,send)=>{queries.push(query);await send('/test','POST',{});return{body:{code:200}}}};load.resolve=()=>path.join(process.cwd(),'fixture','api','package.json')
 const api=createNeteaseApi(process.cwd(),load),cookie={MUSIC_U:'fixture'}
 await api.login_status({cookie:'a=b',timestamp:123});await api.login_status({cookie});await api.lyric()
 assert.deepEqual(queries[0],{cookie:{normalized:'a=b'},timestamp:123});assert.equal(queries[1].cookie,cookie);assert.deepEqual(queries[2].cookie,{})
 assert.equal(loads.filter(s=>s.endsWith('login_status.js')).length,1);assert.equal(loads.filter(s=>s.endsWith('request.js')).length,1);assert(!loads.some(s=>s.endsWith('server.js')||s.endsWith('main.js')))
})
test('real QR image endpoint produces PNG without importing the API server',async()=>{
 const api=createNeteaseApi(process.cwd()),reply=await api.login_qr_create({key:'prism-local-validation',qrimg:true})
 assert(reply.body.data.qrimg.startsWith('data:image/png;base64,'));const require=createRequire(import.meta.url);assert(!Object.keys(require.cache).some(s=>s.endsWith('server.js')&&s.includes('NeteaseCloudMusicApi')))
})
