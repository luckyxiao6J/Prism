# 全屏歌词页与配色重构 · 2026-12-14

实际修改工程：D:\Projects\glass-music。已核对 package.json 的 Electron 主进程入口、src/main、preload、真实 AudioPlayer、Zustand 队列及 renderer；截图来自完整 Electron 构建，不是早期 HTML 预览。

## 完成内容

- 歌词模式使用约 40:60 的网格。网格负责封面与控制区的目标尺寸和位置；同一个封面和同一个 PlayerBar 通过 Motion 的 transform 弹簧在两种模式的位置之间移动，没有重复控制台。
- 左栏顺序：正方形封面 → 左对齐歌曲信息 → 整栏细进度与下置时间 → 白色主播放键/次级操作 → 音源、队列与音量。保留 56px 主按钮及 40px 次级点击区域。
- 歌词模式彻底隐藏倒影。Cover Flow 的倒影变淡并收短，所有最终截图均检查它的可见末端早于歌名顶部；CoverFlowScene 的阵列和指针/惯性逻辑未改动。
- 右栏自然换行、当前行居中、原文/翻译分组、上下 9% 渐隐。字号 22–48px、单击/键盘跳转、滚轮浏览和自动恢复跟随保留。小窗口打开队列时也不会静默限制字号。
- 顶部按钮去掉黑色圆盘材质。移除星尘与旧灰雾背景规则，封面配色成为全屏背景唯一的内容来源。
- 新配色按色相分桶和面积评分保留主色、辅色、点缀色；过滤黑白/透明像素，约束饱和度与亮度，黑白封面回退协调的深蓝灰。没有把蓝色和暖棕色平均成灰。
- 48×48 采样在空闲阶段运行，按封面缓存最多 96 项；保留上一张配色直到新结果完成，通过静态渐变层的 opacity 交接，减少动态效果设置下立即更新。

## 实际验证

- npm run typecheck、npm run build：通过。
- 配色、歌词解析、CSS 交互性能约束、播放队列：24 项测试通过。
- tests/lyrics-unit-ui.cjs：三个尺寸（900×620、1280×816、1920×1080）× 三种封面 × 两种模式，共 18 个布局检查；另有队列截图。
- 使用真实 HTMLAudioElement 解码并播放本地静音 PCM WAV，检查播放、暂停、时间推进、进度与音量、静音。模式切换保持同一个音频实例；音源设置面板可打开关闭。
- 长句、双语、22–48px 字号、48px+最小窗口+队列：无横向溢出；歌词点击跳转、滚动后恢复跟随、倾斜中立即点击、快速往返切换、减少动态/透明设置通过。
- 三张验证封面反复跨尺寸和模式切换，48×48 采样共 3 次，缓存生效。
- tests/player-gesture-ui.cjs：真实鼠标拖拽从队列索引 0 切至 2，仍保持 Cover Flow；正常收起完成。展开源点误差 0.0347 CSS px。
- 收回落点误差 0.0310 CSS px。飞行中背景 opacity=0，dialog/surface 均透明，无不透明灰色过渡层。
- tests/player-final-captures.cjs：最后构建对三类封面、三种尺寸重新截取两种模式，并验证短倒影不覆盖歌名。

原始结果：data/lyrics-unit-ui.json、data/player-gesture-ui.json、data/lyrics-large-type-ui.json、data/player-final-captures.json。

## 最终截图（真实应用，验证封面/歌词）

| 封面 | 歌词模式 | Cover Flow |
| --- | --- | --- |
| 冷色＋暖色点缀 | [查看](data/lyrics-unit-cold-1280.png) | [查看](data/coverflow-unit-cold-1280.png) |
| 暖色 | [查看](data/lyrics-unit-warm-1280.png) | [查看](data/coverflow-unit-warm-1280.png) |
| 黑白 | [查看](data/lyrics-unit-mono-1280.png) | [查看](data/coverflow-unit-mono-1280.png) |
| 最小窗口 | [暖色](data/lyrics-unit-warm-900.png) | [黑白](data/coverflow-unit-mono-900.png) |
| 最小窗口＋48px＋队列 | [查看](data/lyrics-unit-queue-900.png) | — |

## 尚未验证与边界

本轮没有使用真实账号的在线网易云流地址、VIP 权限或跨平台音源验证；媒体验证使用真实音频元素和本地静音 WAV，账号、歌词、封面为可重复的测试数据。其余在线接口实现未变。没有宣称全部音源已接入。

没有覆盖所有显示器缩放比例、HDR、多屏切换和不同显卡。没有本轮 GPU 呈现帧率的完整统计，不能据此承诺始终 60 FPS。

最小窗口中同时打开队列并选用 48px 时，很长的当前句可能高于歌词视口，需要滚轮浏览；不会横向溢出，也不会压住控制区。
