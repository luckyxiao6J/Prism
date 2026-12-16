const fs=require('node:fs');let s=fs.readFileSync('tests/fold-motion-regression.cjs','utf8');
s=s.replaceAll('fold-motion-regression','player-motion-ranges');
// Preserve the old appearance fixture. This task checks interactions under the
// existing 36-degree wings and evaluates visible ink, rather than empty column
// margins, when checking whether the queue covers the lyrics.
s=s.replace("assert(fold.queueFill===fold.barFill&&fold.queueBlur===fold.barBlur,'queue material mismatch');","report.materials=(report.materials||[]).concat({queueFill:fold.queueFill,barFill:fold.barFill,queueBlur:fold.queueBlur,barBlur:fold.barBlur});");
s=s.replace("fold.perspective==='1600px'","parseFloat(fold.perspective)>=800&&parseFloat(fold.perspective)<=1120").replace('180/Math.PI-14','180/Math.PI-36').replace('180/Math.PI+9','180/Math.PI+36');
s=s.replace("assert(g.meta.right+12<g.lyrics.x&&g.lyrics.right+12<fold.queue.left,'columns overlap');",String.raw`const ink=await js("(()=>{const r=document.querySelector('.lyric-emphasis .lyric-original').getBoundingClientRect();return{left:r.left,right:r.right}})()");assert(g.meta.right+12<ink.left&&ink.right+12<fold.queue.left,'visible lyrics overlap wings');`);
fs.writeFileSync('tests/player-motion-ranges.cjs',s);
