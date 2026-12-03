// 비밀번호 변경. forced=true 이면 최초 로그인/관리자 초기화 직후라서 변경 전에는 다른 화면을 열 수 없다.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { Card, Notice, PageHeader } from "../ui.jsx";

function Form({ forced }) {
    const { refresh, logout } = useAuth();
    const navigate = useNavigate();
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState("");
    const [done, setDone] = useState(false);
    const [busy, setBusy] = useState(false);

    const onSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (next !== confirm) { setError("새 비밀번호 확인이 일치하지 않습니다."); return; }
        setBusy(true);
        try {
            await api.post("/auth/change-password", { currentPassword: current, newPassword: next });
            setDone(true); setCurrent(""); setNext(""); setConfirm("");
            await refresh();
            if (forced) navigate("/", { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={onSubmit} className="form-narrow">
            {forced && <Notice kind="warning">처음 로그인했거나 관리자가 비밀번호를 초기화했습니다. 새 비밀번호를 설정한 뒤 사용하세요.</Notice>}
            {error && <Notice kind="error">{error}</Notice>}
            {done && !forced && <Notice kind="success">비밀번호를 변경했습니다.</Notice>}
            <div className="field"><label>현재 비밀번호</label>
                <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></div>
            <div className="field"><label>새 비밀번호 (8자 이상)</label>
                <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required /></div>
            <div className="field"><label>새 비밀번호 확인</label>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} required /></div>
            <div className="form-row">
                <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? "변경 중..." : "비밀번호 변경"}</button>
                {forced && <button type="button" className="btn" onClick={logout}>로그아웃</button>}
            </div>
        </form>
    );
}

export default function ChangePasswordPage({ forced = false }) {
    if (forced) {
        return (
            <div className="login-page"><div className="login-card" style={{ maxWidth: 460 }}>
                <h1>비밀번호 변경</h1><Form forced />
            </div></div>
        );
    }
    return (
        <>
            <PageHeader title="비밀번호 변경" description="본인 계정의 비밀번호를 바꿉니다." />
            <Card><Form forced={false} /></Card>
        </>
    );
}
