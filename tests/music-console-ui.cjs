const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:null};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/music-console-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.music-console').length===5");await delay(700);
 report.console=await js("(()=>{const el=document.querySelector('.music-console'),s=getComputedStyle(el);return{count:document.querySelectorAll('.music-console').length,grooves:document.querySelectorAll('.console-platter').length,lights:document.querySelectorAll('.console-level i').length,background:s.backgroundImage,blur:s.backdropFilter,transform:s.transform,borderTop:s.borderTopColor,borderBottom:s.borderBottomColor}})()");
 const point=await js("(()=>{const r=document.querySelector('.music-console').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()");win.webContents.sendInputEvent({type:'mouseMove',...point});await delay(900);
 report.hover=await js("(()=>{const s=getComputedStyle(document.querySelector('.music-console'));return{transform:s.transform,light:getComputedStyle(document.querySelector('.console-level i'),'::after').opacity,mark:getComputedStyle(document.querySelector('.console-mark')).opacity}})()");
 fs.writeFileSync(path.join(root,'data/music-consoles.png'),(await win.webContents.capturePage()).toPNG());
 await js("document.querySelectorAll('.music-console')[1].click()");await wait("document.querySelector('.login-dialog').open");report.dialog=await js("document.querySelector('#login-description').textContent");await js("document.querySelector('[aria-label=关闭登录弹窗]').click()");await delay(100);report.focusReturned=await js("document.activeElement===document.querySelectorAll('.music-console')[1]");
 win.setSize(900,620);await delay(300);report.compact=await js('document.documentElement.scrollWidth<=innerWidth');fs.writeFileSync(path.join(root,'data/music-consoles-compact.png'),(await win.webContents.capturePage()).toPNG());
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]});await delay(500);report.reduced=await js("({blur:getComputedStyle(document.querySelector('.music-console')).backdropFilter,lightAnimation:getComputedStyle(document.querySelector('.console-level i'),'::after').animationName})");win.webContents.debugger.detach();
 if(report.console.count!==5||report.console.lights!==20||report.hover.mark!=='1'||Number(report.hover.light)<.8||!report.focusReturned||!report.compact||report.reduced.blur!=='none')throw Error('Console invariant failed');finish()
})().catch(finish)
