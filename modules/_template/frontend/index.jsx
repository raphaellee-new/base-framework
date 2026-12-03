// modules/__MODULE_ID__/frontend/index.jsx
// 이 파일의 default export 가 메뉴를 눌렀을 때 오른쪽에 보이는 화면이다.
// 이 폴더 밖의 파일은 고치지 않는다. 공통 부품은 "@base" 에서만 가져온다(modules/README.md 참고).
import { useCallback, useEffect, useState } from "react";
import { Card, EmptyState, Notice, PageHeader, Spinner, moduleApi, useAuth } from "@base";

const api = moduleApi("__MODULE_ID__"); // 이 페이지의 서버 주소: /api/m/__MODULE_ID__/...

export default function Page() {
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        setError("");
        try {
            setData(await api.get("/hello"));
        } catch (e) {
            setError(e.message);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    return (
        <>
            <PageHeader title="__TITLE__" description="여기에 화면 설명을 적습니다." />
            {error && <Notice kind="error">{error}</Notice>}
            <Card title="서버 응답 확인">
                {data === null && !error ? <Spinner /> : null}
                {data && <p>{data.message} (로그인: {user.displayName})</p>}
                {data === null && error && <EmptyState title="데이터를 불러오지 못했습니다" />}
            </Card>
        </>
    );
}
