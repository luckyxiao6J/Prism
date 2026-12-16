const fs=require('node:fs');let s=fs.readFileSync('tests/timed-lyrics-ui.cjs','utf8');
s=s.replaceAll('electron-timed-lyrics-test','electron-queue-continuity').replaceAll('data/timed-lyrics-ui.json','data/queue-continuity-ui.json').replaceAll('data/timed-lyrics-reference.webm','data/queue-continuity-sampled.webm').replaceAll('timed-lyrics-','queue-continuity-');
s=s.replace("&&opened.align==='center'",'');
const sample=String.raw`
 // Sample actual live bounds every animation frame, not only settled screenshots.
 win.setSize(1440,900);await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await delay(700);
 report.transitions=[];
 for(let pass=0;pass<4;pass++){
  const frames=await js("new Promise(resolve=>{const frames=[],read=t=>{const cover=document.querySelector('.cover-flight-anchor').getBoundingClientRect(),ink=document.querySelector('.lyric-emphasis .lyric-original').getBoundingClientRect(),view=document.querySelector('.lyrics-viewport').getBoundingClientRect();frames.push({t,x:ink.x,y:ink.y,w:ink.width,coverX:cover.x,coverY:cover.y,coverW:cover.width,viewX:view.x});return frames};read(0);document.querySelector('.now-playing-controls .queue-trigger').click();const start=performance.now();requestAnimationFrame(function tick(t){read(t-start);if(t-start<850)requestAnimationFrame(tick);else resolve(frames)})})");
  const deltas=frames.slice(1).map((f,i)=>({dt:f.t-frames[i].t,dx:Math.abs(f.x-frames[i].x),dy:Math.abs(f.y-frames[i].y),dw:Math.abs(f.coverW-frames[i].coverW)}));
  const valid=deltas.filter(d=>d.dt>0&&d.dt<25);const metrics={pass,frames:frames.length,maxInkStep:Math.max(...valid.map(d=>d.dx)),maxYStep:Math.max(...valid.map(d=>d.dy)),maxCoverWidthStep:Math.max(...valid.map(d=>d.dw)),start:frames[0],end:frames.at(-1)};
  report.transitions.push(metrics);fs.writeFileSync('data/queue-continuity-transition-'+pass+'.json',JSON.stringify(frames));
  assert(metrics.maxYStep<5,'vertical lyric jump '+JSON.stringify(metrics));assert(metrics.maxCoverWidthStep<10,'instant cover resize '+JSON.stringify(metrics));assert(metrics.maxInkStep<15,'lyric teleport '+JSON.stringify(metrics));
 }
`;
s=s.replace(' for(const [width,height]of [[1440,900]',sample+'\n for(const [width,height]of [[1440,900]');
fs.writeFileSync('tests/queue-continuity-ui.cjs',s);
