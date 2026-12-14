@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
rem 使用同一套本机服务，以 CPU 轻量模式打开城市。适合无独立显卡的电脑。
pushd "%~dp0" || exit /b 1
set "mode="
if /i "%~1"=="--no-open" set "mode=--no-open"
call "启动 MarketVerse.cmd" --light %mode%
set "result=%errorlevel%"
popd
exit /b %result%
