import test from 'node:test'
import assert from 'node:assert/strict'
import { usePlayerStore as store } from '../src/renderer/src/usePlayerStore.ts'

const queue = [1, 2, 3].map(id => ({ id, name: `Song ${id}`, artists: 'Artist', album: 'Album', cover: '', duration: 100 }))
const result = id => ({ ok: true, data: { url: `https://m8.music.126.net/${id}.mp3`, message: '' } })
function reset(getSongUrl = async id => result(id)) {
  store.getState().clearCurrentSong()
  store.setState({ playMode: 'list', volume: 0.8, isMuted: false })
  globalThis.window = { musicAuth: { getSongUrl } }
}

test('queue preserves selection and wraps at both ends', async () => {
  const requests = []
  reset(async id => { requests.push(id); return result(id) })
  await store.getState().playFromQueue(queue, 0)
  await store.getState().playPrev()
  assert.equal(store.getState().currentIndex, 2)
  await store.getState().playNext()
  assert.equal(store.getState().currentIndex, 0)
  assert.equal(store.getState().currentSong.id, 1)
  assert.deepEqual(requests, [1, 3, 1])
  assert.equal(store.getState().playQueue.length, 3)
})

test('inertial selection preserves the queue and requests only the final track',async()=>{
 const requests=[]
 reset(async id=>{requests.push(id);return result(id)})
 await store.getState().playFromQueue(queue,0)
 const sameQueue=store.getState().playQueue
 await store.getState().playAtIndex(2,1)
 assert.equal(store.getState().playQueue,sameQueue)
 assert.equal(store.getState().currentIndex,2)
 assert.deepEqual(requests,[1,3])
 await store.getState().playAtIndex(-1)
 assert.equal(store.getState().currentIndex,2)
})

test('ended follows mode while manual next advances in single mode', async () => {
  reset()
  await store.getState().playFromQueue(queue, 0)
  await store.getState().handleEnded()
  assert.equal(store.getState().currentIndex, 1)
  store.getState().togglePlayMode()
  await store.getState().handleEnded()
  assert.equal(store.getState().currentIndex, 1)
  await store.getState().playNext()
  assert.equal(store.getState().currentIndex, 2)
})

test('late responses cannot overwrite the last requested queue position', async () => {
  const pending = []
  reset(id => new Promise(resolve => pending.push(() => resolve(result(id)))))
  const first = store.getState().playFromQueue(queue, 0)
  const next = store.getState().playNext()
  const last = store.getState().playNext()
  pending[2](); await last
  pending[0](); pending[1](); await Promise.all([first, next])
  assert.equal(store.getState().currentSong.id, 3)
  assert.equal(store.getState().currentIndex, 2)
  assert.equal(store.getState().isLoading, false)
})

test('unavailable song stops cleanly and manual next still works', async () => {
  reset(async id => id === 1 ? { ok: true, data: { url: null, message: 'Unavailable' } } : result(id))
  await store.getState().playFromQueue(queue, 0)
  assert.equal(store.getState().isPlaying, false)
  assert.equal(store.getState().isLoading, false)
  assert.equal(store.getState().playbackError, 'Unavailable')
  await store.getState().playNext()
  assert.equal(store.getState().currentSong.id, 2)
  assert.equal(store.getState().isPlaying, true)
})

test('clearing queue cancels pending playback; empty navigation is harmless', async () => {
  let resolve
  reset(() => new Promise(done => { resolve = done }))
  const pending = store.getState().playFromQueue(queue, 0)
  store.getState().clearCurrentSong()
  resolve(result(1)); await pending
  await store.getState().playNext()
  await store.getState().playPrev()
  assert.equal(store.getState().currentSong, null)
  assert.equal(store.getState().currentIndex, -1)
})

test('shuffle follows the visible shuffled queue, ended advances and previous retraces it', async () => {
  reset()
  await store.getState().playFromQueue(queue, 1)
  store.getState().togglePlayMode()
  store.getState().togglePlayMode()
  assert.equal(store.getState().playMode, 'shuffle')
  const order = store.getState().playQueue.map(song => song.id)
  assert.equal(order[0], 2)
  await store.getState().playNext()
  assert.equal(store.getState().currentIndex, 1)
  assert.equal(store.getState().currentSong.id, order[1])
  await store.getState().handleEnded()
  assert.equal(store.getState().currentIndex, 2)
  assert.equal(store.getState().currentSong.id, order[2])
  await store.getState().playPrev()
  assert.equal(store.getState().currentSong.id, order[1])
  await store.getState().playPrev()
  assert.equal(store.getState().currentSong.id, order[0])
  await store.getState().playFromQueue(queue.slice(0, 1), 0)
  await store.getState().playPrev()
  await store.getState().handleEnded()
  assert.equal(store.getState().currentIndex, 0)
  store.getState().togglePlayMode()
  assert.equal(store.getState().playMode, 'list')
})

test('volume clamps, mute restores volume, and seeking uses an explicit request', () => {
  reset()
  store.getState().setVolume(0.35)
  store.getState().toggleMute()
  assert.equal(store.getState().volume, 0.35)
  assert.equal(store.getState().isMuted, true)
  store.getState().toggleMute()
  assert.equal(store.getState().volume, 0.35)
  assert.equal(store.getState().isMuted, false)
  store.getState().setVolume(4)
  assert.equal(store.getState().volume, 1)
  store.getState().setVolume(-1)
  assert.equal(store.getState().volume, 0)
  store.getState().toggleMute()
  assert.equal(store.getState().isMuted, false)
  store.getState().setProgress(5, 100)
  const revision = store.getState().seekRequest
  store.getState().seekTo(50)
  assert.equal(store.getState().seekTarget, 50)
  assert.equal(store.getState().seekRequest, revision + 1)
})
