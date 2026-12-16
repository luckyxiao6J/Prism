import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveRecommendation } from '../src/renderer/src/recommendationPlayback.ts'

const netease = { id: 11, name: 'Fixture', ref: { platform:'netease', trackId:11 } }
const qq = { id: 22, ref: { platform:'qq', trackId:'fixture' } }
const track = { ...netease, availableSources: { netease:{ track:netease }, qq:{ track:qq } } }
const account = { activePlatform:'netease', accounts:{}, authStatus:{ netease:true, qq:true } }
const audio = 'https://example.com/audio.mp3?signature=private'
const result = (url, extra={}) => ({ ok:true, data:{ url, message:'', ...extra } })

test('tries preferred account then other accounts, lower quality and finally preview', async () => {
  const calls = []
  const selected = await resolveRecommendation(track, account, 'lossless', {
    getSongUrl: async (_id, quality) => { calls.push(['netease',quality]); return result(null,{code:403}) },
    externalUrl: async (ref, quality, preview) => {
      calls.push([ref.platform,quality,preview])
      return preview ? result(audio,{trial:true}) : result(null,{code:403})
    }
  }, () => true)
  assert.deepEqual(calls, [['netease','lossless'],['qq','lossless',false],['netease','standard'],['qq','standard',false],['qq','standard',true]])
  assert.equal(selected.data.url, audio)
  assert.equal(selected.data.trial, true)
})

test('full playback wins over an automatically returned trial, and logged-out sources are excluded', async () => {
  const bridge = {
    getSongUrl: async () => result(audio,{trial:true}),
    externalUrl: async () => result(audio,{trial:false})
  }
  assert.equal((await resolveRecommendation(track, account, 'standard', bridge, () => true)).ref.platform, 'qq')
  const loggedOut = { ...account, authStatus:{ netease:true, qq:false } }
  assert.equal((await resolveRecommendation(track, loggedOut, 'standard', bridge, () => true)).data.trial, true)
})
