import { createRequire } from 'node:module'
import { MusicService } from '../src/main/music-service.ts'
const require=createRequire(import.meta.url)
process.env.TEMP=process.cwd()+'/data/temp';process.env.TMP=process.env.TEMP
const api=require('NeteaseCloudMusicApi')
try {const songs=await new MusicService(api,{read:async()=>null}).search('海阔天空');console.log(JSON.stringify({live:true,count:songs.length,first:songs[0]?.name,artist:songs[0]?.artists,cover:songs[0]?.cover?.startsWith('https://')}))}catch(error){console.error(error.message);process.exitCode=1}