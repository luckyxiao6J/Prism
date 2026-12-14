const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={};app.getAppPath=()=>root;console.log=()=>{}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function finish(e){if(e)report.error=String(e);fs.writeFileSync(path.join(root,'data/showcase-ui.json'),JSON.stringify(report,null,2));app.exit(e?1:0)}
setTimeout(()=>finish('timeout'),55000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code)
 async function wait(code){for(let i=0;i<200;i++){if(await js(code))return;await delay(100)}throw new Error(code)}
 await wait("!!document.querySelector('.showcase-card')")
 await delay(700)
 report.realLibrary=await js("({cards:document.querySelectorAll('.showcase-card').length,heroTitle:document.querySelector('#featured-title').textContent,heroImageLoaded:!!document.querySelector('.showcase-hero-cover img')?.naturalWidth,sidebarBlur:getComputedStyle(document.querySelector('.sidebar')).backdropFilter})")
 fs.writeFileSync(path.join(root,'data/showcase-regular.png'),(await win.webContents.capturePage()).toPNG())
 win.setSize(900,620);await delay(400)
 report.compact=await js("({noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth,heroFits:document.querySelector('.showcase-hero').getBoundingClientRect().right<=innerWidth,playerFits:document.querySelector('.live-player').getBoundingClientRect().bottom<=innerHeight+1})")
 win.webContents.debugger.attach('1.3')
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]})
 report.accessibility=await js("({animation:getComputedStyle(document.querySelector('.library-atmosphere .album-glow-orb')).animationName,sidebarBlur:getComputedStyle(document.querySelector('.sidebar')).backdropFilter})")
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]})
 win.webContents.debugger.detach()
 fs.writeFileSync(path.join(root,'data/showcase-compact.png'),(await win.webContents.capturePage()).toPNG())
 await js("document.querySelector('.showcase-card-open').click()")
 await wait("!!document.querySelector('.track-play-button')")
 report.opensPlaylist=true
 await js("document.querySelectorAll('.nav-item')[0].click()")
 await wait("!!document.querySelector('.showcase-primary')")
 await js("const NativeAudio=window.Audio;window.Audio=function(...args){const audio=new NativeAudio(...args);window.actualAudio=audio;return audio};document.querySelector('.showcase-primary').click()")
 await wait("window.actualAudio?.duration>0&&!window.actualAudio.paused")
 report.heroPlays=true
 await js("document.querySelector('[aria-label=展开正在播放]').click()")
 await delay(1200)
 report.player=await js("({glowOpacity:getComputedStyle(document.querySelector('.now-playing-surface .album-ambient-glow')).opacity,colors:document.querySelector('.now-playing-surface .album-ambient-glow').dataset.color,perspective:getComputedStyle(document.querySelector('.flow-scene')).perspective})")
 report.backgroundPaused=await js("getComputedStyle(document.querySelector('.library-atmosphere .album-glow-orb')).animationPlayState==='paused'")
 fs.writeFileSync(path.join(root,'data/showcase-player.png'),(await win.webContents.capturePage()).toPNG())
 if(!report.compact.noHorizontalOverflow||!report.compact.heroFits||!report.compact.playerFits||!report.realLibrary.heroImageLoaded)throw new Error('Showcase layout/artwork invariant failed')
 if(report.accessibility.animation!=='none'||report.accessibility.sidebarBlur!=='none'||!report.backgroundPaused)throw new Error('Showcase accessibility/performance invariant failed')
 finish()
})().catch(finish)
