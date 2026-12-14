const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/scrobble-ipc-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await js("window.Audio=class {constructor(){this.currentTime=0;this.duration=120;this.paused=true;this.src='';window.liveAudio=this}load(){}removeAttribute(){this.src=''}pause(){this.paused=true}play(){this.paused=false;queueMicrotask(()=>this.onplaying?.());return Promise.resolve()}};document.querySelector('.showcase-primary').click()");
 await wait('window.liveAudio?.paused===false');
 await js('window.liveAudio.currentTime=29.9;window.liveAudio.ontimeupdate?.()');
 await delay(100);if(report.requests.length)throw Error('Reported before threshold');
 await js('window.liveAudio.currentTime=30.2;window.liveAudio.ontimeupdate?.();window.liveAudio.currentTime=31;window.liveAudio.ontimeupdate?.()');
 for(let i=0;i<180&&!report.result;i++)await delay(100)
 await delay(1500)
 report.audioTime=await js('window.liveAudio.currentTime')
 if(report.requests.length!==1)throw Error('Expected exactly one scrobble IPC')
 if(!report.result?.ok)throw Error('Upstream scrobble did not confirm success')
 finish()
})().catch(finish)
