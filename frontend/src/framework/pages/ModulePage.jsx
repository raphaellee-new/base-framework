// /m/<id> : modules/<id>/frontend/index.jsx 를 불러와 보여 준다.
// 페이지 하나가 오류가 나도 나머지 메뉴는 정상 동작하도록 오류 경계(ErrorBoundary)로 감싼다.
import { Component, lazy, Suspense, useMemo } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { EmptyState, Notice, PageHeader, Spinner } from "../ui.jsx";

// Vite 가 modules 폴더를 훑어 화면 파일 목록을 만든다. 새 폴더를 추가하면 자동으로 포함된다.
// _template 처럼 이름이 _ 로 시작하는 폴더는 제외한다.
const LOADERS = import.meta.glob(["../../../../modules/*/frontend/index.jsx", "!../../../../modules/_*/**"]);

class ErrorBoundary extends Component {
    state = { error: null };
    static getDerivedStateFromError(error) { return { error }; }
    render() {
        if (!this.state.error) return this.props.children;
        return (
            <>
                <PageHeader title="이 페이지에서 오류가 발생했습니다" />
                <Notice kind="error">{String(this.state.error?.message || this.state.error)}</Notice>
                <p className="muted">다른 메뉴는 정상적으로 사용할 수 있습니다. 페이지를 만든 담당자에게 위 메시지를 전달하세요.</p>
            </>
        );
    }
}

export default function ModulePage() {
    const { moduleId } = useParams();
    const { menus } = useAuth();
    const menu = menus.find((m) => m.id === moduleId);
    const Component_ = useMemo(() => {
        const loader = LOADERS[`../../../../modules/${moduleId}/frontend/index.jsx`];
        return loader ? lazy(loader) : null;
    }, [moduleId]);

    if (!menu) {
        return (
            <>
                <PageHeader title="열 수 없는 메뉴입니다" />
                <EmptyState title="메뉴가 없거나 사용 권한이 없습니다" hint="왼쪽 메뉴에서 사용할 수 있는 항목을 선택하세요. 필요하면 관리자에게 권한을 요청하세요." />
            </>
        );
    }
    if (!Component_) {
        return (
            <>
                <PageHeader title={menu.label} />
                <Notice kind="warning">modules/{moduleId}/frontend/index.jsx 파일이 없습니다. 화면 파일을 만든 뒤 새로 고침하세요.</Notice>
            </>
        );
    }
    return (
        <ErrorBoundary key={moduleId}>
            <Suspense fallback={<Spinner />}><Component_ /></Suspense>
        </ErrorBoundary>
    );
}
