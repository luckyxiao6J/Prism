import test from 'node:test'
import assert from 'node:assert/strict'
import{createTtmlLoader}from'../src/main/ttml-source.ts'
test('rich lyric loader uses only a public song ID, coalesces requests and caches one bounded XML response',async()=>{
 let calls=0,seen;const load=createTtmlLoader(async(url,signal)=>{calls++;seen={url,signal};return new Response('<tt><body><p>test</p></body></tt>')})
 const [a,b]=await Promise.all([load(42),load(42)]);assert.equal(a,b);assert.ok(a.includes('<tt>'));await load(42);assert.equal(calls,1)
 assert.equal(seen.url,'https://raw.githubusercontent.com/amll-dev/amll-ttml-db/refs/heads/main/ncm-lyrics/42.ttml');assert.ok(seen.signal instanceof AbortSignal)
 assert.equal(await load(-1),null);assert.equal(calls,1)
})
test('absence, wrong song IDs, declarations and oversized data cannot replace normal provider lyrics',async()=>{
 for(const response of [new Response('not found',{status:404}),new Response('<!DOCTYPE tt><tt/>'),new Response('<tt><meta key="ncmMusicId" value="99"/></tt>'),new Response('<tt>'+ 'x'.repeat(256001)+'</tt>')]){
  const load=createTtmlLoader(async()=>response);assert.equal(await load(42),null)
 }
})
