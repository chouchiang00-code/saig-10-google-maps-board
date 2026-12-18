@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0程序" || exit /b 1
where.exe node.exe >nul 2>nul
if errorlevel 1 goto missing
node.exe --test --test-reporter=spec
set "exitCode=%errorlevel%"
goto done
:missing
echo 请使用 Node.js 20 或更高版本运行测试。
set "exitCode=1"
:done
popd
if /i not "%~1"=="--no-pause" pause
exit /b %exitCode%
