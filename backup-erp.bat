@echo off
cd /d "%~dp0"
echo =======================================================================
echo          BACKING UP FACTORY DATABASE (PWI 2 ERP)
echo =======================================================================
echo.
if not exist "local_data\factory-erp-db.json" (
    echo [ERROR] No database found at local_data\factory-erp-db.json
    pause
    exit /b 1
)

if not exist "backups" mkdir "backups"

for /f "tokens=2 delims==" %%I in ('wmic os get localdatetime /value') do set dt=%%I
set TIMESTAMP=%dt:~0,8%_%dt:~8,6%
set BACKUP_FILE=backups\factory-db-backup-%TIMESTAMP%.json

copy "local_data\factory-erp-db.json" "%BACKUP_FILE%" >nul
if errorlevel 1 (
    echo [ERROR] Failed to create backup file.
) else (
    echo [SUCCESS] Backup created successfully:
    echo   %BACKUP_FILE%
)
echo.
pause
