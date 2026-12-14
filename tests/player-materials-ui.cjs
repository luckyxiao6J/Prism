const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={};app.getAppPath=()=>root;console.log=()=>{}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function finish(e){if(e)report.error=String(e);fs.writeFileSync(path.join(root,'data/player-materials-ui.json'),JSON.stringify(report,null,2));app.exit(e?1:0)}
setTimeout(()=>finish('timeout'),45000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code)
 async function wait(code){for(let i=0;i<150;i++){if(await js(code))return;await delay(100)}throw new Error(code)}
 await wait("!!document.querySelector('.sidebar-playlist')")
 await js("document.querySelector('.sidebar-playlist').click()")
 await wait("!!document.querySelector('.track-play-button')")
 await js("document.querySelector('.track-play-button').click()")
 await wait("!!document.querySelector('[aria-label=展开正在播放]')")
 await js("document.querySelector('[aria-label=展开正在播放]').click()")
 await delay(1200)
 const metrics=`(()=>{const panel=document.querySelector('.now-playing-controls .live-player'),s=getComputedStyle(panel),r=panel.getBoundingClientRect();return {radius:s.borderRadius,blur:s.backdropFilter,background:s.backgroundColor,bottomGap:innerHeight-r.bottom,width:r.width,viewport:innerWidth,orbs:document.querySelectorAll('.album-glow-orb').length,orbBlur:getComputedStyle(document.querySelector('.album-glow-orb')).filter,glowOpacity:getComputedStyle(document.querySelector('.album-ambient-glow')).opacity,backgroundAnimations:document.querySelector('.album-ambient-glow').getAnimations({subtree:true}).length,coverAbovePanel:document.querySelector('.cover-flow-card').getBoundingClientRect().bottom<r.top}})()`
 report.regular=await js(metrics)
 fs.writeFileSync(path.join(root,'data/player-glass-regular.png'),(await win.webContents.capturePage()).toPNG())
 win.setSize(900,620);await delay(400)
 report.compact=await js(metrics)
 fs.writeFileSync(path.join(root,'data/player-glass-compact.png'),(await win.webContents.capturePage()).toPNG())
 await js("window.originalScene=document.querySelector('.flow-scene');document.querySelector('[aria-label=显示歌词]').click()")
 await delay(700)
 await js("document.querySelector('[aria-label=隐藏歌词]').click()")
 await delay(700)
 report.scenePreserved=await js("window.originalScene===document.querySelector('.flow-scene')&&getComputedStyle(window.originalScene).perspective==='1000px'")
 win.webContents.debugger.attach('1.3')
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]})
 report.reduced=await js("({blur:getComputedStyle(document.querySelector('.now-playing-controls .live-player')).backdropFilter,glow:getComputedStyle(document.querySelector('.album-ambient-glow')).opacity})")
 win.webContents.debugger.detach()
 if(report.compact.radius!=='32px'||report.compact.bottomGap<15||!report.compact.coverAbovePanel||report.compact.orbs!==2||report.reduced.blur!=='none'||!report.scenePreserved)throw new Error('Material/layout invariant failed')
 finish()
})().catch(finish)
