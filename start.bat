@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Base Framework 를 켭니다. 처음에는 5~10분 걸립니다. 이 창을 닫지 마세요.
docker info >nul 2>&1
if errorlevel 1 (
  echo.
  echo [안내] Docker Desktop 이 꺼져 있습니다. Docker Desktop 을 먼저 실행하고, "Engine running" 이 보이면 이 파일을 다시 실행하세요.
  pause
  exit /b 1
)
if not exist .env copy .env.example .env >nul
docker compose up -d --build
if errorlevel 1 (
  echo [오류] 켜지 못했습니다. 위 메시지를 AI에게 보여 주세요.
  pause
  exit /b 1
)
echo 화면이 준비되기를 기다리는 중...
powershell -NoProfile -Command "for($i=0;$i -lt 60;$i++){ try { Invoke-WebRequest -UseBasicParsing http://localhost:12171/api/site | Out-Null; break } catch { Start-Sleep 2 } }"
echo.
echo 준비되었습니다.  주소: http://localhost:12171   (처음 로그인: admin / ChangeMe!2026)
start http://localhost:12171
pause
