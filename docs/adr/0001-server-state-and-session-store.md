# ADR 0001. 서버 데이터는 TanStack Query, 세션은 Zustand 저장소

- 상태: 채택
- 관련: [#39](https://github.com/Jo0Yo0n/my-petmate-frontend/issues/39)

## 문제

- F1의 `SessionProvider`가 토큰, 복원 상태, 보호자 정보(`/me`)를 한곳에서 들고 있었다.
- 구독 코드(`listeners`·`publish`·`subscribe`)와 화면별 로딩·오류·취소 상태를 직접 짰다.
- F2부터 반려견 목록·상세·재조회가 늘어난다. 같은 코드를 화면마다 다시 짜야 한다.
- 세션이 바뀔 때 이전 세션의 늦은 응답이 다음 세션 화면에 섞이지 않아야 한다.

## 결정

1. 서버 데이터는 TanStack Query 캐시가 원본이다.
   - 보호자 정보는 `guardianKeys.me(generation)` 키에 둔다. 키에 세션 세대 번호를 넣어 세션 사이 섞임을 막는다.
   - 기본값은 [`lib/queryClient.ts`](../../src/lib/queryClient.ts)에 둔다. `staleTime` 60초, 통신 실패·5xx만 두 번 재시도, 토큰 갱신 실패는 재시도하지 않는다.
   - 앱 복귀는 `focusManager`에 `AppState`를 연결해 알린다.
   - 캐시는 기기에 저장하지 않는다.
2. 세션(토큰·세대·종료 사유·복원 단계)은 Zustand vanilla store에 둔다.
   - Provider마다 저장소 하나를 만든다. 전역 `create()` 훅은 쓰지 않는다.
   - 세션 코드는 QueryClient를 모른다. `onGuardianChange`, `onSessionEnd` 콜백으로 알리고 `SessionProvider`가 캐시에 잇는다.
   - 갱신 공유·세대 번호·로그아웃 중 차단 같은 동시성 규칙은 그대로 둔다.

## 이유

- TanStack Query: 캐시, 재조회, 로딩·오류 상태, 요청 취소, 중복 요청 합치기를 직접 짜지 않는다. RN 앱의 서버 상태 관리에서 널리 쓰는 방식이다.
- Zustand:
  - 직접 짠 구독 코드를 대신한다.
  - F2 이후 전역 클라이언트 상태(예: 선택한 반려견)를 같은 방식으로 늘린다.
  - selector로 필요한 값만 구독해 다시 그리는 범위를 줄인다. 예: 화면 보호 판단은 "로그인했는지"만 본다.

## 버린 대안

| 대안 | 버린 이유 |
| --- | --- |
| React Context·`useState`만 쓰기 | 캐시·재조회·재시도를 직접 짜야 한다. Context 값이 바뀌면 구독한 화면이 모두 다시 그려진다 |
| 보호자 정보를 세션 저장소에 함께 두기 | 서버 데이터를 두 곳에 둔다. 재조회·오류 상태를 다시 직접 짜야 한다 |
| 세션 종료 때 세대 확인 없이 캐시만 비우기 | 끝난 세션의 늦은 응답이 비운 뒤에 다시 캐시를 채울 수 있다 |
| 전역 Zustand 훅(`create()`) | 테스트 사이에 상태가 남는다. 앱 재마운트 때 새 세션으로 시작하지 않는다 |
| Redux Toolkit(RTK Query 포함) | 지금 규모에 비해 준비 코드와 개념이 많다 |
| SWR | RN의 포커스·재시도 설정과 뮤테이션 도구가 TanStack Query보다 적다 |

## 결과

- 의존성 2개가 늘었다: `@tanstack/react-query`, `zustand`.
- 배울 개념이 늘었다: 쿼리 키, `staleTime`·`gcTime`, 뮤테이션, selector.
- 캐시 변경은 다음 틱에 화면에 알려진다. 테스트는 값을 확인하기 전에 한 틱을 기다린다.
- 테스트는 [`tests/TestProviders.tsx`](../../tests/TestProviders.tsx)로 마운트마다 새 QueryClient를 쓴다. 재시도는 끈다.
