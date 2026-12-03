import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { Badge, Card, EmptyState, Modal, Notice, PageHeader, Spinner } from "../ui.jsx";

export default function MenuManagementPage() {
    const { reloadMenus, reloadSite } = useAuth();
    const [menus, setMenus] = useState(null);
    const [groups, setGroups] = useState([]);
    const [settings, setSettings] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [form, setForm] = useState(null);

    const load = useCallback(async () => {
        try {
            const [m, g, s] = await Promise.all([api.get("/admin/menus"), api.get("/admin/groups"), api.get("/admin/settings")]);
            setMenus(m); setGroups(g); setSettings(s); setError("");
        } catch (e) { setError(e.message); setMenus([]); }
    }, []);
    useEffect(() => { load(); }, [load]);

    const run = async (fn, okMessage) => {
        try { const result = await fn(); setError(""); if (okMessage) setMessage(okMessage); await load(); reloadMenus(); return result; }
        catch (e) { setError(e.message); return null; }
    };

    const saveSettings = (e) => { e.preventDefault(); run(async () => { await api.put("/admin/settings", settings); reloadSite(); }, "사이트 정보를 저장했습니다."); };

    const rescan = async () => {
        const result = await run(() => api.post("/admin/menus/rescan"));
        if (!result) return;
        const notes = [];
        if (result.needsRestart.length) notes.push(`서버를 다시 시작해야 서버 기능이 붙는 페이지: ${result.needsRestart.join(", ")}`);
        if (result.invalid.length) notes.push(`manifest 오류: ${result.invalid.map((i) => `${i.id}(${i.error})`).join(", ")}`);
        setMessage(notes.length ? `폴더를 다시 읽었습니다. ${notes.join(" / ")}` : "modules 폴더를 다시 읽었습니다.");
    };

    const toggle = (m) => run(() => api.put(`/admin/menus/${m.id}`, { enabled: !m.enabled }));

    const saveForm = (e) => {
        e.preventDefault();
        run(async () => { await api.put(`/admin/menus/${form.id}`, { ...form, order: Number(form.order) }); setForm(null); }, "메뉴를 저장했습니다.");
    };

    const toggleGroup = (id) => setForm((f) => ({ ...f, groupIds: f.groupIds.includes(id) ? f.groupIds.filter((g) => g !== id) : [...f.groupIds, id] }));

    const groupName = (id) => groups.find((g) => g.id === id)?.name || `#${id}`;

    return (
        <>
            <PageHeader title="메뉴 관리" description="modules 폴더의 업무 페이지가 여기에 자동으로 나타납니다. 이름·구분·순서·사용 여부·접근 그룹을 정하세요."
                actions={<button className="btn" onClick={rescan}>폴더 다시 읽기</button>} />
            {error && <Notice kind="error">{error}</Notice>}
            {message && <Notice kind="success">{message}</Notice>}

            {settings && (
                <Card title="사이트 정보 (랜딩 페이지·로그인 화면에 표시)">
                    <form onSubmit={saveSettings} className="field-row field-row--end">
                        <div className="field"><label>사이트 이름</label><input value={settings.siteName} onChange={(e) => setSettings({ ...settings, siteName: e.target.value })} required /></div>
                        <div className="field field--grow"><label>소개 문구</label><input value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} /></div>
                        <div className="field"><button type="submit" className="btn btn--primary">저장</button></div>
                    </form>
                </Card>
            )}

            <Card title="업무 메뉴">
                {menus === null ? <Spinner /> : menus.length === 0 ? (
                    <EmptyState title="등록된 업무 페이지가 없습니다" hint="기능 확장 안내의 방법으로 modules 아래에 페이지 폴더를 만든 뒤 '폴더 다시 읽기'를 누르세요." />
                ) : (
                    <table className="table">
                        <thead><tr><th>메뉴</th><th>구분</th><th>순서</th><th>접근</th><th>상태</th><th style={{ width: 150 }}></th></tr></thead>
                        <tbody>
                            {menus.map((m) => (
                                <tr key={m.id} className={m.installed ? "" : "is-muted"}>
                                    <td><span className="menu-icon">{m.icon}</span> <strong>{m.label}</strong>
                                        <div className="muted small">modules/{m.id} · v{m.version}</div></td>
                                    <td>{m.section}</td>
                                    <td>{m.order}</td>
                                    <td>{m.groupIds.length === 0 ? <Badge kind="green">로그인 사용자 전체</Badge> : m.groupIds.map((id) => <Badge key={id} kind="blue">{groupName(id)}</Badge>)}</td>
                                    <td>
                                        {!m.installed ? <Badge kind="red">폴더 없음</Badge> : m.enabled ? <Badge kind="green">사용</Badge> : <Badge>숨김</Badge>}
                                        {m.installed && m.hasBackend && (m.backendLoaded ? <Badge kind="blue">서버 연결</Badge> : <Badge kind="red" >서버 오류</Badge>)}
                                        {m.installed && !m.hasFrontend && <Badge kind="yellow">화면 없음</Badge>}
                                        {m.error && <div className="small" style={{ color: "var(--red)" }}>{m.error}</div>}
                                    </td>
                                    <td className="table__actions">
                                        <button className="btn btn--sm" onClick={() => setForm({ ...m })}>편집</button>
                                        {m.installed
                                            ? <button className="btn btn--sm" onClick={() => toggle(m)}>{m.enabled ? "숨김" : "사용"}</button>
                                            : <button className="btn btn--sm btn--danger" onClick={() => window.confirm("이 메뉴 기록을 지울까요?") && run(() => api.del(`/admin/menus/${m.id}`), "정리했습니다.")}>정리</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                <p className="muted small">접근 그룹을 하나도 고르지 않으면 로그인한 모든 사용자가 쓸 수 있습니다. 시스템 관리자 그룹은 항상 모든 메뉴를 쓸 수 있습니다.</p>
            </Card>

            {form && (
                <Modal title={`메뉴 편집 · ${form.id}`} onClose={() => setForm(null)}>
                    <form onSubmit={saveForm}>
                        <div className="field-row">
                            <div className="field"><label>메뉴 이름</label><input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} required autoFocus /></div>
                            <div className="field" style={{ maxWidth: 90 }}><label>아이콘</label><input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} maxLength={4} /></div>
                        </div>
                        <div className="field-row">
                            <div className="field"><label>구분 (왼쪽 메뉴의 묶음 이름)</label><input value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} required /></div>
                            <div className="field" style={{ maxWidth: 120 }}><label>순서</label><input type="number" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} required /></div>
                        </div>
                        <div className="field"><label>설명 (랜딩 카드에 표시)</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
                        <div className="field"><label>접근 그룹 (비워 두면 로그인 사용자 전체)</label>
                            <div className="checks">
                                {groups.map((g) => (
                                    <label key={g.id} className="check"><input type="checkbox" checked={form.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} /> {g.name}</label>
                                ))}
                            </div></div>
                        <label className="check"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> 메뉴에 표시하고 사용</label>
                        <div className="modal__footer">
                            <button type="button" className="btn btn--ghost" onClick={() => run(async () => { await api.post(`/admin/menus/${form.id}/reset`); setForm(null); }, "기본값(manifest.json)으로 되돌렸습니다.")}>이름·순서 기본값 복원</button>
                            <span style={{ flex: 1 }} />
                            <button type="button" className="btn" onClick={() => setForm(null)}>취소</button>
                            <button type="submit" className="btn btn--primary">저장</button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}
