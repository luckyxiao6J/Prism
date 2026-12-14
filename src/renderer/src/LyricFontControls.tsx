import { memo } from 'react'
import { DEFAULT_LYRIC_FONT, MAX_LYRIC_FONT, MIN_LYRIC_FONT, useLyricsSettings } from './useLyricsSettings'

export default memo(function LyricFontControls() {
  const fontSize = useLyricsSettings(state => state.fontSize)
  const setFontSize = useLyricsSettings(state => state.setFontSize)
  return <div className="lyrics-font-controls" role="group" aria-label="歌词字号">
    <button type="button" aria-label="缩小歌词字号" title="缩小歌词" disabled={fontSize <= MIN_LYRIC_FONT} onClick={() => setFontSize(fontSize - 2)}><span aria-hidden="true">A−</span></button>
    <button type="button" className="lyric-font-reset" aria-label="恢复默认歌词字号" title="恢复默认字号" onClick={() => setFontSize(DEFAULT_LYRIC_FONT)}><output aria-live="polite">{Math.round(fontSize / DEFAULT_LYRIC_FONT * 100)}%</output></button>
    <button type="button" aria-label="放大歌词字号" title="放大歌词" disabled={fontSize >= MAX_LYRIC_FONT} onClick={() => setFontSize(fontSize + 2)}><span aria-hidden="true">A+</span></button>
  </div>
})
