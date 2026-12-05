@echo off
setlocal EnableExtensions EnableDelayedExpansion

title HabitFit AI Launcher
cd /d "%~dp0"
set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"

echo ========================================================
echo   HabitFit AI - All-in-One Launcher
echo ========================================================
echo.

:: 1. Ensure .env exists
if not exist "%ROOT_DIR%\.env" (
    if exist "%ROOT_DIR%\.env.example" (
        copy /Y "%ROOT_DIR%\.env.example" "%ROOT_DIR%\.env" >nul
        echo [INFO] File .env belum ada - dibuat otomatis dari .env.example.
        echo [INFO] Silakan isi GEMINI_API_KEY, OPENROUTER_API_KEY, dan SUPABASE_* di .env.
        echo.
    )
)

:: 2. Ensure frontend\admin\.env.local exists
if not exist "%ROOT_DIR%\frontend\admin\.env.local" (
    if exist "%ROOT_DIR%\frontend\admin\.env.example" (
        copy /Y "%ROOT_DIR%\frontend\admin\.env.example" "%ROOT_DIR%\frontend\admin\.env.local" >nul
        echo [INFO] File frontend\admin\.env.local dibuat dari .env.example.
    )
)

:: 3. Read SUPABASE_URL and SUPABASE_ANON_KEY from .env (if filled)
set "SB_URL="
set "SB_KEY="
if exist "%ROOT_DIR%\.env" (
    for /f "usebackq tokens=1,* delims==" %%A in ("%ROOT_DIR%\.env") do (
        set "K=%%A"
        set "V=%%B"
        if not "!K:~0,1!"=="#" (
            if defined V set "V=!V:"=!"
            if /I "!K!"=="SUPABASE_URL" set "SB_URL=!V!"
            if /I "!K!"=="SUPABASE_ANON_KEY" set "SB_KEY=!V!"
        )
    )
)

:: Ignore placeholder values
echo !SB_URL! | findstr /I "your-project-ref" >nul && set "SB_URL="
echo !SB_KEY! | findstr /I "your-supabase" >nul && set "SB_KEY="

:: 4. Detect Python
set "PYTHON_EXE="
if exist "%LOCALAPPDATA%\Python\bin\python.exe" (
    set "PYTHON_EXE=%LOCALAPPDATA%\Python\bin\python.exe"
) else (
    for /f "delims=" %%P in ('where python 2^>nul') do (
        echo %%P | findstr /I "WindowsApps" >nul
        if errorlevel 1 if not defined PYTHON_EXE set "PYTHON_EXE=%%P"
    )
)
if not defined PYTHON_EXE (
    echo [ERROR] Python tidak ditemukan. Pastikan Python 3.10+ terpasang.
    pause
    exit /b 1
)

:: 5. Detect Flutter
set "FLUTTER_BAT="
if exist "D:\flutter\bin\flutter.bat" (
    set "FLUTTER_BAT=D:\flutter\bin\flutter.bat"
) else (
    for /f "delims=" %%F in ('where flutter 2^>nul') do (
        if not defined FLUTTER_BAT set "FLUTTER_BAT=%%F"
    )
)
if not defined FLUTTER_BAT (
    echo [WARNING] Flutter SDK tidak ditemukan di PATH atau D:\flutter\bin\flutter.bat.
)

:: 6. Menu selection (supports CLI arg: chrome | android | server | doctor)
set "CHOICE=%~1"
if "%CHOICE%"=="" (
    echo Pilih mode menjalankan HabitFit AI:
    echo   [1] Jalankan SEMUA - Backend + Admin Next.js + Flutter Web ^(Chrome^)
    echo   [2] Jalankan SEMUA - Backend + Admin Next.js + Flutter Android ^(Emulator/HP^)
    echo   [3] Jalankan Backend FastAPI + Admin Next.js saja
    echo   [4] Jalankan Flutter saja ^(Chrome^)
    echo   [5] Cek Flutter Doctor ^& Connected Devices
    echo.
    set /p "CHOICE=Masukkan pilihan [1-5, default 1]: "
    if "!CHOICE!"=="" set "CHOICE=1"
)

if /I "%CHOICE%"=="1" goto RUN_ALL_CHROME
if /I "%CHOICE%"=="chrome" goto RUN_ALL_CHROME
if /I "%CHOICE%"=="2" goto RUN_ALL_ANDROID
if /I "%CHOICE%"=="android" goto RUN_ALL_ANDROID
if /I "%CHOICE%"=="3" goto RUN_SERVERS
if /I "%CHOICE%"=="server" goto RUN_SERVERS
if /I "%CHOICE%"=="4" goto RUN_FLUTTER_CHROME
if /I "%CHOICE%"=="5" goto RUN_DOCTOR

echo Pilihan tidak dikenal: %CHOICE%
pause
exit /b 1

:START_BACKEND
echo [1/3] Menjalankan Backend FastAPI di http://localhost:8000 ...
start "HabitFit Backend (FastAPI)" cmd /k "cd /d "%ROOT_DIR%" && "%PYTHON_EXE%" -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000"
exit /b 0

:START_ADMIN
echo [2/3] Menjalankan Admin Dashboard Next.js di http://localhost:3000 ...
if not exist "%ROOT_DIR%\frontend\admin\node_modules" (
    echo [INFO] Menginstall npm packages Admin Dashboard terlebih dahulu...
    pushd "%ROOT_DIR%\frontend\admin"
    call npm.cmd install
    popd
)
start "HabitFit Admin (Next.js)" cmd /k "cd /d "%ROOT_DIR%\frontend\admin" && npm.cmd run dev"
exit /b 0

:BUILD_DART_DEFINES
set "DART_DEFINES=--dart-define=BACKEND_URL=%~1"
if defined SB_URL set "DART_DEFINES=!DART_DEFINES! --dart-define=SUPABASE_URL=!SB_URL!"
if defined SB_KEY set "DART_DEFINES=!DART_DEFINES! --dart-define=SUPABASE_ANON_KEY=!SB_KEY!"
exit /b 0

:RUN_ALL_CHROME
call :START_BACKEND
call :START_ADMIN
call :BUILD_DART_DEFINES "http://localhost:8000"
if not defined FLUTTER_BAT (
    echo [ERROR] Flutter tidak ditemukan. Jalankan opsi [3] atau install Flutter terlebih dahulu.
    pause
    exit /b 1
)
echo [3/3] Menjalankan Flutter Mobile App di Chrome...
start "HabitFit Mobile (Flutter Chrome)" cmd /k "cd /d "%ROOT_DIR%\frontend\mobile" && call "%FLUTTER_BAT%" pub get && call "%FLUTTER_BAT%" run -d chrome !DART_DEFINES!"
goto DONE

:RUN_ALL_ANDROID
call :START_BACKEND
call :START_ADMIN
call :BUILD_DART_DEFINES "http://10.0.2.2:8000"
if not defined FLUTTER_BAT (
    echo [ERROR] Flutter tidak ditemukan.
    pause
    exit /b 1
)
echo [3/3] Menjalankan Flutter Mobile App di Android (Emulator/Device)...
echo [INFO] Catatan: Emulator Android memakai BACKEND_URL=http://10.0.2.2:8000
start "HabitFit Mobile (Flutter Android)" cmd /k "cd /d "%ROOT_DIR%\frontend\mobile" && call "%FLUTTER_BAT%" pub get && call "%FLUTTER_BAT%" run !DART_DEFINES!"
goto DONE

:RUN_SERVERS
call :START_BACKEND
call :START_ADMIN
goto DONE

:RUN_FLUTTER_CHROME
call :BUILD_DART_DEFINES "http://localhost:8000"
if not defined FLUTTER_BAT (
    echo [ERROR] Flutter tidak ditemukan.
    pause
    exit /b 1
)
echo Menjalankan Flutter Mobile App di Chrome...
start "HabitFit Mobile (Flutter Chrome)" cmd /k "cd /d "%ROOT_DIR%\frontend\mobile" && call "%FLUTTER_BAT%" pub get && call "%FLUTTER_BAT%" run -d chrome !DART_DEFINES!"
goto DONE

:RUN_DOCTOR
if not defined FLUTTER_BAT (
    echo [ERROR] Flutter tidak ditemukan.
    pause
    exit /b 1
)
call "%FLUTTER_BAT%" doctor -v
echo.
call "%FLUTTER_BAT%" devices
pause
exit /b 0

:DONE
echo.
echo ========================================================
echo   Semua service sedang dijalankan di jendela terpisah:
echo   - FastAPI Backend : http://localhost:8000/docs
echo   - Next.js Admin   : http://localhost:3000
echo   - Flutter App     : Lihat jendela HabitFit Mobile
echo ========================================================
echo.
pause
exit /b 0
