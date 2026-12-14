const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
const nativeSetPath=app.setPath.bind(app);app.setPath=(name,value)=>nativeSetPath(name,name==='userData'?path.join(root,'data','electron-brand-polish-test'):value);app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:daily-recommendations'){report.dailyRequests=(report.dailyRequests||0)+1;report.dailyLimits=(report.dailyLimits||[]).concat(args[0]);await new Promise(r=>setTimeout(r,report.dailyDelay||160));if(report.dailyCase==='error')return{ok:false,error:'测试网络故障'};return{ok:true,data:report.dailyCase==='empty'?[]:Array.from({length:Math.min(args[0]||20,30)},(_,i)=>({id:101+i,name:'今日推荐 '+(i+1),artists:'推荐歌手 '+i,album:'每日专辑',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==',duration:210}))}}if(channel==='auth:logout')return{ok:true,data:null};if(channel==='music:search-catalog'){report.catalogRequests=(report.catalogRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,args[0].type===100?120:20));return{ok:true,data:args[0].type===1000?{type:1000,playlists:[{id:21,name:'1',cover:'',creator:'Creator',trackCount:3,playCount:9000}]}:{type:100,artists:[{id:31,name:'Artist result',cover:'',albumCount:4,musicCount:12}]}}}if(channel==='music:open-artist'){report.artist=args[0];return{ok:true,data:null}}if(channel==='account:add-playlist-songs'){report.bulkRequests=(report.bulkRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,160));return{ok:true,data:{added:args[0].songIds.filter(id=>id===42),duplicates:args[0].songIds.filter(id=>id===43),failed:args[0].songIds.filter(id=>id!==42&&id!==43).map(songId=>({songId,error:'测试版权限制'}))}}}if(channel==='account:add-playlist-song'){report.cloudWrites=(report.cloudWrites||[]).concat(args[0]);await new Promise(r=>setTimeout(r,180));return args[0].songId===43?{ok:false,error:'测试添加失败'}:{ok:true,data:{added:true}}}if(channel==='music:search')return{ok:true,data:[{id:42,name:'A very long track name repeated '.repeat(12),artists:'Artist',album:'A very long album title '.repeat(12),cover:'',duration:6032},{id:43,name:'Short song',artists:'Artist 2',album:'',cover:'',duration:65},{id:44,name:'No album',artists:'Artist 3',album:'',cover:'',duration:301},{id:45,name:'Album present',artists:'Artist 4',album:'Album 4',cover:'',duration:121}]};if(channel==='music:open-source'){report.external=(report.external||[]).concat(args[0]);return{ok:true,data:null}}if(channel==='music:song-url'){report.playRequests=(report.playRequests||[]).concat(args[0]);return{ok:true,data:{url:null,message:'测试版权受限'}}}if(channel==='music:playlist-theme-cover')return{ok:true,data:''};if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjYjAyMGRmIi8+PC9zdmc+',trackCount:1,isLiked:true},created:[{id:11,name:'Cloud test',trackCount:0,isLiked:false}]}};if(channel==='account:vip'){const kind=report.vipCase||'svip';return{ok:true,data:{uid:1,raw:{},membership:{kind:kind==='expired'||kind==='short'||kind==='downgrade'?'svip':kind,expiresAt:kind==='expired'?Date.now()-1:(kind==='short'||kind==='downgrade')?Date.now()+1200:Date.now()+600000,fallbackVipExpiresAt:kind==='downgrade'?Date.now()+600000:undefined},fetchedAt:Date.now()}}};if(channel==='music:playlist-tracks')return{ok:true,data:Array.from({length:600},(_,i)=>({id:i+1,name:i===0?'Centering preview':'Preview '+i,artists:'Artist '.repeat(8),album:'Album',cover:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==",duration:210}))};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNmY4NTlhIi8+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTAiIGZpbGw9IiMyNTJiMzUiLz48L3N2Zz4=',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/home-explore-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))


;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<250;i++){if(await js(code))return;await delay(40)}throw Error('Timeout: '+code)}
 const assert=(x,message)=>{if(!x)throw Error(message)}
 const nav=label=>js("[...document.querySelectorAll('[aria-label=主导航] button')].find(e=>e.textContent==='"+label+"').click()")
 await wait("!document.querySelector('.prism-splash')&&document.querySelectorAll('.daily-song').length===20")
 assert(report.dailyLimits[0]===20,'one-provider API limit')
 assert(await js("!document.querySelector('.daily-recommendations').textContent.includes('查看全部')&&document.querySelector('.daily-end').textContent==='—— 今天的推荐到底啦 ——'"),'fold-free grid/footer')
 report.grids=[]
 for(const [width,height]of [[900,620],[1280,816],[1920,1080]]){
  win.setSize(width,height);await delay(150)
  const grid=await js("(()=>{const e=document.querySelector('.daily-grid'),cards=[...e.children],cols=getComputedStyle(e).gridTemplateColumns.split(' ').length;return{columns:cols,rows:new Set(cards.map(c=>Math.round(c.getBoundingClientRect().top))).size,count:cards.length,overflow:document.documentElement.scrollWidth>innerWidth}})()")
  assert(grid.columns===5&&grid.rows===4&&grid.count===20&&!grid.overflow,'grid bounds '+JSON.stringify(grid));report.grids.push({width,height,...grid})
 }
 win.setSize(1280,816);await delay(150);fs.writeFileSync('data/home-twenty-recommendations.png',(await win.webContents.capturePage()).toPNG())
 await js("document.querySelector('.daily-song').click()");await wait("!!document.querySelector('.playing-song-entry')");assert(report.playRequests.length===1,'real card playback')
 await nav('发现');await wait("!!document.querySelector('.explore-page')")
 assert(await js("document.querySelector('h1').textContent==='Explore'&&document.querySelectorAll('.explore-card').length===2&&!document.querySelector('.daily-song')"),'Explore isolation')
 await js("document.querySelector('.explore-card').focus();document.querySelector('.explore-card').click()")
 await wait("document.querySelector('.feature-toast')?.textContent==='模块正在内测，敬请期待'")
 const before=await js("getComputedStyle(document.querySelector('.explore-card-light')).transform")
 const point=await js("(()=>{const r=document.querySelector('.explore-card').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()");win.webContents.sendInputEvent({type:'mouseMove',...point});await delay(500)
 report.explore={title:await js("document.querySelector('#explore-title').textContent"),cards:2,hoverMask:await js("getComputedStyle(document.querySelector('.explore-card-rim')).maskComposite"),light:await js("getComputedStyle(document.querySelector('.explore-card-light')).transform")}
 fs.writeFileSync('data/explore-lab.png',(await win.webContents.capturePage()).toPNG())
 // Pause once inside the actual compiled component to reach its store without shipping debug globals.
 const asset=fs.readdirSync('out/renderer/assets').find(f=>f.startsWith('index-')&&f.endsWith('.js')),source=fs.readFileSync(path.join('out/renderer/assets',asset),'utf8'),line=source.slice(0,source.indexOf('const platforms = useConnectionStore')).split(String.fromCharCode(10)).length-1
 win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Debugger.enable')
 const url=require('node:url').pathToFileURL(path.join(root,'out/renderer/assets',asset)).href
 const breakpoint=await win.webContents.debugger.sendCommand('Debugger.setBreakpointByUrl',{url,lineNumber:line})
 let exposed=false
 win.webContents.debugger.on('message',async(_,method,params)=>{if(method!=='Debugger.paused')return;try{if(!exposed){await win.webContents.debugger.sendCommand('Debugger.evaluateOnCallFrame',{callFrameId:params.callFrames[0].callFrameId,expression:'window.testConnections=useConnectionStore'});exposed=true;await win.webContents.debugger.sendCommand('Debugger.removeBreakpoint',{breakpointId:breakpoint.breakpointId})}await win.webContents.debugger.sendCommand('Debugger.resume')}catch(error){finish(error)}})
 await nav('主页');await wait("!!window.testConnections&&document.querySelectorAll('.daily-song').length===20")
 await js("['qq','kugou','spotify','apple'].forEach(p=>testConnections.getState().connectPlatform(p,'mock-account-'+p))")
 await wait("document.querySelectorAll('.daily-song').length===20&&document.querySelectorAll('.daily-song[data-demo]').length===16")
 const mixed=await js("[...document.querySelectorAll('.daily-song')].map(e=>e.dataset.platform)")
 assert(['netease','qq','kugou','spotify','apple'].every(p=>mixed.filter(x=>x===p).length===4),'five-provider quota')
 assert(mixed.every((p,i)=>i===0||p!==mixed[i-1]),'mixed adjacency')
 assert(report.dailyLimits.includes(4),'allocated Netease limit not forwarded')
 const playBefore=report.playRequests.length;await js("document.querySelector('.daily-song[data-demo]').click()");await wait("document.querySelector('.feature-toast')?.textContent.includes('演示内容')");assert(report.playRequests.length===playBefore,'mock track attempted real playback');report.mixed={platforms:mixed,limits:report.dailyLimits,mockPlaybackBlocked:true}
 fs.writeFileSync('data/home-five-platforms.png',(await win.webContents.capturePage()).toPNG())
 // A delayed response from an old login must never repopulate a logged-out home.
 report.dailyDelay=500;await js("document.querySelector('[aria-label=刷新每日推荐]').click();[...testConnections.getState().connectedPlatforms].forEach(p=>testConnections.getState().disconnectPlatform(p))")
 await wait("!!document.querySelector('.home-connect-empty')");await delay(700)
 assert(await js("document.querySelectorAll('.daily-song').length===0&&document.querySelector('.home-connect-empty').textContent.includes('连接你的音乐平台，解锁专属推荐')"),'stale login response')
 report.loggedOutFallback=true
 await js("document.querySelector('.home-connect-empty button').click()")
 await wait("document.querySelectorAll('.darkroom-device').length===5");await delay(500)
 await wait("[...document.querySelectorAll('.vinyl-image')].every(e=>e.naturalWidth>0)")
 win.webContents.sendInputEvent({type:'mouseMove',x:5,y:50});await delay(350)
 const material=()=>js("(()=>{const e=document.querySelector('.vinyl-platform-mark'),s=getComputedStyle(e),letter=e.lastElementChild,ink=getComputedStyle(letter),disc=document.querySelector('.vinyl-image');return{background:s.backgroundImage,shadow:s.boxShadow,border:s.borderTopWidth,color:ink.color,weight:ink.fontWeight,tracking:ink.letterSpacing,labelWidth:e.getBoundingClientRect().width,discWidth:parseFloat(getComputedStyle(disc).width),animation:getComputedStyle(disc).animationName,src:disc.getAttribute('src')}})()")
 const rest=await material();const labelPoint=await js("(()=>{const r=document.querySelector('.vinyl-platform-mark').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()");win.webContents.sendInputEvent({type:'mouseMove',...labelPoint});await delay(400);const hover=await material()
 assert(rest.background.includes('radial-gradient')&&rest.shadow.includes('inset')&&rest.border==='0px','recessed center material')
 assert(rest.weight==='300'&&rest.color.includes('0.5')&&hover.color.includes('0.75'),'engraved label type '+JSON.stringify({rest,hover}))
 report.vinyl={rest,hover};assert(hover.animation==='prism-vinyl-spin'&&rest.labelWidth===hover.labelWidth&&rest.discWidth===hover.discWidth,'outer vinyl geometry/spin')
 report.vinyl={rest,hover};fs.writeFileSync('data/vinyl-recessed-label.png',(await win.webContents.capturePage()).toPNG())
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-contrast',value:'more'}]})
 await delay(80);assert(await js("getComputedStyle(document.querySelector('.vinyl-image')).animationName==='none'"),'vinyl reduced motion')
 await js("document.querySelector('.darkroom-explore').click()");await wait("!!document.querySelector('.home-connect-empty')")
 assert(await js("getComputedStyle(document.querySelector('.prism-glow-halo')).animationName==='none'"),'logo reduced motion')
 await nav('发现');await wait("!!document.querySelector('.explore-page')");assert(await js("getComputedStyle(document.querySelector('.explore-card')).backdropFilter==='none'"),'reduced transparency')
 report.accessibility=true;finish()
})().catch(finish)
