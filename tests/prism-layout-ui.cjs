const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',trackCount:1,isLiked:true},created:[]}};if(channel==='account:vip')return {ok:true,data:{uid:1,raw:{},fetchedAt:Date.now()}};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/prism-layout-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=async code=>{try{return await win.webContents.executeJavaScript(code,true)}catch(error){throw Error(code+" :: "+error)}}
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await delay(600);
 const inspect=()=>js("(()=>{const s=document.querySelector('.sidebar'),c=document.querySelector('.library-content'),p=c.querySelector('.live-player'),sr=s.getBoundingClientRect(),cr=c.getBoundingClientRect(),pr=p.getBoundingClientRect(),ss=getComputedStyle(s),cs=getComputedStyle(c),ps=getComputedStyle(p);return{sidebarFullHeight:sr.top===0&&Math.abs(sr.bottom-innerHeight)<1,contentSeparate:cr.left>=sr.right,playerSeparate:pr.left>=sr.right+15,playerFits:pr.right<=innerWidth&&pr.bottom<=innerHeight,sidebarZ:Number(ss.zIndex),contentZ:Number(cs.zIndex),clip:cs.overflow,sidebarBackground:ss.backgroundColor,sidebarBorder:ss.borderRightColor,blurMatches:ss.backdropFilter===ps.backdropFilter,radiusMatches:ss.borderTopRightRadius===ps.borderTopRightRadius,shadowMatches:ss.boxShadow===ps.boxShadow,noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth,sidebarHit:document.elementFromPoint(sr.right-4,pr.top+20).closest('.sidebar')!==null}})()");
 report.regular=await inspect();fs.writeFileSync(path.join(root,'data/prism-layout-regular.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(300);report.compact=await inspect();fs.writeFileSync(path.join(root,'data/prism-layout-compact.png'),(await win.webContents.capturePage()).toPNG());
 for(const item of [report.regular,report.compact])if(!item.sidebarFullHeight||!item.contentSeparate||!item.playerSeparate||!item.playerFits||!item.blurMatches||!item.radiusMatches||!item.shadowMatches||!item.sidebarHit||!item.noHorizontalOverflow||item.sidebarZ<=item.contentZ||item.clip!=='clip')throw Error('Independent glass layout invariant failed');
 finish()
})().catch(finish)
