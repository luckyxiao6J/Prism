const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const root=process.cwd()
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false}})
 const file=path.join(root,'data/ipod-inspect.html')
 fs.writeFileSync(file,`<video muted preload="auto" src="file:///D:/xwechat_files/wxid_oj9hdmv0rkz322_aa94/msg/video/2026-12/${process.env.IPOD_VIDEO||'2568c578a904439bb97132176e46645a.mp4'}"></video>`)
 await win.loadFile(file)
 const result=await win.webContents.executeJavaScript(`(async()=>{
  const v=document.querySelector('video');if(v.readyState<2)await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=j});v.pause();
  const c=document.createElement('canvas');c.width=1280;c.height=880;const ctx=c.getContext('2d');ctx.fillStyle='#111';ctx.fillRect(0,0,c.width,c.height);
  const times=[];for(let i=0;i<16;i++){
    const t=${process.env.IPOD_START ? Number(process.env.IPOD_START) : 'null'}===null?(i+.1)*v.duration/16:${Number(process.env.IPOD_START)||0}+i/30;
    times.push(t);await new Promise(r=>{v.onseeked=r;v.currentTime=Math.min(t,v.duration-.01)});
    const x=i%4*320,y=Math.floor(i/4)*220;ctx.drawImage(v,25,410,670,450,x,y,320,195);ctx.fillStyle='white';ctx.font='14px monospace';ctx.fillText(t.toFixed(3)+'s',x+8,y+213);
  }return {duration:v.duration,width:v.videoWidth,height:v.videoHeight,times,image:c.toDataURL('image/png')};
 })()`)
 const {image,...info}=result
 fs.writeFileSync(path.join(root,process.env.IPOD_START?'data/ipod-detail.png':'data/ipod-contact.png'),Buffer.from(image.split(',')[1],'base64'))
 fs.writeFileSync(path.join(root,'data/ipod-video-info.json'),JSON.stringify(info))
 app.exit()
}).catch(e=>{fs.writeFileSync(path.join(root,'data/ipod-video-error.txt'),String(e));app.exit(1)})
setTimeout(()=>app.exit(1),40000)
