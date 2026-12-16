import type { LyricLine } from './lyrics'

// Display-only timing for plain LRC. Keep the original line/seek timestamps.
export function withEstimatedFill(lines: LyricLine[]): LyricLine[] {
  if (lines.some(line => line.words?.length)) return lines
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  return lines.map((line, index) => {
    if (!/\p{L}/u.test(line.text)) return line
    const parts = Array.from(line.text.matchAll(/[a-zA-Z0-9]+(?:['?][a-zA-Z]+)*|\n|[^\na-zA-Z0-9]+/gu), m =>
      /^[a-zA-Z0-9]/.test(m[0]) ? [m[0]] : Array.from(segmenter.segment(m[0]), part => part.segment)
    ).flat()
    const weights = parts.map(value => /[\p{L}\p{N}]/u.test(value) ? Math.min(3, 1 + (Array.from(value).length - 1) * .25) : 0)
    const total = weights.reduce((a,b) => a+b, 0)
    const span = Math.min((lines[index+1]?.time ?? Infinity) - line.time, total * .5, 10)
    if (span <= 0 || !total) return line
    let cursor = line.time
    const words = parts.map((text,i) => {
      const duration = span * weights[i] / total
      const time = cursor
      cursor += duration
      return { text, time, duration }
    })
    return { ...line, words }
  })
}
