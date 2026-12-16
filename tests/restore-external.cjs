const {app,safeStorage,net,nativeImage}=require('electron')
const path=require('path'),fs=require('fs')
app.setPath('userData',path.resolve('data/electron'))

const {PlatformCredentialVault,ExternalAccounts}=require('../data/restore-bundle.cjs')
console.log=console.debug=console.warn=console.error=()=>{}
app.whenReady().then(async()=>{
 const vault=new PlatformCredentialVault(path.resolve('data'),safeStorage)
 const accounts=new ExternalAccounts(process.cwd(),vault)
 const out={}
 const request=accounts.qq.bind(accounts)
 accounts.qq=async(...args)=>{
  const r=await request(...args),info=r.data?.profile?.info
  if(info)out.logo=[typeof info.logo,URL.canParse(info.logo)?new URL(info.logo).hostname:'',Object.keys(info.logos||{}).slice(0,3)]
  return r
 }
 for(const p of ['qq','kugou']){
  try{
   const profile=await accounts.restore(p)
   out[p]={verified:!!profile?.nickname,avatar:!!profile?.avatarUrl}
   if(profile?.avatarUrl){
    const res=await net.fetch(profile.avatarUrl,{credentials:'omit',signal:AbortSignal.timeout(8000)})
    out[p].width=nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer())).getSize().width
   }
  }catch(e){out[p]??={verified:false,name:e.constructor.name,code:e.code}}
 }
 fs.writeFileSync('data/restore-check.json',JSON.stringify(out))
 app.quit()
})