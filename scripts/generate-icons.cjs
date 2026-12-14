// Run with: electron scripts/generate-icons.cjs
// The shared SVG is the source of truth for renderer, Windows and installer icons.
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
app.setPath('userData',path.join(root,'data/icon-generator'))
app.whenReady().then(async()=>{
 const mark=fs.readFileSync(path.join(root,'src/renderer/src/assets/prism.svg'),'utf8')
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect x="1" y="1" width="510" height="510" rx="120" fill="#1e2329" stroke="#343e49"/>'+mark.replace('<svg ','<svg x="51" y="51" width="410" height="410" ')+'</svg>'
 const win=new BrowserWindow({width:512,height:512,useContentSize:true,show:false,frame:false,transparent:true,backgroundColor:'#00000000',webPreferences:{offscreen:true,backgroundThrottling:false}})
 await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<style>html,body{margin:0;width:512px;height:512px;overflow:hidden;background:transparent}svg{display:block}</style>'+svg))
 await win.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
 const image=await win.webContents.capturePage({x:0,y:0,width:512,height:512})
 const png=image.resize({width:512,height:512,quality:'best'}).toPNG()
 fs.writeFileSync(path.join(root,'src/renderer/public/prism-icon.png'),png)
 const sizes=[16,24,32,48,64,128,256],frames=sizes.map(size=>image.resize({width:size,height:size,quality:'best'}).toPNG())
 const header=Buffer.alloc(6+16*sizes.length);header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
 let offset=header.length
 sizes.forEach((size,i)=>{const pos=6+i*16;header[pos]=size===256?0:size;header[pos+1]=header[pos];header.writeUInt16LE(1,pos+4);header.writeUInt16LE(32,pos+6);header.writeUInt32LE(frames[i].length,pos+8);header.writeUInt32LE(offset,pos+12);offset+=frames[i].length})
 const ico=Buffer.concat([header,...frames])
 for(const file of ['build/icon.ico','build/desktop-tools/icon.ico'])fs.writeFileSync(path.join(root,file),ico)
 console.log(JSON.stringify({png:512,icoSizes:sizes,source:'src/renderer/src/assets/prism.svg'}));win.destroy();app.exit(0)
}).catch(error=>{console.error(error);app.exit(1)})
