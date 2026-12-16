const {app,ipcMain}=require('electron'),fs=require('fs'),path=require('path'),assert=require('assert/strict')
app.setAppPath(process.cwd());app.requestSingleInstanceLock=()=>true
const result={checks:[],calls:[]},sleep=n=>new Promise(r=>setTimeout(r,n)),save=()=>fs.writeFileSync('data/cover-theme-ui.json',JSON.stringify(result,null,2))
const art=color=>'data:image/svg+xml;base64,'+Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><path fill="${color}" d="M0 0h96v96H0z"/></svg>`).toString('base64')
const songs=[{id:720001,name:'暖色测试',artists:'主题验证',album:'封面测试',cover:art('#dc6738'),duration:180},{id:720002,name:'冷色测试',artists:'主题验证',album:'封面测试',cover:art('#248fc4'),duration:180},{id:720003,name:'灰度测试',artists:'主题验证',album:'封面测试',cover:art('#777777'),duration:180}]
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(e,...args)=>{
 result.calls.push(channel)
 if(channel==='auth:restore')return {ok:true,data:{userId:7001,nickname:'Theme test',avatarUrl:''}}
 if(channel==='auth:external-restore')return {ok:true,data:null}
 if(channel==='account:playlists')return {ok:true,data:{uid:7001,liked:{id:7001,name:'主题验证歌单',trackCount:3,isLiked:true,cover:songs[0].cover},created:[]}}
 if(channel==='account:vip')return {ok:true,data:{uid:7001,membership:{kind:'none',expiresAt:null},raw:{},fetchedAt:Date.now()}}
 if(channel==='music:playlist-theme-cover')return {ok:true,data:songs[0].cover}
 if(channel==='music:playlist-tracks')return {ok:true,data:Array.from({length:440},(_,i)=>({...songs[i%3],id:730000+i,name:'Playlist track '+i}))}
 if(channel==='music:daily-recommendations')return {ok:true,data:songs}
 if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/theme-test.mp3',message:''}}
 if(channel==='music:lyrics')return {ok:true,data:{lrc:'[00:00.00]主题测试歌词\n[00:04.00]保持清晰可读\n[00:08.00]只改变主题背景',tlyric:'',instrumental:false}}
 if(channel==='music:scrobble')throw Error('Theme test must not scrobble')
 return fn(e,...args)
})
console.log=console.warn=console.error=()=>{}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false))
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
 const js=code=>win.webContents.executeJavaScript(code),check=(v,label)=>{assert(v,label);result.checks.push(label);save()}
 const wait=async code=>{for(let i=0;i<100;i++){if(await js(code))return;await sleep(100)}throw Error('Timeout '+code)}
 const capture=async name=>fs.writeFileSync('data/'+name+'.png',(await win.webContents.capturePage()).toPNG())
 try{
  await wait("!!document.querySelector('.appearance-entry')")
  result.previous=process.env.PRISM_THEME_TEST_RESTORE||await js("localStorage.getItem('prism.appearance')")
  await js("window.audioCreations=0;window.Audio=class{constructor(){window.audioCreations++;window.themeAudio=this;this.currentTime=0;this.duration=180;this.paused=true;this.played={length:0,start:()=>0,end:()=>0}}play(){this.paused=false;queueMicrotask(()=>this.onplaying?.());return Promise.resolve()}pause(){this.paused=true}load(){if(this.src)queueMicrotask(()=>this.onloadedmetadata?.())}removeAttribute(){this.src=''}};void 0")
  await js("document.querySelector('.appearance-entry').focus();document.querySelector('.appearance-entry').click();void 0")
  await wait("!!document.querySelector('.appearance-dialog[open]')")
  check(await js("document.querySelectorAll('[role=radio]').length===2"),'appearance has two accessible preview cards')
  check(await js("!document.querySelector('[role=switch]')"),'appearance only exposes two modes without an extra motion switch')
  await js("document.querySelector('[data-theme-choice=cover]').click();void 0")
  await wait("document.querySelector('.theme-atmosphere').dataset.status==='sampled'")
  await sleep(1300)
  check(await js("document.documentElement.dataset.themeMode==='cover'&&getComputedStyle(document.documentElement).getPropertyValue('--theme-bg').includes('hsl')"),'static mode samples default playlist artwork')
  await capture('theme-settings-cover')
  await js("document.querySelector('[data-theme-choice=nebula]').click();void 0");await sleep(1300)
  check(await js("JSON.parse(localStorage.getItem('prism.appearance')).state.mode==='nebula'"),'mode persists locally immediately')
  check(await js("document.querySelectorAll('.app-shell>.theme-atmosphere .theme-cloud').length===3"),'nebula has exactly three prepainted cloud layers')
  result.transforms=await js("[...document.querySelectorAll('.app-shell>.theme-atmosphere .theme-cloud')].map(e=>getComputedStyle(e).transform)")
  await sleep(350)
  check(await js("JSON.stringify([...document.querySelectorAll('.app-shell>.theme-atmosphere .theme-cloud')].map(e=>getComputedStyle(e).transform))!=="+JSON.stringify(JSON.stringify(result.transforms))),'clouds drift over time')
  await js("document.querySelector('.appearance-close').click();void 0")
  check(await js("document.activeElement.classList.contains('appearance-entry')"),'closing restores settings trigger focus')
  await wait("!!document.querySelector('.daily-song')")
  await js("[...document.querySelectorAll('.daily-song')].find(e=>e.textContent.includes('暖色测试')).click();void 0");await wait("!!document.querySelector('[aria-label=展开正在播放]')&&window.audioCreations>0")
  const count=await js('window.audioCreations')
  await js("[...document.querySelectorAll('.daily-song')].find(e=>e.textContent.includes('冷色测试')).click();void 0");await wait("document.querySelector('.playing-song-copy').textContent.includes('冷色测试')")
  await wait("document.querySelector('.theme-atmosphere').dataset.status==='sampled'");await sleep(1300)
  result.cool=await js("getComputedStyle(document.documentElement).getPropertyValue('--theme-bg')")
  check(!result.cool.includes('hsl(20 '),'next song changes the shared hue')
  result.performance=await js(`new Promise(resolve=>{
   const gaps=[];let last,started
   function tick(now){if(started===undefined){started=now;last=now;requestAnimationFrame(tick);return}gaps.push(now-last);last=now;if(now-started<1600)requestAnimationFrame(tick);else{gaps.sort((a,b)=>a-b);resolve({frames:gaps.length,p95FrameMs:gaps[Math.floor(gaps.length*.95)],maxFrameMs:Math.max(...gaps)})}}
   requestAnimationFrame(tick)
  })`)
  result.contrast=await js(`(()=>{
   const canvas=document.createElement('canvas');canvas.width=canvas.height=1;const c=canvas.getContext('2d')
   const rgb=v=>{c.fillStyle=v;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data].slice(0,3)}
   const L=a=>a.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)
   const css=getComputedStyle(document.documentElement),fg=L(rgb(css.getPropertyValue('--theme-muted'))),bg=L(rgb(css.getPropertyValue('--theme-glow')))
   return {mutedAgainstBrightestField:(fg+.05)/(bg+.05)}
  })()`)
  check(result.contrast.mutedAgainstBrightestField>=4.5,'secondary text exceeds 4.5 to 1 against brightest theme field')
  await js("document.querySelector('.sidebar-toggle[aria-expanded=true]').click();void 0");await sleep(900)
  check(await js("Math.abs(document.querySelector('.sidebar').getBoundingClientRect().width-72)<1"),'collapsed glass island is 72px wide')
  check(await js("[...document.querySelectorAll('.sidebar,.sidebar-slot,.sidebar-library-scroll')].every(e=>e.scrollWidth<=e.clientWidth)"),'sidebar and account region cannot scroll horizontally')
  check(await js("document.querySelectorAll('.sidebar-mini-nav button').length===4&&!document.querySelector('.sidebar .account-info')&&!document.querySelector('.sidebar .user-playlists')"),'mini rail keeps four navigation icons and hides account text and playlists')
  await capture('theme-mini-rail')
  await js("document.querySelector('.mini-nav-button:first-child').click();void 0");await sleep(900)
  check(await js("document.activeElement.matches('.sidebar input[type=search]')"),'mini search expands rail and focuses search field')
  await capture('theme-nebula-home');const beforeThemeSwitch=await js('window.audioCreations')
  await js("document.querySelector('.appearance-entry').focus();document.querySelector('.appearance-entry').click();void 0");await js("document.querySelector('[data-theme-choice=cover]').click();document.querySelector('[data-theme-choice=nebula]').click();document.querySelector('.appearance-close').click();void 0")
  check(await js('window.audioCreations')===beforeThemeSwitch,'theme changes do not recreate audio or seek')
  await js("document.querySelector('[aria-label=展开正在播放]').click();void 0");await wait("!!document.querySelector('.now-playing-dialog[open]')");await sleep(1600)
  check(await js("document.querySelector('.now-playing-dialog .theme-atmosphere').dataset.mode==='nebula'&&document.querySelector('.now-playing-dialog .theme-atmosphere').dataset.cover===document.querySelector('.app-shell>.theme-atmosphere').dataset.cover"),'fullscreen and home share identical cover and theme mode')
  check(await js("[...document.querySelectorAll('.app-shell>.theme-atmosphere .theme-cloud')].every(e=>getComputedStyle(e).animationPlayState==='paused')"),'hidden home clouds pause during fullscreen playback')
  check(await js("[...document.querySelectorAll('.now-playing-dialog .theme-cloud')].every(e=>getComputedStyle(e).animationPlayState==='running')"),'fullscreen nebula remains animated')
  check(await js("getComputedStyle(document.querySelector('.player-spatial-surface')).backgroundColor==='rgba(0, 0, 0, 0)'"),'flight root stays transparent above library')
  await capture('theme-nebula-player')
  // Real Electron pointer input while recording compositor frame intervals.
  const scene=await js("(()=>{const r=document.querySelector('.flow-track').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()")
  await js("window.cfGaps=[];window.cfSampling=true;window.cfLast=performance.now();function cfTick(now){if(!window.cfSampling)return;window.cfGaps.push(now-window.cfLast);window.cfLast=now;requestAnimationFrame(cfTick)}requestAnimationFrame(cfTick);void 0")
  for(let i=0;i<80;i++){
   win.webContents.sendInputEvent({type:'mouseMove',x:scene.x+Math.round(Math.sin(i/10)*90),y:scene.y+Math.round(Math.cos(i/10)*60)})
   await sleep(12)
  }
  result.cfPointerPerformance=await js("window.cfSampling=false;(()=>{const a=window.cfGaps.slice(1).sort((a,b)=>a-b);return {frames:a.length,p95FrameMs:a[Math.floor(a.length*.95)],maxFrameMs:Math.max(...a)}})()")
  await js("document.querySelector('.now-playing-header button:first-child').click();void 0");await sleep(100)
  if(await js("!!document.querySelector('.player-spatial-surface')")){
   result.closeFrame=await js("({background:getComputedStyle(document.querySelector('.player-spatial-surface')).backgroundColor,opacity:+document.querySelector('.player-spatial-background').style.opacity,libraryVisible:document.querySelector('.library-content').checkVisibility({visibilityProperty:true,opacityProperty:true})})")
   check(result.closeFrame.background==='rgba(0, 0, 0, 0)'&&result.closeFrame.opacity<.99&&result.closeFrame.libraryVisible,'closing fades background and immediately reveals existing library')
   await capture('theme-player-close-flight')
  }else throw Error('Close animation did not expose a sample frame')
  await wait("!document.querySelector('.now-playing-dialog')")
  await js("document.querySelector('[data-prism-player-bar] .playing-song').click();void 0");await sleep(1600)
  await js("document.querySelector('[aria-label=显示歌词]').click();void 0");await sleep(900);await capture('theme-nebula-lyrics')
  win.webContents.debugger.attach('1.3')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]})
  check(await js("[...document.querySelectorAll('.theme-cloud')].every(e=>getComputedStyle(e).animationName==='none')"),'reduced motion disables cloud animation')
  check(await js("getComputedStyle(document.querySelector('.theme-clouds')).display==='none'"),'reduced transparency removes decorative clouds')
  await js("document.querySelector('[aria-label=收起播放页]').click();void 0");await wait("!document.querySelector('.now-playing-dialog')")
  win.setSize(900,620);await sleep(400);await js("document.querySelector('.appearance-entry').focus();document.querySelector('.appearance-entry').click();void 0")
  check(await js("(()=>{const r=document.querySelector('.appearance-sheet').getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})()"),'appearance settings fit 900 by 620 window')
  await js("document.querySelector('[data-theme-choice=nebula]').focus();void 0")
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Left'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Left'});await sleep(100)
  check(await js("document.documentElement.dataset.themeMode==='cover'&&document.activeElement.dataset.themeChoice==='cover'"),'arrow keys switch radio selection and focus')
  await capture('theme-settings-small')
  await js("document.querySelector('[data-theme-choice=nebula]').click();document.querySelector('.appearance-close').click();void 0")
  win.reload();await wait("!!document.querySelector('.appearance-entry')")
  check(await js("document.documentElement.dataset.themeMode==='nebula'"),'reloading restores chosen mode')
  check(!result.calls.includes('music:scrobble'),'theme verification emits no play-count report')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]})
  await js("document.querySelector('.sidebar-playlist').click();void 0");await wait("document.querySelectorAll('.music-track-row').length>=440")
  result.largePlaylistPerformance=await js(`new Promise(resolve=>{
   const target=document.querySelector('.library-main'),gaps=[];let start=0,last=0
   function tick(now){if(!start){start=now;last=now}gaps.push(now-last);last=now;target.scrollTop=(now-start)*2;if(now-start<1800)requestAnimationFrame(tick);else{gaps.shift();gaps.sort((a,b)=>a-b);resolve({rows:document.querySelectorAll('.music-track-row').length,frames:gaps.length,p95FrameMs:gaps[Math.floor(gaps.length*.95)],maxFrameMs:Math.max(...gaps),fallback:document.querySelector('.app-shell>.theme-atmosphere').dataset.performanceFallback})}}
   requestAnimationFrame(tick)
  })`)
  check(result.largePlaylistPerformance.rows===440,'440 track playlist scrolls with dynamic background active')
  check(await js("[...document.querySelectorAll('.app-shell>.theme-atmosphere .theme-cloud')].every(e=>getComputedStyle(e).animationPlayState==='running')"),'dynamic flow remains running during playlist scroll')
  const bounds=win.getBounds()
  for(let i=0;i<10;i++){win.setBounds({...bounds,x:bounds.x+i,y:bounds.y+i,width:900+i*10,height:620+i*4});await sleep(40)}
  win.setBounds(bounds);await sleep(150)
  check(await js("document.querySelectorAll('.theme-cloud').length===3&&!document.querySelector('.now-playing-dialog')"),'native window move and resize retain a bounded background and visible library')
  await js("Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));void 0");await sleep(100)
  check(await js("document.querySelector('.theme-atmosphere').dataset.hidden==='true'&&getComputedStyle(document.querySelector('.theme-cloud')).animationPlayState==='paused'"),'hidden window pauses flow')
  await js("Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));void 0");await sleep(100)
  await js("window.originalRaf=requestAnimationFrame;window.requestAnimationFrame=cb=>window.originalRaf(now=>cb(now*6));void 0")
  await wait("document.querySelector('.app-shell>.theme-atmosphere').dataset.performanceFallback==='true'")
  check(await js("getComputedStyle(document.querySelector('.app-shell>.theme-atmosphere .theme-cloud')).animationPlayState==='paused'"),'sustained simulated frame delays activate static fallback')
  await js("window.requestAnimationFrame=window.originalRaf;void 0")
  await js(result.previous===null?"localStorage.removeItem('prism.appearance')":"localStorage.setItem('prism.appearance',"+JSON.stringify(result.previous)+")")
  result.passed=true;save();app.exit()
 }catch(e){result.error=e.stack;save();app.exit(1)}
}))
setTimeout(()=>{result.error='overall timeout';save();app.exit(1)},90000)
