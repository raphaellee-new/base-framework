// 랜딩 페이지: 누구나 열 수 있는 첫 화면. 로그인 전에는 소개와 로그인 버튼, 로그인 후에는 내 업무 바로가기를 보여 준다.
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

const FEATURES = [
    { icon: "🔐", title: "로그인·사용자·권한", text: "사용자와 그룹을 만들고, 메뉴마다 어떤 그룹이 쓸 수 있는지 정합니다." },
    { icon: "🗂️", title: "메뉴 관리", text: "업무 페이지의 이름·구분·순서·사용 여부를 화면에서 바꿉니다. 코드 수정이 필요 없습니다." },
    { icon: "🧩", title: "폴더 하나 = 페이지 하나", text: "modules 아래 폴더 하나에 화면과 서버 기능을 넣으면 메뉴에 자동으로 붙습니다." },
];

const STEPS = [
    { no: 1, title: "폴더 만들기", text: "new-page 파일을 더블클릭하고 질문에 답하면 새 페이지 폴더가 생깁니다." },
    { no: 2, title: "생성형 AI로 채우기", text: "폴더 안 AI요청서.md 의 빈칸을 채워 AI에게 전달합니다. 코드를 직접 쓰지 않아도 됩니다." },
    { no: 3, title: "메뉴에서 확인", text: "메뉴 관리에서 이름·권한을 정하면 바로 사용할 수 있습니다." },
];

const EXAMPLES = ["급여 계산", "생산 계획", "품질 주간보고"];

export default function LandingPage() {
    const { status, user, menus, site, logout } = useAuth();
    const authed = status === "authenticated";
    if (authed && user.mustChangePassword) return <Navigate to="/account/password" replace />;
    const firstMenu = menus[0];
    const sections = [...new Set(menus.map((m) => m.section))];

    return (
        <div className="landing">
            <header className="landing__nav">
                <div className="landing__brand"><span>🧱</span> {site.siteName}</div>
                <nav className="landing__links">
                    <a href="#features">기능</a>
                    <a href="#start">시작하기</a>
                    {authed ? (
                        <>
                            <Link to={firstMenu ? `/m/${firstMenu.id}` : "/guide"} className="btn btn--primary btn--sm">업무 화면 열기</Link>
                            <button type="button" className="btn btn--ghost btn--sm" onClick={logout}>로그아웃</button>
                        </>
                    ) : (
                        <Link to="/login" className="btn btn--primary btn--sm">로그인</Link>
                    )}
                </nav>
            </header>

            <section className="landing__hero">
                <h1>{site.siteName}</h1>
                <p className="landing__tagline">{site.tagline || "업무 담당자가 생성형 AI로 업무 페이지를 만들어 붙이는 기본 틀"}</p>
                <div className="landing__cta">
                    {authed
                        ? <Link to="/guide" className="btn btn--primary btn--lg">기능 확장 안내 보기</Link>
                        : <Link to="/login" className="btn btn--primary btn--lg">로그인하고 시작하기</Link>}
                </div>
                <div className="landing__chips">
                    <span>예시로 만들 수 있는 페이지</span>
                    {EXAMPLES.map((e) => <em key={e}>{e}</em>)}
                </div>
            </section>

            {authed && (
                <section className="landing__section" id="my-work">
                    <h2>{user.displayName}님의 업무 바로가기</h2>
                    {menus.length === 0 ? (
                        <p className="muted">아직 사용할 수 있는 업무 메뉴가 없습니다.{user.isAdmin ? " 메뉴 관리에서 메뉴를 켜거나 새 페이지를 추가하세요." : " 관리자에게 권한을 요청하세요."}</p>
                    ) : sections.map((section) => (
                        <div key={section} className="landing__menu-block">
                            <h3>{section}</h3>
                            <div className="landing__cards">
                                {menus.filter((m) => m.section === section).map((m) => (
                                    <Link key={m.id} to={`/m/${m.id}`} className="landing__card">
                                        <span className="landing__card-icon">{m.icon}</span>
                                        <strong>{m.label}</strong>
                                        <span>{m.description || "설명이 없습니다."}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ))}
                </section>
            )}

            <section className="landing__section" id="features">
                <h2>기본 틀이 해 주는 일</h2>
                <div className="landing__cards landing__cards--3">
                    {FEATURES.map((f) => (
                        <div key={f.title} className="landing__feature">
                            <span className="landing__card-icon">{f.icon}</span>
                            <strong>{f.title}</strong>
                            <span>{f.text}</span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="landing__section landing__section--alt" id="start">
                <h2>새 업무 페이지를 붙이는 방법</h2>
                <ol className="landing__steps">
                    {STEPS.map((s) => (
                        <li key={s.no}><span className="landing__step-no">{s.no}</span><div><strong>{s.title}</strong><p>{s.text}</p></div></li>
                    ))}
                </ol>
                {authed && <p><Link to="/guide">자세한 안내와 AI 요청 문구 보기 →</Link></p>}
            </section>

            <footer className="landing__footer">{site.siteName} · Base Framework</footer>
        </div>
    );
}
