import path from 'node:path'
import fs from 'node:fs'
import {createNeteaseApi}from'../src/main/netease-api.ts'
process.env.TEMP=path.join(process.cwd(),'data/temp');process.env.TMP=process.env.TEMP;fs.mkdirSync(process.env.TEMP,{recursive:true})
const api=createNeteaseApi(process.cwd())
try{const key=(await api.login_qr_key({timeout:15000,timestamp:Date.now()})).body.data?.unikey;if(typeof key!=='string'||!key)throw Error('Missing key');const image=await api.login_qr_create({key,qrimg:true}),status=await api.login_qr_check({key,timeout:15000,timestamp:Date.now()});const report={qrGenerated:image.body.data?.qrimg?.startsWith('data:image/png;base64,'),statusCode:status.body.code,waiting:status.body.code===801};fs.writeFileSync('data/live-qr-lazy.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(!report.qrGenerated||!report.waiting)process.exitCode=1}catch{console.error('Live QR check failed: upstream/network unavailable');process.exitCode=1}
