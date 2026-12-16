# 任务一：真实歌单与 VIP 数据

本次仅接入数据和必要的加载/错误状态，没有添加等级徽章、VIP 动效或平台会员标识。

## 如何验收

关闭旧窗口与旧开发服务，双击 start-dev.cmd。
已有登录会自动恢复；没有登录时先扫码连接。
登录成功和重启恢复后都会分别拉取歌单与 VIP；左侧“我的歌单”里的“刷新”可以手动重新获取。

侧边栏应显示“我喜欢的音乐”、歌曲数量，以及当前账号创建的其他歌单。
收藏别人的歌单不在本次“创建的歌单”列表内。
点击歌单会显示名称、歌曲数量和 ID；本任务尚未请求歌单歌曲详情。
内容区下方“VIP 数据已读取 · 查看原始 JSON”可以展开真实会员字段。
歌单和 VIP 独立加载，一方失败不会覆盖另一方的成功数据。
请求失败会显示明确错误，不会误当成空歌单或非会员。

## Cookie 传递

主进程 auth.ts 把原先私有的存储对象提取为 store。
登录服务与 AccountService 复用同一个 store.read()：
读取 data/auth.json -> safeStorage 解密 -> login_status 验证 UID -> 带同一 Cookie 请求实际 API。
前端不传 UID，不接收 Cookie；主进程每一页歌单请求都显式传 cookie。
每页 100 条，按 more 分页，按歌单 ID 去重。
按 creator.userId 筛选当前用户创建的歌单；specialType=5 识别“我喜欢的音乐”。
若服务没有返回喜欢歌单，会明确提示，不会拿其他歌单冒充。

实际请求代码位于 src/main/account-service.ts：

~~~typescript
this.api.user_playlist({
  uid, cookie, limit, offset, timestamp: Date.now(), timeout: 15000
})
this.api.vip_info({
  uid, cookie, timestamp: Date.now(), timeout: 15000
})
~~~

## 日志在哪里

正常开发运行时，主进程日志显示在启动 start-dev.cmd 的终端窗口。
搜索以下标签：

- saved credentials：hasCookie、hasMusicU，均为布尔值，不含 Cookie 原文。
- /user/playlist request：UID、offset、limit、hasCookie。
- /user/playlist response JSON：每页完整的业务返回 JSON。
- playlists summary：喜欢歌单是否找到、自建歌单数量。
- /vip/info request：UID、hasCookie。
- /vip/info response JSON：完整业务 JSON。
- VIP fields：redVipLevel、redVipAnnualCount、musicPackage、associator。
- failed：已去掉凭证的错误码、HTTP 状态和返回 JSON。

每次操作带请求 ID，便于区分并行请求。
所有 JSON 会递归隐藏 Cookie、Token、Authorization、密码等字段；不打印 Axios config/headers。
真实数据检查已把业务返回保存到 data/account-debug.log。
桌面集成检查日志位于 data/account-ui-debug.log。
data/ 已被 Git 忽略；日志中仍包含账号和歌单等个人业务数据。

## 文件索引

- src/main/account-service.ts：新建，Cookie 校验、分页歌单、VIP 原始数据与详细日志。
- src/main/auth.ts：共享安全存储，注册 account:playlists 和 account:vip。
- src/shared/auth.ts：歌单/VIP 类型、bridge 方法。
- src/preload/index.ts：getPlaylists、getVipInfo。
- src/renderer/src/useAccountData.ts：新建，登录后独立加载两类数据、错误与刷新。
- src/renderer/src/App.tsx：接入数据 hook 并传递给主界面。
- src/renderer/src/Library.tsx：侧边栏真实歌单，VIP JSON 调试区。
- src/renderer/src/styles.css：必要的歌单列表、滚动和调试区样式。
- tests/account.test.mjs：Cookie 传递、分页、过滤、失效、独立失败及日志脱敏测试。

## 本次真实验证结果

- 喜欢的音乐：484 首；其他自建歌单：0 个（以这次接口返回为准）。
- VIP 接口成功返回 redVipLevel=6，包含 musicPackage、associator 及到期时间。
- 暂保留会员原始字段，不把历史等级直接当成当前有效会员；下一步结合 vipCode、expireTime 等字段制作标识。
- Electron 真实登录集成检查通过：头像昵称存在、侧边栏出现喜欢歌单、VIP JSON 显示、无错误、点击歌单导航成功。

## 本地检查命令

~~~powershell
npm.cmd run build
npm.cmd run test:account
npm.cmd run test:auth
~~~
