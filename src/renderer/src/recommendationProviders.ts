import type { SongSource, MusicSource } from '../../shared/search'
import { platformNames } from '../../shared/recommendations'

const colors: Record<MusicSource, [string, string]> = { netease: ['#6b3045', '#211d31'], qq: ['#2b6961', '#182b35'], kugou: ['#30598b', '#2a2440'], spotify: ['#3e6b46', '#162e2c'], apple: ['#834b61', '#34223d'] }
const titles = ['夜航序曲', '城市漫游', '白昼梦', '慢慢靠近', '暮色电台', '海风来信', '雨后的街角', '星际回声', '远方的灯', '静谧时分', '沿途风景', '午夜散步', '温柔的频率', '日落之前', '月光留声', '夏日片段', '回到此刻', '山间信号', '晨光奏鸣', '不眠的海']
function mockCover(platform: MusicSource, index: number): string {
  const [a, b] = colors[platform]
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="' + (100 + index * 7) + '" cy="170" r="135" fill="none" stroke="white" stroke-opacity=".15" stroke-width="1"/><circle cx="260" cy="270" r="105" fill="none" stroke="white" stroke-opacity=".2"/><path d="M0 300Q160 100 400 220" fill="none" stroke="white" stroke-opacity=".3"/><text x="32" y="55" fill="white" fill-opacity=".65" font-family="sans-serif" font-size="12" letter-spacing="5">PRISM / PREVIEW</text><text x="30" y="360" fill="white" fill-opacity=".7" font-family="sans-serif" font-size="46">' + String(index + 1).padStart(2, '0') + '</text></svg>'
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
export async function fetchPlatformRecommendations(platform: MusicSource, limit: number): Promise<SongSource[]> {
  if (platform === 'netease') {
    const response = await window.musicAuth.getDailyRecommendations(limit)
    if (!response.ok) throw new Error(response.error)
    return response.data.slice(0, limit).map(track => ({ platform, track, demo: false }))
  }
  // Only connected platforms are requested. These previews do not simulate login or playback.
  return Array.from({ length: limit }, (_, index) => ({ platform, demo: true, track: {
    id: -((Object.keys(colors).indexOf(platform) + 1) * 1000 + index + 1),
    name: titles[index % titles.length] + ' · ' + platformNames[platform], artists: 'Prism Studio',
    album: '平台推荐预览', cover: mockCover(platform, index), duration: 180 + index * 3
  } }))
}
