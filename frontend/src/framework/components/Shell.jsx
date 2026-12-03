// 로그인 후 화면 틀: 왼쪽 메뉴 + 오른쪽 내용.
import { useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

function groupBySection(menus) {
    const sections = new Map();
    for (const m of menus) {
        if (!sections.has(m.section)) sections.set(m.section, []);
        sections.get(m.section).push(m);
    }
    return [...sections.entries()].map(([name, items]) => ({ name, items, order: Math.min(...items.map((i) => i.order)) }))
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "ko"));
}

function Section({ title, defaultOpen = true, children }) {
    const [open, setOpen] = useState(defaultOpen);
    return (
        <div className={`nav__group ${open ? "is-open" : ""}`}>
            <button type="button" className="nav__title" onClick={() => setOpen(!open)} aria-expanded={open}>
                <span>{title}</span><span className="nav__chev">{open ? "▾" : "▸"}</span>
            </button>
            {open && <div className="nav__items">{children}</div>}
        </div>
    );
}

const link = ({ isActive }) => `nav__link ${isActive ? "is-active" : ""}`;

export default function Shell({ children }) {
    const { user, menus, site, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [collapsed, setCollapsed] = useState(false);
    const sections = useMemo(() => groupBySection(menus), [menus]);

    const onLogout = async () => { await logout(); navigate("/", { replace: true }); };

    return (
        <div className={`app ${collapsed ? "app--collapsed" : ""}`}>
            <aside className="sidebar" aria-label="메뉴">
                <div className="sidebar__brand" onClick={() => navigate("/")} role="button" tabIndex={0}
                     onKeyDown={(e) => e.key === "Enter" && navigate("/")}>
                    <span className="sidebar__logo">🧱</span>
                    <span className="sidebar__name">{site.siteName}</span>
                </div>
                <nav className="nav">
                    <NavLink to="/" end className={link}>🏠 처음 화면</NavLink>
                    {sections.map((s) => (
                        <Section key={s.name} title={s.name}>
                            {s.items.map((m) => (
                                <NavLink key={m.id} to={`/m/${m.id}`} className={link}>{m.icon} {m.label}</NavLink>
                            ))}
                        </Section>
                    ))}
                    {menus.length === 0 && <div className="nav__empty">사용할 수 있는 업무 메뉴가 없습니다.</div>}
                    <Section title="도움말" defaultOpen={location.pathname === "/guide"}>
                        <NavLink to="/guide" className={link}>🧭 기능 확장 안내</NavLink>
                    </Section>
                    {user.isAdmin && (
                        <Section title="시스템 관리" defaultOpen={location.pathname.startsWith("/admin")}>
                            <NavLink to="/admin/users" className={link}>👤 사용자 관리</NavLink>
                            <NavLink to="/admin/groups" className={link}>👥 그룹 관리</NavLink>
                            <NavLink to="/admin/menus" className={link}>🗂️ 메뉴 관리</NavLink>
                        </Section>
                    )}
                </nav>
                <div className="sidebar__footer">
                    <div className="sidebar__user">
                        <strong>{user.displayName}</strong>
                        <span>{user.username}{user.isAdmin ? " · 관리자" : ""}</span>
                    </div>
                    <div className="sidebar__footer-actions">
                        <NavLink to="/account/password" className="sidebar__small">비밀번호 변경</NavLink>
                        <button type="button" className="sidebar__small" onClick={onLogout}>로그아웃</button>
                    </div>
                </div>
            </aside>
            <button type="button" className="sidebar-toggle" onClick={() => setCollapsed(!collapsed)}
                    aria-label={collapsed ? "메뉴 펼치기" : "메뉴 접기"}>{collapsed ? "☰" : "‹"}</button>
            <main className="content">{children}</main>
        </div>
    );
}
