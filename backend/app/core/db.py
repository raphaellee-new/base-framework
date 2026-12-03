"""SQLite 연결. 모든 화면(프레임워크 + 업무 페이지)이 같은 DB 파일 하나를 쓴다."""
from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("BASE_DATA_DIR") or BACKEND_DIR / "data")
DB_PATH = Path(os.environ.get("BASE_DB_PATH") or DATA_DIR / "base.db")


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


@contextmanager
def get_conn():
    """with get_conn() as conn: ... 블록이 정상 종료되면 커밋, 예외가 나면 롤백한다."""
    conn = _connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
