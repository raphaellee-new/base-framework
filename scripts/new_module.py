#!/usr/bin/env python3
"""새 업무 페이지 폴더를 만든다. 인자를 주지 않으면 질문에 답하는 방식(대화형)으로 진행한다.

    python scripts/new_module.py                         # 질문에 답하기 (초보자용)
    python scripts/new_module.py payroll "급여 계산"      # 한 줄로
    python scripts/new_module.py production-plan "생산 계획" --section 생산 --icon 🏭 --no-backend

modules/_template 을 modules/<id> 로 복사하면서 __MODULE_ID__, __TITLE__, __TABLE_PREFIX__ 를 바꾼다.
"""
import argparse
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODULES = ROOT / "modules"
ID_RE = re.compile(r"^[a-z][a-z0-9-]{1,39}$")


def ask(prompt: str, default: str = "") -> str:
    suffix = f" [{default}]" if default else ""
    try:
        value = input(f"{prompt}{suffix}: ").strip()
    except EOFError:
        value = ""
    return value or default


def suggest_id() -> str:
    number = 1
    while (MODULES / f"page-{number}").exists():
        number += 1
    return f"page-{number}"


def interactive(args) -> None:
    print("=" * 60)
    print(" 새 업무 페이지 만들기 (질문에 답하면 폴더가 만들어집니다)")
    print("=" * 60)
    while not args.title:
        args.title = ask("1) 메뉴에 보일 이름 (예: 급여 계산)")
    while True:
        args.module_id = ask("2) 폴더 이름: 영문 소문자·숫자·하이픈 (예: payroll). 모르면 Enter", suggest_id())
        if not ID_RE.match(args.module_id):
            print("   ✗ 영문 소문자로 시작하고, 소문자·숫자·하이픈만 2~40자 쓸 수 있습니다. (한글·공백·대문자 불가)")
        elif (MODULES / args.module_id).exists():
            print("   ✗ 이미 있는 폴더 이름입니다. 다른 이름을 입력하세요.")
        else:
            break
    args.section = ask("3) 왼쪽 메뉴의 묶음 이름 (예: 인사, 생산, 품질)", "업무")
    args.no_backend = ask("4) 입력한 데이터를 서버에 저장해야 하나요? (Y/n)", "Y").lower().startswith("n")


def main() -> int:
    parser = argparse.ArgumentParser(description="새 업무 페이지 폴더 만들기")
    parser.add_argument("module_id", nargs="?", help="폴더 이름. 영문 소문자·숫자·하이픈 (예: payroll)")
    parser.add_argument("title", nargs="?", help="메뉴에 보일 이름 (예: 급여 계산)")
    parser.add_argument("--section", default="업무", help="왼쪽 메뉴 묶음 이름 (기본: 업무)")
    parser.add_argument("--icon", default="📄", help="이모지 아이콘")
    parser.add_argument("--order", type=int, default=100, help="메뉴 순서(작을수록 위)")
    parser.add_argument("--no-backend", action="store_true", help="서버 기능 없이 화면만 만든다")
    args = parser.parse_args()

    if not args.module_id or not args.title:
        interactive(args)

    if not ID_RE.match(args.module_id):
        print("폴더 이름은 영문 소문자로 시작하는 소문자·숫자·하이픈 2~40자여야 합니다. 예: payroll, production-plan")
        return 1
    target = MODULES / args.module_id
    if target.exists():
        print(f"이미 있습니다: {target}")
        return 1
    template = MODULES / "_template"
    if not template.is_dir():
        print("modules/_template 폴더가 없습니다.")
        return 1

    shutil.copytree(template, target, ignore=shutil.ignore_patterns("__pycache__"))
    replacements = {
        "__MODULE_ID__": args.module_id,
        "__TITLE__": args.title,
        "__TABLE_PREFIX__": args.module_id.replace("-", "_"),
    }
    for path in target.rglob("*"):
        if path.is_file() and path.suffix in {".json", ".jsx", ".py", ".md"}:
            text = path.read_text(encoding="utf-8")
            for key, value in replacements.items():
                text = text.replace(key, value)
            path.write_text(text, encoding="utf-8")

    manifest_path = target / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest.update({"section": args.section, "icon": args.icon, "order": args.order})
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if args.no_backend:
        shutil.rmtree(target / "backend")
        (target / "frontend" / "index.jsx").write_text(
            NO_BACKEND_PAGE.replace("__MODULE_ID__", args.module_id).replace("__TITLE__", args.title), encoding="utf-8")
        request = target / "AI요청서.md"
        request.write_text(request.read_text(encoding="utf-8").replace(
            "- 서버 저장: 필요", "- 서버 저장: 필요 없음(화면 전용 페이지로 만들었습니다. 저장이 필요해지면 AI에게 서버 기능 추가를 요청)"), encoding="utf-8")

    print()
    print(f"✔ 만들었습니다: modules/{args.module_id}/")
    print()
    print("다음 순서")
    print(f"  1) modules/{args.module_id}/AI요청서.md 를 열어 ▶ 표시된 빈칸을 채웁니다.")
    print( "  2) AI에게 AGENTS.md 와 AI요청서.md 를 읽고 이 폴더 안에서만 만들어 달라고 요청합니다.")
    print( "  3) 프로그램 화면에서 시스템 관리 > 메뉴 관리 > [폴더 다시 읽기] 를 누릅니다.")
    print( "  (메뉴 이름이 잘못 입력되었다면 메뉴 관리 화면에서 바로 고칠 수 있습니다.)")
    return 0


NO_BACKEND_PAGE = '''// modules/__MODULE_ID__/frontend/index.jsx  (서버 기능 없는 화면 전용 페이지)
import { Card, PageHeader } from "@base";

export default function Page() {
    return (
        <>
            <PageHeader title="__TITLE__" description="여기에 화면 설명을 적습니다." />
            <Card title="내용">여기에 화면을 만듭니다.</Card>
        </>
    );
}
'''

if __name__ == "__main__":
    sys.exit(main())
