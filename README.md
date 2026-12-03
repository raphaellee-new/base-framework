# Base Framework

업무 담당자가 **생성형 AI로 업무 페이지를 만들어 붙이는 기본 틀**입니다.
Team Athena 의 로그인·사용자·그룹·사이드바 구조를 바탕으로, 업무 기능을 모두 덜어내고 아래만 남겼습니다.

| 구분 | 내용 |
|---|---|
| 랜딩 페이지 | 누구나 여는 첫 화면. 소개 + 로그인 버튼, 로그인 후에는 내가 쓸 수 있는 업무 바로가기 카드 |
| 로그인 | 아이디/비밀번호, 첫 로그인(또는 관리자가 초기화한 직후) 비밀번호 강제 변경, 5회 실패 시 5분 잠금 |
| 사용자·그룹·메뉴 관리 | 시스템 관리 메뉴(관리자 전용). 메뉴마다 접근 그룹을 지정 |
| 기능 확장 안내 | 모든 사용자가 여는 `기능 확장 안내` 메뉴. 폴더 구조, 추가 순서, 생성형 AI 요청 문구 생성기, 설치된 페이지 현황 |
| 업무 페이지 | `modules/<id>/` **폴더 하나가 페이지 하나**. 화면+서버 기능+메뉴 정보가 한 폴더에 있고, 다른 페이지와 독립 |

예: 급여 계산(`payroll`), 생산 계획(`production-plan`), 품질 주간보고(`quality-weekly`)를 각각 폴더 하나로 추가합니다.

## 처음이신가요? (웹 개발 경험이 없는 분)
[docs/README.md](docs/README.md) 부터 읽으세요. Docker Desktop 설치 → `start` 파일 더블클릭 → `new-page` 파일 더블클릭 → `AI요청서.md` 작성 → AI에게 붙여넣기 순서로 **코드를 직접 쓰지 않고** 페이지를 만들 수 있습니다. 같은 안내가 로그인 후 **기능 확장 안내** 메뉴에도 있습니다.

## 실행

### Docker (권장)
- **더블클릭**: Windows `start.bat` / Mac `start.command` (끄기: `stop.*`, 새 페이지 폴더: `new-page.*`)
- 또는 명령으로:
```bash
cp .env.example .env        # 선택. 포트/초기 비밀번호 변경
docker compose up -d --build
```
- 화면 http://localhost:12171 · 서버 http://localhost:12181/docs
- 첫 로그인: `admin` / `ChangeMe!2026` → 바로 새 비밀번호를 설정하게 됩니다.
- 소스를 host 폴더 그대로 마운트합니다. `modules/` 에 폴더를 추가·수정하면 화면은 즉시, 서버는 자동 재시작으로 반영됩니다.
  `requirements.txt` / `package.json` 을 바꿨을 때만 `--build` 가 필요합니다.

### Docker 없이
```bash
./scripts/dev.sh          # macOS/Linux  (Python 3.10+, Node 18+ 필요)
.\scripts\dev.ps1         # Windows PowerShell
```

## 새 업무 페이지 추가
```bash
python scripts/new_module.py payroll "급여 계산" --section 인사 --icon 💰
```
1. `modules/payroll/` 이 만들어집니다 (견본: `modules/_template`).
2. 생성형 AI에게 `AGENTS.md` 를 읽히고, **그 폴더 안만** 채우게 합니다. (화면 `기능 확장 안내`의 *요청 문구 만들기*를 쓰면 편합니다)
3. 로그인 → `시스템 관리 → 메뉴 관리 → 폴더 다시 읽기`로 메뉴 이름·순서·접근 그룹을 정합니다.

삭제는 `modules/<id>/` 폴더를 지우고 메뉴 관리에서 "폴더 없음" 항목을 정리하면 끝입니다(페이지가 만든 DB 테이블은 남습니다).
자세한 규약은 [modules/README.md](modules/README.md), AI용 규칙은 [AGENTS.md](AGENTS.md).

## 구조
```
base-framework/
├─ backend/                 FastAPI + SQLite (표준 라이브러리 scrypt/JWT, 추가 의존성 최소)
│  └─ app/
│     ├─ main.py            시작: DB 초기화 → modules 탐색 → 서버 기능 마운트 → 메뉴 동기화
│     ├─ sdk.py             업무 페이지가 쓰는 공개 API (current_user, get_conn, data_dir ...)
│     ├─ api/               routes.py(인증·관리 API), deps.py(권한 검사)
│     ├─ core/              db.py, security.py, modules.py(폴더 탐색·로딩)
│     └─ services/accounts.py  사용자·그룹·메뉴·사이트 설정
├─ frontend/                React + Vite
│  └─ src/framework/        랜딩, 로그인, 관리 화면, 안내, Shell(사이드바), ModulePage(모듈 로더), ui(공통 부품)
├─ modules/                 ★ 업무 페이지 (_template, sample-memo 포함)
├─ docs/                    초보자 가이드 문서 5종
├─ start / stop / new-page  더블클릭 실행 파일 (.bat = Windows, .command = Mac)
├─ scripts/                 new_module.py, dev.sh, dev.ps1
├─ AGENTS.md / CLAUDE.md    생성형 AI 작업 규칙
└─ docker-compose.yml
```

### 동작 원리
- **화면**: Vite 가 `modules/*/frontend/index.jsx` 를 자동으로 찾아 `/m/<id>` 경로에 연결합니다. 페이지 하나에서 오류가 나도 오류 경계가 막아 다른 메뉴는 정상 동작합니다.
- **서버**: 시작할 때 `modules/*/backend/router.py` 의 `router` 를 `/api/m/<id>` 아래에 붙입니다. 한 페이지의 서버 코드가 깨져도 그 페이지만 "서버 오류"로 표시되고 나머지는 뜹니다.
- **권한**: 사용자는 여러 그룹에 속합니다. `관리자` 그룹은 모든 메뉴와 시스템 관리를 쓸 수 있고, 일반 그룹은 메뉴별 접근 그룹에 포함된 메뉴만 씁니다(접근 그룹이 비어 있으면 로그인 사용자 전체). 서버가 `/api/m/<id>/*` 전체에 같은 검사를 하므로 주소를 직접 입력해도 우회할 수 없습니다.
- **메뉴**: 폴더의 `manifest.json` 이 기본값이고, 관리자가 바꾼 이름·구분·순서·접근 그룹은 DB 에 저장되어 폴더를 다시 읽어도 유지됩니다.

## 설정 (환경 변수)
| 변수 | 기본값 | 설명 |
|---|---|---|
| `BASE_ADMIN_PASSWORD` | `ChangeMe!2026` | 최초 admin 의 초기 비밀번호 (DB 가 새로 만들어질 때만 사용) |
| `BASE_JWT_SECRET` | 자동 생성 | 로그인 토큰 서명 키. 운영에서는 32자 이상 지정 |
| `BASE_TOKEN_MINUTES` | 480 | 로그인 유지 시간 |
| `BASE_CORS_ORIGINS` | `*` | 허용 주소 |
| `BASE_DATA_DIR` / `BASE_DB_PATH` | `backend/data` | DB·업로드 파일 위치 |
| `BASE_MODULES_DIR` | `<repo>/modules` | 업무 페이지 폴더 위치 |

## 운영 전 확인할 점
- `BASE_JWT_SECRET` 지정, 초기 비밀번호 변경, HTTPS(리버스 프록시) 적용.
- DB 는 `backend/data/base.db` 하나입니다. 이 파일과 `backend/data/modules/` 를 백업하세요.
- 로그인 잠금 횟수는 서버 메모리에 있어 서버를 재시작하면 초기화됩니다. 비밀번호 만료 정책, SSO(사내 인증) 연동은 넣지 않았습니다.
- 화면은 개발 서버(Vite)로 실행됩니다. 운영 배포는 `npm run build` 결과(`frontend/dist`)를 nginx 등으로 서비스하고 `/api` 를 서버로 프록시하세요.

## Team Athena 와의 관계
Team Athena 의 JWT/scrypt 로그인, 사용자·그룹 관리, 첫 로그인 비밀번호 강제 변경, 접이식 사이드바, 파랑 계열 색상을 가져왔습니다.
회사(멀티테넌트)·4단계 역할·권한 키 체계는 업무 담당자가 쓰기에는 무겁다고 보고 "그룹 + 메뉴별 접근 그룹" 한 가지로 단순화했습니다.
Team Athena 의 분석·내부통제·이상거래 등 업무 기능은 포함하지 않았습니다.
