@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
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
if not exist "dist\Feeds.mjs" (
  echo 请完整解压便携包。源码版请先运行 pnpm build。
  pause
  popd
  exit /b 1
)
"%nodejs%" "dist\Feeds.mjs" --setup
set "result=%errorlevel%"
if not "%result%"=="0" pause
popd
exit /b %result%
