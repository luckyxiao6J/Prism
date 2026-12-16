import { create } from 'zustand'

const LEGACY_FONT_KEY = 'glass-music.lyric-font-size'
const FONT_KEY = 'glass-music.lyric-font-size.v2'
export const MIN_LYRIC_FONT = 22, MAX_LYRIC_FONT = 48, DEFAULT_LYRIC_FONT = 28
function savedFontSize(): number {
  try {
    const saved = localStorage.getItem(FONT_KEY)
    if (saved === null) {
      const legacy = Number(localStorage.getItem(LEGACY_FONT_KEY))
      if (Number.isFinite(legacy) && legacy >= MIN_LYRIC_FONT && legacy <= MAX_LYRIC_FONT) {
        const migrated = Math.max(MIN_LYRIC_FONT, Math.min(MAX_LYRIC_FONT, Math.round(legacy / 32 * DEFAULT_LYRIC_FONT / 2) * 2))
        localStorage.setItem(FONT_KEY, String(migrated))
        return migrated
      }
    }
    const value = Number(saved)
    if (Number.isFinite(value) && value >= MIN_LYRIC_FONT && value <= MAX_LYRIC_FONT) return value
  } catch { /* Use the default if storage is unavailable. */ }
  return DEFAULT_LYRIC_FONT
}
interface LyricsSettings {
  fontSize: number
  showTranslation: boolean
  toggleTranslation: () => void
  setFontSize: (size: number) => void
}
export const useLyricsSettings = create<LyricsSettings>(set => ({
  fontSize: savedFontSize(),
  showTranslation: (() => { try { return localStorage.getItem('prism.lyrics.translation') !== 'false' } catch { return true } })(),
  toggleTranslation: () => set(state => {
    const showTranslation = !state.showTranslation
    try { localStorage.setItem('prism.lyrics.translation', String(showTranslation)) } catch { /* Retain the in-memory preference. */ }
    return { showTranslation }
  }),
  setFontSize: size => {
    if (!Number.isFinite(size)) return
    const fontSize = Math.max(MIN_LYRIC_FONT, Math.min(MAX_LYRIC_FONT, size))
    try { localStorage.setItem(FONT_KEY, String(fontSize)) } catch { /* Keep the in-memory preference. */ }
    set({ fontSize })
  }
}))
