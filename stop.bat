@echo off
chcp 65001 >nul
cd /d "%~dp0"
docker compose down
echo 껐습니다. 데이터는 지워지지 않습니다.
pause
