"""modules/__MODULE_ID__/backend/router.py

- 이 파일의 router 가 /api/m/__MODULE_ID__ 아래에 자동으로 붙는다.
- 메뉴 접근 권한(그룹)은 프레임워크가 자동으로 검사한다. 로그인 사용자 정보는 Depends(current_user) 로 받는다.
- DB 테이블 이름은 반드시 m___TABLE_PREFIX___ 로 시작한다. 다른 페이지·프레임워크 테이블은 건드리지 않는다.
- 서버 기능이 필요 없으면 backend 폴더를 통째로 지워도 된다.
"""
from app.sdk import APIRouter, Depends, current_user, get_conn

router = APIRouter()


def init_db(conn):
    """서버가 시작될 때 한 번 호출된다. 이 페이지가 쓰는 테이블을 만든다."""
    conn.execute(
        "CREATE TABLE IF NOT EXISTS m___TABLE_PREFIX___example ("
        " id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, created_at TEXT NOT NULL)"
    )


@router.get("/hello")
def hello(user: dict = Depends(current_user)):
    return {"message": "__TITLE__ 서버가 응답했습니다.", "user": user["username"]}
