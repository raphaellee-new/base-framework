"""인증·권한 의존성. 업무 페이지는 app.sdk 를 통해 이 함수들을 가져다 쓴다."""
from __future__ import annotations

from typing import Optional

from fastapi import Depends, Header, HTTPException

from app.services import accounts


def current_user(authorization: Optional[str] = Header(None)) -> dict:
    token = (authorization or "").removeprefix("Bearer ").strip()
    user = accounts.user_from_token(token) if token else None
    if user is None:
        raise HTTPException(status_code=401, detail="로그인이 필요하거나 세션이 만료되었습니다.")
    return user


def admin_user(user: dict = Depends(current_user)) -> dict:
    if not user["isAdmin"]:
        raise HTTPException(status_code=403, detail="시스템 관리자만 할 수 있는 작업입니다.")
    return user


def module_access(module_id: str):
    """modules/<id>/backend 라우터 전체에 자동으로 붙는 접근 검사."""
    def dependency(user: dict = Depends(current_user)) -> dict:
        if not accounts.can_access(user, module_id):
            raise HTTPException(status_code=403, detail="이 업무 메뉴를 사용할 권한이 없습니다.")
        return user
    return dependency
