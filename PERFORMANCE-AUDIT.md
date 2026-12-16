# 全局交互性能审计（2026-12-14）

> 后续更新：已进一步优化 Cover Flow 的 GPU 合成路径。以下旧记录保留作为第一轮对照，当前实现以 player-compositor.css 和 player-console.css 为准。

大面积环境光改用预绘制径向渐变和透明度呼吸，去掉两块接近整屏大小的 blur 滤镜及持续 transform；倒影改用 opacity 控制强度，移除图片滤镜；取消多余的 flow-visibility 合成提示。封面圆角、3D 几何和倒影联动保持不变。新浮动控制台保留单独的固定 24px 毛玻璃。

硬件合成、光栅化与 OpenGL 均处于 enabled 状态。隔离窗口对照测量（每个案例 105 次原生鼠标输入，单次采样）：

| 窗口 | rAF 中位数（前 → 后） | rAF P95（前 → 后） | >34ms 间隔数（前 → 后） |
| --- | --- | --- | --- |
| 1280×816 | 13.9 → 13.4 ms | 20.9 → 14.1 ms | 1 → 1 |
| 1920×1080 | 20.9 → 13.9 ms | 34.7 → 20.9 ms | 4 → 3 |

这些是本机采样，证明合成负担有所改善，不代表所有设备锁定固定帧率。原始结果见 [优化前消融](data/coverflow-gpu-ablation-before.json)、[优化后对照](data/coverflow-gpu-ablation-after.json)。


已修改实际项目源码，并完成构建、静态规则检查和隔离 Electron 界面回归。用户要求的 Apple 设计准则来自项目本地 design/apple-design/SKILL.md；保留现有 Windows 窗口约定、Cover Flow 几何参数及 Genie 定位。

| 核查项 | 发现与处理 |
| --- | --- |
| 鼠标移动与 React state | renderer 只有 CoverFlowScene 的 onMouseMove，以及 Cover Flow 拖动和歌词滚动条两处 onPointerMove；未发现原生 mousemove 监听，也未发现用 useState 存鼠标坐标。封面原先每个事件读取 getBoundingClientRect，现把输入合并到每个 requestAnimationFrame 一次，再更新 MotionValue。歌词手动滚动的状态只在进入浏览状态时设置一次。 |
| Hover 大面积模糊 | 未发现 Hover 改变 backdrop-filter 的有效规则或 hover:backdrop 工具类。保留播放条等功能区域固定 blur，不动画 blur、filter。旧的局部 drop-shadow Hover 声明也已清理。 |
| CSS 过渡与阴影 | 清理前不存在 transition: all。找到 14 处涉及背景、颜色、阴影或滤镜的旧 transition 声明；源码清理包含 90 条 Hover 绘制声明，含重复和已覆盖的旧规则。阴影与底色放在固定伪元素里，只过渡 opacity；键盘焦点和选中状态仍独立保留。 |
| 混合模式 | 移除旧 cover-flow-specular 的 screen 混合模式及一处多余 normal 声明。当前场景本来不渲染旧 specular 节点，因此它是清理项，不是本次持续重绘的主要元凶。 |
| 动画合成 | 为封面倾斜、光斑、卡片、卡包位移和高光层设置限定范围的 will-change。没有给整个应用或 3D 场景祖先批量添加 opacity 合成提示。GPU 提示不等于强制硬件保证。 |

额外确认的两个问题：

- VIP/SVIP 的 shimmer-text 动画持续改变 background-position。它在空闲时也造成重复 Paint。改为固定金色渐变、仅动画 opacity，并使用非线性的 ease-in-out。
- 卡包悬停原本 spring 动画更新容器 height，逐帧牵动侧栏布局。现在在展开前一次性预留空间，卡片用 transform 移动，收拢完成后再释放空间。最终卡包开合采样有 5 次 Layout，属于边界和测量事件，不再随 163 个采样帧逐帧改变高度。

播放栏的 currentTime/duration 订阅迁到独立 memo PlaybackProgress；音量订阅迁到 PlaybackVolume。进度 tick 不再让封面、播放按钮和工具区一同走 React 重渲染。原有暂停、定位、音量和快捷键动作保留。

封面显示修复：全部图像平面统一 24px 圆角、固定不透明底色和 overflow:hidden；暗色遮罩与高光继承同一裁切。移除外层 1px 边框与图片圆角叠加导致的内侧露底。裁切仅发生在 now-playing-artwork 内，倒影仍在它的兄弟节点，父级 3D 舞台与展开/收回轨迹保持 overflow:visible。界面检查确认 7 个图像平面的圆角、暗色遮罩、边框和载入状态一致。

## Chromium 时间线对照

同一台机器、隔离模拟账号和同一封面、相同录制脚本。每个场景约 2–3 秒，鼠标场景使用 150 步原生输入。此处 Paint 是 Chromium 主线程绘制事件数，不是 FPS；rAF 间隔也不能代替 GPU 实际呈现帧率。单次采样用于验证重复重绘是否消失，不能据此保证所有机器都达到固定帧率。

| 场景 | Paint 次数（前 → 后） | Paint CPU（前 → 后） | Layout 次数（前 → 后） | rAF P95（前 → 后） |
| --- | --- | --- | --- | --- |
| idle | 686 → 1 | 221.97 → 0.06 ms | 1 → 1 | 7.1 → 7.1 ms |
| navigation-hover | 1196 → 116 | 216.78 → 17.45 ms | 0 → 0 | 7.1 → 7.1 ms |
| cover-tilt | 388 → 2 | 101.54 → 0.27 ms | 0 → 0 | 14.1 → 20.7 ms |

主要改善是绘制负担减少。最终一次封面倾斜采样的 rAF P95 为 20.7ms，清理前为 14.1ms；中位数均约 13.8ms。尾部帧间隔仍有波动，因此不能宣称帧率提升或已经锁定 60fps。Style 仍需随 MotionValue 与 CSS 动画更新，这不等于 Paint 已完全消失。静态毛玻璃仍有合成成本，本次没有测量 GPU 驱动内部耗时。

原始记录：

- [清理前结果](data/performance-before.json)、[最终结果](data/performance-final.json)
- [空闲清理前 trace](data/performance-before-idle-trace.json)、[空闲最终 trace](data/performance-final-idle-trace.json)
- [封面倾斜清理前 trace](data/performance-before-cover-tilt-trace.json)、[封面倾斜最终 trace](data/performance-final-cover-tilt-trace.json)
- [卡包最终 trace](data/performance-final-wallet-hover-trace.json)

trace 可在 Chromium DevTools Performance 中载入。测试未调用真实登录、真实歌曲播放或真实第三方歌单接口。

## 清理后的关键代码

鼠标输入只写 ref，并且每帧合并一次；具体旋转继续由 useTransform/useSpring 驱动：

```tsx
const scheduleTilt = (x: number, y: number) => {
    tiltPointer.current = { x, y }
    if (tiltFrame.current !== null) return
    tiltFrame.current = requestAnimationFrame(() => {
      tiltFrame.current = null
      const rect = hitTarget.current?.getBoundingClientRect()
      if (!rect || !rect.width || !rect.height) return
      // Read stable hit geometry once per frame; never store coordinates in React.
      pointerX.set(Math.max(-1, Math.min(1, (tiltPointer.current.x - rect.left - rect.width / 2) / (rect.width / 2))))
      pointerY.set(Math.max(-1, Math.min(1, (tiltPointer.current.y - rect.top - rect.height / 2) / (rect.height / 2))))
    })
  }
```

固定高光与阴影不在 Hover 中改变其绘制参数：

```css
:where(.music-console,.platform-card,.camera-device-card)::after {
  content:''; position:absolute; inset:0; border-radius:inherit;
  pointer-events:none;
  box-shadow:inset 0 1px 0 #ffffff26,0 20px 40px #0006;
  opacity:0; transition:opacity .2s ease;
}
:where(.music-console,.platform-card):hover::after,
.darkroom-device:hover .camera-device-card::after { opacity:1; }
```

完整实现：

- [CoverFlowScene.tsx](src/renderer/src/CoverFlowScene.tsx)：输入合并、MotionValue、稳定点击区域、随机模式封面阵列。
- [interaction-performance.css](src/renderer/src/interaction-performance.css)：固定 Hover 图层、合成提示、统一图像裁切。
- [PlayerBar.tsx](src/renderer/src/PlayerBar.tsx)：进度与音量订阅隔离。
- [SidebarAccount.tsx](src/renderer/src/SidebarAccount.tsx)：卡包的布局空间边界处理。
- [brand-polish.css](src/renderer/src/brand-polish.css)：会员金色文字动画。

## 验证与边界

- npm run build：TypeScript 与 Electron/Vite 构建通过。
- 8 个性能规则、封面手势与惯性测试通过。
- player-breathing-ui：900×620、1280×816、1920×1080；封面裁切、随机模式侧封面及选歌、歌词渐隐、倾斜倒影联动与立即点击、实际播放条收回终点、系统减少动态效果和透明度设置通过。
- account-wallet-ui：多平台卡片堆叠/展开、10px 抬升、鼠标及键盘选择、平台歌单隔离、独立注销、三种窗口尺寸和可访问性设置通过。

这不是全程序长期 CPU/GPU 分析。侧栏按钮折叠的 width 动画和新建歌单点击菜单的 height 动画属于原先指定的结构性点击交互，本轮保留；它们不是指针移动或悬停驱动。后续新增 Hover 或重复 CSS 动画会受到 interaction-performance.test.cjs 的规则检查。
