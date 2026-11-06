@echo off
cd /d "%~dp0"
title PWI 2 DEV PROJECT TRACK - ERP SERVER
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-erp.ps1"
if errorlevel 1 pause
