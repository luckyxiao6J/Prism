import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MusicService } from '../src/main/music-service.ts'
function setup(body, cookie='MUSIC_U=test-cookie') {
  const calls=[]
  const api={ async recommend_songs(options) { calls.push(options); return {body} } }
  return {calls, service:new MusicService(api,{async read(){return cookie}})}
}
test('authenticated recommendations normalize real tracks, remove invalid IDs and duplicates',async()=>{
  const s=setup({code:200,data:{dailySongs:[{id:9,name:'真实推荐',ar:[{name:'歌手甲'},{name:'歌手乙'}],al:{name:'专辑',picUrl:'http://p1.music.126.net/cover.jpg'},dt:210000},{id:9},{id:-1},null,{id:10,artists:[{name:'Legacy'}],album:{name:'Album',picUrl:'https://evil.example/cover.jpg'},duration:90000}]}})
  const tracks=await s.service.dailyRecommendations()
  assert.deepEqual(tracks.map(t=>t.id),[9,10]);assert.equal(tracks[0].artists,'歌手甲 / 歌手乙');assert.equal(tracks[0].cover,'https://p1.music.126.net/cover.jpg');assert.equal(tracks[0].duration,210);assert.equal(tracks[1].duration,90);assert.equal(tracks[1].cover,'')
  assert.equal(s.calls[0].cookie,'MUSIC_U=test-cookie');assert.ok(s.calls[0].timestamp);assert.equal(s.calls[0].timeout,20000)
})
test('logged-out requests never call the API',async()=>{
  const s=setup({code:200,data:{dailySongs:[]}},null)
  await assert.rejects(()=>s.service.dailyRecommendations(),/登录/);assert.equal(s.calls.length,0)
})
test('empty recommendations are distinct from malformed or expired responses',async()=>{
  assert.deepEqual(await setup({code:200,data:{dailySongs:[]}}).service.dailyRecommendations(),[])
  await assert.rejects(()=>setup({code:200,data:{}}).service.dailyRecommendations(),/格式/)
  await assert.rejects(()=>setup({code:301}).service.dailyRecommendations(),/301/)
})


test('recommendation limit is validated, forwarded, and enforced after filtering',async()=>{
 const s=setup({code:200,data:{dailySongs:Array.from({length:30},(_,i)=>({id:i+1,name:'Track '+i,ar:[],dt:120000}))}})
 assert.equal((await s.service.dailyRecommendations(7)).length,7);assert.equal(s.calls[0].limit,7)
 for(const limit of [0,21,-1,1.5,NaN,'4',null])await assert.rejects(()=>s.service.dailyRecommendations(limit),/数量/)
 assert.equal(s.calls.length,1)
})
