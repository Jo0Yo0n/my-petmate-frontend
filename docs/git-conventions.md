# Git 규칙

이 문서는 프론트엔드 저장소의 Issue·커밋·브랜치·PR·리뷰·병합·Projects 작업 방식을 정한다.

## 커밋 규칙

### 메시지 형식

커밋 메시지는 영어 Conventional Commits 형식으로 작성한다. 기본 제목 형식은 백엔드와 동일하다.

```text
<type>: <short summary>
```

- type은 아래 목록에서 선택한다.
- summary는 `add`, `fix`, `prevent`, `update`, `remove`처럼 변경을 설명하는 동사로 시작하고 짧고 구체적으로 작성한다.
- `update files`, `fix bug`처럼 대상과 결과를 알 수 없는 제목은 피한다.
- 앱 생성·기기 검증·기능 완료를 실제 수행하지 않았다면 제목에서도 완료한 것처럼 표현하지 않는다.
- 이유나 제한을 남길 필요가 있으면 제목 다음에 빈 줄을 두고 영어 본문을 작성한다. 단순 변경에는 본문을 강제하지 않는다.

### 허용 type

| type | 사용 기준 | 프론트 예시 |
| --- | --- | --- |
| `feat` | 사용자에게 제공하는 새 기능 | `feat: add email login` |
| `fix` | 기존 동작의 오류 수정 | `fix: prevent duplicate login submissions` |
| `docs` | 문서만 변경 | `docs: detail F0 and F1 implementation tasks` |
| `design` | 목업·시안·디자인 에셋 변경 | `design: update interactive mockups and shared UI components` |
| `test` | 테스트 추가·수정 | `test: cover concurrent token refresh requests` |
| `refactor` | 사용자 동작을 유지하는 코드 구조 변경 | `refactor: simplify session cleanup` |
| `chore` | 다른 type에 해당하지 않는 저장소 유지보수 | `chore: ignore local Expo state` |
| `build` | 앱 생성·빌드 설정·의존성 변경 | `build: initialize Expo application` |
| `ci` | CI 워크플로 변경 | `ci: run frontend checks on pull requests` |

표의 예시는 메시지 작성 예이며 해당 기능·설정의 구현 완료를 뜻하지 않는다. 기능에 필요한 테스트·문서를 함께 변경했다면 주된 목적에 맞는 type을 사용한다. 테스트가 포함됐다는 이유만으로 `test`로 분류하지
않는다.

### 커밋 단위

- 한 커밋은 하나의 설명 가능한 목적을 담는다. 관련 구현·테스트·문서는 함께 포함할 수 있다.
- 서로 독립적인 기능·오류 수정·문서 정비는 나눈다. 파일마다 나누거나 구현과 필수 테스트를 기계적으로 분리하지 않는다.
- 구현 계획의 작은 단위와 커밋은 반드시 일대일일 필요가 없다. 변경을 이해하고 검증할 수 있는 범위로 나눈다.
- 의존성을 변경했다면 실제 패키지 설정과 해당 lockfile을 함께 반영한다. 생성 타입은 타입 생성 정책과 원본 계약에 맞춰 관리하고 임의로 고치지 않는다.
- 기존 사용자 변경을 보존한다. 요청 범위 밖 파일·삭제·포맷 변경을 섞지 않는다.
- 비밀번호·토큰·서명 인증서·개인키·비밀 환경 값·개인정보가 담긴 로그나 캡처를 포함하지 않는다.

### 커밋 전 확인

1. `git branch --show-current`로 현재 브랜치가 이번 작업의 브랜치인지 확인한다. 기본 브랜치이거나 detached HEAD 상태라면 [브랜치 작업 절차](#브랜치-작업-절차)에 따라 작업 브랜치를 생성·전환한 뒤 진행한다. `git status --short`와 `git diff`로 변경 범위와 기존 변경을 확인한다. 새 파일은 내용도 별도로 확인한다.
2. 문서 변경이면 링크·앵커·기준 문서 일치·공백을 확인한다. 앱 변경이면 실제 구성된 검사 명령을 사용한다.
3. 포함할 파일이나 변경 구간만 선택해 stage한다. 기존 미커밋 변경이 있는 상태에서 전체 파일을 일괄 stage하지 않는다.
4. `git diff --cached`와 `git diff --cached --check`로 실제 커밋 대상·공백 오류·민감한 값의 포함 여부를 확인한다.
5. 변경 목적에 맞는 type과 제목을 작성한다. 검증 결과와 미실행 사유를 구분해 보고한다. PR을 작성할 때는 필요한 검증 결과를 포함한다.

### AI의 Git 작업 권한

- 문서·코드 수정 요청은 커밋·push·PR 생성 요청으로 해석하지 않는다.
- 커밋·push·PR 생성은 사용자가 요청한 범위에서 수행한다. PR 생성 요청에는 해당 PR에 필요한 작업 브랜치·커밋·push가 포함된다.
- PR 생성 권한은 병합 권한을 포함하지 않는다.

## 브랜치 작업 절차

- 작업 시작 전에 `git branch --show-current`와 `git status --short`로 현재 브랜치와 미커밋 변경을 확인한다.
- 현재 작업에 맞는 작업 브랜치가 있으면 이어서 사용한다. 새 브랜치는 최신 `main`을 기준으로 만든다. 기본 브랜치이거나 별개 작업의 브랜치 또는 detached HEAD 상태라면 [브랜치명 규칙](#브랜치명-규칙)에 맞는 새 작업 브랜치를 생성·전환한다.
- 브랜치 생성·전환 시 기존 사용자 변경을 보존한다. 기본 브랜치에 직접 커밋하지 않는다.

## 브랜치명 규칙

브랜치명만 보고 작업 종류·프론트 단계·작업 내용을 확인할 수 있게 한다. 새 작업 브랜치는 다음 형식을 사용한다.
하나의 브랜치는 하나의 설명 가능한 작업 범위를 담는다. 서로 독립적인 작업을 이름에 나열해 묶지 않는다.

```text
<type>/<stage>-<short-kebab-summary>
```

### 구성

- `type`: [커밋 규칙의 허용 type](#허용-type) 중 주된 작업 목적에 맞는 값을 사용한다.
- `stage`: [MVP 계획](frontend-mvp-plan.md)의 작업 대상 단계인 `f0`~`f8`을 소문자로 쓴다. 여러 단계에 걸치는 작업은 `f0-f1`처럼 시작·끝 단계를 이어 쓴다.
- `short-kebab-summary`: 영어 소문자·숫자·하이픈으로 구체적인 작업을 짧게 표현한다. `work`, `update`, `misc`처럼 대상이 드러나지 않는 이름은 피한다.

단계는 브랜치를 만드는 시점의 전체 진행률이 아니라 해당 변경이 속한 위치다. 작은 구현 단위 번호는 계획 세분화에 따라 바뀔 수 있으므로 필수로 넣지 않고, 작업 이름으로 구분한다.

### 예시

| 작업 | 브랜치명 |
| --- | --- |
| F0·F1 공통 Git 규칙 정비 | `docs/f0-f1-git-conventions` |
| F0·F1 구현 계획 상세화 | `docs/f0-f1-implementation-plan` |
| F0 첫 Expo 앱 생성 | `build/f0-expo-setup` |
| F0 로그인·가입 화면 이동 | `feat/f0-auth-navigation` |
| F0 API 오류 파서 | `feat/f0-api-error-parser` |
| F1 로그인·로그아웃 | `feat/f1-login-logout` |
| F1 세션 복원 | `feat/f1-session-restore` |
| F1 동시 토큰 갱신 오류 수정 | `fix/f1-concurrent-token-refresh` |
| F1 인증 통합 테스트 | `test/f1-auth-integration` |

Issue 번호는 브랜치명에 강제하지 않고 PR 제목과 본문에 명시한다.

## Pull Request

모든 Pull Request는 [저장소 템플릿](../.github/pull_request_template.md)을 사용한다.

- PR 본문의 `체크리스트`는 템플릿의 항목 문구와 순서를 그대로 유지하고, 확인 결과에 따라 체크 표시만 갱신한다.
- PR 제목은 영어 Conventional Commits 형식을 사용하고, 관련 Issue가 있으면 `docs: clarify collaboration workflow (Issue #12)`처럼 번호를 반드시 적는다.
- 다른 저장소의 Issue는 PR 제목에 `(Issue Jo0Yo0n/my-petmate-server#12)`처럼 `Issue`와 저장소 전체 이름을 함께 적는다.
- PR 본문에도 관련 Issue를 명시한다. 다른 저장소의 Issue는 `Closes 소유자/저장소#번호` 또는 `Refs 소유자/저장소#번호`처럼 참조한다.
- Issue의 완료 조건을 모두 충족하는 PR만 본문에 `Closes #12`를 사용한다. 부분 구현·선행 작업은 `Refs #12`와 남은 범위를 적는다.
- Issue 없는 PR은 제목에서 번호를 생략하고 본문에 사유를 적는다. 번호를 임의로 만들지 않는다.
- 하나의 PR은 하나의 설명 가능한 변경을 담는다. 다른 저장소의 선행·연관 Issue와 PR을 링크한다.

## Issue와 작업 범위

- 기능·버그·여러 단계에 걸친 변경은 기존 관련 Issue를 먼저 확인한다. 새 Issue는 [Issue 템플릿](../.github/ISSUE_TEMPLATE/task.md)의 구조를 따른다. `변경 범위`에는 무엇을 바꾸는지 한 줄에 하나씩 적는다.
- 단순 오탈자·링크 수정은 Issue 없이 PR로 설명할 수 있다. Issue가 없는 PR에는 사유를 적는다.
- 두 저장소의 변경이 필요하면 저장소별 Issue를 상호 링크하고 선행 관계를 적는다. 계약 상세는 담당 문서를 링크한다.
- AI는 원격 Issue 생성·수정을 사용자가 요청한 범위에서만 수행한다. 중복 Issue를 만들지 않는다.

## 리뷰와 검증

- 실행한 검사·결과, 미실행 검사·이유, 필요한 수동 확인을 PR에 구분해 적는다. 기존 완료 기록을 이번 실행 결과로 보고하지 않는다.
- 작성자의 자체 검토와 다른 사람의 승인 리뷰를 구분한다. AI 검토를 사람의 검토로 대신하지 않는다.
- 문서만 변경하면 변경한 링크·앵커·기준 문서 일치와 공백을 확인한다.
- 코드·빌드 변경은 저장소의 검사와 변경에 필요한 수동 검증을 수행한다.
- CI 검사가 구성되어 있으면 해당 결과를 확인한다. 로컬 검사 결과를 CI 통과로 표현하지 않는다.

## 병합

- 리뷰 지적, 필요한 검사, 계약 충돌을 해결하고 완료 조건을 확인한 뒤 병합한다.
- AI는 사용자의 명시적인 병합 요청 없이 병합하지 않는다.
- 기본 브랜치에 병합한 뒤 연결된 Issue의 실제 종료 여부를 확인한다. 자동 종료 설정과 병합 대상 브랜치에 따라 결과가 다를 수 있다.
- 미충족 완료 조건이 있으면 Issue를 완료 처리하지 않는다. PR 병합만으로 마일스톤·검증 게이트 전체를 완료로 바꾸지 않는다.

## Projects

- 두 저장소의 작업은 공통 Project `My Petmate`에서 관리한다. 상태는 `Todo → In Progress → Done`을 사용한다.
- 현재 단계를 끝내는 데 필요하지 않지만 나중에 하면 좋은 일은 `Backlog`에 둔다. 단계 완료에 필요해지면 `Todo`로 옮긴다.
- 새 Issue를 만들면 `My Petmate` Project에 연결한다.
- Issue를 기본 보드 항목으로 사용하고 관련 PR을 연결한다. Issue 없는 작은 수정은 PR을 보드 항목으로 사용할 수 있다.
- 작업 착수 시 `In Progress`, 병합과 Issue 완료 조건 충족 후 `Done`으로 갱신한다. 검토 중에도 `In Progress`를 유지한다.
- 마일스톤·계약 준비 상태는 담당 문서를 링크하고 보드에 복사하지 않는다.
- 상태 자동화는 실제 Project 설정을 확인한 경우에만 사용한다. AI의 Project 생성·항목·상태 변경은 사용자가 요청한 범위에서 수행한다.
