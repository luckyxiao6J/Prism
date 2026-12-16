const {app,safeStorage,nativeImage}=require('electron'),path=require('path'),fs=require('fs')
app.setPath('userData',path.resolve('data/electron'))
const write=console.log
console.log=console.warn=console.error=()=>{}
app.whenReady().then(async()=>{
const {PlatformCredentialVault,loadNeteaseAvatar}=require('./avatar-check-bundle.cjs')
for(const root of ['data','D:/DevTools/glass-music-data/Prism']){
const result={root}
try{
const cookie=await new PlatformCredentialVault(path.resolve(root),safeStorage).forPlatform('netease').read()
const {body}=await require('NeteaseCloudMusicApi').login_status({cookie,timestamp:Date.now(),timeout:10000})
const profile=(body.data??body).profile
result.profile=!!profile;result.url=!!profile?.avatarUrl
const value=await loadNeteaseAvatar(profile?.avatarUrl,async(u,o)=>{let r=await require('axios').get(u,o);result.mime=r.headers['content-type'];return r})
result.inline=value.startsWith('data:');result.size=nativeImage.createFromDataURL(value).getSize()
}catch(e){result.error=e.name}
write(JSON.stringify(result))
}app.quit()
})
