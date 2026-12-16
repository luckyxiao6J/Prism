const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
const nativeSetPath=app.setPath.bind(app);app.setPath=(name,value)=>nativeSetPath(name,name==='userData'?path.join(root,'data','electron-lyrics-focus-test'):value);app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:lyrics')return{ok:true,data:{lrc:['海岸线渐渐隐入暮色','风穿过深蓝色的街道','我们与星光相望','即使这是一句很长很长的歌词也应该自然换行让每一个字都能被清楚阅读而不会横向超出屏幕','你追寻的只是安然无恙','把温柔留在心上','穿过人海与远方','We keep walking through the city lights and find our way home','听见梦的方向'].map((text,i)=>'[00:'+String(i*5).padStart(2,'0')+']'+text).join(String.fromCharCode(10))+'\n[00:40.000]密集时间戳第一行\n[00:40.000]同一时刻第二行\n[00:40.040]Dense English lyric\n[00:40.080]密集第三句\n[00:40.120]密集第四句',tlyric:Array.from({length:9},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']'+['A quiet moment','Across the sea','Beneath the stars','Let the time flow','Safe and sound','Keep this warmth','Through the crowds','我们穿过城市的灯火，一起寻找回家的方向','Follow the dream'][i]).join(String.fromCharCode(10)),instrumental:false}};if(channel==='music:daily-recommendations'){report.dailyRequests=(report.dailyRequests||0)+1;report.dailyLimits=(report.dailyLimits||[]).concat(args[0]);await new Promise(r=>setTimeout(r,report.dailyDelay||160));if(report.dailyCase==='error')return{ok:false,error:'测试网络故障'};return{ok:true,data:report.dailyCase==='empty'?[]:Array.from({length:Math.min(args[0]||20,30)},(_,i)=>({id:101+i,name:'今日推荐 '+(i+1),artists:'推荐歌手 '+i,album:'每日专辑',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==',duration:210}))}}if(channel==='auth:logout'){report.logoutPlatforms=(report.logoutPlatforms||[]).concat(args[0]);return report.logoutFailure?{ok:false,error:'测试退出失败'}:{ok:true,data:null}};if(channel==='music:search-catalog'){report.catalogRequests=(report.catalogRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,args[0].type===100?120:20));return{ok:true,data:args[0].type===1000?{type:1000,playlists:[{id:21,name:'1',cover:'',creator:'Creator',trackCount:3,playCount:9000}]}:{type:100,artists:[{id:31,name:'Artist result',cover:'',albumCount:4,musicCount:12}]}}}if(channel==='music:open-artist'){report.artist=args[0];return{ok:true,data:null}}if(channel==='account:add-playlist-songs'){report.bulkRequests=(report.bulkRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,160));return{ok:true,data:{added:args[0].songIds.filter(id=>id===42),duplicates:args[0].songIds.filter(id=>id===43),failed:args[0].songIds.filter(id=>id!==42&&id!==43).map(songId=>({songId,error:'测试版权限制'}))}}}if(channel==='account:add-playlist-song'){report.cloudWrites=(report.cloudWrites||[]).concat(args[0]);await new Promise(r=>setTimeout(r,180));return args[0].songId===43?{ok:false,error:'测试添加失败'}:{ok:true,data:{added:true}}}if(channel==='music:search')return{ok:true,data:[{id:42,name:'A very long track name repeated '.repeat(12),artists:'Artist',album:'A very long album title '.repeat(12),cover:'',duration:6032},{id:43,name:'Short song',artists:'Artist 2',album:'',cover:'',duration:65},{id:44,name:'No album',artists:'Artist 3',album:'',cover:'',duration:301},{id:45,name:'Album present',artists:'Artist 4',album:'Album 4',cover:'',duration:121}]};if(channel==='music:open-source'){report.external=(report.external||[]).concat(args[0]);return{ok:true,data:null}}if(channel==='music:song-url'){report.playRequests=(report.playRequests||[]).concat(args[0]);return{ok:true,data:{url:null,message:'测试版权受限'}}}if(channel==='music:playlist-theme-cover')return{ok:true,data:''};if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Netease Listener',avatarUrl:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjOTE0NTU1Ii8+PC9zdmc+"}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjYjAyMGRmIi8+PC9zdmc+',trackCount:1,isLiked:true},created:[{id:11,name:'Cloud test',trackCount:0,isLiked:false}]}};if(channel==='account:vip'){const kind=report.vipCase||'svip';return{ok:true,data:{uid:1,raw:{},membership:{kind:kind==='expired'||kind==='short'||kind==='downgrade'?'svip':kind,expiresAt:kind==='expired'?Date.now()-1:(kind==='short'||kind==='downgrade')?Date.now()+1200:Date.now()+600000,fallbackVipExpiresAt:kind==='downgrade'?Date.now()+600000:undefined},fetchedAt:Date.now()}}};if(channel==='music:playlist-tracks')return{ok:true,data:Array.from({length:600},(_,i)=>({id:i+1,name:i===0?'Centering preview':'Preview '+i,artists:'Artist '.repeat(8),album:'Album',cover:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==",duration:210}))};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNmY4NTlhIi8+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTAiIGZpbGw9IiMyNTJiMzUiLz48L3N2Zz4=',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/lyrics-focus-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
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

 const makeCover=(label,primary,secondary,accent)=>'data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" fill="'+primary+'"/><path d="M0 310Q150 180 310 310T600 290V480H0Z" fill="'+secondary+'"/><circle cx="350" cy="105" r="64" fill="'+accent+'"/><text x="36" y="413" fill="#ffffffc0" font-size="26" font-family="sans-serif">'+label+'</text><text x="38" y="444" fill="#ffffff80" font-size="13" font-family="sans-serif">PRISM / TEST ARTWORK</text></svg>').toString('base64')
 const covers={cold:makeCover('MIDNIGHT COAST','#164873','#132445','#936039'),warm:makeCover('AMBER HOURS','#8f3d25','#b47737','#412e47'),mono:makeCover('QUIET FORMS','#363636','#101010','#c8c8c8')}
 report.cases=[];report.screenshots=[]
 async function setCover(kind){
  await js('testPlayer.setState({currentSong:{...testPlayer.getState().currentSong,cover:'+JSON.stringify(covers[kind])+',name:'+JSON.stringify({cold:'深蓝海岸',warm:'琥珀时刻',mono:'安静的形状'}[kind])+',artists:"Prism · 验证封面"},playQueue:testPlayer.getState().playQueue.map(t=>({...t,cover:'+JSON.stringify(covers[kind])+'}))})')
  await wait("document.querySelector('.cloudy-atmosphere')&&['sampled','cached'].includes(document.querySelector('.cloudy-atmosphere').dataset.status)")
  await delay(950)
 }
 async function open(){await js("document.querySelector('.library-content [aria-label=展开正在播放]').click()");await wait("document.querySelector('.now-playing-dialog')?.open&&!document.querySelector('.genie-flight')");await delay(250)}
 async function toggle(){await js("document.querySelector('.cover-flow-object .cover-hit-target').click()");await delay(900)}
 async function screenshot(name){await js('document.activeElement?.blur()');const file='data/'+name+'.png';fs.writeFileSync(file,(await win.webContents.capturePage()).toPNG());report.screenshots.push(file)}
 async function geometry(){return js("(()=>{const box=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}},q=s=>document.querySelector(s),album=q('.cover-flow-object .cover-hit-target'),meta=q('.now-playing-metadata'),bar=q('.now-playing-controls'),progress=q('.now-playing-controls .playing-progress'),buttons=q('.now-playing-controls .transport-controls'),tools=q('.now-playing-controls .playing-volume'),lyrics=q('.night-lyrics'),viewport=q('.lyrics-viewport'),line=q('.lyric-emphasis');return{album:box(album),meta:box(meta),bar:box(bar),progress:box(progress),buttons:box(buttons),tools:box(tools),lyrics:box(lyrics),viewport:viewport?box(viewport):null,line:line?box(line):null,barCount:document.querySelectorAll('.now-playing-dialog [data-prism-player-bar]').length,reflection:getComputedStyle(q('.cover-flow-object .cover-flow-reflection')).display,overflow:viewport?viewport.scrollWidth-viewport.clientWidth:0,colors:q('.cloudy-atmosphere').dataset.color,kind:q('.cloudy-atmosphere').dataset.kind}})()")}
 // Real silent PCM through AudioPlayer, with no provider URL stubbing involved.
 await js("window.nativeAudios=[];window.OriginalAudio=window.Audio;window.Audio=function(...args){const a=new OriginalAudio(...args);nativeAudios.push(a);return a};Audio.prototype=OriginalAudio.prototype;window.silentBlob=(()=>{const count=8000*90,b=new ArrayBuffer(44+count*2),v=new DataView(b),text=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i))};text(0,'RIFF');v.setUint32(4,36+count*2,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,count*2,true);return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))})();testPlayer.setState({currentSong:{...testPlayer.getState().currentSong,url:silentBlob},isPlaying:false})")
 await open();await js("document.querySelector('.now-playing-dialog [aria-label=播放]').click()");await wait('testPlayer.getState().currentTime>.3&&nativeAudios.at(-1).currentTime>.3');await js("document.querySelector('.now-playing-dialog [aria-label=暂停]').click();testPlayer.getState().seekTo(15.5)");await wait('Math.abs(nativeAudios.at(-1).currentTime-15.5)<.1');report.nativePlayback=true
 await toggle();await wait("!!document.querySelector('.lyric-emphasis .lyric-translation')");await delay(700)
 const consoleIdentity=await js('window.consoleIdentity=document.querySelector(".now-playing-dialog [data-prism-player-bar]");window.mediaIdentity=nativeAudios.at(-1);true')
 for(let i=0;i<6;i++){
  await js("document.querySelector('.cover-flow-object .cover-hit-target').click()")
  await delay(i<4?85:700)
  assert(await js("document.querySelector('.now-playing-dialog [data-prism-player-bar]')===consoleIdentity&&nativeAudios.at(-1)===mediaIdentity&&document.querySelectorAll('.now-playing-dialog [data-prism-player-bar]').length===1"),'duplicate/recreated media or console during switch')
 }
 if(!await js("document.querySelector('.now-playing-surface').classList.contains('lyrics-layout')"))await toggle()

 report.cases=[];
 const frame=()=>js("(()=>{const r=document.querySelector('.cover-flight-anchor').getBoundingClientRect(),c=document.querySelector('.now-playing-controls').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,cy:c.y}})()");
 const shapes=[[120,900],[1200,120],[480,480]];
 for(const [width,height] of [[1280,816],[900,620],[1920,1080]]){
  win.setSize(width,height);await delay(750);
  for(const lyrics of [true,false]){
   if(await js("document.querySelector('.now-playing-surface').classList.contains('lyrics-layout')")!==lyrics)await toggle();
   for(const queue of [false,true]){
    if(await js("document.querySelector('.now-playing-surface').dataset.queueOpen==='true'")!==queue){await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(750)}
    let baseline;
    for(let i=0;i<shapes.length;i++){
     const [w,h]=shapes[i],image='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#254967"/></svg>').toString('base64');
     await js('testPlayer.setState({currentSong:{...testPlayer.getState().currentSong,name:'+JSON.stringify(i?'很长的歌曲名称 Long song title '.repeat(15):'短歌名')+',cover:'+JSON.stringify(image)+'},playQueue:testPlayer.getState().playQueue.map(t=>({...t,cover:'+JSON.stringify(image)+'}))})');await delay(650);
     const g=await frame();baseline??=g;
     assert(Math.abs(g.w-g.h)<.1,'cover not square');
     assert(Object.keys(g).every(k=>Math.abs(g[k]-baseline[k])<.5),'song-dependent geometry '+JSON.stringify({baseline,g}));
     report.cases.push({width,height,lyrics,queue,shape:shapes[i],...g});
    }
   }
  }
 }
 win.setSize(1280,816);await delay(700);await setCover('warm');
 if(await js("document.querySelector('.now-playing-surface').dataset.queueOpen==='true'")){await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(700)}
 if(!await js("document.querySelector('.now-playing-surface').classList.contains('lyrics-layout')"))await toggle();
 await js('testPlayer.getState().seekTo(10.2)');await delay(400);
 const sample=()=>js("(()=>{const rows=[...document.querySelectorAll('.lyric-line')];return rows.map(r=>({h:r.offsetHeight,top:r.offsetTop,scale:getComputedStyle(r.querySelector('.lyric-original')).transform,opacity:+getComputedStyle(r.querySelector('.lyric-original')).opacity,current:r.getAttribute('aria-current')}))})()");
 const before=await sample();
 // Simulate normal playback crossing one timestamp, without a seek request.
 await js('testPlayer.getState().setProgress(15.1,210)');await delay(70);const middle=await sample();await delay(350);const after=await sample();
 assert(middle[3].opacity>.65&&middle[3].opacity<1,'no interpolated incoming highlight');
 assert(middle[2].opacity>.65&&middle[2].opacity<1,'no interpolated outgoing highlight');
 assert(after[3].opacity===1&&Math.abs(after[2].opacity-.65)<.01,'highlight did not settle');
 assert(before.every((r,i)=>r.h===after[i].h&&r.top===after[i].top),'highlight changed row layout');
 report.handoff={before,middle,after};
 await screenshot('lyrics-focus-1280');
 // Record actual rendered frames into a canvas MediaRecorder (WebM).
 await js("window.recordCanvas=document.createElement('canvas');recordCanvas.width=innerWidth;recordCanvas.height=innerHeight;window.recordChunks=[];window.recorder=new MediaRecorder(recordCanvas.captureStream(15),{mimeType:'video/webm;codecs=vp9'});recorder.ondataavailable=e=>recordChunks.push(e.data);recorder.start();void 0");
 for(let i=0;i<45;i++){
  if(i%15===0)await js('testPlayer.getState().setProgress('+(20+(i/15)*5+.1)+',210)');
  const url=(await win.webContents.capturePage()).toDataURL();
  await js('new Promise(resolve=>{const image=new Image();image.onload=()=>{recordCanvas.getContext("2d").drawImage(image,0,0,recordCanvas.width,recordCanvas.height);resolve(true)};image.src='+JSON.stringify(url)+'})');await delay(45);
 }
 const video=await js("new Promise(resolve=>{recorder.onstop=async()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(recordChunks,{type:'video/webm'}))};recorder.stop()})");
 fs.writeFileSync(path.join(root,'data/lyrics-focus.webm'),Buffer.from(video,'base64'));report.video='data/lyrics-focus.webm';
 await js('testPlayer.getState().seekTo(2);testPlayer.getState().seekTo(37);testPlayer.getState().seekTo(10.2)');await delay(100);
 assert(await js("document.querySelector('.lyric-emphasis').dataset.lyricIndex==='2'"),'rapid seeks stale index');
 await js("document.querySelector('.lyrics-viewport').dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true}));testPlayer.getState().setProgress(25.2,210)");await delay(350);
 assert(await js("document.querySelector('.lyrics-panel').dataset.userScrolling==='true'"),'manual ownership lost');await delay(2200);
 assert(await js("document.querySelector('.lyrics-panel').dataset.userScrolling==='false'"),'resume missing');
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await js('testPlayer.getState().setProgress(30.1,210)');await delay(250);report.reducedTransform=await js('getComputedStyle(document.querySelector(".lyric-emphasis .lyric-original")).transform');
 assert(await js("Math.abs(new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.lyric-emphasis .lyric-original')).transform).a-1)<.001"),'reduced motion scale');

 report.seeksManualReduced=true;report.layers=await js("[...document.querySelectorAll('.lyric-line')].map(e=>({tier:e.dataset.distanceTier,current:e.getAttribute('aria-current'),opacity:getComputedStyle(e.querySelector('.lyric-original')).opacity,weight:getComputedStyle(e.querySelector('.lyric-ink')).fontWeight,translationSize:e.querySelector('.lyric-translation')?getComputedStyle(e.querySelector('.lyric-translation')).fontSize:null,originalSize:getComputedStyle(e.querySelector('.lyric-original')).fontSize}))");
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[]});await delay(100);
 const prior=await frame();
 await js('testPlayer.setState({currentSong:{...testPlayer.getState().currentSong,id:1201,name:"切换歌曲后也保持稳定"},currentIndex:1,currentTime:0})');
 await wait("!!document.querySelector('.lyric-original')");await delay(800);
 const next=await frame();assert(Object.keys(prior).every(k=>Math.abs(prior[k]-next[k])<.5),'song switch moved cover');
 await js('testPlayer.getState().seekTo(40.01)');await delay(100);
 assert(await js("document.querySelector('.lyric-emphasis .lyric-original').getAttribute('aria-label').includes('第二行')"),'simultaneous multiline missing');
 await js('testPlayer.getState().setProgress(40.045,210);testPlayer.getState().setProgress(40.085,210);testPlayer.getState().setProgress(40.125,210)');await delay(400);
 assert(await js("document.querySelector('.lyric-emphasis .lyric-original').getAttribute('aria-label')==='密集第四句'"),'dense timestamp stale highlight');
 assert(await js("Math.abs(document.querySelector('.lyric-emphasis').getBoundingClientRect().y+document.querySelector('.lyric-emphasis').offsetHeight/2-document.querySelector('.lyrics-viewport').getBoundingClientRect().y-document.querySelector('.lyrics-viewport').clientHeight/2)<2"),'dense timestamp focus drift');
 await screenshot('lyrics-focus-multiline');report.denseAndSongSwitch=true;
report.fontCases=[];
for(const size of [22,32,48]){
 await js('(()=>{for(let i=0;i<20;i++)document.querySelector("[aria-label=缩小歌词字号]").click();for(let i=22;i<'+size+';i+=2)document.querySelector("[aria-label=放大歌词字号]").click();testPlayer.getState().seekTo(35.1)})()');
 await delay(650);const g=await geometry();assert(g.overflow<=1,'font horizontal overflow');report.fontCases.push({size,...g});
}
await js('document.querySelector(".lyric-font-reset").click();testPlayer.getState().seekTo(35.1)');await delay(500);
await screenshot('lyrics-focus-bilingual');
report.finalLayers=await js("[...document.querySelectorAll('.lyric-line')].map(e=>({tier:e.dataset.distanceTier,current:e.getAttribute('aria-current'),weight:getComputedStyle(e.querySelector('.lyric-ink')).fontWeight,scale:new DOMMatrixReadOnly(getComputedStyle(e.querySelector('.lyric-original')).transform).a}))");
assert(report.finalLayers.find(e=>e.current).weight==='700','current weight');assert(report.finalLayers.some(e=>e.tier==='far'&&Math.abs(e.scale-.84)<.001),'far scale');
finish();
})().catch(finish)
