@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "mode="
if /i "%~1"=="--no-open" set "mode=--no-open"
call "启动 MarketVerse.cmd" --light %mode%
set "result=%errorlevel%"
popd
exit /b %result%
