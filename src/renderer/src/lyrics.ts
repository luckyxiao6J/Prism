import {parseTtml} from './parseTtml.ts'
export interface LyricWord { time: number; duration: number; text: string }
export interface LyricLine { time: number; text: string; translation?: string; endTime?: number; words?: LyricWord[]; agent?:string;alignment?:'left'|'right';background?:LyricLine[] }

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


// NetEase YRC timestamps are absolute milliseconds, never synthesized from text length.
export function parseYrc(source: string): LyricLine[] {
  const offset = Number(source.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1] ?? 0) / 1000
  const rows: LyricLine[] = []
  for (const raw of source.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const header = raw.match(/^\[(\d+),(\d+)\]/)
    if (!header) continue
    const time = Number(header[1]) / 1000 + offset, duration = Number(header[2]) / 1000
    const content = raw.slice(header[0].length), tags = [...content.matchAll(/\((\d+),(\d+),-?\d+\)/g)]
    if (!tags.length) continue
    const words: LyricWord[] = tags.map((tag, i) => ({
      time: Math.max(0, Number(tag[1]) / 1000 + offset), duration: Number(tag[2]) / 1000,
      text: content.slice(tag.index! + tag[0].length, tags[i + 1]?.index ?? content.length)
    }))
    const text = words.map(word => word.text).join('')
    if (!text.trim() || !Number.isFinite(time) || !Number.isFinite(duration) || duration > 3600) continue
    if (!words.every(word => Number.isFinite(word.time) && Number.isFinite(word.duration) && word.duration <= 3600)) continue
    rows.push({time: Math.max(0, time), endTime: Math.max(0, time + duration), text, words})
  }
  rows.sort((a, b) => a.time - b.time)
  const result: LyricLine[] = []
  for (const line of rows) {
    const previous = result[result.length - 1]
    if (previous?.time === line.time) {
      previous.text += '\n' + line.text
      previous.words!.push({time: line.time, duration: 0, text: '\n'}, ...line.words!)
      previous.endTime = Math.max(previous.endTime!, line.endTime!)
    } else result.push(line)
  }
  return result
}

export function lyricWordProgress(word: LyricWord, time: number): number {
  if (!Number.isFinite(time) || time < word.time) return 0
  return word.duration > 0 ? Math.max(0, Math.min(1, (time - word.time) / word.duration)) : 1
}

export function parseSongLyrics(source: { lrc: string; tlyric: string; yrc?: string; ytlrc?: string;ttml?:string }): LyricLine[] {
  if(source.ttml){const rich=parseTtml(source.ttml);if(rich.length)return rich}
  const timed = parseYrc(source.yrc || '')
  if (!timed.length) return parseBilingualLrc(source.lrc, source.tlyric)
  const translations = new Map(parseLrc(source.ytlrc || source.tlyric).map(row => [Math.round(row.time * 1000), row.text]))
  return timed.map(row => {
    const translation = translations.get(Math.round(row.time * 1000))
    return translation && translation !== row.text ? {...row, translation} : row
  })
}
