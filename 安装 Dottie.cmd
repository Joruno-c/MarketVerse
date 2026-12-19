@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
title MarketVerse - Dottie
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODE_COMPILE_CACHE="
set "mode="
if not "%~2"=="" goto usage
if not "%~1"=="" (
  if not "%~1"=="--check" goto usage
  set "mode=--check"
)
pushd "%~dp0" || exit /b 1
set "nodejs=.\runtime\node.exe"
if not exist "%nodejs%" for %%N in (node.exe) do set "nodejs=%%~$PATH:N"
if not defined nodejs (
  echo MarketVerse - Node.js 24 - https://nodejs.org/ - docs\DOTTIE.md
  if not defined mode pause
  popd
  exit /b 1
)
if not exist "tools\dottie.mjs" (
  echo 未找到 Dottie 安装工具，请完整解压 MarketVerse。
  if not defined mode pause
  popd
  exit /b 1
)
"%nodejs%" "tools\dottie.mjs" %mode%
set "result=%errorlevel%"
if not defined mode pause
popd
exit /b %result%
:usage
echo 请直接运行 Dottie 安装工具，或只加 --check 查看本机状态。 1>&2
exit /b 2
