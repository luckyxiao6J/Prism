const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
app.commandLine.appendSwitch('force-prefers-reduced-motion'); const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:qr-create'){report.qrCreated=(report.qrCreated||0)+1;return {ok:true,data:{sessionId:'test-darkroom',image:'data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="184" height="184"><rect width="184" height="184" fill="white"/><path d="M20 20h45v45H20zM115 20h45v45h-45zM20 115h45v45H20zM90 90h30v30H90zM130 130h30v30h-30z" fill="black"/></svg>').toString('base64')}}}if(channel==='auth:qr-cancel'){report.qrCancelled=(report.qrCancelled||0)+1;return {ok:true,data:null}}if(channel==='auth:qr-check')return {ok:true,data:{code:801}};if(channel==='auth:restore')return {ok:true,data:null};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/shared-camera-reduced-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>{win.webContents.setBackgroundThrottling(false);win.webContents.on('console-message',(_event,level,message)=>{if(level>=2)fs.appendFileSync('data/darkroom-console.txt',message+'\n')})});require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 fs.writeFileSync('data/darkroom-startup.json',JSON.stringify({windows:BrowserWindow.getAllWindows().length,url:win?.webContents.getURL()}));fs.writeFileSync('data/darkroom-startup.html',await win.webContents.executeJavaScript('document.body.innerHTML')); const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(800);
 report.initial=await js("({cards:document.querySelectorAll('.camera-device-card').length,background:getComputedStyle(document.querySelector('.darkroom-shell')).backgroundImage})");
 fs.writeFileSync(path.join(root,'data/shared-camera-overview.png'),(await win.webContents.capturePage()).toPNG());
 report.flight=await js("(async()=>{const source=document.querySelector('[data-platform=netease] .camera-device-card').getBoundingClientRect();document.querySelector('[data-platform=netease]').click();const start=performance.now(),samples=[];await new Promise(resolve=>{function tick(){const card=document.querySelector('.camera-hero-card');if(card){const r=card.getBoundingClientRect();samples.push({time:performance.now()-start,left:r.left,top:r.top,width:r.width,transform:card.style.transform})}if(performance.now()-start<1300)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});return{source:{left:source.left,top:source.top,width:source.width},frames:samples.length,distinctWidths:new Set(samples.map(s=>s.width.toFixed(1))).size,first:samples[0],last:samples.at(-1)}})()");
 await wait("!!document.querySelector('.darkroom-panel .qr-live-frame img')");await delay(400);
 report.balance=await js("(()=>{const a=document.querySelector('.camera-hero-card').getBoundingClientRect(),b=document.querySelector('.darkroom-panel').getBoundingClientRect();return{columnWidthError:Math.abs(a.width-b.width),centerError:Math.abs((a.top+a.bottom-b.top-b.bottom)/2),label:!!document.querySelector('.camera-hero-card .camera-device-label')}})()");
 fs.writeFileSync(path.join(root,'data/shared-camera-connect.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(300);report.compact=await js('document.documentElement.scrollWidth<=innerWidth');
 await js("document.querySelector('.darkroom-back').click()");await wait("!!document.querySelector('[data-platform=netease]')&&!document.querySelector('[data-platform=netease]').disabled");await delay(250);report.focusRestored=await js("document.activeElement.dataset.platform==='netease'");
 if(report.balance.centerError>1||!report.balance.label||!report.compact||!report.focusRestored||!report.qrCancelled)throw Error('Shared camera invariant failed');finish()
})().catch(finish)
