const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/lyrics-spring-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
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
 await delay(1500);
 win.webContents.sendInputEvent({type:'mouseMove',x:5,y:5});await delay(250);
 report.controlsDefault=await js("({opacity:getComputedStyle(document.querySelector('.lyrics-font-controls')).opacity,position:getComputedStyle(document.querySelector('.lyrics-font-controls')).position,border:getComputedStyle(document.querySelector('.lyrics-font-controls button')).borderWidth})");
 const area=await js("(()=>{const r=document.querySelector('.lyrics-panel').getBoundingClientRect();return{x:Math.round(r.left+50),y:Math.round(r.top+80)}})()");win.webContents.sendInputEvent({type:'mouseMove',...area});await delay(250);
 report.controlsHovered=await js("getComputedStyle(document.querySelector('.lyrics-font-controls')).opacity");
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Performance.enable');
 await js('window.liveAudio.currentTime=11;window.liveAudio.ontimeupdate()');await delay(60);
 const before=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;
 report.spring=await js("(async()=>{const rail=document.querySelector('.lyrics-track');const samples=[];const start=performance.now();await new Promise(resolve=>{const tick=()=>{samples.push({t:performance.now()-start,y:new DOMMatrixReadOnly(rail.style.transform).m42});if(performance.now()-start<1600)requestAnimationFrame(tick);else resolve()};requestAnimationFrame(tick)});const row=document.querySelector('[data-lyric-index][aria-current=true]'),box=document.querySelector('.lyrics-viewport');const r=row.getBoundingClientRect(),b=box.getBoundingClientRect();return{frames:samples.length,distinctPositions:new Set(samples.map(s=>s.y.toFixed(2))).size,first:samples[0],last:samples.at(-1),centerError:Math.abs((r.top+r.bottom-b.top-b.bottom)/2),gpuTransform:rail.style.transform,willChange:getComputedStyle(rail).willChange}})()");
 const after=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;report.springLayouts=after.find(m=>m.name==='LayoutCount').value-before.find(m=>m.name==='LayoutCount').value;
 win.webContents.debugger.detach();
 report.wheel=await js("(async()=>{const box=document.querySelector('.lyrics-viewport'),rail=document.querySelector('.lyrics-track');const start=new DOMMatrixReadOnly(rail.style.transform).m42;for(let i=0;i<5;i++)box.dispatchEvent(new WheelEvent('wheel',{deltaY:20,bubbles:true}));const immediate=new DOMMatrixReadOnly(rail.style.transform).m42;await new Promise(r=>setTimeout(r,100));const during=new DOMMatrixReadOnly(rail.style.transform).m42;await new Promise(r=>setTimeout(r,1400));const end=new DOMMatrixReadOnly(rail.style.transform).m42;return{start,immediate,during,end}})()");
 if(report.spring.distinctPositions<15||report.spring.centerError>2||report.springLayouts!==0||report.controlsDefault.opacity!=='0'||report.controlsDefault.position!=='absolute'||report.controlsHovered!=='1'||Math.abs(report.wheel.end-report.wheel.start+100)>2||report.wheel.immediate!==report.wheel.start)throw Error('Spring motion invariant failed');
 finish()
})().catch(finish)
