import fs from 'node:fs'
import {createNeteaseApi} from '../src/main/netease-api.ts'
const api=createNeteaseApi(process.cwd()),report=[]
const found=await api.cloudsearch({keywords:'Leave The Door Open',type:1,limit:10,timeout:10000})
const songs=found.body.result?.songs?.filter(s=>s.name.toLowerCase()==='leave the door open').slice(0,5)||[]
for(const song of songs){
 const url='https://raw.githubusercontent.com/amll-dev/amll-ttml-db/refs/heads/main/ncm-lyrics/'+song.id+'.ttml'
 try{const response=await fetch(url,{signal:AbortSignal.timeout(8000)});const text=await response.text();report.push({id:song.id,status:response.status,length:text.length});if(response.ok&&text.includes('<tt')){fs.writeFileSync('data/am-reference-source.ttml',text);fs.writeFileSync('data/am-reference-ttml-probe.json',JSON.stringify({id:song.id,title:song.name,report},null,2));console.log({found:true,id:song.id,length:text.length});process.exit(0)}}catch{report.push({id:song.id,error:'fetch unavailable'})}
}
fs.writeFileSync('data/am-reference-ttml-probe.json',JSON.stringify({report},null,2));console.log(report)
