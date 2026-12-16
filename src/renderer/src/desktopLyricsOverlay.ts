import { defaultLyricPreferences } from '../../shared/desktop-lyrics'
import prismLogo from './assets/prism.svg'
import './desktop-lyrics.css'

const bridge = window.desktopLyricOverlay
const root = document.querySelector<HTMLElement>('#overlay')!
const surface = document.querySelector<HTMLElement>('#surface')!
const controls = document.querySelector<HTMLElement>('#controls')!
const lines = document.querySelector<HTMLElement>('#lines')!

const artwork = document.querySelector<HTMLImageElement>('#cover')!
let artworkUrl = ''
artwork.onerror = () => { if (artwork.getAttribute('src') !== prismLogo) artwork.src = prismLogo }
const syncVisibility = () => { root.dataset.hidden = String(document.hidden) }
document.addEventListener('visibilitychange', syncVisibility)
syncVisibility()
const unlock = document.querySelector<HTMLButtonElement>('#unlock')!
const previous = document.querySelector<HTMLButtonElement>('#previous')!
const toggle = document.querySelector<HTMLButtonElement>('#toggle')!
const nextTrack = document.querySelector<HTMLButtonElement>('#next')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let preferences = defaultLyricPreferences
let lastAppearance = ''
let lastLine = ''
let lastTheme = ''
let press: { id: number; x: number; y: number } | undefined
let dragging = false
let moveFrame = 0
let interactive = false
let released = false

function acceptPointer(accept: boolean) {
  if (interactive === accept) return
  interactive = accept
  bridge.hover(accept)
}

function showControls(show: boolean) {
  root.dataset.hovered = String(show)
  controls.inert = !show || preferences.locked
}

function renderLines(current: string, secondary: string) {
  const row = document.createElement('div')
  row.className = 'lyric-pair'
  const original = document.createElement('p')
  original.className = 'original'
  original.textContent = current
  row.append(original)
  if (secondary) {
    const caption = document.createElement('p')
    caption.className = 'secondary'
    caption.textContent = secondary
    row.append(caption)
  }
  lines.replaceChildren(row)
  if (!reduced.matches) row.animate(
    [{ opacity: .15, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }],
    { duration: 190, easing: 'ease-out' }
  )
}

bridge.receive((next, frame) => {
  const appearance = [next.mode, next.locked, next.size, next.color, next.font, next.followCover].join(':')
  if (appearance !== lastAppearance) {
    const lockChanged = next.locked !== preferences.locked
    preferences = next
    lastAppearance = appearance
    root.dataset.mode = next.mode
    root.dataset.font = next.font
    root.dataset.locked = String(next.locked)
    root.style.setProperty('--lyric-size', next.size + 'px')
    root.style.setProperty('--lyric-color', next.color)
    root.dataset.followCover = String(next.followCover)
    unlock.title = next.locked ? '解锁位置' : '锁定位置'
    unlock.setAttribute('aria-label', unlock.title)
    unlock.setAttribute('aria-pressed', String(next.locked))
    if (lockChanged) {
      if (press) finishDrag('cancel')
      showControls(false)
      root.dataset.edge = 'false'
      acceptPointer(false)
    }
  }

  root.dataset.hasSong = String(frame?.hasSong === true)
  const theme = frame ? [frame.theme, frame.accent, frame.glow, frame.playing, frame.canToggle, frame.canSkip].join(':') : ''
  if (theme !== lastTheme && frame) {
    lastTheme = theme
    root.dataset.theme = frame.theme
    root.dataset.playing = String(frame.playing)
    root.style.setProperty('--accent', frame.accent)
    root.style.setProperty('--glow', frame.glow)
    previous.disabled = nextTrack.disabled = !frame.canSkip
    toggle.disabled = !frame.canToggle
    const label = frame.playing ? '暂停' : '播放'
    toggle.setAttribute('aria-label', label)
    toggle.title = label
  }
  const cover = next.mode === 'island' ? frame?.cover || prismLogo : ''
  if (cover !== artworkUrl) {
    artworkUrl = cover
    if (cover) artwork.src = cover
    else artwork.removeAttribute('src')
  }
  const secondary = frame?.translation
  const key = [frame?.key, next.mode, secondary].join(':')
  if (key !== lastLine) {
    lastLine = key
    renderLines(frame?.current || '等待播放', secondary || '')
  }
})

document.addEventListener('pointermove', event => {
  if (press) return
  const overControls = controls.contains(event.target as Node)
  const overSurface = surface.contains(event.target as Node)
  if (preferences.locked) {
    const bounds = surface.getBoundingClientRect()
    const hit = unlock.getBoundingClientRect()
    const nearButton = Math.abs(event.clientX - (hit.x + hit.width / 2)) <= 18 &&
      event.clientY >= bounds.bottom - 12 && event.clientY <= hit.bottom + 3
    const atEdge = event.clientX >= bounds.right - 48 && event.clientX <= bounds.right + 4 &&
      event.clientY >= bounds.top - 4 && event.clientY <= bounds.top + 34
    const reveal = atEdge || nearButton
    root.dataset.edge = String(reveal)
    controls.inert = !reveal
    acceptPointer(nearButton)
    return
  }
  if (!overControls && !overSurface) released = false
  showControls(!released && (overControls || overSurface))
  acceptPointer(!released && (overControls || (overSurface && !preferences.locked)))
})
document.documentElement.addEventListener('pointerleave', () => {
  released = false
  showControls(false)
  root.dataset.edge = 'false'
  if (!press) acceptPointer(false)
})

surface.addEventListener('pointerdown', event => {
  if (preferences.locked || event.button !== 0 || press) return
  event.preventDefault()
  press = { id: event.pointerId, x: event.clientX, y: event.clientY }
  surface.setPointerCapture(press.id)
  showControls(true)
})
surface.addEventListener('pointermove', event => {
  if (!press || moveFrame) return
  if (!dragging) {
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 4) return
    dragging = true
    root.dataset.dragging = 'true'
    bridge.drag('start', reduced.matches)
  }
  moveFrame = requestAnimationFrame(() => {
    moveFrame = 0
    if (dragging) bridge.drag('move', reduced.matches)
  })
})
function finishDrag(action: 'end' | 'cancel') {
  if (!press) return
  const { id } = press
  press = undefined
  cancelAnimationFrame(moveFrame)
  moveFrame = 0
  if (surface.hasPointerCapture(id)) surface.releasePointerCapture(id)
  if (dragging) {
    dragging = false
    root.dataset.dragging = 'false'
    released = true
    bridge.drag(action, reduced.matches)
  } else if (action === 'end') return
  showControls(false)
  acceptPointer(false)
}
surface.addEventListener('pointerup', () => finishDrag('end'))
surface.addEventListener('pointercancel', () => finishDrag('cancel'))
surface.addEventListener('lostpointercapture', () => finishDrag('cancel'))

previous.onclick = () => bridge.playback('previous')
toggle.onclick = () => bridge.playback('toggle')
nextTrack.onclick = () => bridge.playback('next')
unlock.onclick = () => bridge.configure({ locked: !preferences.locked })
document.querySelector<HTMLButtonElement>('#close')!.onclick = () => bridge.close()
bridge.ready()
