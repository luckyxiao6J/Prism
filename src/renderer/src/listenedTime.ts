// Native played ranges exclude seeking over unheard portions of the song.
export function listenedSeconds(ranges: Pick<TimeRanges, 'length' | 'start' | 'end'>): number {
  let seconds = 0
  for (let i = 0; i < ranges.length; i++) {
    const start = ranges.start(i), end = ranges.end(i)
    if (Number.isFinite(start) && Number.isFinite(end) && end > start) seconds += end - start
  }
  return seconds
}
