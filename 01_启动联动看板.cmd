@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
where.exe node.exe >nul 2>nul
if errorlevel 1 goto missing
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto missing
node.exe "程序\server.cjs" --open
if errorlevel 1 pause
goto done
:missing
echo 联动版需要电脑安装 Node.js 20 或更高版本，请保留完整目录。
echo 也可以直接打开 02_单机离线看板.html 单机演示。
pause
:done
popd
endlocal
