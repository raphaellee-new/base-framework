#!/usr/bin/env bash
# Mac: 더블클릭으로 프로그램 켜기
cd "$(dirname "$0")" || exit 1
echo "Base Framework 를 켭니다. 처음에는 5~10분 걸립니다. 이 창을 닫지 마세요."
if ! docker info >/dev/null 2>&1; then
  echo
  echo "[안내] Docker Desktop 이 꺼져 있습니다. Docker Desktop 을 먼저 실행하고, 'Engine running' 이 보이면 이 파일을 다시 실행하세요."
  read -r -p "Enter 를 누르면 닫습니다." _; exit 1
fi
[ -f .env ] || cp .env.example .env
docker compose up -d --build || { echo "[오류] 켜지 못했습니다. 위 메시지를 AI에게 보여 주세요."; read -r -p "Enter 를 누르면 닫습니다." _; exit 1; }
echo "화면이 준비되기를 기다리는 중..."
for i in $(seq 1 60); do
  curl -fs http://localhost:12171/api/site >/dev/null 2>&1 && break
  sleep 2
done
echo
echo "준비되었습니다.  주소: http://localhost:12171   (처음 로그인: admin / ChangeMe!2026)"
open http://localhost:12171
read -r -p "Enter 를 누르면 이 창을 닫습니다(프로그램은 계속 켜져 있습니다)." _
