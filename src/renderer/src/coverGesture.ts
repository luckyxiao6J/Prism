// Positive direction means next; a small accidental movement never skips a song.
export function coverSwipeDirection(offset: number, velocity: number, viewportWidth: number): 1 | -1 | 0 {
  if (Math.abs(offset) >= viewportWidth * 0.2) return offset < 0 ? 1 : -1
  if (Math.abs(offset) >= 12 && Math.abs(velocity) >= 700) return velocity < 0 ? 1 : -1
  return 0
}
