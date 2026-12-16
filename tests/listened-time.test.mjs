import test from 'node:test'
import assert from 'node:assert/strict'
import { listenedSeconds } from '../src/renderer/src/listenedTime.ts'
const ranges = items => ({ length: items.length, start: i => items[i][0], end: i => items[i][1] })
test('played ranges count heard portions, excluding seek gaps', () => {
 assert.equal(listenedSeconds(ranges([[0,20],[180,190]])),30)
 assert.equal(listenedSeconds(ranges([[0,208.813]])),208.813)
 assert.equal(listenedSeconds(ranges([])),0)
})
test('invalid native ranges cannot inflate listening time', () => {
 assert.equal(listenedSeconds(ranges([[0,NaN],[20,10],[Infinity,Infinity]])),0)
})
