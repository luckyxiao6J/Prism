const {app,BrowserWindow}=require('electron'),path=require('path'),fs=require('fs')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd());const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
const output={}
console.log=console.error=console.info=console.warn=()=>{}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
const js=code=>win.webContents.executeJavaScript(code)
await new Promise(r=>setTimeout(r,4500))
output.restore=await js("window.musicAuth.restore().then(x=>[x.ok,x.error,!!x.data,x.data?.avatarUrl?.length])");output.avatar=await js("document.querySelector('.account-avatar')?.naturalWidth||0")
for(const p of ['qq','kugou']){
try{const state=await js("(async()=>{const r=await window.musicAuth.externalQr('"+p+"');if(!r.ok)return r.error;const c=await window.musicAuth.checkExternal(r.data.sessionId);await window.musicAuth.cancelQr(r.data.sessionId);return [r.data.image.length,c.data?.code]})()")
output[p]=state}catch{output[p]='failed'}
}
fs.writeFileSync('data/provider-check.json',JSON.stringify(output));app.quit()
}))

