"""업무 페이지(modules/<id>/) 탐색·로딩.

폴더 규약(자세한 설명은 modules/README.md):
    modules/<id>/manifest.json          필수. 메뉴 이름·구분·순서 등
    modules/<id>/frontend/index.jsx     화면(React 컴포넌트를 default export)
    modules/<id>/backend/__init__.py    (선택) 서버 기능
    modules/<id>/backend/router.py      (선택) router = APIRouter(), 선택적으로 init_db(conn)
이름이 _ 또는 . 로 시작하는 폴더(예: _template)는 무시한다.
"""
from __future__ import annotations

import importlib
import importlib.util
import json
import os
import re
import sys
import traceback
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI

from app.core import db

ID_RE = re.compile(r"^[a-z][a-z0-9-]{1,39}$")
MODULES_DIR = Path(os.environ.get("BASE_MODULES_DIR") or db.BACKEND_DIR.parent / "modules")

# module_id -> {"hasBackend", "hasFrontend", "backendLoaded", "error", "folder"}
STATUS: dict[str, dict] = {}


def _normalize(folder: Path) -> dict:
    raw = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    module_id = str(raw.get("id") or "").strip()
    if not ID_RE.match(module_id):
        raise ValueError("manifest.id 는 영문 소문자로 시작하는 소문자·숫자·하이픈 2~40자여야 합니다.")
    if module_id != folder.name:
        raise ValueError(f"manifest.id({module_id}) 가 폴더 이름({folder.name})과 다릅니다.")
    title = str(raw.get("title") or "").strip()
    if not title:
        raise ValueError("manifest.title 이 비어 있습니다.")
    try:
        order = int(raw.get("order", 100))
    except (TypeError, ValueError):
        raise ValueError("manifest.order 는 숫자여야 합니다.") from None
    return {
        "id": module_id, "title": title, "section": str(raw.get("section") or "업무").strip() or "업무",
        "icon": str(raw.get("icon") or "📄").strip() or "📄", "description": str(raw.get("description") or "").strip(),
        "order": order, "version": str(raw.get("version") or "1.0.0"), "owner": str(raw.get("owner") or ""),
        "defaultEnabled": bool(raw.get("defaultEnabled", True)),
        "hasBackend": (folder / "backend" / "router.py").is_file(),
        "hasFrontend": (folder / "frontend" / "index.jsx").is_file(),
    }


def discover() -> list[dict]:
    """모든 업무 페이지 폴더를 읽어 [{"ok", "id", "folder", "manifest"|"error"}] 로 돌려준다."""
    entries: list[dict] = []
    if not MODULES_DIR.is_dir():
        return entries
    for folder in sorted(MODULES_DIR.iterdir()):
        if not folder.is_dir() or folder.name.startswith(("_", ".")):
            continue
        try:
            entries.append({"ok": True, "id": folder.name, "folder": folder, "manifest": _normalize(folder)})
        except FileNotFoundError:
            entries.append({"ok": False, "id": folder.name, "folder": folder, "error": "manifest.json 이 없습니다."})
        except Exception as e:  # noqa: BLE001 - 한 폴더의 오류가 다른 페이지를 막지 않게 한다
            entries.append({"ok": False, "id": folder.name, "folder": folder, "error": f"manifest.json 오류: {e}"})
    return entries


def refresh_status(entries: list[dict]) -> None:
    """디스크 기준 상태를 갱신한다. 이미 서버에 올라간(backendLoaded) 결과는 보존한다."""
    seen = set()
    for e in entries:
        seen.add(e["id"])
        previous = STATUS.get(e["id"], {})
        if e["ok"]:
            m = e["manifest"]
            STATUS[e["id"]] = {"hasBackend": m["hasBackend"], "hasFrontend": m["hasFrontend"], "folder": str(e["folder"]),
                               "backendLoaded": previous.get("backendLoaded") if m["hasBackend"] else None,
                               "error": previous.get("error")}
        else:
            STATUS[e["id"]] = {"hasBackend": False, "hasFrontend": False, "folder": str(e["folder"]),
                               "backendLoaded": None, "error": e["error"]}
    for module_id in list(STATUS):
        if module_id not in seen:
            del STATUS[module_id]


def mount_backends(app: FastAPI, entries: list[dict], access_dependency) -> None:
    """backend/router.py 가 있는 페이지를 /api/m/<id> 아래에 붙인다. 접근 권한 검사는 자동으로 걸린다."""
    for e in entries:
        if not e["ok"] or not e["manifest"]["hasBackend"]:
            continue
        module_id = e["id"]
        status = STATUS[module_id]
        try:
            package = "bm_" + module_id.replace("-", "_")
            backend_dir = e["folder"] / "backend"
            spec = importlib.util.spec_from_file_location(
                package, backend_dir / "__init__.py", submodule_search_locations=[str(backend_dir)])
            if spec is None or spec.loader is None:
                raise ImportError("backend/__init__.py 를 읽을 수 없습니다.")
            module = importlib.util.module_from_spec(spec)
            sys.modules[package] = module
            spec.loader.exec_module(module)
            router_module = importlib.import_module(package + ".router")
            router = getattr(router_module, "router", None)
            if not isinstance(router, APIRouter):
                raise TypeError("backend/router.py 에 router = APIRouter() 가 있어야 합니다.")
            init_db = getattr(router_module, "init_db", None)
            if callable(init_db):
                with db.get_conn() as conn:
                    init_db(conn)
            app.include_router(router, prefix=f"/api/m/{module_id}", tags=[f"module:{module_id}"],
                               dependencies=[Depends(access_dependency(module_id))])
            status["backendLoaded"], status["error"] = True, None
        except Exception as exc:  # noqa: BLE001
            traceback.print_exc()
            status["backendLoaded"], status["error"] = False, f"{type(exc).__name__}: {exc}"


def data_dir(module_id: str) -> Path:
    """페이지 전용 파일 저장소(업로드 파일 등). 없으면 만든다."""
    path = db.DATA_DIR / "modules" / module_id
    path.mkdir(parents=True, exist_ok=True)
    return path
