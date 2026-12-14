import test from 'node:test'
import assert from 'node:assert/strict'
import { MusicService } from '../src/main/music-service.ts'
test('playlist cover maps both al and album metadata, keeps HTTPS CDN URLs and rejects unsafe fallbacks',async()=>{
 const songs=[{id:1,al:{name:'New',picUrl:'http://p1.music.126.net/a.jpg'}},{id:2,album:{name:'Legacy',picUrl:'https://p2.music.126.net/b.jpg'}},{id:3,al:{picUrl:'javascript:alert(1)'},album:{picUrl:'https://p1.music.126.net/c.jpg'}},{id:4,album:{picUrl:'https://example.com/bad.jpg'}}]
 const api={playlist_detail:async()=>({body:{code:200,playlist:{trackIds:songs.map(s=>({id:s.id}))}}}),song_detail:async()=>({body:{code:200,songs}})}
 const tracks=await new MusicService(api,{read:async()=>'cookie'}).tracks(1)
 assert.equal(tracks[0].cover,'https://p1.music.126.net/a.jpg?param=300y300')
 assert.equal(tracks[1].cover,'https://p2.music.126.net/b.jpg?param=300y300')
 assert.equal(tracks[1].album,'Legacy');assert.match(tracks[2].cover,/c.jpg/);assert.equal(tracks[3].cover,'')
})
