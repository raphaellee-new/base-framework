#!/usr/bin/env bash
# Mac: 더블클릭으로 프로그램 끄기 (데이터는 지워지지 않습니다)
cd "$(dirname "$0")" || exit 1
docker compose down
echo "껐습니다."
read -r -p "Enter 를 누르면 닫습니다." _
