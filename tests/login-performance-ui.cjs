const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:qr-create'){report.qrCreated=(report.qrCreated||0)+1;return {ok:true,data:{sessionId:'test-darkroom',image:'data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="184" height="184"><rect width="184" height="184" fill="white"/><path d="M20 20h45v45H20zM115 20h45v45h-45zM20 115h45v45H20zM90 90h30v30H90zM130 130h30v30h-30z" fill="black"/></svg>').toString('base64')}}}if(channel==='auth:qr-cancel'){report.qrCancelled=(report.qrCancelled||0)+1;return {ok:true,data:null}}if(channel==='auth:qr-check')return {ok:true,data:{code:801}};if(channel==='auth:restore')return {ok:true,data:null};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/login-performance-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>{win.webContents.setBackgroundThrottling(false);win.webContents.on('console-message',(_event,level,message)=>{if(level>=2)fs.appendFileSync('data/darkroom-console.txt',message+'\n')})});require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 fs.writeFileSync('data/darkroom-startup.json',JSON.stringify({windows:BrowserWindow.getAllWindows().length,url:win?.webContents.getURL()}));fs.writeFileSync('data/darkroom-startup.html',await win.webContents.executeJavaScript('document.body.innerHTML')); const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(800);
 const audit=()=>js("(()=>{const nodes=[...document.querySelectorAll('.darkroom-shell *')];return{blurs:nodes.filter(e=>getComputedStyle(e).backdropFilter!=='none').map(e=>e.className),animations:nodes.filter(e=>getComputedStyle(e).animationName!=='none').map(e=>e.className),textures:nodes.filter(e=>getComputedStyle(e).backgroundImage.includes('repeating-radial')).length}})()");
 report.overview=await audit();
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Performance.enable');const before=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;
 for(let i=0;i<100;i++){win.webContents.sendInputEvent({type:'mouseMove',x:150+(i*37)%700,y:340+(i*11)%180});await delay(8)}
 const after=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;report.mouseLayouts=after.find(x=>x.name==='LayoutCount').value-before.find(x=>x.name==='LayoutCount').value;win.webContents.debugger.detach();
 fs.writeFileSync(path.join(root,'data/login-static.png'),(await win.webContents.capturePage()).toPNG());
 await js("document.querySelector('[data-platform=netease]').click()");await wait("!!document.querySelector('.qr-live-frame img')");await delay(1200);report.connection=await audit();
 if(report.overview.blurs.length||report.overview.animations.length||report.overview.textures||report.connection.blurs.length||report.connection.animations.length||report.connection.textures)throw Error('Login static invariant failed');finish()
})().catch(finish)
