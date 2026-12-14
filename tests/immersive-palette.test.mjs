import {test} from 'node:test'
import assert from 'node:assert/strict'
import {extractImmersivePalette,fallbackImmersivePalette} from '../src/renderer/src/immersivePalette.ts'
const pixels=parts=>parts.flatMap(([rgb,count])=>Array.from({length:count},()=>[...rgb,255]).flat())
test('dominant cool field retains its separate warm accent, ignoring black/white borders',()=>{
 const p=extractImmersivePalette(pixels([[[16,80,160],650],[[160,80,32],220],[[0,0,0],300],[[255,255,255],300]]))
 assert.equal(p.kind,'color');assert.match(p.base,/hsl\(2\d\d /);assert.match(p.secondary,/hsl\([1-5]\d /);assert.notEqual(p.primary,p.secondary)
})
test('warm covers stay warm and vivid colors are bounded instead of averaged gray',()=>{
 const p=extractImmersivePalette(pixels([[[255,80,0],800],[[230,190,55],200]]))
 assert.match(p.base,/hsl\(1[0-9] /);assert.match(p.primary,/58% 23%/);assert.match(p.base,/10%/)
})
test('black/white, grayscale and empty covers use a coordinated dark fallback',()=>{
 for(const data of [[],pixels([[[0,0,0],40],[[255,255,255],40]]),pixels([[[100,100,100],40]])])assert.deepEqual(extractImmersivePalette(data),fallbackImmersivePalette)
})
test('small isolated saturated pixels do not replace the large color field',()=>{
 const p=extractImmersivePalette(pixels([[[25,90,150],1000],[[255,0,0],1]]));assert.equal(p.colors[0].split(' ')[0],p.colors[1].split(' ')[0])
})
