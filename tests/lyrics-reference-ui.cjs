const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/lyrics-reference-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=async code=>{try{return await win.webContents.executeJavaScript(code,true)}catch(error){throw Error(code+" :: "+error)}}
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await js("window.Audio=class {constructor(){this.currentTime=0;this.duration=120;this.paused=true;this.src='';window.liveAudio=this}load(){}removeAttribute(){this.src=''}pause(){this.paused=true}play(){this.paused=false;queueMicrotask(()=>this.onplaying?.());return Promise.resolve()}};document.querySelector('.showcase-primary').click()");
 await wait('window.liveAudio?.paused===false');
 await js("document.querySelector('[aria-label=展开正在播放]').click()");await wait("!!document.querySelector('[aria-label=显示歌词]')");await delay(400);
 await js("document.querySelector('[aria-label=显示歌词]').click()");
 await wait("document.querySelectorAll('.lyric-translation').length===12");await delay(500);
 await delay(1000);report.layout=await js("(()=>{const a=document.querySelector('.night-album').getBoundingClientRect(),l=document.querySelector('.night-lyrics').getBoundingClientRect(),c=document.querySelector('.lyrics-left-controls').getBoundingClientRect();return{leftOfLyrics:a.right<l.left,controlsUnderArtwork:c.top>document.querySelector('.flow-scene').getBoundingClientRect().bottom,controlsFit:c.bottom<=innerHeight,footerRemoved:!document.querySelector('.now-playing-controls'),lyricsRows:document.querySelectorAll('.lyric-line').length}})()");
 fs.writeFileSync(path.join(root,'data/lyrics-reference-layout.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(800);report.compact=await js("({noOverflow:document.documentElement.scrollWidth<=innerWidth,controlsFit:document.querySelector('.lyrics-left-controls').getBoundingClientRect().bottom<innerHeight})");
 if(!report.layout.leftOfLyrics||!report.layout.controlsUnderArtwork||!report.layout.footerRemoved||!report.layout.controlsFit||!report.compact.noOverflow||!report.compact.controlsFit)throw Error('Lyric reference invariant failed');finish()
})().catch(finish)
