# 澄音 · Prism

面向 Windows 的音乐播放器，采用 Electron、React、TypeScript、Zustand 和 Motion。当前版本 **1.0.6**。

## 下载

[下载 Windows x64 安装包](https://github.com/luckyxiao6J/Prism/releases/latest) · [反馈问题](https://github.com/luckyxiao6J/Prism/issues)

在 Release 页的 **Assets** 中选择 `Prism-Setup-1.0.6-x64.exe`。当前安装版需要 D 盘；具体限制请见下方说明与 [更新记录](CHANGELOG.md)。

## 功能

- 网易云扫码登录、云端歌单、每日推荐与搜索。
- 音频播放、进度与音量、列表循环/单曲循环/随机播放。
- Cover Flow 三维封面阵列、拖动切歌、双栏同步歌词与字号调节。
- 专辑取色背景、轻薄玻璃材质、可折叠侧栏和待播清单。
- 多平台独立账号状态设计；目前真实接口主要接入网易云，其他平台尚未完成完整接入。

播放能力及曲库权限取决于平台接口、账号权限与曲目可用性。

## 开发

需要 Windows、Node.js 22.12 或更新版本与 npm。

```powershell
npm.cmd ci
npm.cmd run dev
```

## 验证与打包

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run dist:win
```

安装包输出到 `release/Prism-Setup-1.0.6-x64.exe`。`dist:win` 执行类型检查、发布模式压缩构建和 NSIS 打包。前端依赖已编译到产物，发布时不会再包含其完整开发包；网易云接口按需加载，长待播清单采用虚拟列表。

**当前 Windows 打包脚本与数据路径仍使用 D 盘约定**：安装目录默认 `D:\Programs\Prism`，用户数据在 `D:\DevTools\glass-music-data\Prism`，构建缓存也位于 D 盘。没有 D 盘的环境需先调整 `src/main/index.ts`、`build/installer.nsh`、`scripts/package-win.cjs` 与 `.npmrc` 中对应路径。

## 验证范围

本次 1.0.6 同步已通过类型检查及 173 项单元测试。安装包使用已有本地构建，本次未重新执行全部安装版交互验证。真实扫码后的连续播放、付费曲目权限及长期稳定性仍需在实际账号环境继续验证。安装包暂未配置代码签名证书。

## 项目结构

- `src/main`：窗口、平台接口、加密凭证与 IPC。
- `src/preload`：受限桥接接口。
- `src/renderer`：播放器界面、状态与交互。
- `tests`：单元与桌面交互验证。
- `build`：图标、安装与卸载脚本。

`data/`、测试浏览器配置、登录凭证、缓存、`node_modules/` 和构建产物均不应提交。安装包应作为 GitHub Release 附件上传。
