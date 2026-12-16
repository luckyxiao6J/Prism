const {app}=require('electron'),path=require('path'),fs=require('fs'),assert=require('assert/strict')
app.requestSingleInstanceLock=()=>true;app.setAppPath(process.cwd())
const setPath=app.setPath.bind(app);app.setPath=(k,v)=>setPath(k,k==='userData'?path.resolve('data/electron'):v)
console.log=console.error=console.info=console.warn=()=>{}
require('../out/main/index.js')
const result={checks:[]},sleep=n=>new Promise(r=>setTimeout(r,n))
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
 const js=code=>win.webContents.executeJavaScript(code)
 const move=(x,y)=>win.webContents.sendInputEvent({type:'mouseMove',x:Math.round(x),y:Math.round(y)})
 const persist=()=>fs.writeFileSync('data/wallet-flow-ui.json',JSON.stringify(result,null,2))
 const inspect=()=>js(`(()=>{
  const box=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}}
  const root=document.querySelector('.account-wallet'),stage=root.querySelector('.wallet-stage')
  return {expanded:root.dataset.expanded,root:box(root),stage:box(stage),scrollHeight:stage.scrollHeight,scrollTop:stage.scrollTop,
   plus:box(root.querySelector('.wallet-add-provider')),edges:root.querySelector('.wallet-stack-edges').children.length,
   peek:root.querySelectorAll('.wallet-card-peek').length,letters:root.querySelectorAll('.wallet-platform-badge').length,
   cards:[...root.querySelectorAll('.wallet-card-slot')].map(e=>({platform:e.dataset.platform,front:e.dataset.front,
    slot:box(e),body:box(e.querySelector('.wallet-card-body')),position:getComputedStyle(e).position,
    visible:e.querySelector('.account-info').checkVisibility({visibilityProperty:true,opacityProperty:true}),info:box(e.querySelector('.account-info')),
    avatar:box(e.querySelector('.account-avatar,.wallet-avatar-fallback')),
    name:e.querySelector('.account-info p').textContent,highlighted:e.dataset.highlighted,readable:(()=>{const r=e.querySelector('.account-info').getBoundingClientRect();return [r.y+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.x+4,y)))})()}))}
 })()`)
 const check=(condition,label)=>{assert(condition,label);result.checks.push(label);persist()}
 const capture=async name=>{
  const r=await js("(()=>{const r=document.querySelector('.account-wallet').getBoundingClientRect();return{x:Math.max(0,Math.floor(r.x-4)),y:Math.max(0,Math.floor(r.y-4)),width:Math.ceil(r.width+8),height:Math.ceil(r.height+8)}})()")
  fs.writeFileSync('data/'+name+'.png',(await win.webContents.capturePage(r)).toPNG())
 }
 try{
  for(let i=0;i<80;i++){if(await js("document.querySelectorAll('.wallet-card-slot').length===3"))break;await sleep(250)}
  move(500,150);await sleep(500);result.closed=await inspect()
  check(result.closed.cards.length===3,'three authenticated account cards loaded')
  check(await js("(()=>{const root=document.querySelector('.account-wallet'),css=getComputedStyle(root);return css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.backgroundImage==='none'&&css.boxShadow==='none'})()"),'wallet wrapper has no extra glass frame')
  check(await js("[...document.querySelectorAll('.wallet-card-surface')].every(e=>getComputedStyle(e).backdropFilter.includes('blur'))"),'each account card owns its glass material')
  result.overflow=await js("[...document.querySelectorAll('.sidebar,.sidebar-slot,.sidebar-library-scroll')].map(e=>({class:e.className,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,overflowX:getComputedStyle(e).overflowX,children:[...e.children].map(c=>({class:c.className,width:c.getBoundingClientRect().width,scroll:c.scrollWidth}))}))");persist()
  check(result.overflow.every(e=>e.scrollWidth<=e.clientWidth),'sidebar has no horizontal overflow')
  check(result.closed.cards.filter(c=>c.visible).length===1,'collapsed state shows only the complete main account')
  check(result.closed.edges===2&&result.closed.peek===0&&result.closed.letters===0,'edges contain no cropped identity or platform letters')
  check(result.closed.cards.every(c=>Math.abs(c.slot.height-68)<.1),'all account cards use the same 68px height')
  await capture('wallet-flow-closed')
  let front=result.closed.cards.find(c=>c.front==='true').slot;move(front.x+35,front.y+34);await sleep(700);result.open=await inspect()
  check(result.open.expanded==='true'&&result.open.cards.every(c=>c.visible),'hover reveals every complete account')
  const noOverlap=cards=>cards.every(c=>c.readable)
  check(noOverlap(result.open.cards)&&result.open.cards.every(c=>c.position==='relative'),'stacked identity headers remain readable')
  check(Math.abs(result.open.plus.y+14-result.open.root.y-result.open.root.height/2)<1,'ghost add button aligns vertically with the account list')
  for(const c of result.open.cards){move(c.slot.x+40,c.slot.y+34);await sleep(600);const state=await inspect();check(noOverlap(state.cards),'single-card highlight does not cover adjacent account '+c.platform)}
  await capture('wallet-flow-hover')
  move(result.open.plus.x+14,result.open.plus.y+14);await sleep(500)
  await capture('wallet-flow-open')
  const chosen=result.open.cards[0].platform
  await js("document.querySelector('[data-wallet-select="+chosen+"]').click();void 0")
  await sleep(500);result.selected=await inspect()
  check(result.selected.expanded==='false'&&result.selected.cards.find(c=>c.front==='true').platform===chosen,'selecting an account makes it the main card and collapses the list')
  move(500,150);await sleep(300)
  win.setSize(900,620);await sleep(500);let small=await inspect();front=small.cards.find(c=>c.front==='true').slot
  move(500,100);await sleep(300);small=await inspect();move(small.root.x+30,small.root.bottom-25);await sleep(700);result.small=await inspect()
  check(result.small.cards.every(c=>c.slot.height===68)&&noOverlap(result.small.cards),'minimum window preserves full main card and readable stacked headers')
  check(result.small.root.y>=0&&result.small.root.bottom<=620,'minimum window keeps the wallet within the sidebar')
  await capture('wallet-flow-small')
  move(500,100);await sleep(400)
  win.webContents.focus()
  await js("document.querySelector('.wallet-card-select[aria-pressed=true]').focus();void 0")
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Down'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Down'})
  await sleep(400);result.keyboard=await js("({expanded:document.querySelector('.account-wallet').dataset.expanded,focused:document.activeElement.dataset.walletSelect,order:[...document.querySelectorAll('.wallet-card-select')].map(e=>e.dataset.walletSelect)})")
  check(result.keyboard.expanded==='true'&&result.keyboard.focused===result.keyboard.order[0],'ArrowDown opens the list and moves down in visual order')
  win.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});win.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});await sleep(350)
  check((await inspect()).expanded==='false','Escape returns to the complete main card')
  win.webContents.debugger.attach('1.3')
  await win.webContents.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'},{name:'prefers-reduced-transparency',value:'reduce'}]})
  move(500,100);await sleep(150);front=(await inspect()).cards.find(c=>c.front==='true').slot;move(front.x+30,front.y+30);await sleep(100)
  result.reduced=await inspect();check(result.reduced.expanded==='true'&&noOverlap(result.reduced.cards),'reduced motion preserves readable compact stacked headers')
  result.passed=true;persist();app.exit()
 }catch(e){result.error=e.stack;persist();app.exit(1)}
}))
setTimeout(()=>{result.error='timeout';fs.writeFileSync('data/wallet-flow-ui.json',JSON.stringify(result,null,2));app.exit(1)},90000)
