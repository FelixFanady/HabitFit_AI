@echo off
setlocal EnableExtensions

rem HabitFit AI - Frontend launcher
rem Pemakaian:
rem   runfrontend.bat          -> jalankan Mobile PWA + Admin Dashboard
rem   runfrontend.bat mobile   -> hanya Mobile PWA (http://localhost:5173)
rem   runfrontend.bat admin    -> hanya Admin Dashboard (http://localhost:3000)

cd /d "%~dp0"

where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm tidak ditemukan. Install Node.js dulu dari https://nodejs.org
    pause
    exit /b 1
)

set "TARGET=%~1"
if "%TARGET%"=="" set "TARGET=all"

if /i "%TARGET%"=="mobile" goto mobile
if /i "%TARGET%"=="admin" goto admin
if /i "%TARGET%"=="all" goto all

echo [ERROR] Argumen tidak dikenal: %TARGET%
echo Gunakan: mobile, admin, atau kosongkan untuk keduanya.
pause
exit /b 1

:all
call :start_app "frontend\mobile" "HabitFit Mobile PWA"
call :start_app "frontend\admin" "HabitFit Admin Dashboard"
goto done

:mobile
call :start_app "frontend\mobile" "HabitFit Mobile PWA"
goto done

:admin
call :start_app "frontend\admin" "HabitFit Admin Dashboard"
goto done

:start_app
set "APP_DIR=%~dp0%~1"
if not exist "%APP_DIR%\package.json" (
    echo [ERROR] package.json tidak ditemukan di %APP_DIR%
    exit /b 1
)
if not exist "%APP_DIR%\.env.local" if exist "%APP_DIR%\.env.example" (
    echo [INFO] Membuat %~1\.env.local dari .env.example
    copy /y "%APP_DIR%\.env.example" "%APP_DIR%\.env.local" >nul
)
if not exist "%APP_DIR%\node_modules" (
    echo [INFO] Menginstall dependency di %~1 ...
    pushd "%APP_DIR%"
    call npm.cmd install
    if errorlevel 1 (
        popd
        echo [ERROR] npm install gagal di %~1
        exit /b 1
    )
    popd
)
echo [INFO] Menjalankan %~2 ...
start "%~2" cmd /k "cd /d "%APP_DIR%" && npm.cmd run dev"
exit /b 0

:done
echo.
echo Mobile PWA       : http://localhost:5173
echo Admin Dashboard  : http://localhost:3000
echo Tutup jendela server masing-masing untuk menghentikan.
timeout /t 5 >nul
exit /b 0
