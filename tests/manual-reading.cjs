const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
const nativeSetPath=app.setPath.bind(app);app.setPath=(name,value)=>nativeSetPath(name,name==='userData'?path.join(root,'data','electron-manual-reading'):value);app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:lyrics')return{ok:true,data:{lrc:['海岸线渐渐隐入暮色','风穿过深蓝色的街道','我们与星光相望','即使这是一句很长很长的歌词也应该自然换行让每一个字都能被清楚阅读而不会横向超出屏幕','你追寻的只是安然无恙','把温柔留在心上','穿过人海与远方','We keep walking through the city lights and find our way home','听见梦的方向'].map((text,i)=>'[00:'+String(i*5).padStart(2,'0')+']'+text).join(String.fromCharCode(10))+'\n[00:40.000]密集时间戳第一行\n[00:40.000]同一时刻第二行\n[00:40.040]Dense English lyric\n[00:40.080]密集第三句\n[00:40.120]密集第四句',tlyric:Array.from({length:9},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']'+['A quiet moment','Across the sea','Beneath the stars','Let the time flow','Safe and sound','Keep this warmth','Through the crowds','我们穿过城市的灯火，一起寻找回家的方向','Follow the dream'][i]).join(String.fromCharCode(10)),instrumental:false}};if(channel==='music:daily-recommendations'){report.dailyRequests=(report.dailyRequests||0)+1;report.dailyLimits=(report.dailyLimits||[]).concat(args[0]);await new Promise(r=>setTimeout(r,report.dailyDelay||160));if(report.dailyCase==='error')return{ok:false,error:'测试网络故障'};return{ok:true,data:report.dailyCase==='empty'?[]:Array.from({length:Math.min(args[0]||20,30)},(_,i)=>({id:101+i,name:'今日推荐 '+(i+1),artists:'推荐歌手 '+i,album:'每日专辑',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==',duration:210}))}}if(channel==='auth:logout'){report.logoutPlatforms=(report.logoutPlatforms||[]).concat(args[0]);return report.logoutFailure?{ok:false,error:'测试退出失败'}:{ok:true,data:null}};if(channel==='music:search-catalog'){report.catalogRequests=(report.catalogRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,args[0].type===100?120:20));return{ok:true,data:args[0].type===1000?{type:1000,playlists:[{id:21,name:'1',cover:'',creator:'Creator',trackCount:3,playCount:9000}]}:{type:100,artists:[{id:31,name:'Artist result',cover:'',albumCount:4,musicCount:12}]}}}if(channel==='music:open-artist'){report.artist=args[0];return{ok:true,data:null}}if(channel==='account:add-playlist-songs'){report.bulkRequests=(report.bulkRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,160));return{ok:true,data:{added:args[0].songIds.filter(id=>id===42),duplicates:args[0].songIds.filter(id=>id===43),failed:args[0].songIds.filter(id=>id!==42&&id!==43).map(songId=>({songId,error:'测试版权限制'}))}}}if(channel==='account:add-playlist-song'){report.cloudWrites=(report.cloudWrites||[]).concat(args[0]);await new Promise(r=>setTimeout(r,180));return args[0].songId===43?{ok:false,error:'测试添加失败'}:{ok:true,data:{added:true}}}if(channel==='music:search')return{ok:true,data:[{id:42,name:'A very long track name repeated '.repeat(12),artists:'Artist',album:'A very long album title '.repeat(12),cover:'',duration:6032},{id:43,name:'Short song',artists:'Artist 2',album:'',cover:'',duration:65},{id:44,name:'No album',artists:'Artist 3',album:'',cover:'',duration:301},{id:45,name:'Album present',artists:'Artist 4',album:'Album 4',cover:'',duration:121}]};if(channel==='music:open-source'){report.external=(report.external||[]).concat(args[0]);return{ok:true,data:null}}if(channel==='music:song-url'){report.playRequests=(report.playRequests||[]).concat(args[0]);return{ok:true,data:{url:null,message:'测试版权受限'}}}if(channel==='music:playlist-theme-cover')return{ok:true,data:''};if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Netease Listener',avatarUrl:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjOTE0NTU1Ii8+PC9zdmc+"}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjYjAyMGRmIi8+PC9zdmc+',trackCount:1,isLiked:true},created:[{id:11,name:'Cloud test',trackCount:0,isLiked:false}]}};if(channel==='account:vip'){const kind=report.vipCase||'svip';return{ok:true,data:{uid:1,raw:{},membership:{kind:kind==='expired'||kind==='short'||kind==='downgrade'?'svip':kind,expiresAt:kind==='expired'?Date.now()-1:(kind==='short'||kind==='downgrade')?Date.now()+1200:Date.now()+600000,fallbackVipExpiresAt:kind==='downgrade'?Date.now()+600000:undefined},fetchedAt:Date.now()}}};if(channel==='music:playlist-tracks')return{ok:true,data:Array.from({length:600},(_,i)=>({id:i+1,name:i===0?'Centering preview':'Preview '+i,artists:'Artist '.repeat(8),album:'Album',cover:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==",duration:210}))};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNmY4NTlhIi8+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTAiIGZpbGw9IiMyNTJiMzUiLz48L3N2Zz4=',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/manual-reading.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),240000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))




;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<300;i++){if(await js(code))return;await delay(40)}throw Error('Timeout: '+code)}
 const assert=(x,message)=>{if(!x)throw Error(message)}
 await wait("!document.querySelector('.prism-splash')&&document.querySelector('.wallet-card-slot')");
 const asset=fs.readdirSync('out/renderer/assets').find(f=>f.startsWith('index-')&&f.endsWith('.js')),source=fs.readFileSync(path.join('out/renderer/assets',asset),'utf8'),line=source.slice(0,source.indexOf('const platforms = useConnectionStore')).split(String.fromCharCode(10)).length-1
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Debugger.enable')
 const url=require('node:url').pathToFileURL(path.join(root,'out/renderer/assets',asset)).href,bp=await win.webContents.debugger.sendCommand('Debugger.setBreakpointByUrl',{url,lineNumber:line});let exposed=false
 win.webContents.debugger.on('message',async(_,method,params)=>{if(method!=='Debugger.paused')return;try{if(!exposed){await win.webContents.debugger.sendCommand('Debugger.evaluateOnCallFrame',{callFrameId:params.callFrames[0].callFrameId,expression:'window.testPlayer=usePlayerStore'});exposed=true;await win.webContents.debugger.sendCommand('Debugger.removeBreakpoint',{breakpointId:bp.breakpointId})}await win.webContents.debugger.sendCommand('Debugger.resume')}catch(error){finish(error)}})
 await js("[...document.querySelectorAll('[aria-label=主导航] button')].find(e=>e.textContent==='发现').click()");await js("[...document.querySelectorAll('[aria-label=主导航] button')].find(e=>e.textContent==='主页').click()");await wait('!!window.testPlayer')
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#dfa8ce"/><stop offset=".5" stop-color="#859dcc"/><stop offset="1" stop-color="#a0c7df"/></linearGradient></defs><rect width="480" height="480" fill="url(#a)"/><circle cx="370" cy="110" r="75" fill="#f6d2df" opacity=".6"/><path d="M0 345Q110 270 240 350T480 340V480H0Z" fill="#687baf" opacity=".65"/></svg>'
 const cover='data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
 await js('testPlayer.setState({playQueue:'+JSON.stringify(Array.from({length:7},(_,i)=>({id:1200+i,name:'安然无恙 · 样式预览',artists:'Prism 视觉预览',album:'样式预览',cover,duration:210})))+',currentIndex:0,currentSong:'+JSON.stringify({id:1200,name:'安然无恙 · 样式预览',artists:'Prism 视觉预览',cover,url:''})+',duration:210,currentTime:20,isLoading:false,isPlaying:false,playbackError:""})')
 await wait("!!document.querySelector('.library-content img.playing-cover')&&['sampled','cached'].includes(document.querySelector('.context-atmosphere .album-ambient-glow').dataset.status)");await delay(300)


 await js("document.querySelector('.library-content [aria-label=展开正在播放]').click();void 0")
 await wait("document.querySelector('.now-playing-dialog')?.open&&!document.querySelector('.genie-flight')")
 await delay(450)
 if(!await js("document.querySelector('.now-playing-surface').classList.contains('lyrics-layout')")){
 await js("document.querySelector('.cover-flow-object .cover-hit-target').click();void 0");await delay(900)
 }
 await wait("!!document.querySelector('.lyric-line')")
 const check=async()=>{
 await delay(350)
 return js("(()=>{const v=document.querySelector('.lyrics-viewport').getBoundingClientRect();const rows=[...document.querySelectorAll('.lyric-line')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>v.top+50&&r.top<v.bottom-50});return{manual:document.querySelector('.lyrics-panel').dataset.userScrolling,blur:rows.reduce((n,e)=>n+e.querySelectorAll('.lyric-focus-blur').length,0),opacity:rows.map(e=>Number(getComputedStyle(e.querySelector('.lyric-original')).opacity)),y:getComputedStyle(document.querySelector('.lyrics-track')).transform}})()")
 }
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:200,bubbles:true}));void 0")
 report.wheel=await check();assert(report.wheel.manual==='true'&&report.wheel.blur===0,'manual rows must be sharp')
 const y=report.wheel.y
 for(const t of [21,26,31]){await js('testPlayer.getState().setProgress('+t+',210)');await delay(150)}
 report.ticks=await check();assert(report.ticks.blur===0&&report.ticks.manual==='true','audio ticks reblurred')
 await js("document.querySelector('.lyrics-resume').click();void 0");await delay(800)
 assert(await js("document.querySelector('.lyrics-panel').dataset.userScrolling==='false'"),'resume button')
 const scrollbar=await js("document.querySelector('.lyric-scrollbar').getBoundingClientRect().toJSON()")
 const x=Math.round(scrollbar.x+scrollbar.width/2),yy=Math.round(scrollbar.y+scrollbar.height*.7)
 win.webContents.sendInputEvent({type:'mouseMove',x,y:yy});await delay(200);
 win.webContents.sendInputEvent({type:'mouseDown',x,y:yy,button:'left',clickCount:1})
 await delay(150);win.webContents.sendInputEvent({type:'mouseMove',x,y:yy-60})
 report.bar=scrollbar;report.hit=await js('document.elementFromPoint('+x+','+yy+')?.className');report.drag=await check();assert(report.drag.blur===0&&report.drag.manual==='true','drag blur')
 win.webContents.sendInputEvent({type:'mouseUp',x,y:yy-60,button:'left',clickCount:1})
 await delay(3500)
 assert(await js("document.querySelector('.lyrics-panel').dataset.userScrolling==='true'"),'reading interval too short')
 await delay(3400)
 assert(await js("document.querySelector('.lyrics-panel').dataset.userScrolling==='false'"),'idle resume')
 report.idle=true
 finish()
})().catch(finish)
