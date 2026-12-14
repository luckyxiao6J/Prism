const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),postcss=require('postcss')
const root=path.resolve(__dirname,'../src/renderer/src'),sheets=fs.readdirSync(root).filter(name=>name.endsWith('.css')).map(name=>({name,tree:postcss.parse(fs.readFileSync(path.join(root,name),'utf8'))}))
const hoverSafe=new Set(['transform','translate','rotate','scale','opacity','transition','transition-property','transition-duration','transition-timing-function','transition-delay','will-change','cursor','animation','animation-delay','animation-duration','animation-timing-function','animation-iteration-count','animation-fill-mode'])
test('hover rules composite existing surfaces without changing paints or blur',()=>{
 for(const {name,tree}of sheets)tree.walkRules(rule=>{if(!rule.selector.includes(':hover'))return;rule.walkDecls(d=>assert(hoverSafe.has(d.prop),name+':'+d.source.start.line+' hover paints '+d.prop))})
})
test('CSS transitions name transform or opacity; there are no blend effects',()=>{
 for(const {name,tree}of sheets)tree.walkDecls(d=>{
  assert.notEqual(d.prop,'mix-blend-mode',name+' creates a blend pass')
  if(d.prop==='transition'&&!['none','inherit'].includes(d.value))for(const part of postcss.list.comma(d.value))assert(/^(transform|opacity)\b/.test(part.trim()),name+':'+d.source.start.line+' transitions '+part)
 })
})
test('repeating CSS keyframes do not animate raster properties',()=>{
 for(const {name,tree}of sheets)tree.walkAtRules(rule=>{if(rule.name.endsWith('keyframes'))rule.walkDecls(d=>assert(['transform','translate','rotate','scale','opacity'].includes(d.prop),name+':'+d.source.start.line+' animates '+d.prop))})
})
