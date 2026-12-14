const {app,BrowserWindow,ipcMain}=require('electron')
const fs=require('node:fs'),path=require('node:path'),root=process.cwd(),report={},requests=[]
app.getAppPath=()=>root;console.log=()=>{}
const handle=ipcMain.handle.bind(ipcMain)
ipcMain.handle=(channel,fn)=>handle(channel,(event,...args)=>{if(channel==='music:song-url')requests.push(args[0]);return fn(event,...args)})
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function finish(e){if(e)report.error=String(e);fs.writeFileSync(path.join(root,'data/flow-inertia-ui.json'),JSON.stringify(report,null,2));app.exit(e?1:0)}
setTimeout(()=>finish('timeout'),55000)
require(path.join(root,'out/main/index.js'))
;(async()=>{
 await app.whenReady();let win
 for(let i=0;i<100;i++){win=BrowserWindow.getAllWindows()[0];if(win&&!win.webContents.isLoading())break;await delay(100)}
 const js=code=>win.webContents.executeJavaScript(code)
 async function wait(expression){for(let i=0;i<150;i++){if(await js(expression))return;await delay(100)}throw new Error(expression)}
 await wait("!!document.querySelector('.sidebar-playlist')")
 await js("document.querySelector('.sidebar-playlist').click()")
 await wait("!!document.querySelector('.track-play-button')")
 await js("document.querySelector('.track-play-button').click()")
 await wait("!!document.querySelector('[aria-label=展开正在播放]')")
 await js("document.querySelector('[aria-label=展开正在播放]').click()")
 await delay(900)
 async function mouseDrag(distance,steps,pause,hold=0){
  const p=await js("(()=>{const r=document.querySelector('.cover-flow-card').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()")
  win.webContents.sendInputEvent({type:'mouseMove',x:p.x,y:p.y})
  win.webContents.sendInputEvent({type:'mouseDown',x:p.x,y:p.y,button:'left',clickCount:1})
  for(let i=1;i<=steps;i++){win.webContents.sendInputEvent({type:'mouseMove',x:Math.round(p.x+distance*i/steps),y:p.y,modifiers:['leftButtonDown']});await delay(pause)}
  if(hold)await delay(hold)
  win.webContents.sendInputEvent({type:'mouseUp',x:Math.round(p.x+distance),y:p.y,button:'left',clickCount:1})
 }
 const logical=()=>js("Number(document.querySelector('.cover-flow-object').dataset.logical)")
 const first=await logical(),before=requests.length
 await mouseDrag(-180,4,5)
 await delay(1500)
 const selected=await logical()
 report.fastFlick={slots:selected-first,requests:requests.length-before}
 if(selected-first<2||requests.length-before!==1)throw new Error('Fast fling did not select multiple slots with one final request')
 report.repeated=[]
 for(let i=0;i<6;i++){
  const start=await logical()
  await mouseDrag(i%2?180:-180,8,15,150)
  await delay(1100)
  const end=await logical()
  report.repeated.push(end-start)
  if(end===start)throw new Error('Repeated drag locked at '+i)
 }
 const interrupted=requests.length
 await mouseDrag(-180,4,5);await delay(80);await mouseDrag(180,4,5);await delay(1500)
 report.interruptedRequests=requests.length-interrupted
 if(report.interruptedRequests>1)throw new Error('Interrupted fling played an intermediate track')
 const cancelPoint=await js("(()=>{document.querySelector('.flow-track').addEventListener('pointerdown',e=>window.cancelPointerId=e.pointerId,{once:true});const r=document.querySelector('.cover-flow-card').getBoundingClientRect();return{x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()")
 win.webContents.sendInputEvent({type:'mouseDown',...cancelPoint,button:'left',clickCount:1})
 win.webContents.sendInputEvent({type:'mouseMove',x:cancelPoint.x-70,y:cancelPoint.y,modifiers:['leftButtonDown']})
 await delay(50)
 await js("document.querySelector('.flow-track').dispatchEvent(new PointerEvent('pointercancel',{bubbles:true,pointerId:window.cancelPointerId}))")
 win.webContents.sendInputEvent({type:'mouseUp',x:cancelPoint.x-70,y:cancelPoint.y,button:'left',clickCount:1})
 await delay(700)
 const again=await logical();await mouseDrag(-180,8,15,150);await delay(1100)
 report.dragAfterCancel=(await logical())!==again
 report.visuals=await js(`({base:getComputedStyle(document.querySelector('.now-playing-surface')).backgroundColor,glowOpacity:getComputedStyle(document.querySelector('.now-playing-surface .album-ambient-glow')).opacity,paletteStatus:document.querySelector('.now-playing-surface .album-ambient-glow').dataset.status,palette:document.querySelector('.now-playing-surface .album-ambient-glow').dataset.color,reflectionRadius:getComputedStyle(document.querySelector('.cover-flow-object .cover-flow-reflection img')).borderRadius})`)
 fs.writeFileSync(path.join(root,'data/flow-inertia-preview.png'),(await win.webContents.capturePage()).toPNG())
 if(!report.dragAfterCancel)throw new Error('Drag after cancel failed')
 finish()
})().catch(finish)
