"""프레임워크 API: 인증, 사이트 정보, 메뉴, 사용자·그룹·메뉴·설정 관리."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import admin_user, current_user
from app.core import modules
from app.services import accounts

router = APIRouter()


def _call(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except accounts.AccountError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message) from None


class LoginBody(BaseModel):
    username: str = ""
    password: str = ""


class ChangePasswordBody(BaseModel):
    currentPassword: str = ""
    newPassword: str = ""


class UserBody(BaseModel):
    username: str = ""
    password: str = ""
    displayName: Optional[str] = None
    email: Optional[str] = None
    department: Optional[str] = None
    enabled: Optional[bool] = None
    groupIds: Optional[list[int]] = None


class PasswordBody(BaseModel):
    password: str = ""


class GroupBody(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    isAdmin: Optional[bool] = None


class MenuBody(BaseModel):
    label: Optional[str] = None
    section: Optional[str] = None
    icon: Optional[str] = None
    description: Optional[str] = None
    order: Optional[int] = None
    enabled: Optional[bool] = None
    groupIds: Optional[list[int]] = None


class SettingsBody(BaseModel):
    siteName: Optional[str] = None
    tagline: Optional[str] = None


# ------------------------------------------------------------ 공개/인증
@router.get("/api/health")
def health():
    return {"status": "ok"}


@router.get("/api/site")
def site():
    """로그인 전에도 보이는 랜딩 페이지용 정보."""
    return accounts.get_settings()


@router.post("/api/auth/login")
def login(body: LoginBody):
    return _call(accounts.login, body.username, body.password)


@router.post("/api/auth/logout")
def logout(_: dict = Depends(current_user)):
    return {"ok": True}  # JWT 는 서버에 상태가 없다. 클라이언트가 토큰을 지운다.


@router.get("/api/auth/me")
def me(user: dict = Depends(current_user)):
    return user


@router.post("/api/auth/change-password")
def change_password(body: ChangePasswordBody, user: dict = Depends(current_user)):
    _call(accounts.change_own_password, user["username"], body.currentPassword, body.newPassword)
    return {"ok": True}


@router.get("/api/menus")
def my_menus(user: dict = Depends(current_user)):
    """로그인한 사용자가 쓸 수 있는 업무 메뉴."""
    return accounts.accessible_menus(user, modules.STATUS)


@router.get("/api/modules/status")
def module_status(user: dict = Depends(admin_user)):
    return [{"id": k, **v} for k, v in sorted(modules.STATUS.items())]


# ------------------------------------------------------------ 관리: 사용자
@router.get("/api/admin/users")
def users(_: dict = Depends(admin_user)):
    return accounts.list_users()


@router.post("/api/admin/users", status_code=201)
def create_user(body: UserBody, _: dict = Depends(admin_user)):
    return _call(accounts.create_user, body.model_dump())


@router.put("/api/admin/users/{user_id}")
def update_user(user_id: int, body: UserBody, _: dict = Depends(admin_user)):
    return _call(accounts.update_user, user_id, body.model_dump(exclude_unset=True))


@router.post("/api/admin/users/{user_id}/reset-password")
def reset_password(user_id: int, body: PasswordBody, _: dict = Depends(admin_user)):
    _call(accounts.reset_password, user_id, body.password)
    return {"ok": True}


@router.delete("/api/admin/users/{user_id}")
def delete_user(user_id: int, admin: dict = Depends(admin_user)):
    _call(accounts.delete_user, user_id, admin["username"])
    return {"ok": True}


# ------------------------------------------------------------ 관리: 그룹
@router.get("/api/admin/groups")
def groups(_: dict = Depends(admin_user)):
    return accounts.list_groups()


@router.post("/api/admin/groups", status_code=201)
def create_group(body: GroupBody, _: dict = Depends(admin_user)):
    return _call(accounts.create_group, body.model_dump())


@router.put("/api/admin/groups/{group_id}")
def update_group(group_id: int, body: GroupBody, _: dict = Depends(admin_user)):
    return _call(accounts.update_group, group_id, body.model_dump(exclude_unset=True))


@router.delete("/api/admin/groups/{group_id}")
def delete_group(group_id: int, _: dict = Depends(admin_user)):
    _call(accounts.delete_group, group_id)
    return {"ok": True}


# ------------------------------------------------------------ 관리: 메뉴·설정
@router.get("/api/admin/menus")
def admin_menus(_: dict = Depends(admin_user)):
    return accounts.list_menus_admin(modules.STATUS)


@router.post("/api/admin/menus/rescan")
def rescan_menus(_: dict = Depends(admin_user)):
    """modules 폴더를 다시 읽어 새 페이지를 메뉴에 올린다. (서버 기능은 서버가 다시 시작되어야 붙는다)"""
    entries = modules.discover()
    modules.refresh_status(entries)
    accounts.sync_menus([e["manifest"] for e in entries if e["ok"]])
    pending = [e["id"] for e in entries if e["ok"] and e["manifest"]["hasBackend"] and not modules.STATUS[e["id"]]["backendLoaded"]
               and modules.STATUS[e["id"]]["error"] is None]
    return {"menus": accounts.list_menus_admin(modules.STATUS), "needsRestart": pending,
            "invalid": [{"id": e["id"], "error": e["error"]} for e in entries if not e["ok"]]}


@router.put("/api/admin/menus/{module_id}")
def update_menu(module_id: str, body: MenuBody, _: dict = Depends(admin_user)):
    return _call(accounts.update_menu, module_id, body.model_dump(exclude_unset=True), modules.STATUS)


@router.post("/api/admin/menus/{module_id}/reset")
def reset_menu(module_id: str, _: dict = Depends(admin_user)):
    return _call(accounts.reset_menu, module_id, modules.STATUS)


@router.delete("/api/admin/menus/{module_id}")
def delete_menu(module_id: str, _: dict = Depends(admin_user)):
    _call(accounts.delete_menu, module_id)
    return {"ok": True}


@router.get("/api/admin/settings")
def get_settings(_: dict = Depends(admin_user)):
    return accounts.get_settings()


@router.put("/api/admin/settings")
def put_settings(body: SettingsBody, _: dict = Depends(admin_user)):
    return _call(accounts.set_settings, body.model_dump(exclude_unset=True))
