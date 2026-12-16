const fs=require('node:fs');let s=fs.readFileSync('tests/am-reference-recording.cjs','utf8');s=s.slice(0,s.indexOf(' await toggle();await wait(')).replaceAll('am-reference-recording','player-motion-validation');
s+=String.raw`
 report.flights=[];report.switches=[];
 async function quad(selector){const {result}=await win.webContents.debugger.sendCommand('Runtime.evaluate',{expression:'document.querySelector('+JSON.stringify(selector)+')'});return(await win.webContents.debugger.sendCommand('DOM.getContentQuads',{objectId:result.objectId})).quads[0]}
 async function mode(lyrics){if(await js("document.querySelector('.now-playing-surface').classList.contains('lyrics-layout')")!==lyrics){await js("document.querySelector('.now-playing-header button[aria-pressed]').click()");await delay(800)}}
 async function queue(open){if(await js("document.querySelector('.now-playing-surface').dataset.queueOpen==='true'")!==open){await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(650)}}
 async function nativeRange(selector){
  await js('document.querySelector('+JSON.stringify(selector)+').focus()');win.webContents.focus();
  for(const keyCode of ['Home','ArrowRight','End']){win.webContents.sendInputEvent({type:'keyDown',keyCode});win.webContents.sendInputEvent({type:'keyUp',keyCode});await delay(35)}
  assert(await js('Number(document.querySelector('+JSON.stringify(selector)+').value)/Number(document.querySelector('+JSON.stringify(selector)+').max)>.97'),'range keyboard endpoint');
 }
 await mode(true);await wait("document.querySelectorAll('.lyric-line').length>10");await delay(500);
 const heights=await js("[...document.querySelectorAll('.lyric-line')].map(e=>e.offsetHeight)");report.offscreenHeightChange=0;
 for(const time of [13.8,54.2,100,181,13.8]){await js('testPlayer.getState().seekTo('+time+')');await delay(350);const next=await js("[...document.querySelectorAll('.lyric-line')].map(e=>e.offsetHeight)");report.offscreenHeightChange=Math.max(report.offscreenHeightChange,...next.map((h,i)=>Math.abs(h-heights[i])))}
 assert(report.offscreenHeightChange===0,'offscreen animation activation changed lyric layout '+report.offscreenHeightChange);await mode(false);
 for(const [i,width,height,scale,lyrics,fold]of [[0,1440,900,1,false,false],[1,1440,900,1,true,false],[2,1440,900,1,true,true],[3,1280,816,1.25,true,true],[4,1280,816,2,true,true],[5,900,620,1,true,true]]){
  if(i)await open();win.setSize(width,height);await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false});await delay(400);await mode(lyrics);await queue(fold);
  assert(await js('nativeAudios.at(-1)===mediaIdentity'),'mode replaced native media');
  const actual=await quad('.cover-flow-object .now-playing-artwork img');
  const markers=await js("[...document.querySelectorAll('.cover-flow-object [data-cover-corner]')].map(e=>{const r=e.getBoundingClientRect();return[r.x,r.y]}).flat()");
  const markerError=Math.max(...actual.map((v,j)=>Math.abs(v-markers[j])));assert(markerError<2,'flight corner does not follow visible image '+markerError);
  await js("document.querySelector('.now-playing-header>button').click()");
  await wait("!!document.querySelector('.genie-flight')");await delay(90);
  await js("(()=>{let f=document.querySelector('.genie-flight')[Object.keys(document.querySelector('.genie-flight')).find(k=>k.startsWith('__reactFiber'))];while(f&&!f.memoizedProps?.progress)f=f.return;window.testFlight=f.memoizedProps.progress;let owner=f.return;while(owner&&typeof owner.memoizedProps?.onClose!=='function')owner=owner.return;window.closeGeometryCase=owner.memoizedProps.onClose;testFlight.stop();testFlight.jump(1)})()");await delay(50);
  const top=await quad('.genie-band:first-child'),bottom=await quad('.genie-band:last-child'),mesh=[...top.slice(0,4),...bottom.slice(4,8)],cornerError=Math.max(...mesh.map((v,j)=>Math.abs(v-markers[j])));
  assert(cornerError<.6,'tilted flight start lost its corners '+JSON.stringify({cornerError,markers,mesh}));
  await js('testFlight.jump(0)');await delay(50);
  const dock=await js("(()=>{const r=document.querySelector('.library-content .playing-cover').getBoundingClientRect(),boxes=[...document.querySelectorAll('.genie-band')].map(e=>e.getBoundingClientRect()),x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y)),right=Math.max(...boxes.map(r=>r.right)),bottom=Math.max(...boxes.map(r=>r.bottom));return{expected:r.toJSON(),actual:{x,y,width:right-x,height:bottom-y},error:Math.max(Math.abs(x-r.x),Math.abs(y-r.y),Math.abs(right-r.right),Math.abs(bottom-r.bottom))}})()");
  assert(dock.error<.6,'dock endpoint drift '+JSON.stringify(dock));report.flights.push({width,height,scale,lyrics,fold,markerError,cornerError,dock});
  await js('closeGeometryCase()');await wait("!document.querySelector('.now-playing-dialog')");assert(await js('nativeAudios.at(-1)===mediaIdentity'),'close replaced media');
 }
 await open();await mode(true);await queue(true);
 for(let i=0;i<8;i++){await js("document.querySelector('.now-playing-header button[aria-pressed]').click()");await delay(75)}await delay(850);
 assert(await js("document.querySelectorAll('.now-playing-dialog [data-prism-player-bar]').length===1&&nativeAudios.at(-1)===mediaIdentity"),'rapid modes duplicated controls or audio');report.rapid=true;
 await queue(false);await nativeRange('.now-playing-controls input[type=range]');await nativeRange('.now-playing-controls .volume-control input');
 await mode(false);await nativeRange('.now-playing-controls input[type=range]');await nativeRange('.now-playing-controls .volume-control input');report.keyboardRanges=true;
 await js("document.querySelector('.now-playing-header>button').click()");await wait("!document.querySelector('.now-playing-dialog')");
 await js("document.querySelector('.library-content [aria-label=展开正在播放]').click()");await wait("!!document.querySelector('.genie-flight')");await js("document.querySelector('.now-playing-header>button').click()");await wait("!document.querySelector('.now-playing-dialog')");report.reverseOpening=true;
 finish();
})().catch(finish);
`;
// Preserve the native instance through every open/close in this integration test.
s=s.replace(' report.flights=[];'," await js('window.mediaIdentity=nativeAudios.at(-1)');\n report.flights=[];");
fs.writeFileSync('tests/player-motion-validation.cjs',s);
