export const lyricFonts = ['sans', 'serif', 'rounded'] as const
export type LyricFont = typeof lyricFonts[number]
export type DesktopLyricMode = 'island' | 'clear'

export interface DesktopLyricPreferences {
  mode: DesktopLyricMode
  locked: boolean
  snap: boolean
  followCover: boolean
  delayMs: number
  size: number
  font: LyricFont
  color: string
}
export const defaultLyricPreferences: DesktopLyricPreferences = {
  mode: 'island', locked: false, snap: true, followCover: true, delayMs: 0, size: 32, font: 'sans', color: '#ffffff'
}
export function lyricPreferences(input: unknown, base = defaultLyricPreferences): DesktopLyricPreferences {
  const value = input as Partial<DesktopLyricPreferences> | null
  return {
    mode: value?.mode === 'clear' || value?.mode === 'island' ? value.mode : base.mode,
    locked: typeof value?.locked === 'boolean' ? value.locked : base.locked,
    snap: typeof value?.snap === 'boolean' ? value.snap : base.snap,
    followCover: typeof value?.followCover === 'boolean' ? value.followCover : base.followCover,
    delayMs: typeof value?.delayMs === 'number' && Number.isFinite(value.delayMs) ? Math.round(Math.max(-5000, Math.min(5000, value.delayMs))) : base.delayMs,
    size: typeof value?.size === 'number' && Number.isFinite(value.size) ? Math.round(Math.max(20, Math.min(56, value.size))) : base.size,
    font: value?.font && lyricFonts.includes(value.font) ? value.font : base.font,
    color: typeof value?.color === 'string' && /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : base.color
  }
}
export interface DesktopLyricStatus { open: boolean; preferences: DesktopLyricPreferences }
export type DesktopPlaybackAction = 'previous' | 'toggle' | 'next'
export interface DesktopLyricFrame {
  key: string
  current: string
  next: string
  translation: string
  cover: string
  playing: boolean
  hasSong: boolean
  canToggle: boolean
  canSkip: boolean
  accent: string
  glow: string
  theme: 'cover' | 'nebula'
}
export interface DesktopLyricController {
  status(): Promise<DesktopLyricStatus>
  show(open: boolean): Promise<DesktopLyricStatus>
  configure(patch: Partial<DesktopLyricPreferences>): Promise<DesktopLyricStatus>
  publish(frame: DesktopLyricFrame): void
  onPlayback(callback: (action: DesktopPlaybackAction) => void): () => void
  subscribe(callback: (status: DesktopLyricStatus) => void): () => void
}
export interface DesktopLyricOverlay {
  ready(): void
  receive(callback: (preferences: DesktopLyricPreferences, frame?: DesktopLyricFrame) => void): void
  hover(interactive: boolean): void
  drag(action: 'start' | 'move' | 'end' | 'cancel', reduced: boolean): void
  configure(patch: Partial<DesktopLyricPreferences>): void
  playback(action: DesktopPlaybackAction): void
  close(): void
}
