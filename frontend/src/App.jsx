// 화면 경로(route) 정의.
//   /                랜딩 페이지(누구나)           /login            로그인
//   /m/<id>          업무 페이지(modules/<id>)      /guide            기능 확장 안내
//   /admin/*         사용자·그룹·메뉴 관리(관리자)   /account/password 비밀번호 변경
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./framework/AuthContext.jsx";
import Shell from "./framework/components/Shell.jsx";
import LandingPage from "./framework/pages/LandingPage.jsx";
import LoginPage from "./framework/pages/LoginPage.jsx";
import ChangePasswordPage from "./framework/pages/ChangePasswordPage.jsx";
import GuidePage from "./framework/pages/GuidePage.jsx";
import UserManagementPage from "./framework/pages/UserManagementPage.jsx";
import GroupManagementPage from "./framework/pages/GroupManagementPage.jsx";
import MenuManagementPage from "./framework/pages/MenuManagementPage.jsx";
import ModulePage from "./framework/pages/ModulePage.jsx";
import { Notice } from "./framework/ui.jsx";

function Protected({ children, adminOnly = false }) {
    const { status, user } = useAuth();
    if (status === "loading") return <div className="boot">불러오는 중...</div>;
    if (status === "anonymous") return <Navigate to="/login" replace />;
    if (user.mustChangePassword) return <ChangePasswordPage forced />;
    if (adminOnly && !user.isAdmin) return <Shell><Notice kind="error">시스템 관리자만 열 수 있는 화면입니다.</Notice></Shell>;
    return <Shell>{children}</Shell>;
}

export default function App() {
    return (
        <AuthProvider>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/m/:moduleId/*" element={<Protected><ModulePage /></Protected>} />
                <Route path="/guide" element={<Protected><GuidePage /></Protected>} />
                <Route path="/account/password" element={<Protected><ChangePasswordPage /></Protected>} />
                <Route path="/admin/users" element={<Protected adminOnly><UserManagementPage /></Protected>} />
                <Route path="/admin/groups" element={<Protected adminOnly><GroupManagementPage /></Protected>} />
                <Route path="/admin/menus" element={<Protected adminOnly><MenuManagementPage /></Protected>} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </AuthProvider>
    );
}
