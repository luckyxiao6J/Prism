# 播放队列模式与控制台（2026-12-14）

原始顺序存在 originalQueue，实际播放顺序存在 playQueue。模式切换由一个原子 Zustand 更新同时通知 Cover Flow 和待播清单。

| 模式 | 队列行为 | 当前歌曲与音频 |
| --- | --- | --- |
| list | 从 originalQueue 中定位当前歌，循环旋转到第 0 首；ABCDE 正在 C 时恢复 CDEAB | 保持当前媒体对象、URL、进度和暂停状态 |
| shuffle | Fisher-Yates 洗牌副本，再把当前歌移到第 0 首；避免重复上次完整顺序，也避免初次随机碰巧等于原列表的循环顺序 | 保持当前歌曲，不重取播放地址 |
| single | 保持 playQueue 的数组引用、顺序和当前索引 | 已存在的 Audio.loop 设为 true；切回其他模式设为 false |

下一首、上一首和自动结束都沿 playQueue 的实际顺序行走。随机模式不再在每次“下一首”时重新随机取索引，因此 UI 展示的下一张封面和实际下一首始终一致。

原始队列仅在选择新歌单/搜索结果来源时替换；清空待播清单会同时清空两个队列，模式切换不能让已清空歌曲复活。新媒体请求仍按 requestId 隔离；请求进行中切换模式不会让旧响应恢复旧队列。

只有当前歌与一首其他歌曲时，把当前歌固定第一后，剩余顺序只有一种；无法每次都不同。代码仅在存在其他不同尾部排列时执行防重复交换。

## Zustand Actions（实际源码）

lastShuffle 是 create 回调内部的局部数组，不会作为共享认证或凭证状态保存。以下片段来自 [usePlayerStore.ts](src/renderer/src/usePlayerStore.ts)，包含三个具名 Action 和模式按钮轮换逻辑：

```ts
setPlayMode: mode => {
    if (!['list', 'single', 'shuffle'].includes(mode)) return
    const state = get()
    if (mode === 'single') { set({ playMode: mode }); return }
    const original = state.originalQueue.length ? state.originalQueue : state.playQueue
    const playQueue = mode === 'list'
      ? listQueueFrom(original, state.currentSong?.id)
      : shuffleQueueFromCurrent(original, state.currentSong?.id, lastShuffle.length ? lastShuffle : listQueueFrom(state.playQueue, state.currentSong?.id))
    if (mode === 'shuffle') lastShuffle = playQueue
    // One atomic update notifies both views; keep the current media object and clock intact.
    set({ playMode: mode, originalQueue: state.originalQueue.length ? state.originalQueue : original.slice(),
      playQueue, currentIndex: state.currentSong ? playQueue.findIndex(track => track.id === state.currentSong!.id) : -1 })
  },
  setListMode: () => get().setPlayMode('list'),
  setSingleMode: () => get().setPlayMode('single'),
  setShuffleMode: () => get().setPlayMode('shuffle'),
  togglePlayMode: () => {
    const next = { list: 'single', single: 'shuffle', shuffle: 'list' } as const
    get().setPlayMode(next[get().playMode])
  },
```

## 洗牌与循环重排

[queueOrder.ts](src/renderer/src/queueOrder.ts) 的完整算法：

```ts
export type PlayMode = 'list' | 'single' | 'shuffle'
type Identified = { id: number }

/** Restore original cyclic order without mutating its source. */
export function listQueueFrom<T extends Identified>(original: readonly T[], currentId?: number): T[] {
  const index = currentId === undefined ? 0 : original.findIndex(track => track.id === currentId)
  return index > 0 ? [...original.slice(index), ...original.slice(0, index)] : original.slice()
}

/** Unbiased Fisher-Yates on a copy; the original array is never shuffled. */
export function fisherYates<T>(original: readonly T[], random: () => number = Math.random): T[] {
  const shuffled = original.slice()
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

export function shuffleQueueFromCurrent<T extends Identified>(original: readonly T[], currentId?: number, previous: readonly T[] = [], random: () => number = Math.random): T[] {
  const shuffled = fisherYates(original, random)
  const current = shuffled.findIndex(track => track.id === currentId)
  if (current > 0) shuffled.unshift(shuffled.splice(current, 1)[0])
  // Avoid repeating the last complete ordering when another ordering exists.
  // With a fixed current song and <=2 distinct tracks, a different tail cannot exist.
  if (shuffled.length === previous.length && shuffled.every((track, index) => track.id === previous[index].id)) {
    const other = shuffled.findIndex((track, index) => index > 1 && track.id !== shuffled[1]?.id)
    if (other > 1) [shuffled[1], shuffled[other]] = [shuffled[other], shuffled[1]]
  }
  return shuffled
}
```

AudioPlayer 在载入新音频时设置 loop，并在 playMode 变化时更新同一个音频对象的 loop。单曲结束的兜底路径通过 seekTo(0) 重播，不重新请求 URL。

## 浮动控制台

- [PlayerBar.tsx](src/renderer/src/PlayerBar.tsx)：独立的封面/信息、控制/进度、工具/音量三组 JSX；进度、音量与按钮分别 memo，删除百分比文本。
- [player-console.css](src/renderer/src/player-console.css)：常规高度 128px，25%/50%/25% 网格，28px 横向内边距，52px 封面，固定 24px 毛玻璃、白色细边框和内高光；进度滑块 10px，音量滑块 8px、轨道 40px。
- 狭窄主栏自动用两行布局，避免挤压或溢出。900×620、1280×816、1920×1080 的播放页布局均已检查。

## 验证

13 个队列逻辑测试及 3 个性能规则测试通过。界面回归验证了待播清单与 Cover Flow 的顺序、模式图标、同一个音频对象、单曲 loop、进度保留、下一首/上一首、滑块、静音及窄主栏布局。

界面验证使用模拟账号、模拟音频类和模拟曲目，不会调用真实音频网络。实际 HTMLAudioElement.loop 的行为由原生媒体元素执行；测试验证的是应用设置这个属性和不重建媒体对象的逻辑。
