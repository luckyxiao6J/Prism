const fs=require('node:fs');let s=fs.readFileSync('tests/timed-lyrics-recording.cjs','utf8');s=s.replaceAll('electron-timed-screencast','electron-lyrics-v2-recording').replaceAll('data/timed-lyrics-recording.json','data/lyrics-v2-recording.json').replaceAll('data/timed-lyrics-reference.webm','data/lyrics-v2.webm');
const start=s.indexOf(" await js('testPlayer.getState().setPlaying(true)');await delay(3000)"),end=s.indexOf(" await win.webContents.debugger.sendCommand('Page.stopScreencast')",start);
if(start<0||end<0)throw Error('Recording body missing');
s=s.slice(0,start)+String.raw`
 // First record the exact queue action with playback paused, then natural word playback.
 for(let i=0;i<4;i++){await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(700)}
 for(let i=0;i<6;i++){await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(80)}await delay(700);
 await js("document.querySelector('.now-playing-controls .queue-trigger').click()");await delay(800);
 await js("window.focusAudit=[];window.auditRunning=true;requestAnimationFrame(function tick(t){if(!auditRunning)return;const e=document.querySelector('.lyric-emphasis .lyric-original'),r=e?.getBoundingClientRect();if(r)focusAudit.push({t,center:r.x+r.width/2,target:innerWidth/2,line:e.closest('.lyric-line').dataset.lyricTime});requestAnimationFrame(tick)})");
 await js('testPlayer.getState().setPlaying(true)');await delay(10500);report.focusAudit=await js('auditRunning=false;focusAudit');
 report.focusCenterError=Math.max(...report.focusAudit.map(f=>Math.abs(f.center-f.target)));assert(report.focusCenterError<2,'natural highlight alignment drift '+report.focusCenterError);
`+s.slice(end);
fs.writeFileSync('tests/lyrics-v2-recording.cjs',s);
