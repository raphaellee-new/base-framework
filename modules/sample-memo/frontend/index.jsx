// 샘플: 업무 메모 화면. 목록 조회 + 등록/수정/삭제. 새 페이지의 화면 코드를 만들 때 이 구조를 따른다.
import { useCallback, useEffect, useState } from "react";
import { Card, EmptyState, Modal, Notice, PageHeader, Spinner, formatDateTime, moduleApi } from "@base";

const api = moduleApi("sample-memo");

export default function SampleMemoPage() {
    const [items, setItems] = useState(null);
    const [error, setError] = useState("");
    const [editing, setEditing] = useState(null); // null | {id?, title, content}

    const load = useCallback(async () => {
        try {
            setItems(await api.get("/items"));
            setError("");
        } catch (e) {
            setError(e.message);
            setItems([]);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const save = async (e) => {
        e.preventDefault();
        try {
            if (editing.id) await api.put(`/items/${editing.id}`, editing);
            else await api.post("/items", editing);
            setEditing(null);
            load();
        } catch (err) {
            setError(err.message);
        }
    };

    const remove = async (item) => {
        if (!window.confirm(`"${item.title}" 메모를 삭제할까요?`)) return;
        try {
            await api.del(`/items/${item.id}`);
            load();
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        <>
            <PageHeader
                title="샘플: 업무 메모"
                description="업무 페이지 한 개가 어떻게 동작하는지 보여 주는 예시입니다. (modules/sample-memo)"
                actions={<button className="btn btn--primary" onClick={() => setEditing({ title: "", content: "" })}>메모 추가</button>}
            />
            {error && <Notice kind="error">{error}</Notice>}
            <Card>
                {items === null ? <Spinner /> : items.length === 0 ? (
                    <EmptyState title="메모가 없습니다" hint="오른쪽 위 '메모 추가'로 첫 메모를 남겨 보세요." />
                ) : (
                    <table className="table">
                        <thead><tr><th>제목</th><th>내용</th><th>작성자</th><th>수정일시</th><th style={{ width: 130 }}></th></tr></thead>
                        <tbody>
                            {items.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.title}</td>
                                    <td className="table__wrap">{item.content}</td>
                                    <td>{item.author}</td>
                                    <td>{formatDateTime(item.updatedAt)}</td>
                                    <td className="table__actions">
                                        <button className="btn btn--sm" onClick={() => setEditing(item)}>수정</button>
                                        <button className="btn btn--sm btn--danger" onClick={() => remove(item)}>삭제</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </Card>
            {editing && (
                <Modal title={editing.id ? "메모 수정" : "메모 추가"} onClose={() => setEditing(null)}>
                    <form onSubmit={save}>
                        <div className="field">
                            <label>제목</label>
                            <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} autoFocus required />
                        </div>
                        <div className="field">
                            <label>내용</label>
                            <textarea rows={5} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
                        </div>
                        <div className="modal__footer">
                            <button type="button" className="btn" onClick={() => setEditing(null)}>취소</button>
                            <button type="submit" className="btn btn--primary">저장</button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}
