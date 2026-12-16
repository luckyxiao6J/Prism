const fs=require('node:fs');
for(const file of ['player-motion-ranges-ui','am-lift-final-ui','player-motion-validation','player-motion-recording','player-gesture-ui']){
 const r=JSON.parse(fs.readFileSync('data/'+file+'.json','utf8'));
 console.log(JSON.stringify({file,error:r.error||null,cases:r.cases?.length,ranges:r.ranges?.length,rapid:r.rapid,flight:r.flight,reduced:r.reduced,offscreenHeightChange:r.offscreenHeightChange,normalClose:r.normalClose,ttml:r.ttml?.performance,video:r.video}));
}
