Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "         PT PARKLAND WORLD INDONESIA 2 // PLANT 04 SERANG" -ForegroundColor Yellow
Write-Host "              PWI 2 DEV PROJECT TRACK - ERP SERVER" -ForegroundColor Green
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host ""

$ip = (Get-NetIPConfiguration | Where-Object IPv4DefaultGateway).IPv4Address.IPAddress
if (-not $ip) { $ip = "localhost" }

Write-Host "  [1] Localhost URL:      http://localhost:3000/" -ForegroundColor White
Write-Host "  [2] Local Network URL:  http://${ip}:3000/" -ForegroundColor Cyan
Write-Host "  [3] Read-Only Link:     http://${ip}:3000/?mode=readonly" -ForegroundColor Green
Write-Host ""
Write-Host "=======================================================================" -ForegroundColor DarkGray
Write-Host "  * Share Link [3] with auditors, buyers, or management (View Only)." -ForegroundColor Gray
Write-Host "  * Share Link [2] with factory stations (Cutting, Prep, Sewing, Assembly)." -ForegroundColor Gray
Write-Host "  * Super Admin PIN: 1234" -ForegroundColor Gray
Write-Host "=======================================================================" -ForegroundColor DarkGray
Write-Host ""
Write-Host "Opening dashboard in your default browser..." -ForegroundColor Yellow
Start-Process "http://localhost:3000/"

Write-Host "Starting Vite ERP server on 0.0.0.0:3000... (Press Ctrl+C to stop)" -ForegroundColor Green
npm.cmd run dev
