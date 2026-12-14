const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='auth:restore')return {ok:true,data:null};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/prism-ambient-login-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("document.querySelectorAll('.platform-card').length===5");await delay(500);
 report.layers=await js("({styleLoaded:[...document.styleSheets].some(sheet=>[...sheet.cssRules].some(rule=>rule.cssText.includes('.prism-global-glow'))),glowOpacity:getComputedStyle(document.querySelector('.prism-global-glow')).opacity,glowZ:getComputedStyle(document.querySelector('.prism-global-glow')).zIndex,contentZ:getComputedStyle(document.querySelector('.welcome-content')).zIndex,cardBackground:getComputedStyle(document.querySelector('.platform-card')).backgroundColor})");
 report.login=await js("(()=>{const card=document.querySelector('.platform-card'),s=getComputedStyle(card);return {brand:document.querySelector('.welcome-titlebar').textContent,border:s.borderWidth,radius:s.borderRadius,blur:s.backdropFilter,background:s.backgroundColor,padding:s.padding,shadow:s.boxShadow}})()");
 const point=await js("(()=>{const r=document.querySelector('.platform-card').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()");
 win.webContents.sendInputEvent({type:'mouseMove',...point});await delay(600);
 report.hover=await js("(()=>{const s=getComputedStyle(document.querySelector('.platform-card'));return {transform:s.transform,shadow:s.boxShadow,background:s.backgroundColor,blur:s.backdropFilter}})()");
 fs.writeFileSync(path.join(root,'data/prism-ambient-login.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(200);report.compact=await js('document.documentElement.scrollWidth<=innerWidth');
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});await delay(200);report.reducedBlur=await js("getComputedStyle(document.querySelector('.platform-card')).backdropFilter");win.webContents.debugger.detach();
 if(report.login.brand!=='Prism'||(parseFloat(report.login.border)<0.75||parseFloat(report.login.border)>1.1)||report.login.blur!=='blur(24px)'||report.hover.background!==report.login.background||report.hover.shadow===report.login.shadow||report.hover.blur!==report.login.blur||!report.compact||report.reducedBlur!=='none')throw Error('Login material invariant failed');
 finish()
})().catch(finish)
