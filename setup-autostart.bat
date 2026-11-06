@echo off
cd /d "%~dp0"
echo =======================================================================
echo     SET UP WINDOWS AUTO-START (PWI 2 DEV PROJECT TRACK ERP)
echo =======================================================================
echo.
powershell -NoProfile -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$startup = [Environment]::GetFolderPath('Startup'); " ^
  "$shortcutPath = Join-Path $startup 'PWI2-ERP-Server.lnk'; " ^
  "$sc = $ws.CreateShortcut($shortcutPath); " ^
  "$sc.TargetPath = '%~dp0start-erp.bat'; " ^
  "$sc.WorkingDirectory = '%~dp0'; " ^
  "$sc.Description = 'PT Parkland World Indonesia 2 - ERP Local Server'; " ^
  "$sc.Save(); " ^
  "Write-Host '[SUCCESS] Windows Startup shortcut created at:' -ForegroundColor Green; " ^
  "Write-Host $shortcutPath -ForegroundColor Cyan;"

echo.
echo The ERP server will now launch automatically whenever this computer boots up.
echo (To remove, simply delete 'PWI2-ERP-Server.lnk' from your Windows Startup folder).
echo.
pause
