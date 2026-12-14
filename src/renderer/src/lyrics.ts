export interface LyricLine { time: number; text: string; translation?: string }

export function parseLrc(source: string): LyricLine[] {
  const offset = Number(source.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1] ?? 0) / 1000
  const lines: LyricLine[] = []
  for (const raw of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)]
    if (!tags.length) continue
    const text = raw.replace(/\[[^\]]*\]/g, '').trim()
    for (const tag of tags) {
      const time = Number(tag[1]) * 60 + Number(tag[2]) + Number(`0.${tag[3] ?? '0'}`) + offset
      if (Number.isFinite(time)) lines.push({ time: Math.max(0, time), text })
    }
  }
  lines.sort((a, b) => a.time - b.time)
  // Multiple lines with the same timestamp form a single highlighted group.
  const result: LyricLine[] = []
  for (const line of lines) {
    const previous = result[result.length - 1]
    if (previous?.time === line.time) {
      if (line.text && line.text !== previous.text) previous.text = [previous.text, line.text].filter(Boolean).join('\n')
    } else result.push({ ...line })
  }
  return result
}

export function activeLyricIndex(lines: LyricLine[], time: number): number {
  if (!Number.isFinite(time)) return -1
  let low = 0, high = lines.length - 1, result = -1
  while (low <= high) {
    const middle = (low + high) >>> 1
    if (lines[middle].time <= time) { result = middle; low = middle + 1 }
    else high = middle - 1
  }
  return result
}

// Match normalized millisecond timestamps, respecting each source's offset tags.
export function parseBilingualLrc(original: string, translated = ''): LyricLine[] {
  const translations = new Map(parseLrc(translated).map(line => [Math.round(line.time * 1000), line.text]))
  return parseLrc(original).map(line => {
    const translation = translations.get(Math.round(line.time * 1000))
    return translation && translation !== line.text && line.text ? { ...line, translation } : line
  })
}
