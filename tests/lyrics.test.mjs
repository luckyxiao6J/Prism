import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLrc, activeLyricIndex } from '../src/renderer/src/lyrics.ts'

test('LRC parses fractions, multi-tags, offsets, sorting and duplicate timestamps', () => {
  const lines = parseLrc('[ar:Artist]\n[offset:-100]\n[01:02.345]Later\n[00:12.34][00:24.5]Repeat\n[00:12.340]Translation\n[00:60.00]Invalid\nplain text')
  assert.equal(lines.length, 3)
  assert.ok(Math.abs(lines[0].time - 12.24) < 0.00001)
  assert.equal(lines[0].text, 'Repeat\nTranslation')
  assert.equal(lines[1].time, 24.4)
  assert.ok(Math.abs(lines[2].time - 62.245) < 0.00001)
})

test('active line updates at boundaries, forward seeks and backward seeks', () => {
  const lines = parseLrc('[00:10]First\n[00:20]Second\n[00:30]Third')
  assert.equal(activeLyricIndex(lines, 0), -1)
  assert.equal(activeLyricIndex(lines, 10), 0)
  assert.equal(activeLyricIndex(lines, 29), 1)
  assert.equal(activeLyricIndex(lines, 31), 2)
  assert.equal(activeLyricIndex(lines, 11), 0)
  assert.equal(activeLyricIndex([], 100), -1)
  assert.deepEqual(parseLrc(''), [])
})

test('empty timestamped rows preserve instrumental gaps and negative offsets clamp', () => {
  const lines = parseLrc('[offset:-2000]\n[00:01]Start\n[00:05]\n[00:10]Next')
  assert.equal(lines[0].time, 0)
  assert.equal(lines[1].text, '')
  assert.equal(activeLyricIndex(lines, 4), 1)
})


test('bilingual lyrics align normalized timestamps, offsets and repeated tags without inventing rows', async () => {
  const { parseBilingualLrc } = await import('../src/renderer/src/lyrics.ts')
  const lines = parseBilingualLrc('[00:01.00][00:03.0]Hello\n[00:05]World\n[00:06]', '[offset:100]\n[00:00.9][00:02.9]你好\n[00:05]Unmatched\n[00:09]Extra')
  assert.deepEqual(lines.map(line => line.translation), ['你好', '你好', undefined, undefined])
  assert.equal(lines.length, 4)
  assert.equal(parseBilingualLrc('[00:01]Same','[00:01]Same')[0].translation, undefined)
  assert.deepEqual(parseBilingualLrc('[00:01]Original',''), [{time:1,text:'Original'}])
})
