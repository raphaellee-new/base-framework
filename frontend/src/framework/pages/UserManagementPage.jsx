import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { Badge, Card, EmptyState, Modal, Notice, PageHeader, Spinner, formatDateTime } from "../ui.jsx";

const EMPTY = { username: "", password: "", displayName: "", email: "", department: "", enabled: true, groupIds: [] };

export default function UserManagementPage() {
    const { user: me } = useAuth();
    const [users, setUsers] = useState(null);
    const [groups, setGroups] = useState([]);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [query, setQuery] = useState("");
    const [form, setForm] = useState(null); // null | { id?, ...fields }
    const [resetTarget, setResetTarget] = useState(null);
    const [resetPassword, setResetPassword] = useState("");

    const load = useCallback(async () => {
        try {
            const [u, g] = await Promise.all([api.get("/admin/users"), api.get("/admin/groups")]);
            setUsers(u); setGroups(g); setError("");
        } catch (e) { setError(e.message); setUsers([]); }
    }, []);
    useEffect(() => { load(); }, [load]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q || !users) return users;
        return users.filter((u) => [u.username, u.displayName, u.email, u.department].some((v) => (v || "").toLowerCase().includes(q)));
    }, [users, query]);

    const toggleGroup = (id) => setForm((f) => ({ ...f, groupIds: f.groupIds.includes(id) ? f.groupIds.filter((g) => g !== id) : [...f.groupIds, id] }));

    const save = async (e) => {
        e.preventDefault();
        try {
            if (form.id) await api.put(`/admin/users/${form.id}`, form);
            else await api.post("/admin/users", form);
            setMessage(form.id ? "사용자 정보를 저장했습니다." : "사용자를 등록했습니다. 첫 로그인 때 비밀번호를 바꾸게 됩니다.");
            setForm(null); setError(""); load();
        } catch (err) { setError(err.message); }
    };

    const remove = async (u) => {
        if (!window.confirm(`"${u.displayName}(${u.username})" 사용자를 삭제할까요?`)) return;
        try { await api.del(`/admin/users/${u.id}`); setMessage("삭제했습니다."); setError(""); load(); }
        catch (err) { setError(err.message); }
    };

    const doReset = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/admin/users/${resetTarget.id}/reset-password`, { password: resetPassword });
            setMessage(`${resetTarget.username} 비밀번호를 초기화했습니다. 다음 로그인 때 변경하게 됩니다.`);
            setResetTarget(null); setResetPassword(""); setError("");
        } catch (err) { setError(err.message); }
    };

    return (
        <>
            <PageHeader title="사용자 관리" description="로그인 계정을 등록하고 소속 그룹을 정합니다."
                actions={<button className="btn btn--primary" onClick={() => setForm({ ...EMPTY })}>사용자 등록</button>} />
            {error && <Notice kind="error">{error}</Notice>}
            {message && <Notice kind="success">{message}</Notice>}
            <Card actions={<input className="search" placeholder="아이디·이름·부서 검색" value={query} onChange={(e) => setQuery(e.target.value)} />}>
                {filtered === null ? <Spinner /> : filtered.length === 0 ? <EmptyState title="사용자가 없습니다" /> : (
                    <table className="table">
                        <thead><tr><th>아이디</th><th>이름</th><th>부서</th><th>그룹</th><th>상태</th><th>마지막 로그인</th><th style={{ width: 230 }}></th></tr></thead>
                        <tbody>
                            {filtered.map((u) => (
                                <tr key={u.id}>
                                    <td>{u.username}</td>
                                    <td>{u.displayName}{u.email && <div className="muted small">{u.email}</div>}</td>
                                    <td>{u.department || "-"}</td>
                                    <td>{u.groups.length ? u.groups.map((g) => <Badge key={g.id} kind={g.isAdmin ? "blue" : "gray"}>{g.name}</Badge>) : <span className="muted">없음</span>}</td>
                                    <td>{u.enabled ? <Badge kind="green">사용</Badge> : <Badge kind="red">중지</Badge>}{u.mustChangePassword && <Badge kind="yellow">비밀번호 변경 필요</Badge>}</td>
                                    <td>{formatDateTime(u.lastLoginAt)}</td>
                                    <td className="table__actions">
                                        <button className="btn btn--sm" onClick={() => setForm({ ...u, password: "", groupIds: u.groups.map((g) => g.id) })}>수정</button>
                                        <button className="btn btn--sm" onClick={() => { setResetTarget(u); setResetPassword(""); }}>비밀번호 초기화</button>
                                        <button className="btn btn--sm btn--danger" disabled={u.id === me.id} onClick={() => remove(u)}>삭제</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </Card>

            {form && (
                <Modal title={form.id ? "사용자 수정" : "사용자 등록"} onClose={() => setForm(null)}>
                    <form onSubmit={save}>
                        <div className="field"><label>아이디</label>
                            <input value={form.username} disabled={!!form.id} onChange={(e) => setForm({ ...form, username: e.target.value })} required autoFocus={!form.id} />
                            {!form.id && <small className="muted">영문·숫자·._- 2~32자. 등록 뒤에는 바꿀 수 없습니다.</small>}</div>
                        {!form.id && <div className="field"><label>초기 비밀번호 (8자 이상)</label>
                            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} required autoComplete="new-password" /></div>}
                        <div className="field"><label>이름</label>
                            <input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} required /></div>
                        <div className="field-row">
                            <div className="field"><label>이메일</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                            <div className="field"><label>부서</label><input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
                        </div>
                        <div className="field"><label>소속 그룹</label>
                            <div className="checks">
                                {groups.map((g) => (
                                    <label key={g.id} className="check"><input type="checkbox" checked={form.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} /> {g.name}{g.isAdmin && " (관리자)"}</label>
                                ))}
                            </div></div>
                        <label className="check"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> 사용 (끄면 로그인할 수 없습니다)</label>
                        <div className="modal__footer">
                            <button type="button" className="btn" onClick={() => setForm(null)}>취소</button>
                            <button type="submit" className="btn btn--primary">저장</button>
                        </div>
                    </form>
                </Modal>
            )}
            {resetTarget && (
                <Modal title={`비밀번호 초기화 · ${resetTarget.username}`} onClose={() => setResetTarget(null)}>
                    <form onSubmit={doReset}>
                        <div className="field"><label>임시 비밀번호 (8자 이상)</label>
                            <input type="password" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} minLength={8} required autoFocus autoComplete="new-password" />
                            <small className="muted">사용자는 이 비밀번호로 로그인한 뒤 새 비밀번호를 설정해야 합니다.</small></div>
                        <div className="modal__footer">
                            <button type="button" className="btn" onClick={() => setResetTarget(null)}>취소</button>
                            <button type="submit" className="btn btn--primary">초기화</button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}
