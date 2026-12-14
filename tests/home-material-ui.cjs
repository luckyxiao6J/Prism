const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={};app.getAppPath=()=>root;console.log=()=>{}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function finish(e){if(e)report.error=String(e);fs.writeFileSync(path.join(root,'data/home-material-ui.json'),JSON.stringify(report,null,2));app.exit(e?1:0)}
setTimeout(()=>finish('timeout'),55000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code)
 async function wait(code){for(let i=0;i<200;i++){if(await js(code))return;await delay(100)}throw new Error(code)}
 await wait("!!document.querySelector('.showcase-card')")
 await wait("['sampled','cached','fallback'].includes(document.querySelector('.library-atmosphere .album-ambient-glow')?.dataset.status)");
 await delay(700)
 report.realLibrary=await js("({cards:document.querySelectorAll('.showcase-card').length,heroTitle:document.querySelector('#featured-title').textContent,heroImageLoaded:!!document.querySelector('.showcase-hero-cover img')?.naturalWidth,sidebarBlur:getComputedStyle(document.querySelector('.sidebar')).backdropFilter})")
 report.staticHome=await js("(()=>{const elements=[...document.querySelectorAll('.app-shell *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none');return {backdropBlurs:elements.filter(e=>!e.classList.contains('live-player')&&getComputedStyle(e).backdropFilter!=='none').map(e=>e.className),glowAnimation:getComputedStyle(document.querySelector('.library-atmosphere .album-glow-orb')).animationName,glowFilter:getComputedStyle(document.querySelector('.library-atmosphere .album-glow-orb')).filter,noise:getComputedStyle(document.querySelector('.app-shell'),'::after').content,sidebarLayer:getComputedStyle(document.querySelector('.sidebar')).willChange,contentLayer:getComputedStyle(document.querySelector('.library-content')).willChange}})()");
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Performance.enable');
 const before=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;
 for(let i=0;i<100;i++){win.webContents.sendInputEvent({type:'mouseMove',x:280+(i*37)%500,y:100+(i*29)%350});await delay(8)}
 const after=(await win.webContents.debugger.sendCommand('Performance.getMetrics')).metrics;
 report.mouseMovement=Object.fromEntries(['LayoutCount','RecalcStyleCount','TaskDuration','LayoutDuration'].map(name=>[name,after.find(m=>m.name===name).value-before.find(m=>m.name===name).value]));
 win.webContents.debugger.detach();
 report.material=await js("(()=>{const p=document.querySelector('.library-content>.live-player'),s=getComputedStyle(p),r=p.getBoundingClientRect();return {left:r.left,right:innerWidth-r.right,bottom:innerHeight-r.bottom,radius:s.borderRadius,blur:s.backdropFilter,glow:getComputedStyle(document.querySelector('.library-atmosphere .album-ambient-glow')).opacity,colorStatus:document.querySelector('.library-atmosphere .album-ambient-glow').dataset.status,sidebar:getComputedStyle(document.querySelector('.sidebar')).backdropFilter}})()");
 fs.writeFileSync(path.join(root,'data/home-material-regular.png'),(await win.webContents.capturePage()).toPNG())
 win.setSize(900,620);await delay(400)
 report.compact=await js("({noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth,sidebarFullHeight:Math.abs(document.querySelector('.sidebar').getBoundingClientRect().bottom-innerHeight)<2,playerInsideContent:document.querySelector('.library-content>.live-player').getBoundingClientRect().left>document.querySelector('.sidebar').getBoundingClientRect().right,heroFits:document.querySelector('.showcase-hero').getBoundingClientRect().right<=innerWidth,playerFits:document.querySelector('.live-player').getBoundingClientRect().bottom<=innerHeight+1})")
 win.webContents.debugger.attach('1.3')
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]})
 report.accessibility=await js("({animation:getComputedStyle(document.querySelector('.library-atmosphere .album-glow-orb')).animationName,sidebarBlur:getComputedStyle(document.querySelector('.sidebar')).backdropFilter})")
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]})
 win.webContents.debugger.detach()
 fs.writeFileSync(path.join(root,'data/home-material-compact.png'),(await win.webContents.capturePage()).toPNG())
 if(report.staticHome.backdropBlurs.length||report.staticHome.glowAnimation!=='none'||report.staticHome.glowFilter!=='none')throw Error('Static homepage invariant failed');
 if(!report.compact.sidebarFullHeight||!report.compact.playerInsideContent||!report.compact.noHorizontalOverflow||!report.compact.playerFits||report.material.left<15||report.material.bottom<15||report.material.glow!=='.15'&&report.material.glow!=='0.15'||report.accessibility.animation!=='none')throw Error('Home material invariant failed');
 finish()
})().catch(finish)
