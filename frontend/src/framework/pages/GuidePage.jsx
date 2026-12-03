// 기능 확장 안내: 코딩 경험이 없는 사용자가 생성형 AI로 업무 페이지를 추가하도록 단계별로 안내한다.
// 같은 내용이 저장소의 docs/ 폴더에도 문서로 있다.
import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { Badge, Card, Notice, PageHeader } from "../ui.jsx";

const TABS = [
    { key: "start", label: "① 처음 시작" },
    { key: "first", label: "② 첫 페이지 따라 하기" },
    { key: "prompt", label: "③ AI 요청문구" },
    { key: "help", label: "④ 막혔을 때" },
    { key: "ref", label: "⑤ 구조·참고" },
];

const TREE = `base-framework/
├─ start / stop / new-page      ★ 더블클릭 파일 (켜기 / 끄기 / 새 페이지 폴더 만들기)
├─ AGENTS.md                    AI가 지켜야 할 규칙 (AI에게 먼저 읽히세요)
├─ docs/                        초보자 가이드 문서
├─ backend/  frontend/          로그인·메뉴 등 기본 틀 (직접 고치지 않습니다)
└─ modules/                     ★ 업무 페이지는 여기에만 만듭니다
   ├─ _template/                견본 (메뉴에 나오지 않음)
   ├─ sample-memo/              동작 예시
   └─ payroll/                  ← 새 페이지 = 폴더 하나
      ├─ AI요청서.md            내가 채우는 빈칸 양식
      ├─ manifest.json          메뉴 이름·묶음·순서
      ├─ frontend/index.jsx     화면
      └─ backend/router.py      저장·계산 (서버)`;

const MANIFEST_ROWS = [
    ["id", "필수", "폴더 이름과 같아야 합니다. 영문 소문자·숫자·하이픈 (예: payroll)"],
    ["title", "필수", "메뉴에 보이는 이름 (예: 급여 계산)"],
    ["section", "선택", "왼쪽 메뉴의 묶음 이름. 기본값 '업무'"],
    ["icon", "선택", "이모지 한 글자. 기본값 📄"],
    ["order", "선택", "작을수록 위에 표시. 기본값 100"],
    ["description", "선택", "랜딩 화면 카드에 보이는 한 줄 설명"],
    ["version / owner", "선택", "버전과 담당자 표시"],
    ["defaultEnabled", "선택", "false 로 두면 처음에는 숨김 상태로 등록"],
];

const EXAMPLES = [
    { key: "payroll", name: "급여 계산", id: "payroll", task: "직원별 급여를 월별로 계산하고 급여 대장으로 봅니다.",
      input: "직원(사번, 이름), 월, 기본급, 수당(식대/직책/기타), 공제(국민연금/건강보험/소득세/기타)",
      rule: "실수령액 = 기본급 + 수당 합계 − 공제 합계. 원 단위 이하 절사.",
      output: "월 선택 → 직원별 명세 표, 월 합계, 엑셀 내려받기",
      sample: "기본급 3,000,000 / 수당 합계 200,000 / 공제 합계 400,000 → 실수령 2,800,000",
      tip: "급여는 민감 정보입니다. 만든 뒤 메뉴 관리에서 접근 그룹을 '급여팀'으로 제한하세요. 법령 기준 요율·세율은 담당자가 꼭 검증하세요." },
    { key: "production", name: "생산 계획", id: "production-plan", task: "제품별·설비별 주간 생산 계획을 세우고 실적과 비교합니다.",
      input: "제품, 설비, 주차, 계획 수량, 실적 수량, 설비별 주간 최대 생산량",
      rule: "설비별 주간 계획 합계가 최대 생산량을 넘으면 경고. 달성률 = 실적 / 계획 × 100",
      output: "주차×설비 표, 초과 설비 빨간색 표시, 달성률",
      sample: "A설비 최대 1000, 계획 600 + 500 → 초과 경고",
      tip: "숫자 검증은 서버에서 하도록 요청하면 입력 실수를 막을 수 있습니다." },
    { key: "quality", name: "품질 주간보고", id: "quality-weekly", task: "주차별 불량 현황을 입력하고 주간 보고서처럼 봅니다.",
      input: "주차, 라인, 불량 유형, 건수, 원인, 조치 내용",
      rule: "주차별·유형별 합계, 전주 대비 증감",
      output: "입력 목록, 최근 8주 추이 표, 인쇄하기 좋은 보고서 화면",
      sample: "2026-W48 A라인 치수불량 3건, 2026-W49 5건 → 전주 대비 +2",
      tip: "처음에는 표로 시작하고, 차트가 필요하면 다음 단계에서 요청하세요." },
];

const FIXES = [
    { q: "메뉴에 새 페이지가 안 보여요", a: "시스템 관리 → 메뉴 관리에서 [폴더 다시 읽기]를 누르세요. 그래도 없으면 '폴더 이름 = manifest.json 의 id' 인지 확인하세요(메뉴 관리에 오류 문구가 나옵니다)." },
    { q: "'이 페이지에서 오류가 발생했습니다'가 나와요", a: "화면 코드 오류입니다. 다른 메뉴는 정상입니다. 빨간 문구를 복사해 AI에게 '이 오류를 modules/<폴더>/ 안에서만 고쳐 주세요'라고 보내세요." },
    { q: "메뉴 관리에 '서버 오류'가 보여요", a: "backend/router.py 에 문제가 있다는 뜻입니다. 메뉴 행 아래 빨간 글씨를 AI에게 그대로 보여 주세요." },
    { q: "저장했는데 새로고침하면 사라져요", a: "AI에게 '서버(DB)에 저장되게 해 주세요. 새로고침해도 남아야 합니다'라고 요청하세요." },
    { q: "'사용 권한이 없습니다'가 나와요", a: "메뉴의 접근 그룹에 내 그룹이 없는 경우입니다. 관리자가 메뉴 관리에서 접근 그룹을 수정하거나, 사용자 관리에서 내 그룹을 추가하세요." },
    { q: "계산 결과가 이상해요", a: "정답을 아는 예시 숫자를 AI에게 주고 '이 예시가 맞게 계산되는지 확인하고 고쳐 주세요'라고 하세요." },
    { q: "AI가 다른 폴더를 고치려고 해요", a: "멈추게 하고 'modules/<폴더>/ 안에서만 작업해 주세요. 이 폴더 밖 파일은 고치지 마세요'라고 다시 말하세요." },
    { q: "엑셀 내려받기가 안 돼요", a: "엑셀용 패키지 설치가 필요할 수 있습니다. AI가 requirements.txt 를 고쳤다면 stop 후 start 파일을 다시 더블클릭하세요." },
    { q: "폴더를 지우고 싶어요", a: "modules/<폴더>를 휴지통으로 보낸 뒤, 메뉴 관리에서 [폴더 다시 읽기] → '폴더 없음' 항목의 [정리]를 누르세요. 다른 페이지에는 영향이 없습니다." },
];

function buildPrompt(v) {
    return `AGENTS.md 를 먼저 읽어 주세요.
modules/${v.id}/ 폴더 안에서만 "${v.name}" 페이지를 만들어 주세요. 이 폴더 밖의 파일은 수정하지 마세요.
(폴더가 없으면 modules/_template 을 복사해 만들어 주세요.)

[하려는 일] ${v.task}
[입력할 항목] ${v.input}
[계산/규칙] ${v.rule}
[보고 싶은 결과] ${v.output}
[정답 예시] ${v.sample}
[저장] 입력한 데이터는 서버(DB)에 저장해 주세요. 새로고침해도 남아야 하고, 테이블 이름은 m_${v.id.replace(/-/g, "_")}_ 로 시작해야 합니다.

저는 코딩을 모르는 업무 담당자입니다.
- 시작 전에 모호한 점은 먼저 질문해 주세요.
- 작게 시작해서 동작을 확인한 뒤 기능을 늘려 주세요.
- 끝나면 (1) 만든 파일 목록 (2) 화면에서 확인하는 순서 (3) 가정한 내용을 쉬운 말로 알려 주세요.`;
}

function Step({ no, title, children }) {
    return (
        <li className="guide-step">
            <span className="guide-step__no">{no}</span>
            <div className="guide-step__body"><strong>{title}</strong><div>{children}</div></div>
        </li>
    );
}

function StartTab() {
    return (
        <>
            <Card title="이 프로그램으로 할 수 있는 일">
                <p>코드를 직접 쓰지 않고, <strong>생성형 AI(Claude 등)에게 말로 시켜서</strong> 업무 페이지(급여 계산, 생산 계획, 품질 주간보고 …)를 만듭니다. 여러분이 하는 일은 세 가지입니다.</p>
                <ol className="guide-steps">
                    <li>필요한 것을 정리해서 <strong>말하기</strong></li>
                    <li>AI가 만든 결과를 화면에서 <strong>확인하기</strong></li>
                    <li>고칠 점을 <strong>다시 말하기</strong></li>
                </ol>
                <Notice kind="info">페이지 하나는 <code>modules</code> 폴더 안의 <strong>폴더 하나</strong>입니다. AI는 그 폴더 안에서만 일하기 때문에 로그인·메뉴 같은 기본 틀이 망가질 걱정이 적고, 마음에 안 들면 폴더를 지우고 다시 만들면 됩니다.</Notice>
            </Card>
            <Card title="준비물과 켜는 방법 (처음 한 번)">
                <ol className="guide-steps guide-steps--cards">
                    <Step no="1" title="Docker Desktop 설치">docker.com 에서 받아 설치하고 실행합니다. 창에 "Engine running"이 보이면 준비 완료입니다. (회사 PC는 사내 정책 확인)</Step>
                    <Step no="2" title="생성형 AI 도구 준비"><strong>에이전트형</strong>(Claude Code, Cowork 등: 내 폴더에 파일을 직접 만들어 줌, 가장 쉬움) 또는 <strong>채팅형</strong>(대화창에서 답만 줌: 코드를 내가 파일로 저장해야 함).</Step>
                    <Step no="3" title="start 파일 더블클릭">Windows는 <code>start.bat</code>, Mac은 <code>start.command</code>. 처음에는 5~10분 걸립니다. 검은 창을 닫지 말고 "준비되었습니다"가 나올 때까지 기다리세요.</Step>
                    <Step no="4" title="로그인">브라우저에서 <code>http://localhost:12171</code> → 아이디 <code>admin</code> / 비밀번호 <code>ChangeMe!2026</code> → 새 비밀번호를 정하세요(꼭 기억).</Step>
                    <Step no="5" title="샘플로 연습">왼쪽 메뉴 <strong>샘플: 업무 메모</strong>에서 메모를 추가·수정·삭제해 보세요. 앞으로 만들 페이지도 이런 모습입니다.</Step>
                </ol>
                <p className="muted small">끌 때는 <code>stop</code> 파일을 더블클릭합니다. 데이터는 지워지지 않습니다.</p>
            </Card>
            <Card title="화면 둘러보기">
                <table className="table">
                    <tbody>
                        <tr><td style={{ width: 160 }}><strong>처음 화면</strong></td><td>랜딩 페이지로 돌아갑니다.</td></tr>
                        <tr><td><strong>업무 메뉴</strong></td><td>만든 업무 페이지들이 구분별로 쌓입니다.</td></tr>
                        <tr><td><strong>기능 확장 안내</strong></td><td>지금 보는 화면입니다.</td></tr>
                        <tr><td><strong>시스템 관리</strong></td><td>관리자만 보입니다. 사용자 관리(사람 추가), 그룹 관리(팀 만들기), 메뉴 관리(메뉴 이름·보는 사람 정하기).</td></tr>
                    </tbody>
                </table>
            </Card>
        </>
    );
}

function FirstTab() {
    return (
        <>
            <Notice kind="info">예제: <strong>품질 주간보고</strong> 페이지. 다른 업무도 같은 순서입니다. 프로그램이 켜져 있어야 합니다.</Notice>
            <Card title="따라 하기 (8단계)">
                <ol className="guide-steps guide-steps--cards">
                    <Step no="1" title="폴더 만들기">
                        <code>new-page</code> 파일(Windows <code>new-page.bat</code> / Mac <code>new-page.command</code>)을 <strong>더블클릭</strong>하고 질문에 답합니다.
                        <pre className="code">{`1) 메뉴에 보일 이름:   품질 주간보고
2) 폴더 이름(영문):    quality-weekly      ← 모르면 Enter (page-1 처럼 자동)
3) 메뉴 묶음 이름:     품질
4) 서버에 저장?        Y                   ← 대부분 Y`}</pre>
                        폴더 이름은 <strong>영문 소문자·숫자·하이픈</strong>만 됩니다(한글·공백 불가).
                    </Step>
                    <Step no="2" title="AI요청서.md 채우기">
                        <code>modules/quality-weekly/AI요청서.md</code> 를 메모장으로 열어 <code>▶</code> 아래 빈칸에 하려는 일, 입력 항목, 계산 규칙, 보고 싶은 결과, <strong>정답 예시 하나</strong>를 적습니다. 모르는 칸은 "모르겠음"이라고 쓰세요.
                    </Step>
                    <Step no="3" title="AI에게 시키기">
                        <strong>에이전트형 AI</strong>: AI 도구에서 <code>base-framework</code> 폴더를 열고 아래 문장을 붙여 넣습니다.
                        <pre className="code code--prompt">{`AGENTS.md 를 먼저 읽어 주세요. 그다음 modules/quality-weekly/AI요청서.md 를 읽고,
그 내용대로 modules/quality-weekly/ 폴더 안에서만 페이지를 만들어 주세요.
코딩을 모르는 사람이므로 시작 전에 모호한 점을 질문하고, 끝나면 확인 방법을 쉬운 말로 알려 주세요.`}</pre>
                        <strong>채팅형 AI</strong>: AGENTS.md, modules/README.md, AI요청서.md, 폴더 안의 index.jsx·router.py 내용을 복사해 붙여 넣고 "수정할 파일마다 경로와 전체 내용을 코드 블록으로 알려 주세요"라고 덧붙입니다. AI가 준 코드를 <strong>같은 이름의 파일에 통째로 덮어써서 저장</strong>하세요.
                    </Step>
                    <Step no="4" title="AI 질문에 답하기">AI가 먼저 질문하면 업무 기준으로 답하세요. 파일을 만들거나 고쳐도 되냐고 물으면 허용합니다.</Step>
                    <Step no="5" title="새로고침 후 폴더 다시 읽기">브라우저 <strong>F5</strong> → 시스템 관리 → 메뉴 관리 → <strong>[폴더 다시 읽기]</strong>. 왼쪽 메뉴에 새 페이지가 나타납니다. (서버 기능을 새로 넣었다면 10~20초 기다린 뒤 새로고침)</Step>
                    <Step no="6" title="확인하기">AI가 알려 준 확인 순서대로 입력·저장·새로고침해서 데이터가 남는지, 정답 예시가 맞게 나오는지 봅니다. 아래 "완료 체크리스트"를 쓰세요.</Step>
                    <Step no="7" title="고쳐 달라고 말하기">
                        <strong>구체적으로</strong> 말합니다. 예) "표의 숫자는 오른쪽 정렬로, 건수가 10 이상이면 빨간 글씨로 해 주세요." 오류가 나면 <strong>화면 문구를 그대로</strong> 붙여 넣고 방금 한 일을 알려 주세요. 매번 "modules/quality-weekly/ 안에서만"을 덧붙이세요.
                    </Step>
                    <Step no="8" title="보는 사람 정하기">메뉴 관리 → 해당 메뉴 <strong>편집</strong> → 이름·묶음·순서 조정, <strong>접근 그룹</strong> 선택(비우면 로그인한 모두). 급여처럼 민감한 페이지는 꼭 해당 그룹만 선택하세요.</Step>
                </ol>
            </Card>
            <Card title="완료 체크리스트">
                <ul className="guide-checks">
                    <li>메뉴에 페이지가 보인다</li>
                    <li>데이터를 입력하고 저장할 수 있다</li>
                    <li>새로고침해도 데이터가 남아 있다</li>
                    <li>정답 예시가 맞게 계산된다</li>
                    <li>잘못 입력하면 알아듣기 쉬운 안내가 나온다</li>
                    <li>(민감한 페이지) 권한 없는 계정에는 메뉴가 안 보인다</li>
                    <li><code>modules</code> 폴더와 <code>backend/data</code> 폴더를 백업했다</li>
                </ul>
            </Card>
        </>
    );
}

function PromptTab() {
    const [example, setExample] = useState(EXAMPLES[0]);
    const [values, setValues] = useState(EXAMPLES[0]);
    const [copied, setCopied] = useState(false);
    const prompt = useMemo(() => buildPrompt(values), [values]);
    const pick = (ex) => { setExample(ex); setValues(ex); setCopied(false); };
    const set = (key) => (e) => setValues({ ...values, [key]: e.target.value });
    const copy = async () => {
        try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2000); }
        catch { window.prompt("복사해서 사용하세요.", prompt); }
    };
    return (
        <>
            <Card title="요청 문구 만들기" actions={<button className="btn btn--primary btn--sm" onClick={copy}>{copied ? "복사됨 ✓" : "문구 복사"}</button>}>
                <div className="chips">
                    <span className="muted">예시 불러오기:</span>
                    {EXAMPLES.map((ex) => (
                        <button key={ex.key} type="button" className={`chip ${example.key === ex.key ? "is-active" : ""}`} onClick={() => pick(ex)}>{ex.name}</button>
                    ))}
                </div>
                <div className="field-row">
                    <div className="field"><label>페이지 이름</label><input value={values.name} onChange={set("name")} /></div>
                    <div className="field"><label>폴더 이름(영문)</label><input value={values.id} onChange={(e) => setValues({ ...values, id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} /></div>
                </div>
                <div className="field"><label>하려는 일</label><textarea rows={2} value={values.task} onChange={set("task")} /></div>
                <div className="field-row">
                    <div className="field"><label>입력할 항목</label><textarea rows={3} value={values.input} onChange={set("input")} /></div>
                    <div className="field"><label>계산/규칙</label><textarea rows={3} value={values.rule} onChange={set("rule")} /></div>
                </div>
                <div className="field-row">
                    <div className="field"><label>보고 싶은 결과</label><textarea rows={2} value={values.output} onChange={set("output")} /></div>
                    <div className="field"><label>정답 예시 (입력 → 결과)</label><textarea rows={2} value={values.sample} onChange={set("sample")} /></div>
                </div>
                {example.tip && <Notice kind="warning">{example.tip}</Notice>}
                <pre className="code code--prompt">{prompt}</pre>
            </Card>
            <div className="two-col">
                <Card title="잘 되는 요청 5가지">
                    <ol className="guide-steps">
                        <li><strong>업무 이야기로</strong> 말하세요. "테이블"·"API"는 몰라도 됩니다.</li>
                        <li><strong>입력 → 규칙 → 결과</strong> 순서로 정리하세요.</li>
                        <li><strong>정답 예시 숫자</strong>를 하나 주세요. AI가 계산을 검증합니다.</li>
                        <li><strong>작게 시작</strong>: 입력+목록 → 계산 → 엑셀 순서로 나눠 요청하세요.</li>
                        <li><strong>범위 고정</strong>: 매번 "modules/&lt;폴더&gt;/ 안에서만"이라고 말하세요.</li>
                    </ol>
                </Card>
                <Card title="수정 요청 예시">
                    <table className="table"><tbody>
                        <tr><td>항목 추가</td><td>입력 화면과 목록에 '담당자' 항목을 추가해 주세요. 기존 데이터는 그대로 두세요.</td></tr>
                        <tr><td>검색</td><td>목록 위에 월 선택 상자를 넣어 선택한 월만 보이게 해 주세요.</td></tr>
                        <tr><td>입력 실수 방지</td><td>건수에는 0 이상 숫자만 넣게 하고, 틀리면 이유를 알려 주세요.</td></tr>
                        <tr><td>엑셀</td><td>목록을 엑셀로 내려받는 버튼을 추가해 주세요. 필요한 패키지가 있으면 알려 주세요.</td></tr>
                        <tr><td>오류</td><td>"[화면 문구 그대로]" 가 나옵니다. 방금 한 일은 ... 입니다. 원인을 찾아 고쳐 주세요.</td></tr>
                        <tr><td>되돌리기</td><td>방금 변경을 취소하고 이전 상태로 되돌려 주세요.</td></tr>
                    </tbody></table>
                </Card>
            </div>
            <Notice kind="warning">실제 직원·거래 데이터를 외부 AI 대화창에 붙여 넣기 전에 사내 보안 지침을 확인하세요. 개발 중에는 <strong>가짜 데이터</strong>로 만들고, 실제 데이터는 완성된 화면에서만 입력하세요.</Notice>
        </>
    );
}

function HelpTab() {
    return (
        <>
            <Notice kind="info">막히면 <strong>화면에 나온 문구를 그대로 복사</strong>해서 AI에게 "이 오류를 해결해 주세요"와 함께 보내는 것이 가장 빠릅니다.</Notice>
            <Card title="자주 묻는 문제">
                {FIXES.map((f) => (
                    <details key={f.q} className="faq">
                        <summary>{f.q}</summary>
                        <p>{f.a}</p>
                    </details>
                ))}
            </Card>
            <Card title="AI에게 도움을 요청할 때 보낼 정보">
                <ol className="guide-steps">
                    <li>무엇을 하려고 했는지 (한 줄)</li>
                    <li>화면에 나온 문구 (복사)</li>
                    <li>화면 캡처</li>
                    <li>켜 둔 검은 창에 빨간 글씨가 있으면 마지막 20줄</li>
                </ol>
                <p className="muted small">더 많은 해결 방법은 저장소의 <code>docs/04-문제-해결.md</code> 에 있습니다.</p>
            </Card>
        </>
    );
}

function RefTab({ user, menus }) {
    const [status, setStatus] = useState(null);
    useEffect(() => {
        if (!user.isAdmin) return;
        api.get("/modules/status").then(setStatus).catch(() => setStatus(null));
    }, [user.isAdmin]);
    return (
        <>
            <Card title="폴더 구조"><pre className="code">{TREE}</pre></Card>
            <Card title="manifest.json 항목">
                <table className="table">
                    <thead><tr><th style={{ width: 160 }}>항목</th><th style={{ width: 70 }}>구분</th><th>설명</th></tr></thead>
                    <tbody>{MANIFEST_ROWS.map(([k, req, text]) => <tr key={k}><td><code>{k}</code></td><td>{req}</td><td>{text}</td></tr>)}</tbody>
                </table>
            </Card>
            <Card title="AI가 쓰는 공통 기능 (참고)">
                <div className="two-col">
                    <div>
                        <h3 className="h3">화면 (frontend/index.jsx)</h3>
                        <pre className="code">{`import { moduleApi, useAuth, PageHeader, Card,
  Notice, Modal, EmptyState, Spinner, Badge,
  formatDateTime, formatNumber } from "@base";

const api = moduleApi("payroll");
await api.get("/items");
await api.post("/items", data);`}</pre>
                    </div>
                    <div>
                        <h3 className="h3">서버 (backend/router.py)</h3>
                        <pre className="code">{`from app.sdk import (APIRouter, Depends,
    HTTPException, current_user, get_conn,
    now_iso, data_dir)

router = APIRouter()
def init_db(conn):   # 서버 시작 시 1회
    conn.execute("CREATE TABLE IF NOT EXISTS m_payroll_items (...)")`}</pre>
                    </div>
                </div>
                <p className="muted small">초보자는 외울 필요가 없습니다. AI가 <code>AGENTS.md</code> 를 읽고 알아서 사용합니다. 자세한 규약은 <code>modules/README.md</code>.</p>
            </Card>
            <Card title="설치된 업무 페이지">
                {user.isAdmin && status ? (
                    <table className="table">
                        <thead><tr><th>폴더</th><th>화면</th><th>서버 기능</th><th>상태</th></tr></thead>
                        <tbody>
                            {status.map((s) => (
                                <tr key={s.id}>
                                    <td><code>modules/{s.id}</code></td>
                                    <td>{s.hasFrontend ? <Badge kind="green">있음</Badge> : <Badge kind="yellow">없음</Badge>}</td>
                                    <td>{s.hasBackend ? (s.backendLoaded ? <Badge kind="green">연결됨</Badge> : <Badge kind="red">오류/대기</Badge>) : <Badge>없음</Badge>}</td>
                                    <td>{s.error ? <span style={{ color: "var(--red)" }}>{s.error}</span> : <Badge kind="green">정상</Badge>}</td>
                                </tr>
                            ))}
                            {status.length === 0 && <tr><td colSpan={4} className="muted">modules 폴더에 페이지가 없습니다.</td></tr>}
                        </tbody>
                    </table>
                ) : (
                    <ul>{menus.map((m) => <li key={m.id}>{m.icon} {m.label} <span className="muted">({m.section})</span></li>)}{menus.length === 0 && <li className="muted">사용할 수 있는 페이지가 없습니다.</li>}</ul>
                )}
            </Card>
        </>
    );
}

export default function GuidePage() {
    const { user, menus } = useAuth();
    const [tab, setTab] = useState(() => {
        try { return localStorage.getItem("base_guide_tab") || "start"; } catch { return "start"; }
    });
    const choose = (key) => {
        setTab(key);
        try { localStorage.setItem("base_guide_tab", key); } catch { /* 저장 불가 환경이면 무시 */ }
    };
    return (
        <>
            <PageHeader title="기능 확장 안내" description="코딩 경험이 없어도 생성형 AI로 업무 페이지를 추가할 수 있습니다. 순서대로 따라 하세요." />
            <div className="tabs" role="tablist">
                {TABS.map((t) => (
                    <button key={t.key} role="tab" aria-selected={tab === t.key} type="button"
                            className={`tabs__tab ${tab === t.key ? "is-active" : ""}`} onClick={() => choose(t.key)}>{t.label}</button>
                ))}
            </div>
            {tab === "start" && <StartTab />}
            {tab === "first" && <FirstTab />}
            {tab === "prompt" && <PromptTab />}
            {tab === "help" && <HelpTab />}
            {tab === "ref" && <RefTab user={user} menus={menus} />}
        </>
    );
}
