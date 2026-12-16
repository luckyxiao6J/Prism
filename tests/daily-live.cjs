const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd());const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
console.log=console.error=console.info=console.warn=()=>{}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
const js=code=>win.webContents.executeJavaScript(code)

const output={}
const sleep=n=>new Promise(r=>setTimeout(r,n))
for(let i=0;i<35;i++){
 await sleep(500)
 if(await js("document.querySelectorAll('.daily-song').length===20 && document.querySelectorAll('.wallet-card-slot').length===3"))break
}
await js("document.querySelectorAll('.daily-song img').forEach(img=>img.loading='eager')")
await sleep(3000)
const inspect=()=>js(`(()=>{
 const box=s=>document.querySelector(s)?.getBoundingClientRect()
 const stage=box('.wallet-stage'),plus=box('.wallet-add-provider'),card=box('.wallet-card-slot[data-front=true]')
 return {platforms:[...document.querySelectorAll('.daily-song')].map(el=>el.dataset.platform),images:[...document.querySelectorAll('.daily-song img')].filter(i=>i.naturalWidth).length,issue:document.querySelector('.recommendation-warning')?.innerText,
 visible:[...document.querySelectorAll('.wallet-card-slot .account-info')].map(el=>getComputedStyle(el).visibility),height:stage?.height,plus:plus?.y+14,center:card?.y+card?.height/2,x:card?.x+25}
})()`)
const save=async name=>{output[name]=await inspect();fs.writeFileSync('data/daily-ui.json',JSON.stringify(output));fs.writeFileSync('data/'+name+'.png',(await win.webContents.capturePage()).toPNG())}
await save('daily-home')
const {center,x}=output['daily-home']
const move=(x,y)=>win.webContents.sendInputEvent({type:'mouseMove',x:Math.round(x),y:Math.round(y)})
if(center){move(x,center);await sleep(800);await save('wallet-open');move(x+350,center);await sleep(100);output.closed=await inspect();move(x,center-125);await sleep(250);await save('wallet-closed')}
app.quit()
}))