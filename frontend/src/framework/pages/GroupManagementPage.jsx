import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { Badge, Card, EmptyState, Modal, Notice, PageHeader, Spinner } from "../ui.jsx";

export default function GroupManagementPage() {
    const [groups, setGroups] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [form, setForm] = useState(null);

    const load = useCallback(async () => {
        try { setGroups(await api.get("/admin/groups")); setError(""); }
        catch (e) { setError(e.message); setGroups([]); }
    }, []);
    useEffect(() => { load(); }, [load]);

    const save = async (e) => {
        e.preventDefault();
        try {
            if (form.id) await api.put(`/admin/groups/${form.id}`, form);
            else await api.post("/admin/groups", form);
            setMessage("저장했습니다."); setForm(null); setError(""); load();
        } catch (err) { setError(err.message); }
    };

    const remove = async (g) => {
        if (!window.confirm(`"${g.name}" 그룹을 삭제할까요? 소속 사용자는 그대로 남고 이 그룹에서만 빠집니다.`)) return;
        try { await api.del(`/admin/groups/${g.id}`); setMessage("삭제했습니다."); setError(""); load(); }
        catch (err) { setError(err.message); }
    };

    return (
        <>
            <PageHeader title="그룹 관리" description="그룹은 메뉴 사용 권한의 단위입니다. 관리자 그룹에 속한 사용자는 모든 메뉴와 시스템 관리를 사용할 수 있습니다."
                actions={<button className="btn btn--primary" onClick={() => setForm({ name: "", description: "", isAdmin: false })}>그룹 등록</button>} />
            {error && <Notice kind="error">{error}</Notice>}
            {message && <Notice kind="success">{message}</Notice>}
            <Card>
                {groups === null ? <Spinner /> : groups.length === 0 ? <EmptyState title="그룹이 없습니다" /> : (
                    <table className="table">
                        <thead><tr><th>그룹</th><th>설명</th><th>구분</th><th>사용자</th><th>제한된 메뉴</th><th style={{ width: 150 }}></th></tr></thead>
                        <tbody>
                            {groups.map((g) => (
                                <tr key={g.id}>
                                    <td><strong>{g.name}</strong></td>
                                    <td className="table__wrap">{g.description || "-"}</td>
                                    <td>{g.isAdmin ? <Badge kind="blue">관리자</Badge> : <Badge>일반</Badge>}</td>
                                    <td>{g.memberCount}명</td>
                                    <td>{g.menuCount}개</td>
                                    <td className="table__actions">
                                        <button className="btn btn--sm" onClick={() => setForm({ ...g })}>수정</button>
                                        <button className="btn btn--sm btn--danger" onClick={() => remove(g)}>삭제</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                <p className="muted small">"제한된 메뉴"는 이 그룹이 접근 그룹으로 지정된 메뉴 수입니다. 메뉴별 접근 그룹은 메뉴 관리에서 정합니다.</p>
            </Card>
            {form && (
                <Modal title={form.id ? "그룹 수정" : "그룹 등록"} onClose={() => setForm(null)}>
                    <form onSubmit={save}>
                        <div className="field"><label>그룹 이름</label>
                            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus /></div>
                        <div className="field"><label>설명</label>
                            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                        <label className="check"><input type="checkbox" checked={!!form.isAdmin} onChange={(e) => setForm({ ...form, isAdmin: e.target.checked })} /> 시스템 관리자 그룹 (모든 메뉴 사용 + 시스템 관리)</label>
                        <div className="modal__footer">
                            <button type="button" className="btn" onClick={() => setForm(null)}>취소</button>
                            <button type="submit" className="btn btn--primary">저장</button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}
