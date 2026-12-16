# 轻薄玻璃与播放器布局检查

完整工程：D:/Projects/glass-music。日期：2026-12-14。

## 已完成

- 主页只保留顶部“每日推荐”标题；移除原“为你而来”和重复的小标题，将可用的刷新操作迁移至顶部工具区。
- Cover Flow 整组上移：900×620 为 24.8px，1280×816 为 32.65px，1920×1080 为 43.2px。保留原阵列几何、倒影、拖拽与封面微倾斜。
- 歌词内容右移：上述窗口分别为 18px、25.6px、32px；队列展开时采用更小的内边距。保留左侧字号胶囊。
- 常规主页播放条由 128px 改为 80px。900×620 同时展开侧栏与队列时采用 104px 的紧凑布局，保留歌名与核心控制；测得歌名区域宽 146.4px。
- 合并 95 条旧材质声明，清除全局内容对比度滤镜及叠加重阴影。glass-panel.css 统一定义材质，glassPanel.ts 仅输出语义类名；定位规则归回布局样式。
- 播放条 20% 深色填充 / 20px 模糊；侧栏 32% / 24px；弹层 84% / 28px。使用低对比边缘、轻微内高光和静态阴影。播放条内部采用局部柔和衬底，不嵌套大面积模糊。
- 全屏封面、歌词与主控制区继续直接展示在专辑环境色背景上；只有辅助胶囊和需要容器的弹层使用玻璃。Logo 文件未修改。

## 前后实际截图

截图来自实际 Electron 工程；封面、推荐歌曲、账号和歌词使用隔离测试数据，不是线上账号内容。材质对比场景采用相同测试素材，标题变化为本轮另外授权的调整。

| 区域 | 修改前 | 修改后 |
| --- | --- | --- |
| 主页播放条与侧栏 | ![修改前：主页与侧栏](data/glass-before-home-bright.png) | ![修改后：主页与侧栏](data/glass-after-home-bright.png) |
| 队列与播放条 | ![修改前：队列](data/glass-before-queue-busy.png) | ![修改后：队列](data/glass-after-queue-busy.png) |

最终主页：![每日推荐单标题与薄播放条](data/glass-after-home-1280.png)

最小窗口与队列：![900×620 展开队列](data/glass-after-queue-900.png)

全屏模式：[Cover Flow](data/design-coverflow-1920.png)、[歌词页](data/design-lyrics-1920.png)。

## 实际验证

- 类型检查及生产构建通过；24 项已有性能、歌词、队列、配色测试通过。
- 明亮、深色、鲜艳、复杂封面四种场景；主页及队列截图；侧栏反复折叠；900×620 下队列展开；音源设置；两种全屏模式与收起；减少透明度、减少动态效果及高对比回退通过。
- 全屏三种窗口 × 冷色/暖色/黑白封面共九组布局；单一播放控制区、无歌词横向溢出、控件与歌曲信息不重叠。
- 可见按钮标签检查无缺失；10 次 Tab 操作焦点保持在全屏对话框内；减少透明度时玻璃模糊为 none。
- 真实鼠标拖拽切歌及展开/收回检查通过；飞行阶段背景层透明、缩放起点匹配当前迷你封面。详见 data/player-gesture-ui.json。

文字对比度抽查：隐藏目标文字后等待实际重绘，采集背景，归一化 PNG 像素比例，计算半透明前景在三个背景位置的对比度。仅覆盖采样位置，不代表整应用所有像素或所有封面都通过认证。上下渐隐区不作为普通阅读区抽查。

| 文字 | 九组场景最低值 | 检查阈值 |
| --- | --- | --- |
| artist | 5.51:1 | 4.5:1 |
| time | 6.91:1 | 4.5:1 |
| fontPercent | 6.59:1 | 4.5:1 |
| currentLyric | 15.00:1 | 3:1 |
| translation | 6.24:1 | 4.5:1 |
| inactiveLyric | 4.45:1 | 3:1 |
| inactiveTranslation | 5.29:1 | 4.5:1 |

## ADS / HIG 判断与边界

按本工程指定的 Apple Design Skill 检查，并将原则用于 Windows/Electron；这是 CSS 玻璃，并非 Apple 原生材质或官方认证。依据本地 design/apple-design/references/hig/layout.md、accessibility.md（Vision）、typography.md、color.md、materials.md、motion.md 以及 cross-platform.md。

本轮所查的布局、信息层级、材质层次、文字抽样、键盘焦点和减少效果设置通过。不能据此声称整个应用“100% 符合 ADS”。未执行 Windows 屏幕阅读器完整验收、200% 系统缩放验收，也未覆盖所有显示器、DPI、HDR 和显卡。

判断：具有可用内测版的基础，尚不能称为完成的多平台正式发布版。源码中其他平台仍有演示推荐或未接入的播放路径；本轮没有重验真实在线音源、过期登录与断网恢复，也未做长时间播放和跨显卡帧率验收。这些是下一阶段的发布验证，不用继续增加视觉装饰。

详细数据：data/glass-material-before.json、data/glass-material-after.json、data/player-design-audit.json、data/player-gesture-ui.json。
