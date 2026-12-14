export type PlayMode = 'list' | 'single' | 'shuffle'
type Identified = { id: number }

/** Restore original cyclic order without mutating its source. */
export function listQueueFrom<T extends Identified>(original: readonly T[], currentId?: number): T[] {
  const index = currentId === undefined ? 0 : original.findIndex(track => track.id === currentId)
  return index > 0 ? [...original.slice(index), ...original.slice(0, index)] : original.slice()
}

/** Unbiased Fisher-Yates on a copy; the original array is never shuffled. */
export function fisherYates<T>(original: readonly T[], random: () => number = Math.random): T[] {
  const shuffled = original.slice()
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

export function shuffleQueueFromCurrent<T extends Identified>(original: readonly T[], currentId?: number, previous: readonly T[] = [], random: () => number = Math.random): T[] {
  const shuffled = fisherYates(original, random)
  const current = shuffled.findIndex(track => track.id === currentId)
  if (current > 0) shuffled.unshift(shuffled.splice(current, 1)[0])
  // Avoid repeating the last complete ordering when another ordering exists.
  // With a fixed current song and <=2 distinct tracks, a different tail cannot exist.
  if (shuffled.length === previous.length && shuffled.every((track, index) => track.id === previous[index].id)) {
    const other = shuffled.findIndex((track, index) => index > 1 && track.id !== shuffled[1]?.id)
    if (other > 1) [shuffled[1], shuffled[other]] = [shuffled[other], shuffled[1]]
  }
  return shuffled
}
