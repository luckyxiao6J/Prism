const fs=require('node:fs');
let s=fs.readFileSync('tests/am-reference-recording.cjs','utf8');
s=s.slice(0,s.indexOf(' await toggle();await wait('));
s=s.replaceAll('am-reference-recording','player-motion-probe');
s=s.replace("const root=process.cwd(),report=", "const phase=process.env.PRISM_MOTION_PHASE||'after';const root=process.cwd(),report=");
s=s.replace("'data/player-motion-probe.json'","'data/player-motion-'+phase+'.json'");
s+=String.raw`
 report.phase=phase;report.gpu=app.getGPUFeatureStatus();report.samples=[];report.transitions=[];
 const mouse=(x,y,dragging=false)=>win.webContents.sendInputEvent({type:'mouseMove',x:Math.round(x),y:Math.round(y),...(dragging?{button:'left',modifiers:['leftButtonDown']}:{})});
 const coverBox=()=>js("(()=>{const r=document.querySelector('.cover-flow-object .cover-hit-target').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()");
 async function sample(label,moving){
  const events=[];let done;const complete=new Promise(r=>done=r);const listener=(_,m,p)=>{if(m==='Tracing.dataCollected')events.push(...p.value);if(m==='Tracing.tracingComplete')done()};win.webContents.debugger.on('message',listener);
  await win.webContents.debugger.sendCommand('Tracing.start',{categories:'devtools.timeline',options:'record-until-full'});
  await win.webContents.debugger.sendCommand('Profiler.enable');await win.webContents.debugger.sendCommand('Profiler.start');
  await js('window.motionFrames=[];window.motionSampling=true;window.motionPrevious=0;requestAnimationFrame(function tick(t){if(motionPrevious)motionFrames.push(t-motionPrevious);motionPrevious=t;if(motionSampling)requestAnimationFrame(tick)})');
  for(let i=0;i<120;i++){await moving?.(i);await delay(12)}
  const frames=await js('motionSampling=false;motionFrames'),profile=(await win.webContents.debugger.sendCommand('Profiler.stop')).profile;
  await win.webContents.debugger.sendCommand('Tracing.end');await complete;win.webContents.debugger.removeListener('message',listener);
  fs.writeFileSync('data/player-motion-'+phase+'-'+label+'-profile.json',JSON.stringify(profile));
  const a=frames.toSorted((a,b)=>a-b),stats=name=>{const v=events.filter(e=>e.name===name&&e.ph==='X');return{count:v.length,ms:v.reduce((n,e)=>n+(e.dur||0)/1000,0),max:Math.max(0,...v.map(e=>(e.dur||0)/1000))}};
  report.samples.push({label,frames:a.length,median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1),over34:a.filter(v=>v>34).length,layout:stats('Layout'),paint:stats('Paint'),style:stats('UpdateLayoutTree'),event:stats('EventDispatch')});
 }
 await sample('cf-idle');let b=await coverBox();await sample('cf-hover',i=>mouse(b.x+b.w*(.5+.42*Math.sin(i*.11)),b.y+b.h*(.5+.4*Math.cos(i*.09))));
 win.webContents.sendInputEvent({type:'mouseDown',x:Math.round(b.x+b.w/2),y:Math.round(b.y+b.h/2),button:'left',clickCount:1});
 await sample('cf-drag',i=>mouse(b.x+b.w*(.5+.25*Math.sin(i/119*Math.PI*2)),b.y+b.h/2,true));await delay(150);win.webContents.sendInputEvent({type:'mouseUp',x:Math.round(b.x+b.w/2),y:Math.round(b.y+b.h/2),button:'left',clickCount:1});await delay(700);
 async function transition(){return js("new Promise(resolve=>{const frames=[],read=t=>{const c=document.querySelector('.now-playing-controls'),p=c.querySelector('.playing-progress input'),b=c.getBoundingClientRect(),r=p.getBoundingClientRect();frames.push({t,sampled:performance.now(),x:r.x,y:r.y,w:r.width,barX:b.x,barY:b.y,barW:b.width,value:p.value});};read(0);document.querySelector('.now-playing-header button[aria-pressed]').click();const start=performance.now();requestAnimationFrame(function tick(t){read(t-start);if(t-start<900)requestAnimationFrame(tick);else resolve(frames)})})")}
 report.transitions.push(await transition());await wait("!!document.querySelector('.lyric-line')");await delay(300);
 b=await coverBox();await js('testPlayer.getState().seekTo(13.8);testPlayer.getState().setPlaying(true)');
 await sample('lyrics-hover',i=>mouse(b.x+b.w*(.5+.42*Math.sin(i*.11)),b.y+b.h*(.5+.4*Math.cos(i*.09))));
 await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(700);b=await coverBox();await sample('lyrics-wing-hover',i=>mouse(b.x+b.w*(.5+.42*Math.sin(i*.11)),b.y+b.h*(.5+.4*Math.cos(i*.09))));await js('testPlayer.getState().setPlaying(false)');
 await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(650);await js("document.querySelector('.now-playing-header button[aria-pressed]').click()");await delay(1100);
 await js("window.hiddenLyricMutations=0;window.hiddenLyricObserver=new MutationObserver(entries=>hiddenLyricMutations+=entries.length);hiddenLyricObserver.observe(document.querySelector('#now-playing-lyrics'),{subtree:true,attributes:true,childList:true,characterData:true});testPlayer.getState().setPlaying(true)");
 b=await coverBox();await sample('cf-returned-hover',i=>mouse(b.x+b.w*(.5+.42*Math.sin(i*.11)),b.y+b.h*(.5+.4*Math.cos(i*.09))));report.hiddenLyricMutations=await js('hiddenLyricObserver.disconnect();hiddenLyricMutations');assert(report.hiddenLyricMutations===0,'hidden lyrics still animate on the CF page');
 await js('testPlayer.getState().setPlaying(false)');
 fs.writeFileSync('data/player-motion-'+phase+'-open.png',(await win.webContents.capturePage()).toPNG());
 report.close=await js("new Promise(resolve=>{const frames=[],start=performance.now(),before=document.querySelector('.cover-flow-object .now-playing-artwork img').getBoundingClientRect().toJSON();document.querySelector('.now-playing-header>button').click();requestAnimationFrame(function tick(t){const flight=document.querySelector('.genie-flight'),band=flight?.querySelector('.genie-band');frames.push({t:t-start,flight:flight?.getBoundingClientRect().toJSON(),band:band?.getBoundingClientRect().toJSON(),opacity:flight&&getComputedStyle(flight).opacity});if(document.querySelector('.now-playing-dialog')&&t-start<1400)requestAnimationFrame(tick);else resolve({before,frames})})})");
 report.scrobbleRequests=report.requests.length;finish();
})().catch(finish);
`;
fs.writeFileSync('tests/player-motion-probe.cjs',s);
