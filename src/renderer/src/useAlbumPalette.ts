import { useEffect, useState } from 'react'
const neutral: [string, string] = ['rgb(120,120,120)', 'rgb(120,120,120)']
const colors = new Map<string, [string, string]>()

// Quantized saturated pixels avoid a gray average on covers with black borders.
function dominantColor(image: HTMLImageElement): [string, string] {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 24
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.drawImage(image, 0, 0, 24, 24)
  const { data } = context.getImageData(0, 0, 24, 24)
  const buckets = new Map<number, { weight: number; r: number; g: number; b: number }>()
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    if (max < 35 || min > 225 || data[i + 3] < 128) continue
    const weight = 0.1 + ((max - min) / 255) ** 2 * 2 + max / 255 * 0.2
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
    const bucket = buckets.get(key) || { weight: 0, r: 0, g: 0, b: 0 }
    bucket.weight += weight; bucket.r += r * weight; bucket.g += g * weight; bucket.b += b * weight
    buckets.set(key, bucket)
  }
  const score = (item: {weight:number;r:number;g:number;b:number}) =>{
    const saturation=(Math.max(item.r,item.g,item.b)-Math.min(item.r,item.g,item.b))/item.weight
    return Math.log2(item.weight+1)*(40+saturation)
  }
  const ranked = [...buckets.values()].sort((a,b)=>score(b)-score(a))
  const best = ranked[0]
  if (!best) return ['rgb(120,120,120)', 'rgb(120,120,120)']
  const rgb = (item: typeof best) => [item.r, item.g, item.b].map(v => Math.round(v / item.weight))
  const primary = rgb(best)
  const secondary=ranked.find(item=>rgb(item).reduce((sum,value,i)=>sum+(value-primary[i])**2,0)>3500)
  const muted=(source:number[])=>{
    const gray=source[0]*.2126+source[1]*.7152+source[2]*.0722
    const lift=Math.max(0,120-gray)
    return `rgb(${source.map(value=>Math.min(235,Math.round(gray*.3+value*.7+lift))).join(',')})`
  }
  return [muted(primary),muted(secondary?rgb(secondary):primary)]
}

export function useAlbumPalette(cover: string) {
  const [color, setColor] = useState<[string, string]>(neutral)
  const [status, setStatus] = useState('pending')
  useEffect(() => {
    if (!cover) { setColor(neutral); setStatus('fallback'); return }
    const cached = colors.get(cover)
    if (cached) { setColor(cached); setStatus('cached'); return }
    let cancelled = false
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      if (cancelled) return
      // Canvas readback is synchronous. Keep it outside the cover's entry frames.
      idle = requestIdleCallback(() => {
        if (cancelled) return
        try {
          const value = dominantColor(image)
          if (colors.size > 100) colors.clear()
          colors.set(cover, value); setColor(value);setStatus('sampled')
        } catch { setColor(['rgb(120,120,120)', 'rgb(120,120,120)']);setStatus('fallback') }
      }, { timeout: 800 })
    }
    image.onerror = () => { if (!cancelled){setColor(['rgb(120,120,120)', 'rgb(120,120,120)']);setStatus('fallback')} }
    let idle: number | undefined
    image.decoding = 'async'
    // The CDN thumbnail avoids decoding full-resolution artwork during a swipe.
    let url: URL
    try { url = new URL(cover, location.href) } catch { setColor(neutral); setStatus('fallback'); return }
    if (/(^|\.)music\.126\.net$/.test(url.hostname)) url.searchParams.set('param', '96y96')
    image.src = url.href
    return () => { cancelled = true; if (idle !== undefined) cancelIdleCallback(idle); image.onload = image.onerror = null }
  }, [cover])
  return { palette: color, status }
}
