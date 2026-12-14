const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',trackCount:1,isLiked:true},created:[]}};if(channel==='account:vip')return {ok:true,data:{uid:1,raw:{},fetchedAt:Date.now()}};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/lyric-preview-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))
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
 await delay(1600);

 const sample=()=>js("({preview:document.querySelector('.lyrics-panel').dataset.userScrolling,transform:document.querySelector('.lyrics-track').style.transform})");
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:100,bubbles:true}))");await delay(1100);
 const first=await sample();await js('window.liveAudio.currentTime=20;window.liveAudio.ontimeupdate()');await delay(300);
 report.wheelHolds=await sample();
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:80,bubbles:true}))");await delay(1300);report.debounced=await sample();await delay(1000);report.resumed=await sample();await delay(1300);
 const point=await js("(()=>{const b=document.querySelector('.lyric-scrollbar').getBoundingClientRect(),t=document.querySelector('.lyric-scroll-thumb').getBoundingClientRect();return{x:Math.round(b.left+12),y:Math.round(t.top+t.height/2),end:Math.round(b.bottom-10)}})()");
 win.webContents.sendInputEvent({type:'mouseDown',x:point.x,y:point.y,button:'left',clickCount:1});win.webContents.sendInputEvent({type:'mouseMove',x:point.x,y:point.end,modifiers:['leftButtonDown']});await delay(2300);report.held=await sample();
 win.webContents.sendInputEvent({type:'mouseUp',x:point.x,y:point.end,button:'left',clickCount:1});await delay(1000);report.afterRelease=await sample();await delay(2500);report.afterIdle=await sample();
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:100,bubbles:true}));document.querySelector('[aria-label=收起播放页]').click()");await wait("!document.querySelector('.now-playing-dialog')");await delay(2300);report.unmounted=true;
 if(first.preview!=='true'||report.wheelHolds.preview!=='true'||report.wheelHolds.transform!==first.transform||report.debounced.preview!=='true'||report.resumed.preview!=='false'||report.held.preview!=='true'||report.afterRelease.preview!=='true'||report.afterIdle.preview!=='false')throw Error('Preview ownership invariant failed');
 finish()
})().catch(finish)
