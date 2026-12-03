"""Base Framework 백엔드 진입점.

시작 순서: DB·계정 초기화 → modules/ 폴더 탐색 → 각 페이지의 서버 기능 마운트 → 메뉴 동기화.
"""
from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes
from app.api.deps import module_access
from app.core import modules
from app.services import accounts

accounts.init_accounts()

app = FastAPI(title="Base Framework API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.environ.get("BASE_CORS_ORIGINS", "*").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(routes.router)

_entries = modules.discover()
modules.refresh_status(_entries)
modules.mount_backends(app, _entries, module_access)
accounts.sync_menus([e["manifest"] for e in _entries if e["ok"]])
