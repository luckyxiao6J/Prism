import fs from 'node:fs'
import {createNeteaseApi} from '../src/main/netease-api.ts'
const api=createNeteaseApi(process.cwd());let report={authenticated:false}
try{
const result=await api.cloudsearch({keywords:'Leave The Door Open Silk Sonic',type:1,limit:5,timeout:12000})
const song=result.body.result?.songs?.find(s=>s.name.toLowerCase()==='leave the door open')
if(!song)throw Error('No exact song')
const {body}=await api.lyric_new({id:song.id,timeout:12000})
const yrc=body.yrc?.lyric||''
fs.writeFileSync('data/am-song-lyrics.json',JSON.stringify({lrc:body.lrc?.lyric||'',tlyric:body.tlyric?.lyric||'',yrc,ytlrc:body.ytlrc?.lyric||'',instrumental:false}))
report={...report,id:song.id,title:song.name,artists:song.ar?.map(a=>a.name).join(' / '),duration:song.dt,code:body.code,words:(yrc.match(/\(\d+,\d+,-?\d+\)/g)||[]).length}
}catch{report={...report,error:'Read-only upstream lyrics request unavailable'}}
fs.writeFileSync('data/am-song-probe.json',JSON.stringify(report,null,2));console.log(report)
