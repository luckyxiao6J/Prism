const fs=require('node:fs'),original=fs.readFileSync('tests/am-reference-recording.cjs','utf8');
let s=original.slice(0,original.indexOf(' await toggle();await wait(')).replaceAll('am-reference-recording','player-motion-recording');
const start=original.indexOf(' await js("window.recordCanvas='),stop=original.indexOf(" await win.webContents.debugger.sendCommand('Page.stopScreencast')");
const capture=original.slice(start,original.indexOf(" await js(\"document.querySelector('.now-playing-controls .queue-trigger').click()\");",start));
s+=String.raw`
 win.setSize(1440,900);await win.webContents.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await delay(600);
 await js('testPlayer.getState().seekTo(13.8);testPlayer.getState().setPlaying(true)');await delay(250);
`+capture+String.raw`
 const mode=()=>js("document.querySelector('.now-playing-header button[aria-pressed]').click()");
 const queue=()=>js("document.querySelector('.now-playing-controls .queue-trigger').click()");
 await delay(500);await mode();await delay(900);await queue();await delay(800);
 fs.writeFileSync('data/player-motion-lyrics.png',(await win.webContents.capturePage()).toPNG());
 const box=await js("(()=>{const r=document.querySelector('.cover-flow-object .cover-hit-target').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}})()");
 for(let i=0;i<16;i++){win.webContents.sendInputEvent({type:'mouseMove',x:Math.round(box.x+box.w*(.5+.35*Math.sin(i*.3))),y:Math.round(box.y+box.h*(.5+.35*Math.cos(i*.3)))});await delay(40)}
 await queue();await delay(600);await mode();await delay(900);
 fs.writeFileSync('data/player-motion-cf.png',(await win.webContents.capturePage()).toPNG());
 await js("document.querySelector('.now-playing-header>button').click()");await wait("!document.querySelector('.now-playing-dialog')");await delay(300);
 await open();await delay(300);await mode();await delay(800);await queue();await delay(750);
 await js("document.querySelector('.now-playing-header>button').click()");await wait("!document.querySelector('.now-playing-dialog')");await delay(300);
`+original.slice(stop);
s=s.replaceAll('data/am-reference-white.webm','data/player-motion.webm');
fs.writeFileSync('tests/player-motion-recording.cjs',s);
