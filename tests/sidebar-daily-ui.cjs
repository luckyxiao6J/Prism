const {app,BrowserWindow,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path')
const root=process.cwd(),report={requests:[],responses:[]},originalLog=console.log
const nativeSetPath=app.setPath.bind(app);app.setPath=(name,value)=>nativeSetPath(name,name==='userData'?path.join(root,'data','electron-brand-polish-test'):value);app.getAppPath=()=>root
console.log=(...args)=>{if(args[0]==='[Netease] /scrobble response'){report.responses.push(JSON.parse(args[1]));originalLog(...args)}}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,async(event,...args)=>{if(channel==='music:daily-recommendations'){report.dailyRequests=(report.dailyRequests||0)+1;await new Promise(r=>setTimeout(r,160));if(report.dailyCase==='error')return{ok:false,error:'测试网络故障'};return{ok:true,data:report.dailyCase==='empty'?[]:Array.from({length:Math.min(args[0]||20,30)},(_,i)=>({id:101+i,name:'今日推荐 '+(i+1),artists:'推荐歌手 '+i,album:'每日专辑',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==',duration:210}))}}if(channel==='auth:logout')return{ok:true,data:null};if(channel==='music:search-catalog'){report.catalogRequests=(report.catalogRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,args[0].type===100?120:20));return{ok:true,data:args[0].type===1000?{type:1000,playlists:[{id:21,name:'1',cover:'',creator:'Creator',trackCount:3,playCount:9000}]}:{type:100,artists:[{id:31,name:'Artist result',cover:'',albumCount:4,musicCount:12}]}}}if(channel==='music:open-artist'){report.artist=args[0];return{ok:true,data:null}}if(channel==='account:add-playlist-songs'){report.bulkRequests=(report.bulkRequests||[]).concat(args[0]);await new Promise(r=>setTimeout(r,160));return{ok:true,data:{added:args[0].songIds.filter(id=>id===42),duplicates:args[0].songIds.filter(id=>id===43),failed:args[0].songIds.filter(id=>id!==42&&id!==43).map(songId=>({songId,error:'测试版权限制'}))}}}if(channel==='account:add-playlist-song'){report.cloudWrites=(report.cloudWrites||[]).concat(args[0]);await new Promise(r=>setTimeout(r,180));return args[0].songId===43?{ok:false,error:'测试添加失败'}:{ok:true,data:{added:true}}}if(channel==='music:search')return{ok:true,data:[{id:42,name:'A very long track name repeated '.repeat(12),artists:'Artist',album:'A very long album title '.repeat(12),cover:'',duration:6032},{id:43,name:'Short song',artists:'Artist 2',album:'',cover:'',duration:65},{id:44,name:'No album',artists:'Artist 3',album:'',cover:'',duration:301},{id:45,name:'Album present',artists:'Artist 4',album:'Album 4',cover:'',duration:121}]};if(channel==='music:open-source'){report.external=(report.external||[]).concat(args[0]);return{ok:true,data:null}}if(channel==='music:song-url'){report.playRequests=(report.playRequests||[]).concat(args[0]);return{ok:true,data:{url:null,message:'测试版权受限'}}}if(channel==='music:playlist-theme-cover')return{ok:true,data:''};if(channel==='auth:restore')return {ok:true,data:{userId:1,nickname:'Preview test',avatarUrl:''}};if(channel==='account:playlists')return {ok:true,data:{uid:1,liked:{id:1,name:'Preview test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2NCIgaGVpZ2h0PSI2NCI+PHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjYjAyMGRmIi8+PC9zdmc+',trackCount:1,isLiked:true},created:[{id:11,name:'Cloud test',trackCount:0,isLiked:false}]}};if(channel==='account:vip'){const kind=report.vipCase||'svip';return{ok:true,data:{uid:1,raw:{},membership:{kind:kind==='expired'||kind==='short'||kind==='downgrade'?'svip':kind,expiresAt:kind==='expired'?Date.now()-1:(kind==='short'||kind==='downgrade')?Date.now()+1200:Date.now()+600000,fallbackVipExpiresAt:kind==='downgrade'?Date.now()+600000:undefined},fetchedAt:Date.now()}}};if(channel==='music:playlist-tracks')return{ok:true,data:Array.from({length:600},(_,i)=>({id:i+1,name:i===0?'Centering preview':'Preview '+i,artists:'Artist '.repeat(8),album:'Album',cover:"data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI5NiIgaGVpZ2h0PSI5NiI+PHJlY3Qgd2lkdGg9IjQ4IiBoZWlnaHQ9Ijk2IiBmaWxsPSIjZWYzNTU2Ii8+PHJlY3QgeD0iNDgiIHdpZHRoPSI0OCIgaGVpZ2h0PSI5NiIgZmlsbD0iIzI4NWFlZSIvPjwvc3ZnPg==",duration:210}))};if(channel==='music:playlist-tracks')return {ok:true,data:[{id:1,name:'Preview test',artists:'Test',album:'Test',cover:'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBmaWxsPSIjNmY4NTlhIi8+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMTAiIGZpbGw9IiMyNTJiMzUiLz48L3N2Zz4=',duration:120}]};if(channel==='music:scrobble'){report.requests.push(args[0]);report.result={ok:true,data:{code:200}};return report.result}if(channel==='music:lyrics')return {ok:true,data:{lrc:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']Original line '+i).join('\n'),tlyric:Array.from({length:12},(_,i)=>'[00:'+String(i*5).padStart(2,'0')+']翻译歌词 '+i).join('\n'),instrumental:false}};if(channel==='music:song-url')return {ok:true,data:{url:'https://example.com/test.mp3',message:''}};const reply=await fn(event,...args);if(channel==='music:scrobble')report.result=reply;return reply})
const delay=ms=>new Promise(r=>setTimeout(r,ms));let finished=false
function finish(error){if(finished)return;finished=true;if(error)report.error=String(error);fs.writeFileSync(path.join(root,'data/sidebar-daily-ui.json'),JSON.stringify(report,null,2));app.exit(error?1:0)}
setTimeout(()=>finish('timeout'),100000)
app.on('browser-window-created',(_,win)=>win.webContents.setBackgroundThrottling(false));require(path.join(root,'out/main/index.js'))

;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code,true)
 async function wait(code){for(let i=0;i<200;i++){if(await js(code))return;await delay(50)}throw Error('Timeout: '+code)}
 const assert=(x,message)=>{if(!x)throw Error(message)}
 await wait("!document.querySelector('.prism-splash') && document.querySelectorAll('.daily-song').length===20")
 assert(await js("document.querySelector('h1').textContent==='为你而来'"),'main title')
 const names=await js("[...document.querySelectorAll('.daily-song .showcase-card-title')].map(e=>e.textContent)")
 const lastName=names.at(-1),firstName=names[0],id=name=>100+Number(name.split(' ').at(-1))
 await js("document.querySelectorAll('.daily-song')[19].click()")
 await wait("document.querySelector('.library-content .playing-song-copy p')?.textContent==="+JSON.stringify(lastName))
 assert(report.playRequests.at(-1)===id(lastName),'selected recommendation did not enter player')
 await js("document.querySelector('.library-content [aria-label=下一首]').click()")
 await wait("document.querySelector('.library-content .playing-song-copy p')?.textContent==="+JSON.stringify(firstName))
 assert(report.playRequests.at(-1)===id(firstName),'full recommendation queue must wrap')
 report.layouts=[]
 for(const [width,height] of [[900,620],[1280,816],[1920,1080]]){
  win.setSize(width,height);await delay(200)
  const measure=()=>js("(()=>{const host=document.querySelector('.library-content').getBoundingClientRect(),bar=document.querySelector('.library-content [data-prism-player-bar]').getBoundingClientRect();return{host:host.x,hostWidth:host.width,left:bar.x,width:bar.width,gap:bar.x-host.x,rightGap:host.right-bar.right,slot:document.querySelector('.sidebar-slot').getBoundingClientRect().width,overflow:document.documentElement.scrollWidth>innerWidth}})()")
  const expanded=await measure()
  await js("document.querySelector('[aria-label=收起侧边栏]').focus();document.querySelector('[aria-label=收起侧边栏]').click()")
  await delay(180);assert(await js("document.activeElement?.getAttribute('aria-label')==='展开侧边栏'"),'collapse focus transfer');const middle=await measure();await delay(700);const collapsed=await measure()
  assert(collapsed.slot<.5&&Math.abs(collapsed.gap-24)<1&&Math.abs(collapsed.rightGap-24)<1,'collapsed alignment '+JSON.stringify(collapsed))
  assert(collapsed.width>expanded.width+200,'bar did not grow')
  assert(middle.width>expanded.width&&middle.width<collapsed.width+3,'missing sidebar transition')
  assert(await js("document.querySelector('#library-sidebar').inert"),'hidden sidebar remains keyboard accessible')
  await js("document.querySelector('[aria-label=展开侧边栏]').focus();document.querySelector('[aria-label=展开侧边栏]').click()")
  await delay(900);assert(await js("document.activeElement?.getAttribute('aria-label')==='收起侧边栏'"),'expand focus transfer');const reopened=await measure()
  assert(Math.abs(reopened.left-expanded.left)<1&&!reopened.overflow,'expanded alignment')
  report.layouts.push({width,height,expanded,middle,collapsed,reopened})
 }
 win.setSize(1280,816);await delay(200)
 await js("document.querySelector('[aria-label=收起侧边栏]').click()");await delay(900)
 fs.writeFileSync('data/sidebar-daily-collapsed.png',(await win.webContents.capturePage()).toPNG())
 await js("document.querySelector('.library-content [aria-label=展开正在播放]').click()")
 await wait("!!document.querySelector('.now-playing-dialog')");await delay(1300)
 await js("document.querySelector('.now-playing-dialog [aria-label=收起播放页]').click()")
 await wait("!document.querySelector('.now-playing-dialog')")
 report.collapsedPlayerRoundTrip=true
 await js("document.querySelector('[aria-label=展开侧边栏]').click()");await delay(900)
 const nav=label=>js("[...document.querySelectorAll('[aria-label=主导航] button')].find(e=>e.textContent==='"+label+"').click()")
 report.dailyCase='error';await nav('我的歌单');await nav('主页');await wait("document.querySelector('.daily-recommendations [role=alert]')?.textContent.includes('测试网络故障')")
 report.dailyCase='empty';await js("document.querySelector('.daily-recommendations [role=alert] button').click()");await wait("document.querySelector('.daily-recommendations')?.textContent.includes('今天暂时没有推荐歌曲')")
 report.dailyCase='success';await js("document.querySelector('.daily-recommendations .showcase-empty button').click()");await wait("document.querySelectorAll('.daily-song').length===20")
 await win.webContents.debugger.attach('1.3')
 await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-contrast',value:'more'}]})
 await delay(100)
 await js("document.querySelector('[aria-label=收起侧边栏]').click()")
 await delay(60)
 report.reducedMotionWidth=await js("document.querySelector('.sidebar-slot').getBoundingClientRect().width")
 assert(report.reducedMotionWidth===0,'reduced motion must skip sidebar spring')
 await js("document.querySelector('[aria-label=展开侧边栏]').click()")
 await delay(60)
 assert(await js("document.querySelector('.sidebar-slot').getBoundingClientRect().width===280"),'reduced motion expand')
 await js("document.querySelector('.account-panel button').click()")
 await wait("!document.querySelector('.account-panel')")
 report.guestHasNoOldRecommendations=await js("document.querySelectorAll('.daily-song').length===0")
 assert(report.guestHasNoOldRecommendations,'recommendations leaked after logout')
 
 report.errorRetryEmpty=true
 finish()
})().catch(finish)
