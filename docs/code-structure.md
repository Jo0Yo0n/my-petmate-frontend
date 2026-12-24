# 코드 구조

`src/`의 폴더·계층·이름 규칙이다. import 방향은 `eslint.config.js`의 `import/no-restricted-paths`가 검사한다. 규칙을 바꾸면 이 문서와 lint 설정을 함께 고친다.

## 서버 계층과 대응

| 서버 | 프론트 | 하는 일 | 하지 않는 일 |
| --- | --- | --- | --- |
| Controller | `app/*.tsx` (page) | 훅을 불러 조립하고 그린다 | 상태 규칙·전송·응답 해석 |
| Service | `features/*/useXxx.ts` | 상태와 흐름(저장하기, 다시 조회하기) | 그리기, 응답 모양 검사 |
| 보안 컨텍스트 | `session/` | 토큰 보관·갱신·복원·종료, 세션 종료 안내 문구 | 서버 데이터 보관, QueryClient 직접 사용(`SessionProvider`만 연결) |
| 캐시 | TanStack Query | 서버 데이터 원본, 조회 상태 | 토큰 보관, 기기 저장 |
| Repository·DTO | `api/` | 서버 호출, 응답 모양 검사 | React 사용 |
| 도메인·검증 | `domain/`, 기능 안의 순수 함수 | React 없이 값 변환·검사 | 서버 호출 |
| 공통 컴포넌트 | `components/`, `features/*/components/` | props로 받은 값을 그린다 | 기능 흐름 결정 |

## 폴더

```text
src/
  app/          page(라우트). 훅 호출, 컴포넌트 조립, StyleSheet만 둔다.
  features/     기능별 폴더. 서버 모듈 이름을 따른다. (auth, guardian, F2부터 dogs)
    <기능>/
      useXxx.ts       훅
      *.ts            기능 전용 순수 함수·요청 변환
      components/     기능 전용 컴포넌트
  session/      세션 저장소(Zustand)·갱신·복원과 SessionProvider
  domain/       여러 기능이 함께 쓰는 순수 규칙·타입 (예: domain/guardian)
  components/   기능 흐름을 모르는 공용 UI. domain의 타입·순수 함수는 쓸 수 있다.
  hooks/        기능 흐름을 모르는 공용 훅
  lib/          앱 전역 설정 (예: QueryClient 기본값)
  api/          서버 호출, 오류 파서, 생성 타입(openapi.d.ts), 응답 모양 검사
```

- Expo Router는 `app/` 안의 모든 파일을 라우트로 본다. page가 아닌 파일은 `app/`에 두지 않는다.
- page는 여러 기능을 조립할 수 있다. 예: 가입 page는 `features/auth`의 흐름과 `features/guardian`의 활동 입력을 함께 쓴다.
- 한 기능만 쓰는 코드는 그 기능 폴더에 둔다. 여러 기능이 쓰는 순수 규칙은 `domain/`에, 기능 흐름을 모르는 UI·훅은 `components/`·`hooks/`에 둔다.
- `api/openapi.d.ts`는 `npm run openapi:generate`가 만드는 생성 파일이다. 위치를 바꾸지 않는다.

## import 방향

| 위치 | import할 수 있는 곳 | 금지 |
| --- | --- | --- |
| `app` | 모두 | 없음 |
| `features/<기능>` | 자기 기능, `session`, `domain`, `components`, `hooks`, `lib`, `api` | 다른 기능, `app` |
| `session`, `components`, `hooks`, `lib` | 공용 층끼리(`domain`, `api` 포함) | `features`, `app` |
| `domain`, `api` | `domain`, `api` | React 층(`components`, `hooks`, `session`, `lib`), `features`, `app` |

- 다른 층은 `@/` 별칭으로 가져온다. (예: `@/session/SessionProvider`) 같은 폴더 안은 상대 경로를 쓴다.
- 새 기능 폴더를 만들면 lint가 자동으로 "다른 기능 import 금지"를 적용한다.

## 이름

- 훅은 `use`로 시작한다. (`useProfileEdit`)
- 컴포넌트는 쓰이는 곳이 아니라 하는 일로 짓는다. (`RegionPicker`, `SectionHeader`)
- 파일 이름은 내보내는 컴포넌트·훅 이름과 같게 한다.
- 쿼리 키는 `api/`의 키 객체에서만 만든다. (`guardianKeys.me(generation)`) 화면·훅에서 배열을 직접 쓰지 않는다.

## 상태

- 서버에서 온 값은 TanStack Query 캐시에만 둔다. 같은 값을 `useState`나 Zustand에 복사하지 않는다.
- 세션 상태는 `useSession(selector)`로 필요한 값만 구독한다. (예: `useSession(selectIsAuthenticated)`)
- 여러 화면이 함께 보는 클라이언트 상태는 Zustand 저장소에 둔다. 전역 `create()` 훅 대신 Provider마다 저장소를 만든다. 테스트마다 새 상태로 시작하기 위해서다.
- QueryClient는 `createQueryClient()`로 마운트할 때 만든다. 모듈 전역으로 두지 않는다.
- 한 화면 안에서만 쓰는 입력값·열림 상태는 `useState`로 둔다.
- 제출 버튼의 변경 요청은 `hooks/useSubmitMutation`을 쓴다. 같은 틱의 연타도 한 번만 보낸다.
- 결과에 따라 반드시 해야 할 일(세션 시작, 캐시 반영)은 흐름 함수나 `useMutation` 옵션에 둔다. 알림·화면 이동은 `submit(…, { onSuccess })` 콜백에 둔다. 화면이 사라지면 이 콜백은 불리지 않는다.

## 파일 크기

- page·훅·컴포넌트 파일이 200줄을 넘으면 쪼갤 신호로 본다. StyleSheet도 줄 수에 포함한다.
- 넘겨 두는 파일은 이유를 관련 이슈에 남긴다.
- 생성 파일(`api/openapi.d.ts`)은 기준에서 뺀다.

## 새 기능을 만드는 순서

1. 순수 함수: 폼 값 ↔ 요청 변환, 검사. React 없이 테스트한다.
2. API: 요청 함수, 응답 모양 검사, 쿼리 키를 `api/`에 둔다.
3. 훅: 조회는 `useQuery`, 변경은 `useMutation`으로 `features/<기능>/useXxx.ts`에 둔다.
4. page: 훅을 불러 조립하고 그린다.

코드를 읽을 때도 같은 순서로 page → 훅 → API → 순수 함수를 따라간다.

## 테스트 위치

- 테스트는 `tests/`에 둔다. 폴더는 검사 층으로 나눈다. (`api`, `auth`, `components`, `screens` 등)
- 화면 테스트는 page(`@/app/...`)를 마운트해 사용자 동작으로 검증한다.
- 검사 층의 범위는 [프론트 가이드](frontend-guide.md#테스트의-층)를 따른다.
