const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const {buildCoverTheme,coverThemeVariables}=require('../src/renderer/src/coverTheme.ts')
const {extractImmersivePalette,fallbackImmersivePalette}=require('../src/renderer/src/immersivePalette.ts')
globalThis.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}}
const {useThemeStore}=require('../src/renderer/src/useThemeStore.ts')
const pixels=(r,g,b)=>new Uint8Array(Array.from({length:300},()=>[r,g,b,255]).flat())
test('only cover and nebula persist, with safe migration from removed preferences',()=>{
 assert.equal(useThemeStore.getState().mode,'cover')
 assert.deepEqual(Object.keys(useThemeStore.persist.getOptions().partialize(useThemeStore.getState())),['mode'])
 useThemeStore.getState().setMode('invalid');assert.equal(useThemeStore.getState().mode,'cover')
 const merge=useThemeStore.persist.getOptions().merge
 assert.equal(merge({mode:'nebula',reduceMotion:true},useThemeStore.getState()).mode,'nebula');assert.equal(Object.hasOwn(merge({reduceMotion:true},useThemeStore.getState()),'reduceMotion'),false)
 for(const mode of ['space','bad',undefined])assert.equal(merge({mode},useThemeStore.getState()).mode,'cover')
})

test('cover and nebula share artwork hue with bounded brightness and saturation',()=>{
 for(const rgb of [[255,0,0],[0,255,0],[0,0,255],[255,0,255],[255,255,0]]){
  const p=extractImmersivePalette(pixels(...rgb)),a=buildCoverTheme(p,'cover'),b=buildCoverTheme(p,'nebula')
  assert.equal(a.kind,'color');assert.equal(a.bg,b.bg);assert.equal(a.text,b.text);assert.equal(a.glow.split(' ')[0],b.glow.split(' ')[0]);assert.notEqual(a.glow,b.glow)
  for(const field of ['bg','glow','secondary','panel','elevated']){
   const match=a[field].match(/hsl\([\d.]+ ([\d.]+)% ([\d.]+)%/)
   assert(match);assert(+match[1]<=32);assert(+match[2]<=27)
  }
  assert(Object.hasOwn(coverThemeVariables(a),'--theme-accent'))
 }
})
test('white black grayscale and unavailable covers fall back to neutral safely',()=>{
 for(const v of [0,80,150,255])assert.equal(buildCoverTheme(extractImmersivePalette(pixels(v,v,v)),'nebula').kind,'monochrome')
 assert.equal(buildCoverTheme(fallbackImmersivePalette,'cover').bg,'#101012')
})
test('ambient field gradients use slow compositor-only motion and safe fallback',()=>{
 const css=fs.readFileSync('src/renderer/src/cover-theme.css','utf8'),postcss=require('postcss')
 let frames=0
 postcss.parse(css).walkAtRules('keyframes',rule=>{frames++;rule.walkDecls(d=>assert(['transform','opacity'].includes(d.prop),d.prop))})
 assert.equal(frames,2);assert(css.includes('@media(prefers-reduced-motion:reduce)'));assert(!css.includes('filter:blur('));assert(css.includes('18s')&&css.includes('23s'));assert(css.includes('radial-gradient(ellipse'));assert(css.includes('data-performance-fallback=true')||css.includes('data-performance-fallback'))
})

const {shouldUseStaticAtmosphere}=require('../src/renderer/src/backgroundPerformance.ts')
test('dynamic background falls back only after sustained slow frame windows',()=>{assert.equal(shouldUseStaticAtmosphere(Array(60).fill(16)),false);assert.equal(shouldUseStaticAtmosphere(Array(60).fill(28)),true);assert.equal(shouldUseStaticAtmosphere(Array(20).fill(50)),false)})
