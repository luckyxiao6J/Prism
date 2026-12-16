# Prism 歌词动态与队列居中交付

本次修改、构建和验证对象：D:/Projects/glass-music 的源码构建版本。未重新打包或覆盖当前安装版本。
参考用户提供的本地 ae80bdd2455cb066ae0c3b37b53da2e3.mp4；用户已确认与 B 站链接为同一视频。B 站浏览访问未获授权，没有绕过该限制。

## 实际修改

- music-service / netease-api 优先读取现有依赖的 lyric_new，接入 YRC 与对应译文；旧接口回退。未升级依赖。
- lyrics.ts 新增真实毫秒词时间轴解析，保留标点、同时间多行和翻译。没有 YRC 时使用原 LRC 整句高亮，不按字数伪造时序。
- playbackLyricClock / useLyricClock 复用原生 Audio 的 currentTime，一个可见且播放中的动画帧采样器。React 仅在歌词索引改变时更新；暂停、页面隐藏和卸载时停止采样。
- TimedLyricText 对当前及相邻重叠句的局部词遮罩着色，蓝色 #91cfff；唱词轻抬最高 2.2px、词缩放最高 1.035。已结束词不反复写样式。
- 当前句保留 1.12 倍和较强字重；换句明暗与缩放交接约 300ms。可见邻近行的固定离焦层与分层跟随增强空间感，远处行不建立持续动画。
- 行跟随约 420ms 起，按距离增加延迟，最大延迟 175ms；新的跳转和换句中断旧动画。缩放、抬升不修改字号和行高。原字号调节、手动滚动及两秒恢复保留。
- 1280px 及以上且队列打开时，歌词原文与翻译实际文字居中，缩放锚点随之居中；关闭队列恢复左对齐。小窗口继续抽屉回退，避免将歌词挤成窄列。
- 本轮未改封面、背景、控制区、屏风角度和 Cover Flow 交互。

## 验证结果

- 类型检查及源码构建通过；完整测试 141 项通过，0 失败。日志：data/timed-lyrics-unit-tests.txt。
- 实际只读请求取得《春泥 / 庾澄庆》314 个真实词时间标签，业务响应 200；此处核对的是有效歌词内容，不以 200 单独认定功能成功。记录：data/yrc-live-probe.json。
- 隔离 Electron 窗口使用上述真实歌词数据和本地静音 PCM，经现有 AudioPlayer 正常计时；不是网易云真实歌曲音频试听，不验证听歌计数；0 次 scrobble 请求。
- 1440×900、1280×816、1920×1080 下，队列打开后的实际文字中心与窗口中心偏差最大约 0.24px。900×620 保留抽屉与左对齐。
- 22、28、48px 字号；中文长句、英文长句、无空格长词、双语共 12 种补充组合；没有观察到横向越界。非常长的多行内容可能超过一屏高度，需要正常浏览，不人为缩小字号。
- 原生时钟与词遮罩本轮最大采样误差 8.92ms；暂停冻结、快速跳转、密集时间戳、手动滚动恢复、动态减少效果与无逐词数据回退均通过。
- 一次本机控制采样中：暂停后 0 次 Layout / Paint；自然播放加持续鼠标移动时帧间隔 P95 约 7.1ms，超过 34ms 的帧为 0。播放时 22 次 Layout、964 次 Paint（包含换句和文字遮罩），不宣称零绘制开销。
- GC 后 JS 堆约 12.7MB；29 行中仅 34 个逐词节点、13 个原文/译文离焦层。这不是整个 Electron 进程总内存，也不能保证所有硬件无卡顿。
- 界面测试前两次因测试夹具等待条件和翻译时间戳格式错误中断；修正夹具后完整通过，没有将中断结果计为通过。详见 data/timed-lyrics-ui.json。

## 实际画面

- 队列关闭：data/timed-lyrics-1440-closed.png
- 队列展开：data/timed-lyrics-1440-open.png
- 窗口短录屏：data/timed-lyrics-reference.webm，1440×900，解码时长约 9.46 秒。
- 最终短片使用 CDP 获取本测试窗口的合成帧，Canvas MediaRecorder 以 30fps 编码。12.28 秒采集期间接收并绘制 651 帧、跳过 310 帧；仅录制此测试窗口，未捕获桌面。早期低帧率逐张抓取片段已被此版替换。
- 已解码核查画面及队列开合，预览：data/timed-lyrics-video-sheet.png。录屏采用测试封面、测试曲名与真实歌词数据，音轨为静音，不能据此声称已完成真实歌曲音画同步试听或与参考视频逐帧相同。

实现涉及：src/shared/auth.ts、src/main/music-service.ts、src/main/netease-api.ts、src/renderer/src/{lyrics.ts,AudioPlayer.tsx,playbackLyricClock.ts,useLyricClock.ts,TimedLyricText.tsx,SyncedLyrics.tsx,lyric-reference.css,main.tsx}。
