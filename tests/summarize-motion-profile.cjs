const fs=require('node:fs');for(const label of ['cf-hover','cf-drag','lyrics-hover','lyrics-wing-hover']){
 const p=JSON.parse(fs.readFileSync('data/player-motion-before-'+label+'-profile.json','utf8'));
 const nodes=new Map(p.nodes.map(n=>[n.id,n])),totals=new Map();
 p.samples?.forEach((id,i)=>{const f=nodes.get(id)?.callFrame;if(!f)return;const key=[f.functionName||'(anonymous)',f.url.split('/').at(-1),f.lineNumber].join(':');totals.set(key,(totals.get(key)||0)+(p.timeDeltas?.[i]||0)/1000)});
 console.log(label,[...totals].sort((a,b)=>b[1]-a[1]).slice(0,18));
}
