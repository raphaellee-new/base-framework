# modules — 업무 페이지 폴더

**폴더 하나 = 업무 페이지 하나.** 이 폴더 안에 화면·서버 기능·메뉴 정보가 모두 들어 있고,
다른 페이지나 프레임워크 코드를 고치지 않고도 추가·삭제할 수 있습니다.

```
modules/<id>/
├─ manifest.json            필수  메뉴 이름·구분·순서·설명
├─ README.md                권장  이 페이지의 목적·담당자·테이블
├─ frontend/index.jsx       필수  화면. default export 가 React 컴포넌트
└─ backend/                 선택  서버 기능이 필요할 때만
   ├─ __init__.py                 (빈 파일)
   └─ router.py                   router = APIRouter(), init_db(conn)
```

- 이름이 `_` 로 시작하는 폴더(`_template`)는 메뉴에 올라가지 않습니다. 새 페이지의 견본입니다.
- `<id>` 는 영문 소문자로 시작하는 소문자·숫자·하이픈 2~40자이며 `manifest.json` 의 `id` 와 같아야 합니다.

## 새 페이지 만들기
```bash
python scripts/new_module.py payroll "급여 계산"
python scripts/new_module.py production-plan "생산 계획" --section 생산 --icon 🏭
python scripts/new_module.py quality-weekly "품질 주간보고" --no-backend   # 화면만
```
그다음 생성형 AI에게 `AGENTS.md` 를 읽히고 그 폴더 안만 채우게 합니다. 화면은 저장하면 자동 반영되고,
서버 기능은 백엔드가 자동 재시작됩니다. 마지막으로 **시스템 관리 → 메뉴 관리 → 폴더 다시 읽기**로 메뉴 이름·접근 그룹을 정합니다.

## 화면에서 쓸 수 있는 것 (`import ... from "@base"`)
| 이름 | 용도 |
|---|---|
| `moduleApi(id)` | `.get/.post/.put/.del/.download` — `/api/m/<id>/...` 호출 |
| `useAuth()` | `user`(username, displayName, isAdmin, groups), `menus` |
| `PageHeader, Card, Notice, EmptyState, Spinner, Badge, Modal` | 공통 화면 부품 |
| `formatDateTime, formatNumber` | 날짜·숫자 표시 |

CSS 클래스: `btn btn--primary btn--sm btn--danger btn--ghost`, `field`, `field-row`, `table`, `card`, `badge`, `notice`, `modal__footer`, `muted`.
React, react-router-dom 은 바로 import 할 수 있습니다. 다른 npm 패키지가 필요하면 `frontend/package.json` 에 추가하고 `npm install` 합니다.

## 서버에서 쓸 수 있는 것 (`from app.sdk import ...`)
`APIRouter, BaseModel, Depends, HTTPException, File, UploadFile, Query, current_user, admin_user, get_conn, now_iso, data_dir`

- `current_user` : 로그인 사용자 dict (`username, displayName, isAdmin, groups` …)
- `get_conn()` : `with get_conn() as conn:` 블록 종료 시 자동 커밋(예외 시 롤백). SQLite.
- `data_dir(id)` : 이 페이지 전용 파일 저장 폴더 (업로드 파일 등)
- 메뉴 접근 권한(그룹)은 `/api/m/<id>/*` 전체에 자동으로 검사됩니다.
- 테이블 이름은 `m_<id의 하이픈을 _로>_` 로 시작합니다. 예) `payroll` → `m_payroll_employees`
- 필요한 파이썬 패키지는 `backend/requirements.txt` 에 추가하고 서버를 다시 빌드합니다.

## 지키는 규칙
1. 새 페이지 작업은 `modules/<id>/` 안에서만 합니다. `frontend/src`, `backend/app` 은 고치지 않습니다.
2. 다른 페이지의 폴더·테이블을 읽거나 쓰지 않습니다. (필요하면 각 페이지가 자기 API를 통해서만)
3. 민감한 데이터(급여 등)를 다루는 페이지는 만든 뒤 메뉴 관리에서 접근 그룹을 제한합니다.
