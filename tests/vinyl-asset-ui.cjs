const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:qr-create'){report.qrCreated=(report.qrCreated||0)+1;return {ok:true,data:{sessionId:'test-darkroom',image:'data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="184" height="184"><rect width="184" height="184" fill="white"/><path d="M20 20h45v45H20zM115 20h45v45h-45zM20 115h45v45H20zM90 90h30v30H90zM130 130h30v30h-30z" fill="black"/></svg>').toString('base64')}}}if(channel==='auth:qr-cancel'){report.qrCancelled=(report.qrCancelled||0)+1;return {ok:true,data:null}}if(channel==='auth:qr-check')return {ok:true,data:{code:801}};if(channel==='auth:restore')return {ok:true,data:null};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/vinyl-asset-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>{win.webContents.setBackgroundThrottling(false);win.webContents.on('console-message',(_event,level,message)=>{if(level>=2)fs.appendFileSync('data/darkroom-console.txt',message+'\n')})});require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 fs.writeFileSync('data/darkroom-startup.json',JSON.stringify({windows:BrowserWindow.getAllWindows().length,url:win?.webContents.getURL()}));fs.writeFileSync('data/darkroom-startup.html',await win.webContents.executeJavaScript('document.body.innerHTML')); const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(800);
 await wait("[...document.querySelectorAll('.vinyl-image')].every(img=>img.naturalWidth>0)");
 report.asset=await js("({images:document.querySelectorAll('.vinyl-image').length,path:document.querySelector('.vinyl-image').getAttribute('src'),noCssDisc:!document.querySelector('.device-center,.connection-disc'),placeholder:!!document.querySelector('.vinyl-placeholder')})");
 const point=await js("(()=>{const r=document.querySelector('.darkroom-device').getBoundingClientRect();return{x:Math.round(r.left+50),y:Math.round(r.top+50)}})()");win.webContents.sendInputEvent({type:'mouseMove',...point});await delay(300);report.animation=await js("({name:getComputedStyle(document.querySelector('.vinyl-image')).animationName,duration:getComputedStyle(document.querySelector('.vinyl-image')).animationDuration})");
 const asset=require('electron').nativeImage.createFromPath(path.join(root,'src/renderer/public/assets/vinyl.png')),size=asset.getSize(),bitmap=asset.toBitmap();report.png={width:size.width,height:size.height,cornerAlpha:bitmap[3]};
 fs.writeFileSync(path.join(root,'data/vinyl-asset-login.png'),(await win.webContents.capturePage()).toPNG());
 if(report.asset.placeholder||report.png.cornerAlpha!==0)throw Error('Asset alpha/load invariant failed');
 if(report.asset.images!==5||!report.asset.path.endsWith('assets/vinyl.png')||!report.asset.noCssDisc||report.animation.duration!=='10s')throw Error('Vinyl image invariant failed');finish()
})().catch(finish)
