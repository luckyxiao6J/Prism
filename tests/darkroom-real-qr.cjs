const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:null};const result=await fn(event,...args);if(channel==='auth:qr-create'&&result.ok)report.qrCreated=(report.qrCreated||0)+1;if(channel==='auth:qr-cancel')report.qrCancelled=(report.qrCancelled||0)+1;return result})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/darkroom-real-qr.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>{win.webContents.setBackgroundThrottling(false);win.webContents.on('console-message',(_event,level,message)=>{if(level>=2)fs.appendFileSync('data/darkroom-console.txt',message+'\n')})});require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 fs.writeFileSync('data/darkroom-startup.json',JSON.stringify({windows:BrowserWindow.getAllWindows().length,url:win?.webContents.getURL()}));fs.writeFileSync('data/darkroom-startup.html',await win.webContents.executeJavaScript('document.body.innerHTML')); const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(800);
 report.initial=await js("({devices:document.querySelectorAll('.darkroom-device').length,logoLoaded:document.querySelector('.darkroom-intro>img').naturalWidth>0,background:getComputedStyle(document.querySelector('.darkroom-shell')).backgroundColor})");
 fs.writeFileSync(path.join(root,'data/darkroom-overview.png'),(await win.webContents.capturePage()).toPNG());
 await js("document.querySelector('[data-platform=netease]').click()");await wait("!!document.querySelector('.darkroom-panel .qr-live-frame img')");await delay(1000);
 report.connectedScene=await js("({frontRemoved:!document.querySelector('.darkroom-overview'),topdown:!!document.querySelector('.darkroom-topdown'),glass:getComputedStyle(document.querySelector('.darkroom-panel')).backdropFilter,backFocused:document.activeElement.classList.contains('darkroom-back')})");
 fs.writeFileSync(path.join(root,'data/darkroom-real-connection.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(300);report.compact=await js("({noOverflow:document.documentElement.scrollWidth<=innerWidth,panelFits:document.querySelector('.darkroom-panel').getBoundingClientRect().right<=innerWidth})");
 await js("document.querySelector('.darkroom-back').click()");await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(800);report.focusRestored=await js("document.activeElement.dataset.platform==='netease'");
 await js("document.querySelector('[data-platform=spotify]').click()");await wait("!!document.querySelector('.darkroom-unavailable')");await delay(800);report.unavailable=await js("document.querySelector('.darkroom-panel').textContent.includes('准备中')");
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});await delay(250);report.reducedBlur=await js("getComputedStyle(document.querySelector('.darkroom-panel')).backdropFilter");win.webContents.debugger.detach();
 if(!report.initial.logoLoaded||!report.connectedScene.frontRemoved||!report.connectedScene.topdown||!report.compact.noOverflow||!report.compact.panelFits||!report.focusRestored||!report.qrCancelled||!report.unavailable||report.reducedBlur!=='none')throw Error('Darkroom invariant failed');finish()
})().catch(finish)
