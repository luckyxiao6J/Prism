const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjYjAyMGRmIi8+PC9zdmc+',trackCount:1,isLiked:true},created:[]}};if(channel==='account:vip')return {ok:true,data:{uid:1,raw:{},fetchedAt:Date.now()}};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNmY4NTlhIi8+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTAiIGZpbGw9IiMyNTJiMzUiLz48L3N2Zz4=',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/gray-cover-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=async code=>{try{return await win.webContents.executeJavaScript(code,true)}catch(error){throw Error(code+" :: "+error)}}
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await delay(600);
 await js("document.querySelector('.sidebar-playlist').click()");await wait("!!document.querySelector('.music-track-row')");
 await wait("document.querySelector('.music-track-artwork img')?.naturalWidth>0");
 report.cover=await js("(()=>{const img=document.querySelector('.music-track-artwork img'),r=img.getBoundingClientRect();return{loaded:img.naturalWidth>0,width:r.width,height:r.height,radius:getComputedStyle(img.parentElement).borderRadius,artist:!!document.querySelector('.music-track-copy small')}})()");
 report.palette=await js("({sidebar:getComputedStyle(document.querySelector('.sidebar')).backgroundColor,main:getComputedStyle(document.querySelector('.library-content')).backgroundColor,noGlow:!document.querySelector('.album-ambient-glow,.library-atmosphere')})");
 await js("document.querySelector('.music-track-artwork img').dispatchEvent(new Event('error'))");await delay(100);report.fallback=await js("!!document.querySelector('.music-track-artwork>svg')");
 fs.writeFileSync(path.join(root,'data/gray-cover-list.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(300);report.compact=await js("(()=>{const p=document.querySelector('.library-content>.live-player').getBoundingClientRect(),s=document.querySelector('.sidebar').getBoundingClientRect();return{noOverflow:document.documentElement.scrollWidth<=innerWidth,playerSeparate:p.left>s.right,sidebarFull:Math.abs(s.bottom-innerHeight)<1}})()");
 if(!report.cover.loaded||report.cover.width!==40||report.cover.height!==40||!report.fallback||report.palette.main!=='rgb(18, 18, 18)'||!report.palette.noGlow||!report.compact.noOverflow||!report.compact.playerSeparate)throw Error('Cover/palette invariant failed');finish()
})().catch(finish)
