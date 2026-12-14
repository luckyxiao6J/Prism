const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={};app.getAppPath=()=>root;console.log=()=>{}
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function finish(e){if(e)report.error=String(e);fs.writeFileSync(path.join(root,'data/prism-ambient-home-ui.json'),JSON.stringify(report,null,2));app.exit(e?1:0)}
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
 report.ambient=await js("(()=>{const a=document.querySelector('.library-atmosphere .album-ambient-glow'),p=document.querySelector('.library-atmosphere .album-glow-primary'),n=document.querySelector('.nav-active');return {status:a.dataset.status,colors:a.dataset.color,opacity:getComputedStyle(a).opacity,filter:getComputedStyle(p).filter,width:p.getBoundingClientRect().width,windowWidth:innerWidth,selectedBackground:getComputedStyle(n).backgroundColor,selectedShadow:getComputedStyle(n).boxShadow}})()");
 fs.writeFileSync(path.join(root,'data/prism-ambient-home.png'),(await win.webContents.capturePage()).toPNG());
 win.setSize(900,620);await delay(250);report.compact=await js('document.documentElement.scrollWidth<=innerWidth');
 if(report.ambient.opacity!=='0.2'||report.ambient.filter!=='blur(120px)'||report.ambient.width<report.ambient.windowWidth||!report.compact)throw Error('Ambient invariant failed');
 finish()
})().catch(finish)
