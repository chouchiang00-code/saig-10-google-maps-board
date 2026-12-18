@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "openFlag=--open"
set "askPause=1"
if /i "%~1"=="--no-open" set "openFlag="
if /i "%~2"=="--no-open" set "openFlag="
if /i "%~1"=="--no-pause" set "askPause="
if /i "%~2"=="--no-pause" set "askPause="
pushd "%~dp0" 2>nul || goto badpath
if not exist "程序\server.cjs" goto incomplete
if not exist "程序\launcher.cjs" goto incomplete
if not exist "程序\src\shell.html" goto incomplete

set "runtime="
for %%N in (node.exe) do set "runtime=%%~$PATH:N"
if defined runtime call :checkNode
if defined runtime goto launch
set "runtime=%ProgramFiles%\nodejs\node.exe"
call :checkNode
if defined runtime goto launch
set "runtime=%LOCALAPPDATA%\Programs\nodejs\node.exe"
call :checkNode
if defined runtime goto launch
echo 未找到 Node.js 20 或更高版本。已选单机离线模式，无法与手机同步。
if not exist "02_单机离线看板.html" goto incomplete
if not defined openFlag goto offline
start "" "%CD%\02_单机离线看板.html"
if errorlevel 1 goto offlineError
:offline
echo 单机入口  "%CD%\02_单机离线看板.html"
popd
exit /b 0

:checkNode
if not exist "%runtime%" goto unavailable
"%runtime%" -e "process.exit(Number(process.versions.node.split('.')[0]) >= 20 ? 0 : 1)" >nul 2>nul
if not errorlevel 1 exit /b 0
:unavailable
set "runtime="
exit /b 1

:launch
"%runtime%" "程序\server.cjs" %openFlag%
set "result=%errorlevel%"
if "%result%"=="0" goto done
echo 如需单机演示，请双击 02_单机离线看板.html 。
if defined askPause pause
:done
popd
exit /b %result%

:offlineError
echo 请直接双击 02_单机离线看板.html 或用 Edge、Chrome 打开。
goto failed
:incomplete
echo 启动文件不完整。请右键 ZIP 选择“全部解压”，进入解压后的文件夹再双击此脚本。
:failed
popd
:badpath
echo 请保留启动脚本与“程序”文件夹的相对位置。
if defined askPause pause
exit /b 1
