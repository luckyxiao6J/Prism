import test from 'node:test'
import assert from 'node:assert/strict'
import { coverSwipeDirection } from '../src/renderer/src/coverGesture.ts'

test('20 percent distance threshold works in both directions', () => {
  assert.equal(coverSwipeDirection(-200, 0, 1000), 1)
  assert.equal(coverSwipeDirection(200, 0, 1000), -1)
  assert.equal(coverSwipeDirection(-199, 0, 1000), 0)
})
test('fast intentional flick works while click jitter does not', () => {
  assert.equal(coverSwipeDirection(-30, -900, 1000), 1)
  assert.equal(coverSwipeDirection(30, 900, 1000), -1)
  assert.equal(coverSwipeDirection(3, 1000, 1000), 0)
  assert.equal(coverSwipeDirection(30, 100, 1000), 0)
})
