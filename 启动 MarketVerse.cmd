@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
rem 默认启动本机服务并打开浏览器。源码版需先执行 pnpm build，便携版需完整解压。
title MarketVerse
pushd "%~dp0" || exit /b 1
set "nodejs=.\runtime\node.exe"
if not exist "%nodejs%" for %%N in (node.exe) do set "nodejs=%%~$PATH:N"
if not defined nodejs (
  echo MarketVerse - Node.js 24 - https://nodejs.org/ - docs\START.md
  pause
  popd
  exit /b 1
)
set "mode="
if /i "%~1"=="--no-open" set "mode=--no-open"
if /i "%~1"=="--light" set "mode=--light"
if /i "%~1"=="--light" if /i "%~2"=="--no-open" set "mode=--light --no-open"
"%nodejs%" "tools\launcher.mjs" %mode%
set "result=%errorlevel%"
if not "%result%"=="0" pause
popd
exit /b %result%
