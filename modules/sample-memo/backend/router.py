"""샘플: 업무 메모 — 목록/등록/수정/삭제. 새 페이지의 서버 코드를 만들 때 이 구조를 따른다."""
from app.sdk import APIRouter, BaseModel, Depends, HTTPException, current_user, get_conn, now_iso

router = APIRouter()


class MemoBody(BaseModel):
    title: str = ""
    content: str = ""


def init_db(conn):
    conn.execute(
        "CREATE TABLE IF NOT EXISTS m_sample_memo_items ("
        " id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '',"
        " author TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"
    )


def _view(row):
    return {"id": row["id"], "title": row["title"], "content": row["content"], "author": row["author"],
            "createdAt": row["created_at"], "updatedAt": row["updated_at"]}


@router.get("/items")
def list_items(user: dict = Depends(current_user)):
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM m_sample_memo_items ORDER BY id DESC").fetchall()
    return [_view(r) for r in rows]


@router.post("/items", status_code=201)
def create_item(body: MemoBody, user: dict = Depends(current_user)):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="제목을 입력하세요.")
    now = now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO m_sample_memo_items (title, content, author, created_at, updated_at) VALUES (?,?,?,?,?)",
            (title, body.content, user["displayName"], now, now))
        return _view(conn.execute("SELECT * FROM m_sample_memo_items WHERE id = ?", (cur.lastrowid,)).fetchone())


@router.put("/items/{item_id}")
def update_item(item_id: int, body: MemoBody, user: dict = Depends(current_user)):
    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="제목을 입력하세요.")
    with get_conn() as conn:
        if conn.execute("SELECT 1 FROM m_sample_memo_items WHERE id = ?", (item_id,)).fetchone() is None:
            raise HTTPException(status_code=404, detail="메모를 찾을 수 없습니다.")
        conn.execute("UPDATE m_sample_memo_items SET title = ?, content = ?, updated_at = ? WHERE id = ?",
                     (title, body.content, now_iso(), item_id))
        return _view(conn.execute("SELECT * FROM m_sample_memo_items WHERE id = ?", (item_id,)).fetchone())


@router.delete("/items/{item_id}")
def delete_item(item_id: int, user: dict = Depends(current_user)):
    with get_conn() as conn:
        if conn.execute("DELETE FROM m_sample_memo_items WHERE id = ?", (item_id,)).rowcount == 0:
            raise HTTPException(status_code=404, detail="메모를 찾을 수 없습니다.")
    return {"ok": True}
