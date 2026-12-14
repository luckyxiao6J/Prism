const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/prism-release-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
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
 await delay(1600);
 report.brand=await js("({title:document.title,header:document.querySelector('.titlebar span').textContent,chinese:document.querySelector('.sidebar').textContent.includes('澄音')})");
 report.material=await js("(()=>{const player=document.querySelector('.library-content>.live-player'),full=document.querySelector('.now-playing-controls>.live-player');return {home:getComputedStyle(player).backdropFilter,full:getComputedStyle(full).backdropFilter,shadow:getComputedStyle(player).boxShadow}})()");
 const start=await js("(()=>{const r=document.querySelector('.lyric-scrollbar').getBoundingClientRect(),t=document.querySelector('.lyric-scroll-thumb').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(t.top+t.height/2),bottom:Math.round(r.bottom-10)}})()");
 win.webContents.sendInputEvent({type:'mouseMove',x:start.x,y:start.y});await delay(220);
 win.webContents.sendInputEvent({type:'mouseMove',x:5,y:5});await delay(220);report.scrollbarDefault=await js("getComputedStyle(document.querySelector('.lyric-scrollbar')).opacity");win.webContents.sendInputEvent({type:'mouseMove',x:start.x,y:start.y});await delay(220);
 report.scrollbarStyle=await js("({width:getComputedStyle(document.querySelector('.lyric-scroll-thumb')).width,hoverOpacity:getComputedStyle(document.querySelector('.lyric-scrollbar')).opacity})");
 win.webContents.sendInputEvent({type:'mouseDown',x:start.x,y:start.y,button:'left',clickCount:1});
 for(let i=1;i<=8;i++){win.webContents.sendInputEvent({type:'mouseMove',x:start.x,y:Math.round(start.y+(start.bottom-start.y)*i/8),modifiers:['leftButtonDown']});await delay(10)}
 report.dragging=await js("({captured:document.querySelector('.lyric-scrollbar').dataset.dragging,transform:document.querySelector('.lyrics-track').style.transform,value:Number(document.querySelector('.lyric-scrollbar').getAttribute('aria-valuenow'))})");
 await js('window.liveAudio.currentTime=20;window.liveAudio.ontimeupdate()');await delay(700);
 report.duringHighlightChange=await js("document.querySelector('.lyrics-track').style.transform");
 win.webContents.sendInputEvent({type:'mouseUp',x:start.x,y:start.bottom,button:'left',clickCount:1});await delay(1700);
 report.released=await js("(()=>{const row=document.querySelector('.lyric-emphasis').getBoundingClientRect(),box=document.querySelector('.lyrics-viewport').getBoundingClientRect();return {index:Number(document.querySelector('.lyric-emphasis').dataset.lyricIndex),centerError:Math.abs((row.top+row.bottom-box.top-box.bottom)/2),dragging:!!document.querySelector('.lyric-scrollbar').dataset.dragging}})()");
 const cancelPoint=await js("(()=>{const r=document.querySelector('.lyric-scrollbar').getBoundingClientRect(),t=document.querySelector('.lyric-scroll-thumb').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(t.top+t.height/2)}})()");
 win.webContents.sendInputEvent({type:'mouseDown',...cancelPoint,button:'left',clickCount:1});win.webContents.sendInputEvent({type:'mouseMove',x:cancelPoint.x,y:cancelPoint.y+30,modifiers:['leftButtonDown']});await delay(100);await js("window.dispatchEvent(new Event('blur'))");win.webContents.sendInputEvent({type:'mouseUp',x:cancelPoint.x,y:cancelPoint.y+30,button:'left',clickCount:1});await delay(1700);
 report.cancelRecovered=await js("!document.querySelector('.lyric-scrollbar').dataset.dragging");
 await js("document.querySelector('.lyric-scrollbar').focus();document.querySelector('.lyric-scrollbar').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}))");await delay(1200);
 report.keyboardValue=await js("Number(document.querySelector('.lyric-scrollbar').getAttribute('aria-valuenow'))");
 fs.writeFileSync(path.join(root,'data/prism-lyrics.png'),(await win.webContents.capturePage()).toPNG());
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});await delay(200);
 report.reduced=await js("getComputedStyle(document.querySelector('.now-playing-controls>.live-player')).backdropFilter");win.webContents.debugger.detach();
 if(!report.cancelRecovered||report.scrollbarDefault!=='0.2'||report.brand.title!=='澄音 · Prism'||report.brand.header!=='Prism'||!report.brand.chinese||report.scrollbarStyle.width!=='4px'||report.dragging.captured!=='true'||report.dragging.transform!==report.duringHighlightChange||report.released.centerError>2||report.released.index!==4||report.released.dragging||report.keyboardValue<99||report.reduced!=='none'||!report.material.home.includes('blur(24px)'))throw Error('Release invariant failed');
 finish()
})().catch(finish)
