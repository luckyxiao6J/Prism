# 封面尺寸与歌词高亮交接验证

修改范围：完整工程 D:/Projects/glass-music。背景、Logo、CoverFlowScene 排列、透视、拖拽和惯性代码未改。

## 实现
- player-cloudy.css 的 --unit-cover 为响应式尺寸来源；NowPlaying 按不可见槽位测量，传递实际像素尺寸给封面。移除 styles.css、camera-layout.css、player-transitions.css 中旧 --cover-size 默认值。
- 测量槽位与真实歌曲信息均预留 84px；标题预留 2.6em（两行）。移除对歌曲名称和歌手的测量 effect 依赖。
- 歌词原文使用恒定 650 字重，以左侧为基准从 1 到 1.05 缩放；opacity 从 .68 到 1。翻译仅从 .65 到 .92 提亮。
- Motion 使用 300ms 缓动 [.22,1,.36,1]；歌词滚动使用相同缓动。每次新目标取消旧滚动，不继承追赶速度。
- 行容器预先保留 1.05 倍横向空间，高亮不改变行高或换行。缓存 offsetTop/offsetHeight，动画不测量视觉边界。
- seekRequest 变化或索引跨越多行时直接对齐最新目标；手动滚动保留控制权，2 秒闲置后恢复。
- 增加动态偏好监听，运行中开启减少动态效果后取消缩放与滚动动画。

## 验证
- 类型检查及生产构建通过。
- lyrics.test.mjs、cover-flow-physics.test.mjs 共 7 项通过。
- lyrics-unit-ui.cjs：900×620、1280×816、1920×1080，冷/暖/黑白封面，两种模式、队列避让、字号上下限、中文长句与英文长句、双语、真实静音 PCM 的播放/暂停/进度/音量、点击歌词、手动滚动恢复、反复模式切换、倾斜点击通过。展开收回背景透明；落点误差约 0.026px。该轮在最后的动态偏好修复前执行。
- 最终 cover-lyrics-handoff-ui.cjs：3 种窗口 × 2 种模式 × 2 种队列状态 × 3 种图片比例，共 36 组，封面正方形且各组内封面与控制区位置差小于 0.5 CSS px。包含超长歌名。
- 最终高亮采样：约 70ms 时新句 opacity .912234，旧句 .767766；结束后分别为 1 与 .68。高亮前后 offsetTop/offsetHeight 相等。
- 最终快速前后 seek、手动滚动恢复、动态减少动作、多行时间戳分组、40ms 密集时间戳、实际 songId 切换与阅读焦点检查通过。
- 原始结果：data/lyrics-unit-ui.json、data/cover-lyrics-handoff-ui.json。

## 实际截图与录屏
- data/lyrics-unit-cold-1280.png：正常歌词窗口，使用测试封面与歌词。
- data/lyrics-unit-queue-900.png：最小窗口、队列打开、大字号。
- data/lyrics-handoff.webm：实际 Electron 渲染帧录制，测试进度驱动的歌词交接。录屏经过截图与 canvas 编码，不能据此推断设备实际帧率。

本轮未验证在线音源、其他 DPI、所有设备的帧率，也未重新打包安装器。
设计依据：design/apple-design/references/hig/layout.md 的 Visual hierarchy；motion.md 的 Providing feedback；typography.md 的 Conveying hierarchy。1.05、300ms、84px 是本工程实现选择。