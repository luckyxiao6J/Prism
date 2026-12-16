const {app,ipcMain,safeStorage}=require('electron'),path=require('path'),fs=require('fs')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd())
const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
const {PlatformCredentialVault}=require('../data/restore-bundle.cjs')
const report={startedAt:new Date().toISOString(),mode:'real native audio after threshold and NCBL fix',events:[],records:[]}
const clean=value=>JSON.parse(JSON.stringify(value,(key,v)=>/cookie|token|authorization|csrf|password|secret|MUSIC_U|userId|user_id|musicid|uin|^uid$/i.test(key)?'[REDACTED]':v))
const persist=()=>fs.writeFileSync('data/scrobble-threshold-verification.json',JSON.stringify(clean(report),null,2))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
console.log=console.info=console.warn=console.error=(...args)=>{
 if(String(args[0]).includes('[Scrobble]')||String(args[0]).includes('[Netease] NCBL')){report.events.push({at:new Date().toISOString(),main:clean(args)});persist()}
}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{
 if(channel==='music:scrobble'){report.events.push({ipc:channel,input:clean(args)});persist()}
 const reply=await fn(event,...args)
 if(channel==='music:scrobble'){report.ipcReply=reply;persist()}
 return reply
})
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
 try {
 const js=code=>win.webContents.executeJavaScript(code)
 win.webContents.on('console-message',(_event,level,message)=>{
  if(message.includes('[Scrobble]')){report.events.push({renderer:message,at:new Date().toISOString()});persist()}
 })
 const vault=new PlatformCredentialVault(path.resolve('data'),safeStorage)
 async function records(label){
  const row={label,at:new Date().toISOString()};report.records.push(row)
  try{
   const cookie=await vault.forPlatform('netease').read(),api=require('NeteaseCloudMusicApi')
   const status=await api.login_status({cookie,timeout:10000}),uid=(status.body.data||status.body).profile?.userId
   row.netease=await Promise.allSettled([
    api.record_recent_song({cookie,limit:100,timestamp:Date.now(),timeout:10000}),
    api.user_record({cookie,uid,type:0,timestamp:Date.now(),timeout:10000}),
    api.user_record({cookie,uid,type:1,timestamp:Date.now(),timeout:10000})
   ].map(async p=>{try{const r=await p;return {httpStatus:r.status,body:r.body}}catch(e){return {httpStatus:e.status||e.response?.status,body:e.body||e.response?.data,error:e.code||e.name}}}))
  }catch(e){row.netease={error:e.code||e.name}}
  try{const auth=JSON.parse(await vault.forPlatform('kugou').read()),r=await require('kugoumusicapi').user_history({cookie:auth,timestamp:Date.now()});row.kugou={httpStatus:r.status,body:r.body}}
  catch(e){row.kugou={httpStatus:e.status||e.response?.status,body:e.body||e.response?.data,error:e.code||e.name}}
  try{const auth=JSON.parse(await vault.forPlatform('qq').read()),{handleRequest}=require('@yakult-green-tea/qq-music-api/serverless'),r=await handleRequest(new Request('https://prism.local/user/recent-plays?type=song',{headers:{cookie:auth.cookie}}),{QQ_SESSION_SECRET:auth.secret});row.qq={httpStatus:r.status,body:await r.json()}}
  catch(e){row.qq={error:e.code||e.name}}
  persist()
 }
 await records('before')
 await js("window.__heardAudio=[];const NativeAudio=window.Audio;window.Audio=function(...args){const a=new NativeAudio(...args);window.__heardAudio.push(a);return a};console.log=(...args)=>window.musicAuth&&void(window.__scrobbleLogs??=[]).push(JSON.stringify(args));void 0")
 for(let i=0;i<80;i++){if(await js("!!document.querySelector('.daily-song[data-platform=netease]')"))break;await sleep(250)}
 report.song=await js("(()=>{const cards=[...document.querySelectorAll('.daily-song[data-platform=netease]')];const el=cards.find(el=>el.querySelector('.showcase-card-title')?.textContent.startsWith('Hong Kong'));if(!el)return null;el.click();return el.querySelector('.showcase-card-title').textContent})()")
 if(!report.song)throw Error('Original Hong Kong test song is absent, no substitute was played')
 const deadline=Date.now()+65000
 while(Date.now()<deadline){
  await sleep(1000)
  report.audio=await js("(()=>{const a=window.__heardAudio.at(-1);return {time:a?.currentTime,paused:a?.paused,duration:a?.duration,heard:a?Array.from({length:a.played.length},(_,i)=>a.played.end(i)-a.played.start(i)).reduce((a,b)=>a+b,0):0,error:document.querySelector('.player-error')?.textContent}})()")
  persist()
  if(report.audio.heard>=35)break
  if(report.audio.error)throw Error(report.audio.error)
 }
 await js("window.__heardAudio.forEach(a=>a.pause());void 0")
 report.completed35=report.audio?.heard>=35
 report.rendererLogs=await js('window.__scrobbleLogs||[]');persist()
 await records('after-35s')
 await sleep(15000);await records('after-15s-delay')
 report.finishedAt=new Date().toISOString();persist();app.exit()
 }catch(e){report.error=e.message;persist();app.exit(1)}
}))
setTimeout(()=>{report.error='Verification timeout';persist();app.exit(1)},150000)
