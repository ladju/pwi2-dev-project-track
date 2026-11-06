@echo off
cd /d "%~dp0"
echo =======================================================================
echo          STOPPING PWI 2 ERP SERVER (PORT 3000)
echo =======================================================================
echo.
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do (
    echo Terminating process on port 3000 (PID: %%a)...
    taskkill /F /PID %%a >nul 2>&1
)
echo Server stopped successfully.
echo.
pause
