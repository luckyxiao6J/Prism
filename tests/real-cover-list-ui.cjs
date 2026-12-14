const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,fn)
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/real-cover-list-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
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
 report.longList=await js("(()=>{const s=document.querySelector('.playlist-tracks').getBoundingClientRect(),v=document.querySelector('.vip-data-panel')?.getBoundingClientRect();return{sectionContainsRows:s.bottom>=document.querySelector('.music-track-row:last-child').getBoundingClientRect().bottom,detailsAfterList:!v||v.top>=s.bottom}})()");
 report.palette=await js("({sidebar:getComputedStyle(document.querySelector('.sidebar')).backgroundColor,main:getComputedStyle(document.querySelector('.library-content')).backgroundColor,noGlow:!document.querySelector('.album-ambient-glow,.library-atmosphere')})");
 fs.writeFileSync(path.join(root,'data/real-cover-list.png'),(await win.webContents.capturePage()).toPNG());
 await js("document.querySelector('.music-track-artwork img').dispatchEvent(new Event('error'))");await delay(100);report.fallback=await js("!!document.querySelector('.music-track-artwork>svg')");

 win.setSize(900,620);await delay(300);report.compact=await js("(()=>{const p=document.querySelector('.library-content>.live-player').getBoundingClientRect(),s=document.querySelector('.sidebar').getBoundingClientRect();return{noOverflow:document.documentElement.scrollWidth<=innerWidth,playerSeparate:p.left>s.right,sidebarFull:Math.abs(s.bottom-innerHeight)<1}})()");
 if(!report.cover.loaded||report.cover.width!==40||report.cover.height!==40||!report.fallback||report.palette.main!=='rgb(18, 18, 18)'||!report.palette.noGlow||!report.compact.noOverflow||!report.compact.playerSeparate)throw Error('Cover/palette invariant failed');finish()
})().catch(finish)
