const {app}=require('electron'),path=require('path'),fs=require('fs'),assert=require('assert/strict')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd())
const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
const result={checks:[],logs:[]},sleep=n=>new Promise(r=>setTimeout(r,n))
const persist=()=>fs.writeFileSync('data/discovery-ui.json',JSON.stringify(result,null,2))
console.log=console.warn=console.error=(...args)=>{if(String(args[0]).startsWith('[Discovery]')){result.logs.push(args);persist()}}
require('../out/main/index.js')
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
 const js=code=>win.webContents.executeJavaScript(code)
 const check=(value,name)=>{assert(value,name);result.checks.push(name);persist()}
 const wait=async code=>{for(let i=0;i<160;i++){if(await js(code))return;await sleep(250)}throw Error('timeout '+code)}
 try{
  await wait("[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='发现')")
  await js("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='发现').click();void 0")
  await wait("document.querySelectorAll('.discovery-platform').length===3")
  result.catalogue=await js("window.musicAuth.getDiscovery().then(r=>r.ok?{platforms:r.data.platforms.map(p=>({platform:p.platform,charts:p.charts.length,hot:p.hot.length,fresh:p.fresh.length,chartId:p.charts.find(c=>/热歌|TOP500/.test(c.title))?.id})),fetchedAt:r.data.fetchedAt}:r)")
  check(result.catalogue.platforms?.length===3,'all three live catalogues returned through trusted IPC')
  check(result.catalogue.platforms.every(p=>p.hot>0&&p.fresh>0),'three platforms supply real hot tracks and new songs')
  check(await js("document.querySelector('#library-page-title').textContent==='发现'&&document.querySelectorAll('.discovery-hero').length===2"),'discovery title and two multi-platform heroes rendered')
  result.hot=await js("[...document.querySelector('[aria-label=综合热榜歌曲]').querySelectorAll('.discovery-source')].map(e=>e.textContent)")
  check(new Set(result.hot).size===3&&result.hot.length===18,'integrated hot grid includes all three platforms within 18 tracks')
  await sleep(1000)
  fs.writeFileSync('data/discovery-top.png',(await win.webContents.capturePage()).toPNG())
  for(let i=0;i<3;i++){
   await js(`document.querySelectorAll('.discovery-platform')[${i}].click();void 0`)
   await wait("document.querySelectorAll('#discovery-chart-panel .discovery-song').length>0")
   const first=await js("({count:document.querySelectorAll('#discovery-chart-panel .discovery-song').length,first:document.querySelector('#discovery-chart-panel .discovery-song').getAttribute('aria-label'),next:!document.querySelector('.discovery-pagination button:last-child').disabled})")
   check(first.count>0&&first.count<=24,'platform '+i+' chart renders bounded native tracks')
   if(first.next){await js("document.querySelector('.discovery-pagination button:last-child').click();void 0");await wait("document.querySelector('.discovery-pagination')?.textContent.includes('第 2 页')");check(await js("document.querySelector('#discovery-chart-panel .discovery-song').getAttribute('aria-label')!=="+JSON.stringify(first.first)),'platform '+i+' pagination fetches different tracks')}
  }
  await js("document.querySelector('.discovery-taste').scrollIntoView();void 0");await sleep(700)
  check(await js("document.querySelectorAll('.discovery-fresh .discovery-section').length===3"),'lazy new-song sections render on scrolling')
  check(await js("document.querySelector('.discovery-taste').textContent.includes('再听几首歌')||document.querySelectorAll('.discovery-taste-tags span').length>=3"),'taste profile uses local evidence or honest insufficient-data state')
  fs.writeFileSync('data/discovery-lower.png',(await win.webContents.capturePage()).toPNG())
  win.setSize(900,620);await sleep(400)
  await js("document.querySelector('.library-main').scrollTo(0,0);void 0");await sleep(400)
  check(await js("(()=>{const e=document.querySelector('.library-main');return e.scrollWidth<=e.clientWidth+1})()"),'minimum window has no horizontal page overflow')
  fs.writeFileSync('data/discovery-small.png',(await win.webContents.capturePage()).toPNG())
  win.webContents.debugger.attach('1.3');await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'},{name:'prefers-contrast',value:'more'}]})
  check(await js("getComputedStyle(document.querySelector('.discovery-platform')).backgroundColor==='rgb(27, 27, 32)'"),'reduced transparency provides solid readable surfaces')
  await js("document.querySelector('.discovery-refresh').focus();void 0")
  check(await js("document.activeElement.getAttribute('aria-label')==='刷新发现'"),'keyboard focus reaches labelled discovery action')
  result.passed=true;persist();app.exit()
 }catch(e){result.error=e.stack;persist();app.exit(1)}
}))
setTimeout(()=>{result.error='overall timeout';persist();app.exit(1)},150000)
