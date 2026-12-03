"""업무 페이지(modules/<id>/backend)가 가져다 쓰는 공개 API.

    from app.sdk import APIRouter, Depends, HTTPException, current_user, admin_user, get_conn, data_dir, now_iso

이 파일에 없는 프레임워크 내부(app.services, app.core 등)는 직접 import 하지 않는다.
"""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile  # noqa: F401  (페이지에서 재사용)
from pydantic import BaseModel  # noqa: F401

from app.api.deps import admin_user, current_user  # noqa: F401
from app.core.db import get_conn  # noqa: F401
from app.core.modules import data_dir  # noqa: F401


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
