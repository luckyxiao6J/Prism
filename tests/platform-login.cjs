const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd());const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
console.log=console.error=console.info=console.warn=()=>{}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
const js=code=>win.webContents.executeJavaScript(code)
const waitFor=async selector=>{for(let n=0;n<60;n++){if(await js('!!document.querySelector('+JSON.stringify(selector)+')'))return;await new Promise(r=>setTimeout(r,250))}}
await waitFor('.wallet-add-provider,.sidebar-connect-account')
await new Promise(r=>setTimeout(r,3500))

await js("document.querySelector('.wallet-add-provider,.sidebar-connect-account')?.click()")
await new Promise(r=>setTimeout(r,950))
await js("document.querySelector('[aria-label=\"连接QQ 音乐\"]')?.click()")
await waitFor('.qr-live-frame img,.qr-error');await new Promise(r=>setTimeout(r,800))
fs.writeFileSync('data/scan-ready.json',JSON.stringify(await js("({error:document.querySelector('.qr-error')?.textContent,scanner:document.querySelector('.qr-live-frame img')?.alt,qr:document.querySelector('.qr-live-frame img')?.naturalWidth,avatar:document.querySelector('.account-avatar')?.naturalWidth})")))
}))
