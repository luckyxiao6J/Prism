const {app,safeStorage}=require('electron'),fs=require('fs'),path=require('path')
app.setPath('userData',path.resolve('data/electron'))
console.log=console.warn=console.error=console.debug=()=>{}
app.whenReady().then(async()=>{
 const {PlatformCredentialVault}=require('../data/restore-bundle.cjs'),vault=new PlatformCredentialVault(path.resolve('data'),safeStorage)
 const {handleRequest}=require('@yakult-green-tea/qq-music-api/serverless'),kg=require('kugoumusicapi'),ne=require('NeteaseCloudMusicApi')
 const qqAuth=JSON.parse(await vault.forPlatform('qq').read()||'{}'),kgAuth=JSON.parse(await vault.forPlatform('kugou').read()||'{}'),cookie=await vault.forPlatform('netease').read()
 const out={};const save=()=>fs.writeFileSync('data/discovery-probe.json',JSON.stringify(out,(k,v)=>/cookie|token|secret|userid|user_id|musicid|uin|csrf/i.test(k)?'[REDACTED]':v,2))
 async function run(name,p){try{out[name]=await p}catch(e){out[name]={error:e.message,body:e.body}}save()}
 const qq=async route=>{const r=await handleRequest(new Request('https://prism.local'+route,{headers:{cookie:qqAuth.cookie||''}}),{QQ_SESSION_SECRET:qqAuth.secret});return {status:r.status,body:await r.json()}}
 await Promise.allSettled([
 run('qqCharts',qq('/recommend/toplists')),run('qqNew',qq('/recommend/new-songs')),
 run('kgCharts',kg.rank_list({cookie:kgAuth,withsong:0})),
 run('kgSongs',kg.rank_audio({cookie:kgAuth,rankid:8888,pagesize:12,page:1})),
 run('neCharts',ne.toplist({cookie,timeout:12000})),run('neNew',ne.top_song({cookie,type:0,timeout:12000}))
 ])
 save();app.exit()
})
