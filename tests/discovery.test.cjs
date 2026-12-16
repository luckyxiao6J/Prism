const {test}=require('node:test'),assert=require('node:assert/strict')
const {DiscoveryService,discoverySong}=require('../src/main/discovery-service.ts')
const {discoveryMix}=require('../src/shared/discovery.ts')
const {listeningProfile}=require('../src/shared/listening-profile.ts')
const ne=id=>({id,name:'Song '+id,ar:[{name:'Artist'}],al:{name:'Album',picUrl:'https://example.com/a.jpg'},dt:180000})
const qq=id=>({id,mid:'mid'+id,name:'Song '+id,singer:[{name:'Artist'}],album:{mid:'album',name:'Album'},interval:180})
const kg=id=>({album_audio_id:id,songname:'Song '+id,author_name:'Artist',audio_info:{hash_128:String(id).padStart(32,'0'),duration_128:180000},album_info:{sizable_cover:'http://example.com/{size}.jpg'}})
function setup(fail={}){
 const calls=[]
 const api={toplist:async()=>({body:{code:200,list:[{id:1,name:'热歌榜',trackCount:60}]}}),top_song:async()=>{if(fail.neNew)throw Error('new unavailable');return {body:{code:200,data:[ne(3)]}}},playlist_detail:async args=>{calls.push(args);return {body:{code:200,playlist:{trackCount:60,trackIds:Array.from({length:60},(_,id)=>({id:id+1}))}}}},song_detail:async args=>({body:{code:200,songs:args.ids.split(',').map(id=>ne(+id))}})}
 const external=async(p,kind,id,offset)=>{
  calls.push({p,kind,id,offset})
  if(fail[p])throw Error('provider unavailable')
  if(p==='qq')return kind==='charts'?{code:200,groups:[{toplists:[{id:26,title:'热歌榜'}]}]}:kind==='new'?{code:200,songs:[qq(4)]}:{code:200,toplist:{total:60},songs:[qq(offset+2)]}
  return kind==='charts'?{status:1,data:{info:[{id:2,rankid:8888,rankname:'TOP500'},{id:2,rankid:74534,rankname:'新歌榜'}]}}:{status:1,total:60,data:{songlist:[kg(offset+5)]}}
 }
 return {service:new DiscoveryService({api,cookie:async()=>null,external}),calls}
}
test('three catalogues use native IDs and normalize duration/cover with metadata fallbacks',()=>{
 const n=discoverySong('netease',ne(1)),q=discoverySong('qq',qq(2)),k=discoverySong('kugou',kg(3))
 assert.equal(n.duration,180);assert.equal(q.ref.trackId,'mid2');assert.equal(k.ref.mode,'standard');assert.equal(k.ref.albumAudioId,'3');assert.equal(k.cover,'https://example.com/400.jpg')
 assert.equal(discoverySong('qq',{mid:'real'}).name,'未命名歌曲');assert.equal(discoverySong('kugou',{id:1}),null)
})
test('all real catalogue modules return independently and use standard Kugou new-song chart',async()=>{
 const {service,calls}=setup(),r=await service.overview()
 assert.deepEqual(r.platforms.map(p=>p.platform),['netease','qq','kugou']);assert(r.platforms.every(p=>p.hot.length&&p.fresh.length))
 assert(calls.some(c=>c.p==='kugou'&&c.id==='74534'));assert(!calls.some(c=>c.p==='kugou'&&c.kind==='new'))
 const page=await service.chart({platform:'netease',id:'1',offset:24});assert.equal(page.songs.length,24);assert.equal(page.songs[0].id,25);assert.equal(page.more,true)
 assert.equal((await service.chart({platform:'qq',id:'26'})).more,true)
})
test('one failed provider or one failed new-song module preserves other content',async()=>{
 const {service}=setup({qq:true,neNew:true}),r=await service.overview()
 assert.deepEqual(r.platforms.map(p=>p.platform),['netease','kugou']);assert.equal(r.platforms[0].fresh.length,0);assert(r.platforms[0].hot.length>0)
})
test('chart requests validate IPC input, deduplicate inflight work and permit refresh',async()=>{
 const {service,calls}=setup()
 await assert.rejects(service.chart({platform:'spotify',id:'1'}));await assert.rejects(service.chart({platform:'qq',id:'../../'}));await assert.rejects(service.chart({platform:'qq',id:'1',offset:1}))
 await Promise.all([service.overview(),service.overview()]);assert.equal(calls.filter(c=>c.kind==='charts').length,2)
 await service.overview(true);assert.equal(calls.filter(c=>c.kind==='charts').length,4)
})
test('hot mix alternates platforms, merges duplicate identities and retains playable source refs',()=>{
 const a=discoverySong('netease',ne(1)),b=discoverySong('qq',qq(2)),c=discoverySong('kugou',kg(3)),duplicate={...b,name:a.name,artists:a.artists}
 const mixed=discoveryMix([[a],[duplicate,b],[c]],3)
 assert.deepEqual(mixed.map(s=>s.ref.platform),['netease','kugou','qq']);assert.equal(mixed[0].availableSources.qq.track.ref.trackId,'mid2')
})
test('taste profile uses actual local history and collection frequencies with honest empty state',()=>{
 assert.equal(listeningProfile([],[]).summary,'再听几首歌，生成你的音乐画像')
 const history=[1,2,3].map(id=>({id,name:'Song'+id,artists:id===3?'B':'A',platform:'qq',playedAt:id}))
 const r=listeningProfile(history,[{name:'Saved',artists:'B'}]);assert(r.tags.length>=3&&r.tags.length<=5);assert(r.tags.includes('收藏 1 首'));assert(r.summary.includes('4 首'))
})
