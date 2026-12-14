import { create } from 'zustand'

const FONT_KEY = 'glass-music.lyric-font-size'
export const MIN_LYRIC_FONT = 22, MAX_LYRIC_FONT = 48, DEFAULT_LYRIC_FONT = 32
function savedFontSize(): number {
  try {
    const value = Number(localStorage.getItem(FONT_KEY))
    if (Number.isFinite(value) && value >= MIN_LYRIC_FONT && value <= MAX_LYRIC_FONT) return value
  } catch { /* Use the default if storage is unavailable. */ }
  return DEFAULT_LYRIC_FONT
}
interface LyricsSettings {
  fontSize: number
  setFontSize: (size: number) => void
}
export const useLyricsSettings = create<LyricsSettings>(set => ({
  fontSize: savedFontSize(),
  setFontSize: size => {
    if (!Number.isFinite(size)) return
    const fontSize = Math.max(MIN_LYRIC_FONT, Math.min(MAX_LYRIC_FONT, size))
    try { localStorage.setItem(FONT_KEY, String(fontSize)) } catch { /* Keep the in-memory preference. */ }
    set({ fontSize })
  }
}))
