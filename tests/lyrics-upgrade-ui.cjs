const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/lyrics-upgrade-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=async code=>{try{return await win.webContents.executeJavaScript(code,true)}catch(error){throw Error(code+" :: "+error)}}
 async function wait(code){for(let i=0;i<700;i++){if(await js(code))return;await delay(100)}throw Error(code)}
 await wait("!!document.querySelector('.showcase-card')&&!document.querySelector('.showcase-primary').disabled")
 await js("window.Audio=class {constructor(){this.currentTime=0;this.duration=120;this.paused=true;this.src='';window.liveAudio=this}load(){}removeAttribute(){this.src=''}pause(){this.paused=true}play(){this.paused=false;queueMicrotask(()=>this.onplaying?.());return Promise.resolve()}};document.querySelector('.showcase-primary').click()");
 await wait('window.liveAudio?.paused===false');
 await js("document.querySelector('[aria-label=展开正在播放]').click()");await wait("!!document.querySelector('[aria-label=显示歌词]')");await delay(400);
 await js("document.querySelector('[aria-label=显示歌词]').click()");
 await wait("document.querySelectorAll('.lyric-translation').length===12");await delay(500);
 await js('window.liveAudio.currentTime=11;window.liveAudio.ontimeupdate()');await delay(1600);
 report.lyrics=await js("({index:Number(document.querySelector('[data-lyric-index][aria-current=true]').dataset.lyricIndex),translation:document.querySelector('.lyric-emphasis .lyric-translation').textContent,position:getComputedStyle(document.querySelector('.lyrics-track')).position,transform:getComputedStyle(document.querySelector('.lyrics-track')).transform,overflow:getComputedStyle(document.querySelector('.lyrics-viewport')).overflow})");
 await js("window.lyricMutations=0;window.lyricObserver=new MutationObserver(entries=>window.lyricMutations+=entries.length);window.lyricObserver.observe(document.querySelector('.lyrics-track'),{subtree:true,attributes:true,childList:true,characterData:true})");
 for(let i=0;i<8;i++){await js('window.liveAudio.currentTime=11.1;window.liveAudio.ontimeupdate()');await delay(270)}
 report.sameLineMutations=await js('window.lyricObserver.disconnect();window.lyricMutations');
 report.fontBefore=await js("getComputedStyle(document.querySelector('.lyrics-panel')).getPropertyValue('--lyric-font-size')");
 await js("document.querySelector('[aria-label=放大歌词字号]').click()");await delay(400);
 report.fontAfter=await js("getComputedStyle(document.querySelector('.lyrics-panel')).getPropertyValue('--lyric-font-size')");
 report.storedSize=await js("localStorage.getItem('glass-music.lyric-font-size')");
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:100,bubbles:true}))");await delay(100);
 report.manualTransform=await js("getComputedStyle(document.querySelector('.lyrics-track')).transform");
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}))");
 await js('window.liveAudio.currentTime=3;window.liveAudio.ontimeupdate()');await delay(350);
 report.backward=await js("Number(document.querySelector('[data-lyric-index][aria-current=true]').dataset.lyricIndex)");
 await win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await delay(300);
 await js('window.liveAudio.currentTime=20;window.liveAudio.ontimeupdate()');await delay(350);
 report.reducedMotion=await js("Number(document.querySelector('[data-lyric-index][aria-current=true]').dataset.lyricIndex)");
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});win.webContents.debugger.detach();
 fs.writeFileSync(path.join(root,'data/bilingual-lyrics.png'),(await win.webContents.capturePage()).toPNG());
 await js("document.querySelector('[aria-label=收起播放页]').click()");await wait("!document.querySelector('.now-playing-dialog')");
 await js("document.querySelector('[aria-label=展开正在播放]').click()");await wait("!!document.querySelector('[aria-label=显示歌词]')");await delay(400);
 await js("document.querySelector('[aria-label=显示歌词]').click()");await wait("document.querySelectorAll('.lyric-line').length===12");
 report.restoredSize=await js("getComputedStyle(document.querySelector('.lyrics-panel')).getPropertyValue('--lyric-font-size')");
 win.setSize(900,620);await delay(350);
 await js("for(let i=0;i<24;i++)document.querySelector('[aria-label=放大歌词字号]').click()");await delay(350);
 report.largeFontCompact=await js("({font:getComputedStyle(document.querySelector('.lyrics-panel')).getPropertyValue('--lyric-font-size'),maxDisabled:document.querySelector('[aria-label=放大歌词字号]').disabled,noOverflow:document.documentElement.scrollWidth<=innerWidth,viewportHeight:document.querySelector('.lyrics-viewport').clientHeight})");
 await js("for(let i=0;i<24;i++)document.querySelector('[aria-label=缩小歌词字号]').click()");await delay(300);
 report.minimumDisabled=await js("document.querySelector('[aria-label=缩小歌词字号]').disabled");
 await js("for(let i=0;i<6;i++)document.querySelector('[aria-label=放大歌词字号]').click()");
 if(!report.largeFontCompact.maxDisabled||!report.largeFontCompact.noOverflow||!report.minimumDisabled)throw Error('Font bounds/layout failed');
 if(report.lyrics.index!==2||report.backward!==0||report.reducedMotion!==4||report.sameLineMutations!==0||report.restoredSize!==report.fontAfter||parseFloat(report.fontAfter)<=parseFloat(report.fontBefore))throw Error('Lyric upgrade invariant failed');
 finish()
})().catch(finish)
