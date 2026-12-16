import test from 'node:test'
import assert from 'node:assert/strict'
import { parseYrc, parseSongLyrics, lyricWordProgress } from '../src/renderer/src/lyrics.ts'
import { bindLyricAudio, releaseLyricAudio, readLyricTime } from '../src/renderer/src/playbackLyricClock.ts'

test('YRC preserves provider word times and punctuation, including parentheses',()=>{
 const rows=parseYrc('[1000,2500](1000,600,0)Hello (there) (1700,800,0)world!')
 assert.equal(rows[0].text,'Hello (there) world!')
 assert.deepEqual(rows[0].words,[{time:1,duration:.6,text:'Hello (there) '},{time:1.7,duration:.8,text:'world!'}])
 assert.equal(rows[0].endTime,3.5)
})
test('YRC duplicate starts form one multiline group, preserving both word schedules',()=>{
 const rows=parseYrc('[offset:100]\n[1000,2000](1000,1000,0)甲\n[1000,2500](1100,500,0)乙')
 assert.equal(rows.length,1);assert.equal(rows[0].text,'甲\n乙');assert.equal(rows[0].time,1.1)
 assert.equal(rows[0].endTime,3.6);assert.ok(Math.abs(rows[0].words.at(-1).time-1.2)<1e-9)
})
test('word progress handles exact boundaries, holds, zero duration and seeks',()=>{
 const word={time:10,duration:2,text:'Hello'}
 assert.equal(lyricWordProgress(word,9),0);assert.equal(lyricWordProgress(word,11),.5)
 assert.equal(lyricWordProgress(word,15),1);assert.equal(lyricWordProgress(word,10.25),.125)
 assert.equal(lyricWordProgress({...word,duration:0},10),1);assert.equal(lyricWordProgress(word,NaN),0)
})
test('no timed data falls back to LRC without inventing syllable times',()=>{
 const result=parseSongLyrics({lrc:'[00:01]原文',tlyric:'[00:01]Translation',yrc:'not YRC'})
 assert.deepEqual(result,[{time:1,text:'原文',translation:'Translation'}]);assert.equal(result[0].words,undefined)
})
test('YRC translation uses its own matching line timestamps',()=>{
 const result=parseSongLyrics({lrc:'[00:01]other',tlyric:'[00:01]wrong',ytlrc:'[00:02]译文',yrc:'[2000,1000](2000,1000,0)原文'})
 assert.equal(result[0].translation,'译文');assert.equal(result[0].time,2)
 assert.deepEqual(parseYrc('{"metadata":1}\n[0000,1000]no tokens\n[abc]text'),[])
})
test('native lyric clock rejects stale tracks and cannot release a newer media owner',()=>{
 const first={readyState:1,currentTime:4},second={readyState:1,currentTime:7.5}
 bindLyricAudio(first,1);assert.equal(readLyricTime(1,2),4);assert.equal(readLyricTime(2,2),2)
 bindLyricAudio(second,2);releaseLyricAudio(first);assert.equal(readLyricTime(2,2),7.5)
 second.readyState=0;assert.equal(readLyricTime(2,2),2);releaseLyricAudio(second);assert.equal(readLyricTime(2,2),2)
})
