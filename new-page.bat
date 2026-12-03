@echo off
chcp 65001 >nul
cd /d "%~dp0"
docker compose ps --status running 2>nul | findstr /i backend >nul
if errorlevel 1 (
  echo [안내] 프로그램이 꺼져 있습니다. 먼저 start.bat 를 실행하세요.
  pause
  exit /b 1
)
docker compose exec backend python /scripts/new_module.py
echo.
pause
