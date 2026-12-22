# 프론트 가이드

백엔드 개발 경험을 바탕으로 앱의 실행 흐름을 이해하기 위한 지도다. 아래 개념도는 설명용이며 실제 파일 구조가 아니다. 실제 폴더·계층 규칙은 [코드 구조](code-structure.md)를 따른다.

## 전체 관계

```mermaid
flowchart LR
    U[사용자 입력] --> V[화면과 로컬 UI 상태]
    V --> A[인증 담당 코드]
    V --> C[API 클라이언트]
    A --> C
    A <--> S[SecureStore]
    C <--> B[백엔드 API]
    C --> R[응답과 오류를 앱 상태에 반영]
    R --> V
```

화면은 입력과 결과를 보여준다. 인증 담당 코드는 로그인 상태와 토큰 수명 주기를 관리한다. API 클라이언트는 HTTP 요청·응답·오류를 다룬다. 백엔드가 인증·인가·데이터 정합성을 최종 보장한다. 구체적인 인증
순서는 [인증 흐름](auth-flow.md)을 따른다.

## 화면과 렌더링

| 개념 | 역할 | 로그인 화면에서의 예 |
| --- | --- | --- |
| 컴포넌트 | 화면이나 화면 일부를 구성하는 함수 | 이메일 입력과 제출 버튼을 보여주는 화면 |
| JSX | 컴포넌트의 구성을 표현하는 문법 | 입력창·버튼을 어떤 순서로 놓는지 표현 |
| props | 부모가 자식에게 전달하는 입력 | 버튼 문구·비활성화 여부·눌렀을 때 실행할 함수 |
| state | 컴포넌트가 기억하는 값 | 입력한 이메일, 제출 중 여부, 오류 |
| hook | React의 상태·외부 동기화 등 기능을 사용하는 함수 | `useState`, `useEffect`, `useContext` |
| 렌더링 | 현재 props·state로 화면 구성을 계산하는 과정 | 제출 중이면 버튼 문구·활성 상태 변경 |
| 라우팅 | 화면 사이의 이동을 관리 | 로그인에서 회원가입으로 이동 |

state 변경은 다음 렌더링을 요청한다. DB transaction처럼 여러 변경의 원자성을 자동 보장하는 기능이 아니다. 요청·토큰 갱신 같은 부수 효과를 렌더링 중 시작하지 않는다. `useEffect`는 외부
시스템과 동기화할 때 사용하며 의존성·정리 동작을 함께 이해한다. 모든 요청을 effect에 넣을 필요는 없고, 제출 요청은 보통 사용자 행동에서 시작한다.

Context는 여러 화면이 같은 인증 상태를 사용할 수 있게 전달하는 기능이다. 기기에 데이터를 영구 저장하는 기능은 아니다.

## 상태의 책임

| 상태 | 예 | 수명·원본 |
| --- | --- | --- |
| 로컬 UI | 입력값·오류·제출 중 | 해당 화면에서 관리. 비밀번호는 입력 목적을 넘겨 보관하지 않음 |
| 앱 전역 클라이언트 상태 | 복원 중·비로그인·로그인, 현재 세션 | Zustand 저장소. 화면은 selector로 필요한 값만 구독. 토큰의 보관 방식은 인증 흐름 참조 |
| 서버 데이터 | `/me`의 보호자 정보 | TanStack Query 캐시. 서버 응답이 원본이고 같은 값을 다른 곳에 중복 보관하지 않음 |

이유와 버린 대안은 [ADR 0001](adr/0001-server-state-and-session-store.md)에 있다.

## 기술의 역할과 도입 시점

| 기술 | 맡기는 책임 | 현재 선택 |
| --- | --- | --- |
| TypeScript | JavaScript 값·함수의 타입 검사 | 첫 앱부터 strict 사용. 타입은 실제 HTTP 응답을 런타임에 검증하지 않음 |
| React | 상태에 따른 화면 구성 | RN의 기반 |
| React Native | iOS 네이티브 화면·기기 API 연결 | `View`, `Text`, `TextInput` 등 기본 컴포넌트 중심 |
| Expo | RN 앱 실행·빌드·기기 기능 도구 | 첫 앱부터. SDK가 지정한 React·RN 버전 조합 사용 |
| Expo Router | 파일 기반 화면 이동·보호 경로 | 화면 이동 단계. 서버 인가를 대체하지 않음 |
| fetch | HTTP 요청 | API 연결 단계. 작은 클라이언트로 오류·인증 처리 공유 |
| SecureStore | 운영체제 보안 저장소 사용 | 세션 유지 단계. iOS에서는 Keychain 사용 |
| TanStack Query | 서버 데이터 조회·캐시·재조회·로딩/오류 상태 | 구조 정리 단계. 기본값은 [`lib/queryClient.ts`](../src/lib/queryClient.ts) |
| Zustand | 앱 전역 클라이언트 상태 | 구조 정리 단계. Provider마다 저장소 하나(vanilla store) |
| openapi-typescript | 백엔드 OpenAPI에서 개발용 타입 생성 | API 연결 단계. 기준 계약을 복제해 별도 편집하지 않음 |
| Jest·jest-expo·RN Testing Library | 로직·컴포넌트 반응 검사 | 검사할 동작이 생길 때 SDK 호환 조합 설정 |

React Hook Form은 폼 상태, Zod는 런타임 값 검증을 돕는다. 유용하지만 아직 필수 의존성은 아니다. 직접 구현의 복잡성과 비교해 필요한 시점에 도입한다. `@expo/ui/swift-ui`도 초기 중심 구성으로 확정하지 않는다. 일반 RN 레이아웃과 SwiftUI Host 내부의 레이아웃은 규칙이 다르다.

실행 환경 확인은 [현재 위치가 가리키는 상세 구현 계획](frontend-mvp-plan.md#현재-위치)을 따른다.

## 실행 환경과 실행 방식

초기 기본안은 로컬 Node 26·npm, SDK 57·iOS Simulator다. 개발용 네이티브 빌드는 Xcode로 로컬에서 생성한다. SDK·Node·시뮬레이터 호환성은 환경·의존성을 변경할 때 공식 문서로 확인하고, 버전과 lockfile을 함께 관리한다.

| 방식 | 용도·필요 조건 |
| --- | --- |
| Expo Go | 기성 네이티브 실행 앱에서 JS를 실행. 시뮬레이터에서 우리 앱 빌드 없이 사용 가능. SDK·네이티브 기능 제약이 있음 |
| development build | 우리 앱의 네이티브 설정과 개발 도구를 포함한 빌드. F1에서 시뮬레이터로, F8에서 실제 iPhone으로 검증 |
| 로컬 빌드 | Mac의 Xcode로 컴파일. Simulator에는 Xcode·런타임, 실제 기기에는 신뢰·개발자 모드·서명 준비 필요 |
| EAS Build | 클라우드에서 빌드. 개발 빌드는 Xcode 로컬 빌드를 사용 |
| TestFlight | 베타 배포. Apple Developer Program 등 계정·심사 준비는 배포 단계에서 확인 |

JS/TS 화면 코드는 Metro가 개발 중 기기로 전달한다. 네이티브 설정·의존성 변경에는 재빌드가 필요할 수 있다. Expo Go 실행 성공만으로 우리 앱의 모든 네이티브 설정을 검증했다고 판단하지 않는다. 현재
단계에서 유료 계정·클라우드 빌드를 시작하지 않는다.

### development build 만들기

1. `app.json`에 `ios.bundleIdentifier`를 정하고 `expo-build-properties`의 `ios.enableSceneSupport`를 켠다. 켜지 않으면 iOS 27 시뮬레이터가 SDK 57 빌드를 시작 직후 종료한다. SDK 58 이상은 기본으로 UIScene을 쓰므로 이 설정을 지운다.
2. 로케일을 UTF-8로 지정해 빌드한다. 지정하지 않으면 CocoaPods가 인코딩 오류로 실패한다.

   ```bash
   LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 npx expo run:ios
   ```

3. `ios/`는 `expo prebuild`가 만드는 생성물이라 git에 올리지 않는다. `expo run:ios`가 `package.json`의 `ios` 스크립트를 바꾸면 되돌린다.
4. 앱을 직접 열 때는 딥링크 확인 창이 쌓이지 않게 `xcrun simctl launch`를 쓴다.

### 실제 iPhone에서 로컬 API 연결

1. Mac과 iPhone을 서로 통신 가능한 같은 LAN에 연결한다.
2. 앱의 API 주소는 Mac의 LAN 주소와 서버 포트를 사용한다. iPhone의 `localhost`는 iPhone 자신이다. iOS Simulator에서는 일반적으로 Mac의 localhost 접근이
   가능하지만 실제 요청으로 확인한다.
3. 서버 바인딩·컨테이너 포트 공개·방화벽·서버 기동 상태를 확인한다. 백엔드 설정을 임의로 수정하지 않는다.
4. iOS 로컬 네트워크 권한과 ATS의 HTTP 제한을 확인한다. 필요한 개발 예외는 개발 설정으로 제한하며 배포에서는 HTTPS를 사용한다.
5. Metro 연결과 API 연결을 따로 확인한다. Expo 터널이 로컬 백엔드까지 자동 공개하지는 않는다.

RN 네이티브 HTTP 요청에는 브라우저 CORS 정책이 적용되지 않는다. iOS 권한·ATS·네트워크 경로는 별도다. API 주소는 찾기 상태이며 환경변수에 넣어도 비밀이 되지 않는다. 서버 secret을 앱에
넣지 않는다.

## 테스트의 층

| 층 | 확인하는 것 | 확인하지 못하는 것 |
| --- | --- | --- |
| TypeScript·lint | 타입·정적 코드 규칙 | 실제 서버 응답·기기 동작 |
| Jest 로직 테스트 | 실제 인증 코드의 분기·동시성·오류 | OS의 Keychain·키보드 |
| RN 화면 테스트 | 입력·오류·버튼·화면 상태 변화 | 실제 네이티브 레이아웃·VoiceOver 전체 동작 |
| iOS 실행 | 기기 저장·재시작·키보드·접근성·LAN | 다른 플랫폼 지원 여부 |

iOS 네이티브 검증은 따로 필요하다. 테스트 때문에 웹 앱이나 브라우저·네이티브 E2E 도구를 초기부터 추가하지 않는다. 서버 계약의 실제 HTTP 흐름은 서버 저장소의 통합 테스트와 Schemathesis가
확인한다. M1의 정확한 대응은 [인증 검증](auth-flow.md#검증-기준)을 따른다.
