"""계정·그룹·메뉴·사이트 설정 서비스.

- 사용자는 여러 그룹에 속할 수 있다. 그룹 중 is_admin=1 인 그룹에 속하면 관리자다.
- 업무 메뉴(= modules/<id> 폴더 하나)는 menu_items 에 등록된다. 접근 그룹을 하나도 지정하지 않으면
  로그인한 모든 사용자가 쓸 수 있고, 지정하면 그 그룹 소속(또는 관리자)만 쓸 수 있다.
"""
from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

from app.core import db
from app.core.security import TOKEN_EXPIRES_MINUTES, hash_password, issue_token, decode_token, verify_password

DEFAULT_ADMIN_PASSWORD = "ChangeMe!2026"
DEFAULT_SETTINGS = {
    "siteName": "Base Framework",
    "tagline": "업무 담당자가 생성형 AI로 업무 페이지를 만들어 붙이는 기본 틀",
}
DEFAULT_GROUPS = (
    ("시스템 관리자", "사용자·그룹·메뉴를 관리하고 모든 업무 메뉴를 사용합니다.", 1),
    ("업무 담당자", "허용된 업무 메뉴를 사용하는 일반 그룹입니다.", 0),
)
USERNAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{1,31}$")
MAX_FAILS, LOCK_SECONDS = 5, 300
_fails: dict[str, tuple[int, float]] = {}

SCHEMA = """
CREATE TABLE IF NOT EXISTS app_settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS account_groups (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL UNIQUE COLLATE NOCASE,
    description TEXT NOT NULL DEFAULT '',
    is_admin    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS account_users (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    username             TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash        TEXT NOT NULL,
    display_name         TEXT NOT NULL,
    email                TEXT NOT NULL DEFAULT '',
    department           TEXT NOT NULL DEFAULT '',
    enabled              INTEGER NOT NULL DEFAULT 1,
    must_change_password INTEGER NOT NULL DEFAULT 0,
    password_changed_at  TEXT NOT NULL,
    last_login_at        TEXT,
    created_at           TEXT NOT NULL,
    updated_at           TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS account_user_groups (
    user_id  INTEGER NOT NULL REFERENCES account_users(id) ON DELETE CASCADE,
    group_id INTEGER NOT NULL REFERENCES account_groups(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, group_id)
);
CREATE TABLE IF NOT EXISTS menu_items (
    module_id     TEXT PRIMARY KEY,
    label         TEXT NOT NULL,
    section       TEXT NOT NULL DEFAULT '업무',
    icon          TEXT NOT NULL DEFAULT '📄',
    description   TEXT NOT NULL DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 100,
    enabled       INTEGER NOT NULL DEFAULT 1,
    installed     INTEGER NOT NULL DEFAULT 1,
    version       TEXT NOT NULL DEFAULT '',
    manifest_json TEXT NOT NULL DEFAULT '{}',
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS menu_item_groups (
    module_id TEXT NOT NULL REFERENCES menu_items(module_id) ON DELETE CASCADE,
    group_id  INTEGER NOT NULL REFERENCES account_groups(id) ON DELETE CASCADE,
    PRIMARY KEY (module_id, group_id)
);
"""


class AccountError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _initial_password() -> str:
    return os.environ.get("BASE_ADMIN_PASSWORD") or DEFAULT_ADMIN_PASSWORD


def check_password_rule(password: str) -> None:
    if len(password or "") < 8:
        raise AccountError(400, "비밀번호는 8자 이상이어야 합니다.")


# ---------------------------------------------------------------- 초기화
def init_accounts() -> None:
    with db.get_conn() as conn:
        conn.executescript(SCHEMA)
        now = _now()
        for key, value in DEFAULT_SETTINGS.items():
            conn.execute("INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)", (key, value))
        if conn.execute("SELECT COUNT(*) FROM account_groups").fetchone()[0] == 0:
            for name, description, is_admin in DEFAULT_GROUPS:
                conn.execute(
                    "INSERT INTO account_groups (name, description, is_admin, created_at, updated_at) VALUES (?,?,?,?,?)",
                    (name, description, is_admin, now, now))
        if conn.execute("SELECT COUNT(*) FROM account_users").fetchone()[0] == 0:
            cur = conn.execute(
                "INSERT INTO account_users (username, password_hash, display_name, enabled, must_change_password,"
                " password_changed_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)",
                ("admin", hash_password(_initial_password()), "시스템 관리자", 1, 1, now, now, now))
            admin_group = conn.execute("SELECT id FROM account_groups WHERE is_admin = 1 ORDER BY id LIMIT 1").fetchone()
            conn.execute("INSERT INTO account_user_groups (user_id, group_id) VALUES (?, ?)", (cur.lastrowid, admin_group["id"]))


# ---------------------------------------------------------------- 보기 변환
def _groups_of(conn, user_id: int) -> list[dict]:
    rows = conn.execute(
        "SELECT g.id, g.name, g.is_admin FROM account_groups g JOIN account_user_groups ug ON ug.group_id = g.id"
        " WHERE ug.user_id = ? ORDER BY g.name", (user_id,)).fetchall()
    return [{"id": r["id"], "name": r["name"], "isAdmin": bool(r["is_admin"])} for r in rows]


def _user_view(conn, row) -> dict:
    groups = _groups_of(conn, row["id"])
    return {
        "id": row["id"], "username": row["username"], "displayName": row["display_name"],
        "email": row["email"], "department": row["department"], "enabled": bool(row["enabled"]),
        "mustChangePassword": bool(row["must_change_password"]), "lastLoginAt": row["last_login_at"],
        "createdAt": row["created_at"], "groups": groups, "isAdmin": any(g["isAdmin"] for g in groups),
    }


def _find_user(conn, username: str):
    return conn.execute("SELECT * FROM account_users WHERE username = ? COLLATE NOCASE", (username,)).fetchone()


def _admin_count(conn) -> int:
    return conn.execute(
        "SELECT COUNT(DISTINCT u.id) FROM account_users u JOIN account_user_groups ug ON ug.user_id = u.id"
        " JOIN account_groups g ON g.id = ug.group_id WHERE u.enabled = 1 AND g.is_admin = 1").fetchone()[0]


def _ensure_admin_remains(conn) -> None:
    if _admin_count(conn) < 1:
        raise AccountError(400, "활성 상태의 시스템 관리자가 최소 한 명은 있어야 합니다.")


# ---------------------------------------------------------------- 인증
def login(username: str, password: str) -> dict:
    key = (username or "").strip().lower()
    count, until = _fails.get(key, (0, 0.0))
    if count >= MAX_FAILS and until > time.time():
        raise AccountError(429, f"로그인 실패가 반복되어 잠겼습니다. {int(until - time.time()) // 60 + 1}분 뒤에 다시 시도하세요.")
    with db.get_conn() as conn:
        row = _find_user(conn, (username or "").strip())
        if row is None or not verify_password(password or "", row["password_hash"]):
            if until <= time.time():
                count = 0  # 잠금 시간이 지났으면 실패 횟수를 다시 센다
            _fails[key] = (count + 1, time.time() + LOCK_SECONDS)
            raise AccountError(401, "아이디 또는 비밀번호가 올바르지 않습니다.")
        if not row["enabled"]:
            raise AccountError(401, "비활성화된 계정입니다. 관리자에게 문의하세요.")
        _fails.pop(key, None)
        conn.execute("UPDATE account_users SET last_login_at = ? WHERE id = ?", (_now(), row["id"]))
        view = _user_view(conn, _find_user(conn, row["username"]))
    return {"token": issue_token(view["username"]), "tokenType": "Bearer",
            "expiresInSeconds": TOKEN_EXPIRES_MINUTES * 60, "user": view}


def user_from_token(token: str) -> Optional[dict]:
    claims = decode_token(token)
    if not claims:
        return None
    with db.get_conn() as conn:
        row = _find_user(conn, claims.get("sub", ""))
        if row is None or not row["enabled"]:
            return None
        return _user_view(conn, row)


def change_own_password(username: str, current: str, new: str) -> None:
    check_password_rule(new)
    with db.get_conn() as conn:
        row = _find_user(conn, username)
        if row is None:
            raise AccountError(404, "사용자를 찾을 수 없습니다.")
        if not verify_password(current or "", row["password_hash"]):
            raise AccountError(400, "현재 비밀번호가 올바르지 않습니다.")
        if current == new:
            raise AccountError(400, "새 비밀번호가 현재 비밀번호와 같습니다.")
        now = _now()
        conn.execute(
            "UPDATE account_users SET password_hash = ?, password_changed_at = ?, must_change_password = 0,"
            " updated_at = ? WHERE id = ?", (hash_password(new), now, now, row["id"]))


# ---------------------------------------------------------------- 사용자
def _check_group_ids(conn, group_ids: Optional[list[int]]) -> list[int]:
    ids = sorted({int(g) for g in (group_ids or [])})
    for gid in ids:
        if conn.execute("SELECT 1 FROM account_groups WHERE id = ?", (gid,)).fetchone() is None:
            raise AccountError(400, f"존재하지 않는 그룹입니다. (id={gid})")
    return ids


def _set_memberships(conn, user_id: int, group_ids: list[int]) -> None:
    conn.execute("DELETE FROM account_user_groups WHERE user_id = ?", (user_id,))
    for gid in group_ids:
        conn.execute("INSERT INTO account_user_groups (user_id, group_id) VALUES (?, ?)", (user_id, gid))


def list_users() -> list[dict]:
    with db.get_conn() as conn:
        return [_user_view(conn, r) for r in conn.execute("SELECT * FROM account_users ORDER BY username").fetchall()]


def create_user(data: dict) -> dict:
    username = (data.get("username") or "").strip()
    display_name = (data.get("displayName") or "").strip()
    if not USERNAME_RE.match(username):
        raise AccountError(400, "아이디는 영문·숫자·._- 2~32자(첫 글자는 영문/숫자)여야 합니다.")
    if not display_name:
        raise AccountError(400, "이름을 입력하세요.")
    check_password_rule(data.get("password") or "")
    with db.get_conn() as conn:
        if _find_user(conn, username):
            raise AccountError(409, "이미 사용 중인 아이디입니다.")
        group_ids = _check_group_ids(conn, data.get("groupIds"))
        now = _now()
        cur = conn.execute(
            "INSERT INTO account_users (username, password_hash, display_name, email, department, enabled,"
            " must_change_password, password_changed_at, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (username, hash_password(data["password"]), display_name, (data.get("email") or "").strip(),
             (data.get("department") or "").strip(), 0 if data.get("enabled") is False else 1, 1, now, now, now))
        _set_memberships(conn, cur.lastrowid, group_ids)
        return _user_view(conn, conn.execute("SELECT * FROM account_users WHERE id = ?", (cur.lastrowid,)).fetchone())


def update_user(user_id: int, data: dict) -> dict:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM account_users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise AccountError(404, "사용자를 찾을 수 없습니다.")
        display_name = (data.get("displayName") if data.get("displayName") is not None else row["display_name"]).strip()
        if not display_name:
            raise AccountError(400, "이름을 입력하세요.")
        enabled = row["enabled"] if data.get("enabled") is None else (1 if data["enabled"] else 0)
        conn.execute(
            "UPDATE account_users SET display_name = ?, email = ?, department = ?, enabled = ?, updated_at = ? WHERE id = ?",
            (display_name, (data.get("email") if data.get("email") is not None else row["email"]).strip(),
             (data.get("department") if data.get("department") is not None else row["department"]).strip(),
             enabled, _now(), user_id))
        if data.get("groupIds") is not None:
            _set_memberships(conn, user_id, _check_group_ids(conn, data["groupIds"]))
        _ensure_admin_remains(conn)
        return _user_view(conn, conn.execute("SELECT * FROM account_users WHERE id = ?", (user_id,)).fetchone())


def reset_password(user_id: int, password: str) -> None:
    check_password_rule(password)
    with db.get_conn() as conn:
        if conn.execute("SELECT 1 FROM account_users WHERE id = ?", (user_id,)).fetchone() is None:
            raise AccountError(404, "사용자를 찾을 수 없습니다.")
        now = _now()
        conn.execute(
            "UPDATE account_users SET password_hash = ?, password_changed_at = ?, must_change_password = 1, updated_at = ?"
            " WHERE id = ?", (hash_password(password), now, now, user_id))


def delete_user(user_id: int, acting_username: str) -> None:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM account_users WHERE id = ?", (user_id,)).fetchone()
        if row is None:
            raise AccountError(404, "사용자를 찾을 수 없습니다.")
        if row["username"].lower() == (acting_username or "").lower():
            raise AccountError(400, "자기 자신은 삭제할 수 없습니다.")
        conn.execute("DELETE FROM account_users WHERE id = ?", (user_id,))
        _ensure_admin_remains(conn)


# ---------------------------------------------------------------- 그룹
def _group_view(conn, row) -> dict:
    members = conn.execute("SELECT COUNT(*) FROM account_user_groups WHERE group_id = ?", (row["id"],)).fetchone()[0]
    menus = conn.execute("SELECT COUNT(*) FROM menu_item_groups WHERE group_id = ?", (row["id"],)).fetchone()[0]
    return {"id": row["id"], "name": row["name"], "description": row["description"], "isAdmin": bool(row["is_admin"]),
            "memberCount": members, "menuCount": menus, "createdAt": row["created_at"]}


def list_groups() -> list[dict]:
    with db.get_conn() as conn:
        return [_group_view(conn, r) for r in conn.execute("SELECT * FROM account_groups ORDER BY is_admin DESC, name").fetchall()]


def create_group(data: dict) -> dict:
    name = (data.get("name") or "").strip()
    if not name:
        raise AccountError(400, "그룹 이름을 입력하세요.")
    with db.get_conn() as conn:
        if conn.execute("SELECT 1 FROM account_groups WHERE name = ? COLLATE NOCASE", (name,)).fetchone():
            raise AccountError(409, "이미 있는 그룹 이름입니다.")
        now = _now()
        cur = conn.execute(
            "INSERT INTO account_groups (name, description, is_admin, created_at, updated_at) VALUES (?,?,?,?,?)",
            (name, (data.get("description") or "").strip(), 1 if data.get("isAdmin") else 0, now, now))
        return _group_view(conn, conn.execute("SELECT * FROM account_groups WHERE id = ?", (cur.lastrowid,)).fetchone())


def update_group(group_id: int, data: dict) -> dict:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM account_groups WHERE id = ?", (group_id,)).fetchone()
        if row is None:
            raise AccountError(404, "그룹을 찾을 수 없습니다.")
        name = (data.get("name") if data.get("name") is not None else row["name"]).strip()
        if not name:
            raise AccountError(400, "그룹 이름을 입력하세요.")
        if conn.execute("SELECT 1 FROM account_groups WHERE name = ? COLLATE NOCASE AND id <> ?", (name, group_id)).fetchone():
            raise AccountError(409, "이미 있는 그룹 이름입니다.")
        is_admin = row["is_admin"] if data.get("isAdmin") is None else (1 if data["isAdmin"] else 0)
        conn.execute("UPDATE account_groups SET name = ?, description = ?, is_admin = ?, updated_at = ? WHERE id = ?",
                     (name, (data.get("description") if data.get("description") is not None else row["description"]).strip(),
                      is_admin, _now(), group_id))
        _ensure_admin_remains(conn)
        return _group_view(conn, conn.execute("SELECT * FROM account_groups WHERE id = ?", (group_id,)).fetchone())


def delete_group(group_id: int) -> None:
    with db.get_conn() as conn:
        if conn.execute("SELECT 1 FROM account_groups WHERE id = ?", (group_id,)).fetchone() is None:
            raise AccountError(404, "그룹을 찾을 수 없습니다.")
        conn.execute("DELETE FROM account_groups WHERE id = ?", (group_id,))
        _ensure_admin_remains(conn)


# ---------------------------------------------------------------- 사이트 설정
def get_settings() -> dict:
    with db.get_conn() as conn:
        stored = {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM app_settings").fetchall()}
    return {key: stored.get(key, default) for key, default in DEFAULT_SETTINGS.items()}


def set_settings(data: dict) -> dict:
    with db.get_conn() as conn:
        for key in DEFAULT_SETTINGS:
            if data.get(key) is not None:
                value = str(data[key]).strip()
                if key == "siteName" and not value:
                    raise AccountError(400, "사이트 이름을 입력하세요.")
                conn.execute("INSERT INTO app_settings (key, value) VALUES (?, ?)"
                             " ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))
    return get_settings()


# ---------------------------------------------------------------- 메뉴(업무 페이지)
def sync_menus(manifests: list[dict]) -> None:
    """디스크에서 찾은 manifest 를 menu_items 에 반영한다. 관리자가 바꾼 이름·순서·접근 그룹은 보존한다."""
    with db.get_conn() as conn:
        now = _now()
        found = set()
        for m in manifests:
            found.add(m["id"])
            payload = json.dumps(m, ensure_ascii=False)
            if conn.execute("SELECT 1 FROM menu_items WHERE module_id = ?", (m["id"],)).fetchone():
                conn.execute("UPDATE menu_items SET installed = 1, version = ?, manifest_json = ?, updated_at = ?"
                             " WHERE module_id = ?", (m["version"], payload, now, m["id"]))
            else:
                conn.execute(
                    "INSERT INTO menu_items (module_id, label, section, icon, description, sort_order, enabled, installed,"
                    " version, manifest_json, created_at, updated_at) VALUES (?,?,?,?,?,?,?,1,?,?,?,?)",
                    (m["id"], m["title"], m["section"], m["icon"], m["description"], m["order"],
                     1 if m["defaultEnabled"] else 0, m["version"], payload, now, now))
        for row in conn.execute("SELECT module_id FROM menu_items").fetchall():
            if row["module_id"] not in found:
                conn.execute("UPDATE menu_items SET installed = 0, updated_at = ? WHERE module_id = ?", (now, row["module_id"]))


def _menu_view(conn, row, status: Optional[dict] = None) -> dict:
    groups = [r["group_id"] for r in conn.execute("SELECT group_id FROM menu_item_groups WHERE module_id = ?", (row["module_id"],)).fetchall()]
    manifest = json.loads(row["manifest_json"] or "{}")
    status = status or {}
    return {
        "id": row["module_id"], "label": row["label"], "section": row["section"], "icon": row["icon"],
        "description": row["description"], "order": row["sort_order"], "enabled": bool(row["enabled"]),
        "installed": bool(row["installed"]), "version": row["version"], "groupIds": groups,
        "hasBackend": bool(manifest.get("hasBackend")), "hasFrontend": bool(manifest.get("hasFrontend", True)),
        "backendLoaded": status.get("backendLoaded"), "error": status.get("error"),
        "defaults": {"label": manifest.get("title"), "section": manifest.get("section"), "icon": manifest.get("icon"),
                     "order": manifest.get("order"), "description": manifest.get("description")},
    }


def list_menus_admin(statuses: dict) -> list[dict]:
    with db.get_conn() as conn:
        rows = conn.execute("SELECT * FROM menu_items ORDER BY section, sort_order, module_id").fetchall()
        return [_menu_view(conn, r, statuses.get(r["module_id"])) for r in rows]


def update_menu(module_id: str, data: dict, statuses: dict) -> dict:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM menu_items WHERE module_id = ?", (module_id,)).fetchone()
        if row is None:
            raise AccountError(404, "메뉴를 찾을 수 없습니다.")
        label = (data.get("label") if data.get("label") is not None else row["label"]).strip()
        section = (data.get("section") if data.get("section") is not None else row["section"]).strip()
        if not label or not section:
            raise AccountError(400, "메뉴 이름과 구분을 입력하세요.")
        try:
            order = int(data["order"]) if data.get("order") is not None else row["sort_order"]
        except (TypeError, ValueError):
            raise AccountError(400, "순서는 숫자여야 합니다.") from None
        enabled = row["enabled"] if data.get("enabled") is None else (1 if data["enabled"] else 0)
        conn.execute(
            "UPDATE menu_items SET label = ?, section = ?, icon = ?, description = ?, sort_order = ?, enabled = ?,"
            " updated_at = ? WHERE module_id = ?",
            (label, section, (data.get("icon") if data.get("icon") is not None else row["icon"]).strip() or "📄",
             (data.get("description") if data.get("description") is not None else row["description"]).strip(),
             order, enabled, _now(), module_id))
        if data.get("groupIds") is not None:
            conn.execute("DELETE FROM menu_item_groups WHERE module_id = ?", (module_id,))
            for gid in _check_group_ids(conn, data["groupIds"]):
                conn.execute("INSERT INTO menu_item_groups (module_id, group_id) VALUES (?, ?)", (module_id, gid))
        return _menu_view(conn, conn.execute("SELECT * FROM menu_items WHERE module_id = ?", (module_id,)).fetchone(),
                          statuses.get(module_id))


def reset_menu(module_id: str, statuses: dict) -> dict:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM menu_items WHERE module_id = ?", (module_id,)).fetchone()
        if row is None:
            raise AccountError(404, "메뉴를 찾을 수 없습니다.")
        m = json.loads(row["manifest_json"] or "{}")
        if not m:
            raise AccountError(400, "복원할 기본값이 없습니다.")
        conn.execute("UPDATE menu_items SET label = ?, section = ?, icon = ?, description = ?, sort_order = ?, updated_at = ?"
                     " WHERE module_id = ?", (m["title"], m["section"], m["icon"], m["description"], m["order"], _now(), module_id))
        return _menu_view(conn, conn.execute("SELECT * FROM menu_items WHERE module_id = ?", (module_id,)).fetchone(),
                          statuses.get(module_id))


def delete_menu(module_id: str) -> None:
    with db.get_conn() as conn:
        row = conn.execute("SELECT installed FROM menu_items WHERE module_id = ?", (module_id,)).fetchone()
        if row is None:
            raise AccountError(404, "메뉴를 찾을 수 없습니다.")
        if row["installed"]:
            raise AccountError(400, "폴더가 있는 페이지는 지울 수 없습니다. 폴더를 삭제한 뒤 정리하세요.")
        conn.execute("DELETE FROM menu_items WHERE module_id = ?", (module_id,))


def _can_use(conn, user: dict, row) -> bool:
    if not row["enabled"] or not row["installed"]:
        return False
    if user["isAdmin"]:
        return True
    allowed = {r["group_id"] for r in conn.execute("SELECT group_id FROM menu_item_groups WHERE module_id = ?", (row["module_id"],)).fetchall()}
    return not allowed or bool(allowed & {g["id"] for g in user["groups"]})


def accessible_menus(user: dict, statuses: dict) -> list[dict]:
    with db.get_conn() as conn:
        rows = conn.execute("SELECT * FROM menu_items ORDER BY sort_order, label").fetchall()
        result = []
        for row in rows:
            if not _can_use(conn, user, row):
                continue
            status = statuses.get(row["module_id"], {})
            result.append({"id": row["module_id"], "label": row["label"], "section": row["section"], "icon": row["icon"],
                           "description": row["description"], "order": row["sort_order"],
                           "hasFrontend": status.get("hasFrontend", True)})
        return result


def can_access(user: dict, module_id: str) -> bool:
    with db.get_conn() as conn:
        row = conn.execute("SELECT * FROM menu_items WHERE module_id = ?", (module_id,)).fetchone()
        return row is not None and _can_use(conn, user, row)
