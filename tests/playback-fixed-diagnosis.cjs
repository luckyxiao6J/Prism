const {app,safeStorage}=require('electron'),fs=require('fs'),path=require('path')
app.setPath('userData',path.resolve('data/electron'))
const {PlatformCredentialVault,ExternalAccounts}=require('../data/restore-bundle.cjs')
const report={at:new Date().toISOString(),mode:process.env.platform==='lite'?'lite':'standard',platforms:{},requests:[]}
const sanitize=value=>JSON.parse(JSON.stringify(value,(key,v)=>{
 if(/cookie|token|authorization|csrf|password|secret|music_u|userid|user_id|musicid|uin/i.test(key))return '[REDACTED]'
 if(typeof v==='string'&&/^https?:\/\//.test(v)){try{const u=new URL(v);for(const k of u.searchParams.keys())if(/key|sign|token|auth|vkey/i.test(k))u.searchParams.set(k,'[REDACTED]');return u.toString()}catch{}}
 return v
}))
console.log=(label,body)=>{if(label==='[Playback] QQ response'||label==='[Playback] Kugou response'){
 (report.transportEvidence??=[]).push({label,...JSON.parse(body)})
}}
console.debug=console.warn=console.error=()=>{}
app.whenReady().then(async()=>{
 const vault=new PlatformCredentialVault(path.resolve('data'),safeStorage),accounts=new ExternalAccounts(process.cwd(),vault)
 const qq=accounts.qq.bind(accounts),kg=accounts.kg.bind(accounts)
 accounts.qq=async(route,...args)=>{const reply=await qq(route,...args);if(route.startsWith('/getMusicPlay'))report.requests.push({platform:'qq',route,body:reply});return reply}
 accounts.kg=()=>({...kg(),song_url:async args=>{const reply=await kg().song_url(args);report.requests.push({platform:'kugou',route:'https://gateway.kugou.com/v5/url',ids:{hash:args.hash,mixsongid:args.album_audio_id},httpStatus:reply.status,body:reply.body});return reply}})
 for(const platform of ['qq','kugou']){
  const row=report.platforms[platform]={}
  try{row.profileVerified=!!(await accounts.restore(platform))}catch(e){row.profileError=e.message}
  try{
   const daily=await accounts.daily(platform)
   const names=platform==='qq'?['Always Online','红色高跟鞋','玻璃']:['桥边姑娘','青花瓷','山风山风等等我']
   row.tracks=[]
   for(const name of names){const track=daily.find(t=>t.name===name);if(!track){row.tracks.push({name,error:'not in current daily recommendations'});continue}
    const item={name,id:track.id,ref:track.ref};row.tracks.push(item)
    try{item.result=await accounts.playback(track.ref)}catch(e){item.error=e.message}
   }
  }catch(e){row.error=e.message}
 }
 fs.writeFileSync('data/playback-fixed-diagnosis.json',JSON.stringify(sanitize(report),null,2));app.exit()
}).catch(e=>{fs.writeFileSync('data/playback-fixed-error.json',JSON.stringify({message:e.message}));app.exit(1)})
