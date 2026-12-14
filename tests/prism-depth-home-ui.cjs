const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',trackCount:1,isLiked:true},created:[]}};if(channel==='account:vip')return {ok:true,data:{uid:1,raw:{},fetchedAt:Date.now()}};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/prism-depth-home-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=async code=>{try{return await win.webContents.executeJavaScript(code,true)}catch(error){throw Error(code+" :: "+error)}}
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await delay(600);
 report.material=await js("(()=>{const s=getComputedStyle(document.querySelector('.sidebar')),n=getComputedStyle(document.querySelector('.nav-active')),g=getComputedStyle(document.querySelector('.prism-global-glow'));return{border:s.borderRightWidth,background:s.backgroundColor,blur:s.backdropFilter,selectedBlur:n.backdropFilter,indicator:getComputedStyle(document.querySelector('.nav-active'),'::before').width,glowOpacity:g.opacity,glowAnimation:g.animationName,glowFilter:g.filter}})()");
 fs.writeFileSync(path.join(root,'data/prism-depth-home.png'),(await win.webContents.capturePage()).toPNG());
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Performance.enable');
 const before=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;
 for(let i=0;i<100;i++){win.webContents.sendInputEvent({type:'mouseMove',x:280+(i*37)%500,y:100+(i*29)%350});await delay(8)}
 const after=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;report.mouseLayouts=after.find(m=>m.name==='LayoutCount').value-before.find(m=>m.name==='LayoutCount').value;
 win.setSize(900,620);await delay(250);report.compact=await js('document.documentElement.scrollWidth<=innerWidth');
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});await delay(200);
 report.reduced=await js("({blur:getComputedStyle(document.querySelector('.sidebar')).backdropFilter,glow:getComputedStyle(document.querySelector('.prism-global-glow')).display})");win.webContents.debugger.detach();
 if(report.material.border!=='0px'||report.material.blur!=='blur(32px)'||report.material.glowOpacity!=='0.1'||report.material.glowAnimation!=='none'||report.material.glowFilter!=='none'||!report.compact||report.reduced.blur!=='none')throw Error('Depth material invariant failed');
 finish()
})().catch(finish)
