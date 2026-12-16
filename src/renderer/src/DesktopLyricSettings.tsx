import { useEffect, useState } from 'react'
import AppleSwitch from './AppleSwitch'
import { defaultLyricPreferences } from '../../shared/desktop-lyrics'
import type { DesktopLyricPreferences, DesktopLyricStatus, LyricFont } from '../../shared/desktop-lyrics'

export default function DesktopLyricSettings() {
  const [status, setStatus] = useState<DesktopLyricStatus>({ open: false, preferences: defaultLyricPreferences })
  const bridge = window.desktopLyrics
  useEffect(() => {
    if (!bridge) return
    let active = true
    const unsubscribe = bridge.subscribe(setStatus)
    void bridge.status().then(value => { if (active) setStatus(value) }).catch(console.error)
    return () => { active = false; unsubscribe() }
  }, [bridge])
  if (!bridge) return null

  const { open, preferences } = status
  const update = (patch: Partial<DesktopLyricPreferences>) => void bridge.configure(patch)
  return <fieldset className="desktop-lyric-settings">
    <legend>桌面歌词</legend>
    <div className="desktop-lyric-switches">
      <AppleSwitch label="显示桌面歌词" checked={open} onChange={value => void bridge.show(value)}/>
      <AppleSwitch label="锁定位置" checked={preferences.locked} onChange={locked => update({ locked })}/>
      <AppleSwitch label="吸附屏幕顶部" checked={preferences.snap} onChange={snap => update({ snap })}/>
      <AppleSwitch label="随封面变色" checked={preferences.followCover} onChange={followCover => update({ followCover })}/>
      <small>{preferences.locked ? '已锁定。移到歌词右上角可解锁。' : '已解锁。可拖动桌面歌词。'}</small>
    </div>
    <label>样式 <select value={preferences.mode} onChange={event => update({ mode: event.target.value === 'clear' ? 'clear' : 'island' })}>
      <option value="island">灵动岛液态玻璃</option><option value="clear">透明无框双语</option>
    </select></label>
    <div className="desktop-lyric-stepper" role="group" aria-label="歌词字号">
      <button type="button" aria-label="缩小歌词字号" disabled={preferences.size <= 20} onClick={() => update({ size: preferences.size - 2 })}>A−</button>
      <output aria-label="当前字号">{preferences.size} px</output>
      <button type="button" aria-label="放大歌词字号" disabled={preferences.size >= 56} onClick={() => update({ size: preferences.size + 2 })}>A+</button>
    </div>
    <label>中文字体 <select value={preferences.font} onChange={event => update({ font: event.target.value as LyricFont })}>
      <option value="sans">系统默认</option><option value="serif">宋体</option><option value="rounded">微软雅黑</option>
    </select></label>
    <div className="desktop-lyric-stepper" role="group" aria-label="歌词时间校准">
      <button type="button" disabled={preferences.delayMs <= -5000} onClick={() => update({ delayMs: preferences.delayMs - 100 })}>提前</button>
      <output aria-label="歌词偏移">{preferences.delayMs > 0 ? '+' : ''}{preferences.delayMs} ms</output>
      <button type="button" disabled={preferences.delayMs >= 5000} onClick={() => update({ delayMs: preferences.delayMs + 100 })}>延迟</button>
    </div>
    {preferences.mode === 'clear' && <label>原文颜色 <input type="color" value={preferences.color} onChange={event => update({ color: event.target.value })}/></label>}
    {open && <button type="button" className="desktop-lyric-close" onClick={() => void bridge.show(false)}>关闭桌面歌词</button>}
  </fieldset>
}
