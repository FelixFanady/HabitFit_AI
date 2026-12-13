@echo off
setlocal EnableExtensions

rem HabitFit AI - Launcher seluruh aplikasi (Backend + Frontend)
rem Pemakaian:
rem   runapp.bat            -> jalankan Backend FastAPI + Mobile PWA + Admin Dashboard
rem   runapp.bat backend    -> hanya Backend FastAPI   (http://localhost:8000)
rem   runapp.bat frontend   -> Mobile PWA + Admin Dashboard
rem   runapp.bat mobile     -> hanya Mobile PWA        (http://localhost:5173)
rem   runapp.bat admin      -> hanya Admin Dashboard   (http://localhost:3000)

cd /d "%~dp0"

set "TARGET=%~1"
if "%TARGET%"=="" set "TARGET=all"

set "BACKEND_PORT=8000"

if /i "%TARGET%"=="all" goto all
if /i "%TARGET%"=="backend" goto backend
if /i "%TARGET%"=="frontend" goto frontend
if /i "%TARGET%"=="mobile" goto mobile
if /i "%TARGET%"=="admin" goto admin

echo [ERROR] Argumen tidak dikenal: %TARGET%
echo Gunakan: backend, frontend, mobile, admin, atau kosongkan untuk semuanya.
pause
exit /b 1

:all
call :start_backend || goto fail
call :check_npm || goto fail
call :start_app "frontend\mobile" "HabitFit Mobile PWA" || goto fail
call :start_app "frontend\admin" "HabitFit Admin Dashboard" || goto fail
goto done

:backend
call :start_backend || goto fail
goto done

:frontend
call :check_npm || goto fail
call :start_app "frontend\mobile" "HabitFit Mobile PWA" || goto fail
call :start_app "frontend\admin" "HabitFit Admin Dashboard" || goto fail
goto done

:mobile
call :check_npm || goto fail
call :start_app "frontend\mobile" "HabitFit Mobile PWA" || goto fail
goto done

:admin
call :check_npm || goto fail
call :start_app "frontend\admin" "HabitFit Admin Dashboard" || goto fail
goto done

rem ------------------------------------------------------------
rem Backend FastAPI
rem ------------------------------------------------------------
:start_backend
set "PY="
if exist "%~dp0.venv\Scripts\python.exe" set "PY="%~dp0.venv\Scripts\python.exe""
if not defined PY if exist "%~dp0venv\Scripts\python.exe" set "PY="%~dp0venv\Scripts\python.exe""
if not defined PY (
    py -3 --version >nul 2>nul && set "PY=py -3"
)
if not defined PY (
    python --version >nul 2>nul && set "PY=python"
)
if not defined PY (
    echo [ERROR] Python tidak ditemukan. Install Python 3 dulu dari https://www.python.org
    exit /b 1
)

if not exist "%~dp0.env" if exist "%~dp0.env.example" (
    echo [INFO] Membuat .env dari .env.example ^(isi API key nanti^)
    copy /y "%~dp0.env.example" "%~dp0.env" >nul
)

%PY% -c "import fastapi, uvicorn" >nul 2>nul
if errorlevel 1 (
    echo [INFO] Menginstall dependency backend ...
    %PY% -m pip install -r "%~dp0backend\requirements.txt"
    if errorlevel 1 (
        echo [ERROR] pip install gagal untuk backend\requirements.txt
        exit /b 1
    )
)

echo [INFO] Menjalankan HabitFit Backend API ...
start "HabitFit Backend API" cmd /k "cd /d "%~dp0" && %PY% -m uvicorn backend.main:app --reload --port %BACKEND_PORT%"
exit /b 0

rem ------------------------------------------------------------
rem Frontend (Vite / Next.js)
rem ------------------------------------------------------------
:check_npm
where npm.cmd >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js / npm tidak ditemukan. Install Node.js dulu dari https://nodejs.org
    exit /b 1
)
exit /b 0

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

:fail
pause
exit /b 1

:done
echo.
if /i "%TARGET%"=="all"      echo Backend API      : http://localhost:%BACKEND_PORT%  ^(docs: /docs^)
if /i "%TARGET%"=="backend"  echo Backend API      : http://localhost:%BACKEND_PORT%  ^(docs: /docs^)
if /i not "%TARGET%"=="backend" if /i not "%TARGET%"=="admin" echo Mobile PWA       : http://localhost:5173
if /i not "%TARGET%"=="backend" if /i not "%TARGET%"=="mobile" echo Admin Dashboard  : http://localhost:3000
echo Tutup jendela server masing-masing untuk menghentikan.
timeout /t 5 >nul
exit /b 0
