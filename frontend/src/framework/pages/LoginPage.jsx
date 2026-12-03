import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function LoginPage() {
    const { login, status, site } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    if (status === "authenticated") return <Navigate to="/" replace />;

    const onSubmit = async (e) => {
        e.preventDefault();
        setError(""); setBusy(true);
        try {
            const me = await login(username.trim(), password);
            navigate(me.mustChangePassword ? "/account/password" : "/", { replace: true });
        } catch (err) {
            setError(err.message || "로그인에 실패했습니다.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="login-page">
            <form className="login-card" onSubmit={onSubmit}>
                <div className="login-card__logo">🧱</div>
                <h1>{site.siteName} 로그인</h1>
                <p>업무 화면을 사용하려면 로그인하세요.</p>
                {error && <div className="notice notice--error" role="alert">{error}</div>}
                <div className="field">
                    <label htmlFor="username">아이디</label>
                    <input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" required />
                </div>
                <div className="field">
                    <label htmlFor="password">비밀번호</label>
                    <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
                </div>
                <button type="submit" className="btn btn--primary btn--block" disabled={busy}>{busy ? "로그인 중..." : "로그인"}</button>
                <div className="login-card__back"><Link to="/">← 처음 화면으로</Link></div>
            </form>
        </div>
    );
}
