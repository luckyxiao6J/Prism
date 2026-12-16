const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd());const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
console.log=console.error=console.info=console.warn=()=>{}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
const js=code=>win.webContents.executeJavaScript(code)


const {safeStorage,ipcMain}=require('electron')
process.on('unhandledRejection',e=>fs.writeFileSync('data/scrobble-diagnosis-error.json',JSON.stringify({name:e?.name,message:e?.message})))
const startedAt=new Date().toISOString()
const report={startedAt,mode:'unmodified production handlers',platforms:[],events:[],records:[]}
const clean=value=>JSON.parse(JSON.stringify(value,(key,v)=>/cookie|token|authorization|csrf|password|secret|MUSIC_U/i.test(key)?'[REDACTED]':v))
const persist=()=>fs.writeFileSync('data/scrobble-diagnosis.json',JSON.stringify(clean(report),null,2))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const {PlatformCredentialVault}=require('../data/restore-bundle.cjs')
const vault=new PlatformCredentialVault(path.resolve('data'),safeStorage)
async function records(label){
 const row={label,at:new Date().toISOString()};report.records.push(row)
 try{
 const cookie=await vault.forPlatform('netease').read()
 const api=require('NeteaseCloudMusicApi')
 const status=await api.login_status({cookie,timeout:10000})
 const uid=(status.body.data||status.body).profile?.userId
 row.netease=await Promise.allSettled([
  api.record_recent_song({cookie,limit:100,timestamp:Date.now(),timeout:10000}),
  api.user_record({cookie,uid,type:0,timestamp:Date.now(),timeout:10000}),
  api.user_record({cookie,uid,type:1,timestamp:Date.now(),timeout:10000})
 ].map(async p=>{try{const r=await p;return {httpStatus:r.status,body:r.body}}catch(e){return {httpStatus:e.status||e.response?.status,body:e.body||e.response?.data,error:e.code||e.name}}}))
 }catch(e){row.netease={error:e.code||e.name}}
 try{
 const auth=JSON.parse(await vault.forPlatform('kugou').read())
 const r=await require('kugoumusicapi').user_history({cookie:auth,timestamp:Date.now()})
 row.kugou={httpStatus:r.status,body:r.body}
 }catch(e){row.kugou={httpStatus:e.status||e.response?.status,body:e.body||e.response?.data,error:e.code||e.name}}
 try{
 const auth=JSON.parse(await vault.forPlatform('qq').read())
 const {handleRequest}=require('@yakult-green-tea/qq-music-api/serverless')
 const response=await handleRequest(new Request('https://prism.local/user/recent-plays?type=song',{headers:{cookie:auth.cookie}}),{QQ_SESSION_SECRET:auth.secret})
 row.qq={httpStatus:response.status,body:await response.json()}
 }catch(e){row.qq={error:e.code||e.name}}
 persist()
}
await sleep(1000)
const wrapped=ipcMain.handle.bind(ipcMain)
ipcMain.removeHandler('diagnosis:unused') // no production changes
win.webContents.on('console-message',(_event,level,message)=>{
 if(message.includes('[Scrobble]')||message.includes('[Netease] /scrobble')){report.events.push({at:new Date().toISOString(),message});persist()}
})
await records('before')
await js("window.__heardAudio=[];const NativeAudio=window.Audio;window.Audio=function(...args){const a=new NativeAudio(...args);window.__heardAudio.push(a);return a};void 0")
for(const platform of ['netease','qq','kugou']){
 const result={platform,startedAt:new Date().toISOString(),attempts:[]};report.platforms.push(result);persist()
 for(let wait=0;wait<50;wait++){
  if(await js("!!document.querySelector('.daily-song[data-platform="+platform+"]')"))break
  await sleep(300)
 }
 const buttons=await js("document.querySelectorAll('.daily-song[data-platform="+platform+"]').length")
 for(let n=0;n<Math.min(3,buttons);n++){
  const attempt={index:n};result.attempts.push(attempt)
  attempt.song=await js("(()=>{const el=document.querySelectorAll('.daily-song[data-platform="+platform+"]')["+n+"];return el?.querySelector('.showcase-card-title')?.textContent})()")
  await js("window.__heardAudio.forEach(a=>a.pause());window.__heardAudio=[];document.querySelectorAll('.daily-song[data-platform="+platform+"]')["+n+"].click();void 0")
  const deadline=Date.now()+55000
  let audio
  while(Date.now()<deadline){
   await sleep(1000)
   audio=await js("(()=>{const a=window.__heardAudio.at(-1);return {time:a?.currentTime,paused:a?.paused,duration:a?.duration,heard:a?Array.from({length:a.played.length},(_,i)=>a.played.end(i)-a.played.start(i)).reduce((a,b)=>a+b,0):0,error:document.querySelector('.player-error')?.textContent}})()")
   if(audio.error){attempt.error=audio.error;break}
   if(audio.heard>=35)break
  }
  attempt.audio=audio;attempt.completed35=audio?.heard>=35
  await js("window.__heardAudio.forEach(a=>a.pause());void 0")
  persist()
  if(attempt.completed35)break
 }
 result.finishedAt=new Date().toISOString();persist()
}
await records('after')
report.finishedAt=new Date().toISOString();persist();app.quit()
}))
