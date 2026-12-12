@echo off
setlocal EnableExtensions

rem HabitFit AI - React PWA launcher shortcut
cd /d "%~dp0"

if not exist "%~dp0app.bat" (
    echo [ERROR] File app.bat tidak ditemukan di folder proyek.
    pause
    exit /b 1
)

rem Default: jalankan Backend + React PWA + Admin Dashboard.
rem Argumen diteruskan ke app.bat: 1/pwa, 2/server, atau 3.
if "%~1"=="" (
    call "%~dp0app.bat" pwa
) else (
    call "%~dp0app.bat" %*
)

exit /b %errorlevel%
