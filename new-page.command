#!/usr/bin/env bash
# Mac: 더블클릭으로 새 업무 페이지 폴더 만들기 (질문에 답하면 됩니다)
cd "$(dirname "$0")" || exit 1
if ! docker compose ps --status running 2>/dev/null | grep -q backend; then
  echo "[안내] 프로그램이 꺼져 있습니다. 먼저 start.command 를 실행하세요."
  read -r -p "Enter 를 누르면 닫습니다." _; exit 1
fi
docker compose exec backend python /scripts/new_module.py
echo
read -r -p "Enter 를 누르면 닫습니다." _
