// 로그인 상태, 내 업무 메뉴, 사이트 정보를 앱 전체에 공유한다.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { AUTH_EXPIRED_EVENT, api, getStoredToken, setStoredToken } from "./api.js";

const AuthContext = createContext(null);
const DEFAULT_SITE = { siteName: "Base Framework", tagline: "" };

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [menus, setMenus] = useState([]);
    const [site, setSite] = useState(DEFAULT_SITE);
    const [status, setStatus] = useState("loading"); // loading | authenticated | anonymous

    const loadSite = useCallback(async () => {
        try { setSite(await api.get("/site")); } catch { /* 서버가 꺼져 있어도 화면은 열린다 */ }
    }, []);

    const loadMenus = useCallback(async () => {
        try { setMenus(await api.get("/menus")); } catch { setMenus([]); }
    }, []);

    const refresh = useCallback(async () => {
        if (!getStoredToken()) { setUser(null); setMenus([]); setStatus("anonymous"); return; }
        try {
            setUser(await api.get("/auth/me"));
            await loadMenus();
            setStatus("authenticated");
        } catch {
            setStoredToken(null); setUser(null); setMenus([]); setStatus("anonymous");
        }
    }, [loadMenus]);

    useEffect(() => { loadSite(); refresh(); }, [loadSite, refresh]);

    useEffect(() => { document.title = site.siteName || "Base Framework"; }, [site.siteName]);

    useEffect(() => {
        const onExpired = () => { setStoredToken(null); setUser(null); setMenus([]); setStatus("anonymous"); };
        window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
        return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    }, []);

    const login = useCallback(async (username, password) => {
        const result = await api.post("/auth/login", { username, password });
        setStoredToken(result.token);
        setUser(result.user);
        await loadMenus();
        setStatus("authenticated");
        return result.user;
    }, [loadMenus]);

    const logout = useCallback(async () => {
        try { await api.post("/auth/logout"); } catch { /* 서버 호출이 실패해도 토큰은 지운다 */ }
        setStoredToken(null); setUser(null); setMenus([]); setStatus("anonymous");
    }, []);

    const value = useMemo(
        () => ({ user, menus, site, status, login, logout, refresh, reloadMenus: loadMenus, reloadSite: loadSite }),
        [user, menus, site, status, login, logout, refresh, loadMenus, loadSite]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth() 는 AuthProvider 안에서만 쓸 수 있습니다.");
    return ctx;
}
