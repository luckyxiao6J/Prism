const fs=require('node:fs');let s=fs.readFileSync('tests/whole-fold-ui.cjs','utf8');s=s.replaceAll('electron-whole-fold','electron-fold-motion-regression').replaceAll('whole-fold','fold-motion-regression');
const first=s.indexOf(' await queue(false);await js("window.recordCanvas'),last=s.indexOf(' for(let i=0;i<10;i++)',first);
if(first<0||last<0)throw Error('Cannot find old recording section');s=s.slice(0,first)+'\n await queue(true);\n'+s.slice(last);fs.writeFileSync('tests/fold-motion-regression.cjs',s);
