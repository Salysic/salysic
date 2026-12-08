@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
title 智护方舟 - 本地构建

rem ---- 定位项目根目录（兼容 jiu\app 与仓库根两种布局）----
if exist "%~dp0app\package.json" (
  set "PROJ=%~dp0app"
) else (
  set "PROJ=%~dp0"
)
cd /d "!PROJ!"

echo ============================================
echo  智护方舟 Android APK 本地构建
echo  项目目录: !PROJ!
echo ============================================

rem ---- 检查 Node.js ----
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 Node.js，请先安装: https://nodejs.org/
  pause
  exit /b 1
)

rem ---- 定位 JDK ----
if not defined JAVA_HOME (
  if exist "%ProgramFiles%\Android\Android Studio\jbr\bin\java.exe" set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
)
if defined JAVA_HOME (
  set "PATH=!JAVA_HOME!\bin;!PATH!"
  echo [JDK] !JAVA_HOME!
) else (
  java -version >nul 2>nul
  if errorlevel 1 (
    echo [错误] 未找到 JDK，请安装 JDK 17+ 或 Android Studio
    pause
    exit /b 1
  )
)

rem ---- 定位 Android SDK ----
set "SDKDIR="
if defined ANDROID_HOME set "SDKDIR=%ANDROID_HOME%"
if not defined SDKDIR if exist "%LOCALAPPDATA%\Android\Sdk" set "SDKDIR=%LOCALAPPDATA%\Android\Sdk"
if not defined SDKDIR (
  echo [错误] 未找到 Android SDK，请安装 Android Studio 或设置 ANDROID_HOME 环境变量
  pause
  exit /b 1
)
set "SDKDIR=!SDKDIR:\=/!"
echo [SDK] !SDKDIR!

echo.
echo [1/4] 安装 npm 依赖...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo [错误] npm install 失败
  pause
  exit /b 1
)

echo [2/4] 生成 Android 原生工程...
if not exist android\gradlew.bat (
  set "CI=1"
  call npx expo prebuild --platform android --no-install
  if errorlevel 1 (
    echo [错误] expo prebuild 失败
    pause
    exit /b 1
  )
) else (
  echo 已存在原生工程，跳过 prebuild
)

echo [3/4] 写入本地构建配置...
copy /y "%~dp0gradle-local.properties" android\gradle.properties >nul
> android\local.properties echo sdk.dir=!SDKDIR!

echo [4/4] 构建 release APK（首次约 10-20 分钟，需联网下载 Gradle 与依赖）...
cd android
call gradlew.bat :app:assembleRelease
if errorlevel 1 (
  echo [错误] 构建失败，请检查上方日志
  pause
  exit /b 1
)
cd ..

copy /y android\app\build\outputs\apk\release\app-release.apk "%~dp0智护方舟-1.0.0-arm64.apk" >nul
echo.
echo ============================================
echo  构建成功！APK 已复制到:
echo  %~dp0智护方舟-1.0.0-arm64.apk
echo ============================================
pause
