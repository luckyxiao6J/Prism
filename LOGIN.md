# 网易云扫码登录：运行与代码索引

本模块直接在 Electron 主进程调用 NeteaseCloudMusicApi，不需要另外部署 HTTP 服务。
已安装 NeteaseCloudMusicApi 4.34.1 和 axios。小写 neteasecloudmusicapi 在 npm 中不存在，代码使用实际包名。

## 启动与手动验收

1. 关闭旧播放器窗口及原来的开发服务，双击项目根目录 start-dev.cmd。
2. 点击“网易云音乐”卡片。白色区域应显示真实二维码，而不是占位图。
3. 手机打开网易云音乐 App，用“扫一扫”扫描。
4. 桌面应显示“已扫码，请在手机上确认授权”。
5. 手机确认后，弹窗关闭并进入主界面，侧边栏显示真实昵称与头像。
6. 关闭并重新启动，验证自动恢复登录。
7. 侧边栏点击“退出”，再次启动应回到欢迎页。
8. 打开二维码后关闭弹窗，再重新打开，应生成新二维码。过期后可点击“重新获取二维码”。
9. 网络失败会自动重试三次，然后显示重试按钮；恢复网络后重新获取即可。

二维码每 3 秒检查一次，上次检查结束后再计时，避免请求重叠。
800=过期；801=等待扫码；802=已扫码待确认；803=授权成功。
关闭/卸载弹窗会清理计时器并取消对应主进程会话。

## 完整代码文件

- src/main/index.ts：窗口生命周期，注册登录 IPC，开发版 Electron 用户数据存放在 D 盘项目 data/electron。
- src/main/auth.ts：调用真实 API、受限 IPC、Windows safeStorage 加密、本地 JSON、axios 下载头像。
- src/main/auth-service.ts：二维码会话、轮询状态、超时、恢复登录及退出逻辑。
- src/preload/index.ts：contextBridge 暴露 createQr / checkQr / cancelQr / restore / logout。
- src/shared/auth.ts：主进程与前端共享类型。
- src/renderer/src/env.d.ts：Window.musicAuth 的 TypeScript 声明。
- src/renderer/src/NeteaseQrLogin.tsx：真实二维码、轮询、过期重试及错误提示。
- src/renderer/src/Welcome.tsx：平台卡片与弹窗，连接扫码组件。
- src/renderer/src/App.tsx：恢复本地登录、登录成功后进入主界面。
- src/renderer/src/Library.tsx：侧边栏真实头像、昵称、退出按钮。
- src/renderer/src/styles.css：扫码区域及账号展示样式。

## Cookie 与隐私

开发环境凭证文件：D:\Projects\glass-music\data\auth.json。
其中保存的是 safeStorage 加密后的 Cookie，不保存密码、不把 Cookie 暴露给 React。
data/ 已加入 .gitignore。退出登录删除本地凭证，不注销手机 App 的账号。
生产安装版使用 Electron 的 userData 目录。
头像由主进程下载并转成 data URL，前端无需开放任意远程图片来源。
头像下载失败时显示默认音乐图标，不阻止已授权用户登录。
网络异常不会自动删除已经保存的 Cookie。
请勿公开上传 data/ 目录。

## 检查命令

在项目目录中执行（新终端应已识别 Node.js）：

~~~powershell
npm.cmd run build
npm.cmd run test:auth
node tests/live-qr.cjs
~~~

最后一条会向网易云申请一张新的二维码并检查一次待扫码状态，不会完成账号授权。

## 已验证与验证边界

- TypeScript 和生产构建通过。
- 6 项本地流程测试通过，涵盖状态迁移、过期/取消、Cookie 为空、网络失败、会话竞争和并发检查。
- 真实 API 成功生成 PNG Base64 二维码，并返回 801 等待扫码。
- Electron 集成检查通过 preload、弹窗二维码图片显示、等待扫码和关闭卸载。
- 本人手机扫码确认、真实用户资料和真实 Cookie 的重启恢复，需要使用实际账号手动验收。
