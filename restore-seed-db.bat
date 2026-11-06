@echo off
cd /d "%~dp0"
echo =======================================================================
echo          RESET FACTORY DATABASE TO MASTER LINE SHEET SEED
echo =======================================================================
echo.
echo WARNING: This will reset all live project changes, WIP logs, and 
echo overtime schedules back to the original master line sheet dataset.
echo.
set /p CONFIRM="Are you sure you want to proceed? (Y/N): "
if /i not "%CONFIRM%"=="Y" (
    echo Reset cancelled.
    pause
    exit /b 0
)

echo.
echo 1. Creating safety backup of current database...
if not exist "backups" mkdir "backups"
for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set dt=%%I
set TIMESTAMP=%dt:~0,8%_%dt:~8,6%
if exist "local_data\factory-erp-db.json" (
    copy "local_data\factory-erp-db.json" "backups\pre-reset-backup-%TIMESTAMP%.json" >nul
    echo    Safety backup saved to: backups\pre-reset-backup-%TIMESTAMP%.json
    del "local_data\factory-erp-db.json" >nul 2>&1
)

echo.
echo 2. Re-seeding database from master line sheet...
call npx.cmd tsx src/server/seedDb.ts

echo.
echo [SUCCESS] Database successfully restored to master line sheet!
echo Restart the server or refresh your browser to load the clean dataset.
echo.
pause
