@echo off
set "PATH=D:\DevTools\node-v24.24.0-win-x64;%PATH%"
set "npm_config_cache=D:\DevTools\npm-cache"
set "ELECTRON_CACHE=D:\DevTools\electron-cache"
set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
set "TEMP=D:\DevTools\temp"
set "TMP=D:\DevTools\temp"
cd /d "%~dp0"
call npm.cmd run dev
if errorlevel 1 pause
