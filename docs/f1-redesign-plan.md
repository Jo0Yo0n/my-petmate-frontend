# F1 재디자인 구현 계획

> 작업자용: superpowers:executing-plans 또는 superpowers:subagent-driven-development로 작업을 하나씩 진행한다. 끝난 단계만 체크한다.

**목표:** 지금 있는 F1 화면(앱 열기, 로그인, 가입, 내 정보, 수정)에 새 디자인을 입히고, 가입 동의와 약관 화면, 하단 탭을 더한다.

**방법:** 값과 공통 부품을 먼저 만들고, 산책 시간과 동네, 가입, 내 정보, 탭, 로그인 순서로 바꾼다. 작업 하나가 끝날 때마다 앱은 정상으로 움직인다. 서버 요청의 모양과 토큰 저장·갱신은 바꾸지 않는다.

**도구:** 이미 설치된 Expo Router, TanStack Query, Reanimated, Gesture Handler, React Native 기본 기능만 쓴다.

**기준 문서:** 모양은 [DESIGN.md](../DESIGN.md)와 [새 시안](../redesign-prototype.html), 동작은 [화면 정의](screen-definition.md), 인증은 [인증 흐름](auth-flow.md), 폴더와 이름은 [코드 구조](code-structure.md)다. 이 계획에는 값과 문구를 다시 적지 않고, 구현에서 정할 것만 적는다.

## 하지 않는 것

| 하지 않는 것 | 하는 때 |
| --- | --- |
| 가입의 멱등 키와 자동 재전송 | F1.1. 서버가 받을 준비가 된 뒤 [기술 부채](technical-debt.md#f1--가입-멱등-키-연동)대로 한다 |
| 가입 뒤 첫 반려견 등록으로 이동 | F2. F1에서는 추천 탭으로 간다 |
| 추천, 매칭, 내 반려견의 내용과 카드, 카드 넘기기, 새 소식 점 | F2~F4 |
| 보호자 사진 | 서버 M8 뒤. 내 정보에는 유형 그림을 보인다. `ProfilePhotoPicker`, `PhotoAvatarButton`, `usePhotoPicker`는 지금 쓰는 화면이 없고, F2의 반려견 사진에서 고쳐 쓴다 |
| 유리 효과, 다크 모드 | 하지 않는다 |

## 공통 조건

- 새 패키지를 설치하지 않는다. 최소 iOS 버전도 이 계획에서는 올리지 않는다.
- 색, 글자, 간격, 곡률, 움직임은 `src/lib/theme.ts`에서만 가져온다. 화면과 부품 파일에 값을 직접 쓰지 않는다.
- 높이는 `minHeight`로, 줄 높이는 글자 크기에 비례하게 쓴다.
- 파일이 200줄을 넘으면 나눈다.
- 비밀번호는 요청이 끝나면 성공과 실패에 상관없이 지운다.
- 작업마다 실패하는 테스트를 먼저 쓴다. lint, typecheck, test를 통과하면 커밋한다.
- 테스트에서는 움직임이 끝나기를 기다리지 않는다. 동작 줄이기와 같은 길로 바로 끝나게 한다.

## 놓치기 쉬운 상황

| 상황 | 기대하는 동작 | 작업 |
| --- | --- | --- |
| 가입 요청이 실패한다 | 첫 단계로 돌아가 지워진 비밀번호를 다시 받는다. 다른 입력은 남는다 | 4 |
| 가입 응답을 받지 못한다 | F1.1 전에는 계정이 만들어졌는지 알 수 없다. 알림 창으로 알리고 로그인으로 보낸다 | 4 |
| 2단계 이후에 화면을 옆으로 밀어 뒤로 간다 | 가입 화면이 닫혀 입력이 사라지지 않는다 | 4 |
| "네, 바로 찾을게요"를 고르고 다음 단계로 간다 | 아직 보지 않은 동네와 시간에 오류가 먼저 뜨지 않는다 | 4 |
| 동네와 시간을 고른 뒤 "나중에 찾을게요"로 바꾼다 | 앞서 고른 동네와 시간을 보내지 않는다 | 4 |
| 동의 시트에서 약관을 보고 돌아온다 | 고른 항목이 남은 시트가 다시 열린다 | 5 |
| 평일 칸을 누른 채 주말 칸까지 끈다 | 처음 칸이 정한 대로 고르기만 하거나 풀기만 한다 | 3 |
| 화요일 아침만 골라져 있다 | 평일 아침 칸은 비어 있고, 표 아래에 한 칸이 더 있다고 알린다 | 3 |
| 동네가 없는데 찾기 스위치를 켠다 | 요청하지 않고 수정 화면을 연다. 저장하지 않고 나오면 꺼진 채로 남는다 | 6 |
| 스위치 요청이 끝나기 전에 다시 누른다 | 요청은 한 번만 간다 | 6 |
| 보던 중에 로그인이 풀린다 | 보던 화면 위에 알림 창이 뜬다. 뒤의 화면에 내 정보가 남아 있지 않다 | 7 |
| 다른 탭에 있다가 내 정보로 돌아온다 | 정보가 오래됐을 때만 다시 조회한다 | 7 |
| 글자를 아주 크게 키운다 | 산책 시간 표와 유형 타일의 글자가 잘리지 않는다 | 3, 4, 9 |

## 작업 1. 값과 기본 부품

**파일**

- 만들기: `src/lib/theme.ts`, `src/lib/motion.ts`, `src/components/`의 `IconButton.tsx`, `ChoiceTile.tsx`, `PawStamp.tsx`, `PawProgress.tsx`, `PawLoading.tsx`, `SelectField.tsx`, `FixedFooter.tsx`, `tests/lib/motion.test.ts`, `tests/components/choice-tile.test.tsx`, `tests/components/button.test.tsx`
- 고치기: `src/components/`의 `PrimaryButton`(이름을 `Button`으로), `TextField`, `DesignIcon`

**다음 작업이 쓰는 것**

- `theme.ts`는 DESIGN.md의 표와 이름이 같다. `colors`, `type`, `space`, `radius`, `motion`을 내보낸다.
- `type`의 각 항목은 `fontSize`, `lineHeight`, `fontWeight`, `letterSpacing`을 담는다. `lineHeight`도 시스템 글자 크기를 따라 커지므로 배수로 계산한 값을 그대로 쓴다. `tab`만 `maxFontSizeMultiplier`로 16에서 멈춘다.
- `motion.ts`의 `springOf(response: number)`가 DESIGN.md의 response를 Reanimated 값으로 바꾼다. 질량은 1, 감쇠비는 1이다.

```ts
export function springOf(response: number) {
  const omega = (2 * Math.PI) / response;
  return { mass: 1, stiffness: omega ** 2, damping: 2 * omega };
}
```

- `Button({ label, onPress, kind, busyLabel, disabled })`. `kind`는 `primary`, `secondary`, `dark`, `danger`, `text`다. `busyLabel`이 있으면 발바닥 세 개와 그 글을 보이고 눌리지 않는다.
- `IconButton({ icon, label, onPress, on })`. `on`은 `background`나 `surface`다.
- `ChoiceTile({ label, description, selected, onPress, role, disabled, children })`. `role`은 `radio`나 `checkbox`다. 유형 타일은 `children`에 그림을 넣는다.
- `PawProgress({ step, total })`는 "4단계 중 2단계"로 읽힌다.
- `SelectField({ label, value, placeholder, onPress, error })`는 F2의 견종과 날짜도 쓴다. F1에서는 수정 화면의 동네와 산책 시간 줄이 쓴다.
- `FixedFooter`는 아래 버튼을 고정하고 위쪽 26을 흐리게 한다. 흐림은 `experimental_backgroundImage`의 `linear-gradient`로 그린다.
- `TextField`에 `help`, `suffix`를 더하고, `secureTextEntry`면 눈 모양 버튼을 붙인다. `variant`는 없앤다.

**그림과 아이콘**

- 앱에는 SVG를 그리는 패키지가 없으므로 투명 PNG로 바꿔 쓴다. `docs/design-assets/icons/`의 SVG를 `sips`로 바꿔 `assets/icons/`에 넣는다. 긴 변은 96이고 `walk-*`는 가로세로 비율을 지켜 긴 변 480이다.
- 한 가지 색인 아이콘은 `tintColor`로 칠한다. `walk-*`는 여러 색이라 칠하지 않는다.
- 새로 넣는 아이콘: `heart`, `dog`, `health`, `dots-three`, `time-morning`, `time-forenoon`, `time-afternoon`, `time-evening`, `walk-individual`, `walk-couple`, `walk-family`.
- 시안에만 있는 그림은 SVG로 꺼내 `docs/design-assets/illustrations/`에 원본을 두고 PNG로 바꾼다. 강아지(`dog-solo`), 물음표(`question`), 눈 모양 두 개, 느낌표다. 남성 개인 그림도 `walk-individual`과 따로 꺼낸다. 물음표는 따로 움직이므로 강아지와 나눈다.

**단계**

- [x] 테스트를 쓴다. "response 0.3은 강성 약 439, 감쇠 약 42다", "고른 타일만 선택 상태로 읽힌다", "꺼진 타일을 눌러도 값이 바뀌지 않는다", "진행 중인 버튼은 눌리지 않고 하고 있는 일을 읽어 준다", "눈 모양 버튼을 누르면 비밀번호가 보이고 다시 누르면 가린다"
- [x] `theme.ts`, `motion.ts`와 부품을 만든다.
- [x] 아이콘과 그림을 PNG로 바꿔 `DesignIcon`에 더한다.
- [x] `PrimaryButton`을 쓰는 곳을 `Button`으로 바꾼다. 화면의 배치는 뒤 작업에서 바꾼다.
- [x] 커밋: `design: add theme tokens and base controls`

## 작업 2. 알림, 창, 시트

**파일**

- 만들기: `src/components/`의 `Toast.tsx`, `Dialog.tsx`, `Sheet.tsx`, `StatePanel.tsx`, `Bone.tsx`, `tests/components/`의 `toast.test.tsx`, `dialog.test.tsx`, `sheet.test.tsx`
- 고치기: `src/app/_layout.tsx`(`ToastProvider`, `GestureHandlerRootView`)

**다음 작업이 쓰는 것**

- `useToast().show({ kind, text })`. `kind`는 `done`, `failed`, `changed`다. 보이는 시간과 색은 DESIGN.md의 표를 따른다. 새 알림은 앞의 알림을 바꾼다. 되돌리기 버튼은 F4에서 더한다.
- `useToastInset(height)`는 지금 화면이 아래에 고정한 것의 높이를 알려 준다. 알림은 그보다 12 위에 뜬다.
- `ConfirmDialog({ title, text, confirmLabel, kind, busy, error, onConfirm, onCancel })`, `AlertDialog({ title, text, label, onPress })`. 하단 탭도 덮도록 React Native의 `Modal` 위에 그린다.
- `Sheet({ title, visible, onClose, footer, children })`도 `Modal`을 쓴다. `Modal` 안에서는 끌기가 동작하도록 `GestureHandlerRootView`로 감싼다.
- `StatePanel({ picture, title, text, action })`. `picture`는 `awake`(빈 화면)나 `lost`(실패)다.
- `Bone({ width, height, radius })`. 0.3초 뒤에 나타나고 묶음 전체를 "불러오는 중"으로 한 번만 읽는다.

**정한 규칙**

- 확인 창 안에서 요청이 실패하면 창을 닫지 않고 버튼 위에 오류를 보인다.
- 창과 시트는 부모 화면이 열림 상태를 갖는다. 전역 함수로 열지 않는다. 짧은 알림만 전역이다.
- `ErrorCard`와 `Spinner`는 아직 쓰는 화면이 있으므로 작업 8에서 지운다.

**단계**

- [x] 테스트를 쓴다. "실패 알림은 바로 읽히고 3초 뒤 사라진다", "새 알림은 앞의 알림을 바꾼다", "확인 창의 바깥을 누르면 취소한 것과 같다", "요청 중에는 바깥을 눌러도 닫히지 않는다", "알림 창은 버튼을 눌러야 닫힌다", "시트를 닫으면 onClose를 한 번만 부른다"
- [x] 부품을 만들고 루트에 `ToastProvider`를 넣는다. Expo Router가 끌기의 바탕을 넣어 주지 않으므로 루트를 `GestureHandlerRootView`로 감싼다.
- [x] 커밋: `design: add toast, dialogs and sheet`

## 작업 3. 산책 시간과 동네

**파일**

- 고치기: `src/domain/guardian/timeSlots.ts`, `validation.ts`, `src/features/guardian/editForm.ts`, `useRegionDraft.ts`, `components/region-picker/RegionPicker.tsx`
- 만들기: `src/features/guardian/components/`의 `WalkTimePicker.tsx`, `WalkTimeGrid.tsx`, `WalkTimeTable.tsx`, `src/components/SegmentedControl.tsx`, `src/components/UnderlineTabs.tsx`, `tests/profile/timeSlots.test.ts`, `tests/components/walk-time-picker.test.tsx`
- 지우기: `RegionSheet.tsx`, `ActivityFields.tsx`, `src/components/TimeRangeInput.tsx`와 테스트, `addSlots`, `groupSlots`, 쓰는 곳이 없어진 `clock`

**다음 작업이 쓰는 것**

```ts
type Period = 'morning' | 'forenoon' | 'afternoon' | 'evening';
const PERIODS: readonly { key: Period; name: string; start: string; end: string }[];
const DAY_GROUPS: readonly { name: string; days: readonly number[] }[]; // 평일, 주말
function periodsOf(slots: TimeSlot[], day: number): Period[];
function paint(slots: TimeSlot[], days: readonly number[], period: Period, on: boolean): TimeSlot[];
function isPainted(slots: TimeSlot[], days: readonly number[], period: Period): boolean;
function normalizeSlots(slots: TimeSlot[]): TimeSlot[];
function partialCellCount(slots: TimeSlot[]): number;
function dayText(days: readonly number[]): string;
function walkTimeLines(slots: TimeSlot[]): { period: Period; text: string; shortened: boolean }[];
```

- `day`는 월요일이 0이다. 결과는 요일, 시각 순서로 정렬한다.
- `WalkTimePicker({ value, onChange, error })`의 값은 `TimeSlot[]`이다. 두 표와 "모두 지우기"를 함께 갖는다.
- `WalkTimeTable({ slots })`는 읽기만 하는 표다. 내 정보의 "요일 모두 보기"가 쓰고 F3의 더보기도 쓴다.
- `RegionPicker({ value, onChange, error })`는 시트가 아니라 화면 안에 그대로 놓인다.

**정한 규칙**

- 구간과 시간대가 1분이라도 겹치면 고른 것으로 본다. 끝과 시작이 맞닿기만 하면 겹친 것이 아니다.
- 06~21시를 완전히 벗어난 예전 구간은 버린다. 운영 중인 계정이 없어서 옮기는 절차는 두지 않는다.
- `formFromGuardian`이 `normalizeSlots`를 쓴다. 수정 화면에 보이는 시간과 저장되는 시간이 같아진다.
- 평일·주말 표의 칸 하나는 요일 여러 개다. `isPainted`는 그 요일이 모두 골라졌을 때만 참이다. 요일 표는 요일 하나짜리 목록을 넘긴다. 두 표가 같은 함수를 쓴다.
- 끌기는 처음 닿은 칸의 `isPainted`를 뒤집은 값을 `on`으로 정하고, 손을 뗄 때까지 바꾸지 않는다. 지나간 칸은 한 번만 칠한다. 빨리 끌면 앞 점과 지금 점 사이의 칸도 칠한다.
- 끌기는 `Gesture.Pan`으로 만든다. 가로로 8 움직이거나 0.2초 누르고 있으면 시작하고, 그 전에 세로로 움직이면 화면 스크롤에 넘긴다.
- 화면 읽기에서는 칸마다 `checkbox`다. "월요일 아침 6시부터 9시"처럼 이름을 붙인다.
- 한 시간대의 요일은 "매일", "평일", "주말", "토요일", "월, 수, 금"으로 쓴다. 넷 이상이면서 불규칙하면 `shortened`가 참이고 "일주일에 5일"로 줄인다.
- 동네는 고르는 즉시 폼에 들어간다. `useRegionDraft`에는 지금 보고 있는 상위 지역만 남기고 `draft`와 `limitError`는 없앤다. 세 곳을 고르면 나머지를 끈다.
- 상위 지역을 바꾸면 늦게 온 이전 응답을 버리는 지금 동작은 유지한다.

**단계**

- [x] 순수 함수 테스트를 쓴다.

```ts
expect(periodsOf([slot('sat', '09:00', '12:00')], 5)).toEqual(['forenoon']);
expect(periodsOf([slot('sat', '10:00', '13:00')], 5)).toEqual(['forenoon', 'afternoon']);
expect(normalizeSlots([slot('mon', '06:00', '09:00'), slot('mon', '09:00', '12:00')]))
  .toEqual([slot('mon', '06:00', '12:00')]);
expect(normalizeSlots([slot('mon', '22:00', '24:00')])).toEqual([]);

const weekday = [0, 1, 2, 3, 4];
const tuesday = [slot('tue', '06:00', '09:00')];
expect(isPainted(tuesday, weekday, 'morning')).toBe(false);
expect(partialCellCount(tuesday)).toBe(1);
expect(isPainted(paint(tuesday, weekday, 'morning', true), weekday, 'morning')).toBe(true);
expect(paint(tuesday, weekday, 'morning', false)).toEqual([]);
```

- [x] `dayText`와 `walkTimeLines`의 표현을 테스트한다. 불규칙한 세 요일은 줄이지 않고, 네 요일부터 줄인다.
- [x] 선택기 테스트를 쓴다. "평일 칸을 누르면 월~금이 모두 골라진다", "일부만 고른 평일 칸은 빈칸으로 보이고 몇 칸이 더 있는지 알린다", "요일 표로 바꿔도 고른 시간이 같다", "모두 지우기를 누르면 고른 칸이 없어진다", "칸은 요일과 시간대, 선택 상태를 읽어 준다", "세 곳을 고르면 나머지 동네를 누를 수 없고, 하나를 빼면 다시 고를 수 있다"
- [x] 함수와 선택기를 만든다. 지금의 가입과 수정 화면에 먼저 끼워 앱이 움직이게 한다.
- [x] `validateProfile`의 문구를 시안에 맞춘다. 검사 규칙은 바꾸지 않는다.
- [x] `signup`, `profile-edit`, `editForm` 테스트를 새 입력 방식에 맞춘다. 시각을 직접 넣던 테스트와 21개 상한 테스트는 지운다. 칸으로 고르면 한 요일이 최대 두 구간이라 상한에 닿지 않는다.
- [x] 커밋: `design: pick walk times and regions in place`

## 작업 4. 네 단계 가입

**파일**

- 고치기: `src/app/signup.tsx`, `src/features/auth/useSignupForm.ts`, `signupForm.ts`, `credentials.ts`, `components/AccountFields.tsx`, `src/features/guardian/components/ProfileTypeField.tsx`, `GenderField.tsx`, `DiscoveryStatusField.tsx`
- 만들기: `src/components/StepHeader.tsx`, `src/components/StepPager.tsx`, `src/features/auth/components/PasswordRules.tsx`
- 지우기: `Choices`

**단계 구성**

| 단계 | 화면 | 입력 | 버튼 |
| --- | --- | --- | --- |
| 1 | 계정 | 닉네임, 이메일, 비밀번호, 비밀번호 확인 | 다음. 작업 5부터 동의 시트를 연다 |
| 2 | 보호자 유형 | 유형, 개인이면 성별, 찾기 상태 | 다음. 나중에 찾을게요를 고르면 가입하기 |
| 3 | 동네 | 동네 1~3곳 | 다음 |
| 4 | 산책 시간 | 산책 시간 | 가입하기 |

**다음 작업이 쓰는 것**

- `SignupStep = 1 | 2 | 3 | 4`, `stepErrors(form: SignupForm, step: SignupStep): SignupErrors`
- `passwordRules(password): { key: string; label: string; met: boolean }[]`. `validateSignupPassword`도 이 목록으로 판단해 도움말과 검사가 어긋나지 않게 한다.
- `useSignupForm()`이 `step`, `total`, `next()`, `back()`을 더 돌려준다.
- `StepPager({ step, children })`가 단계를 옮길 때의 움직임을 맡는다. 수정 화면과 F2의 반려견 등록도 쓴다.
- `StepHeader({ step, total, onBack, action })`. 발바닥 진행 표시와 오른쪽 글자 버튼을 함께 놓는다.

**정한 규칙**

- 라우트는 `/signup` 하나다. 단계는 화면 안의 상태로 둔다. 단계마다 라우트를 만들면 비밀번호를 화면 사이에 넘겨야 해서 고르지 않았다.
- "나중에 찾을게요"를 고르면 전체가 두 단계다. 고르기 전에는 네 단계다.
- "다음"은 지금 단계의 칸만 검사하고 그 단계의 오류만 바꾼다. 비밀번호 확인 칸의 키보드 완료도 "다음"과 같다. 잘못된 첫 칸으로 화면을 움직인다.
- 1단계의 뒤로는 로그인으로, 나머지는 앞 단계로 간다. 2단계부터는 옆으로 밀어 뒤로 가기(`gestureEnabled`)를 끈다.
- 요청 결과마다 다음과 같이 한다.

| 결과 | 화면 |
| --- | --- |
| `rejected` | 비밀번호가 지워졌으므로 오류가 어느 단계에 있든 1단계로 간다. 비밀번호 칸에 "비밀번호를 다시 입력해 주세요."를 쓴다. 다른 단계의 오류는 그 단계에 남긴다 |
| `failed`, `invalid-request`, 예외 | 1단계로 돌아가 비밀번호를 다시 받고, "가입하지 못했어요"라고 짧게 알린다 |
| `not-stored` | 로그인으로 옮기고 "가입했어요. 로그인해 주세요."라고 짧게 알린다 |
| `unclear` | 알림 창으로 "가입 결과를 확인하지 못했어요"를 알리고 로그인으로 보낸다. F1.1에서 다시 시도로 바꾼다 |

**단계**

- [x] 새 테스트를 쓴다. "빈 칸이 있으면 다음 단계로 가지 않는다", "뒤로 갔다 와도 입력이 남는다", "바로 찾기를 고르고 다음을 누르면 동네가 오류 없이 나타난다", "나중에 찾기를 고르면 2단계에서 동네와 시간 없이 가입한다", "찾기 상태를 고르지 않으면 다음으로 가지 않는다", "가입에 실패하면 첫 단계에서 비밀번호를 다시 받고 다른 입력은 남는다", "이메일이 중복되면 첫 단계의 이메일 칸에 알린다", "비밀번호를 쓰는 동안 채운 조건을 알린다"
- [x] 단계별 검사와 화면을 만든다.
- [x] 기존 가입 테스트는 단계를 거쳐 입력하도록 `fillForm`을 고친다. 요청 내용, 중복 제출, 토큰 저장 실패의 기대값은 바꾸지 않는다.
- [x] 커밋: `design: split signup into four steps`

## 작업 5. 가입 동의와 약관

**파일**

- 만들기: `src/features/auth/components/ConsentSheet.tsx`, `ConsentItem.tsx`, `src/features/legal/documents.ts`, `src/features/legal/components/LegalDocument.tsx`, `src/app/legal/[doc].tsx`, `tests/screens/consent.test.tsx`, `tests/screens/legal.test.tsx`
- 고치기: `src/app/signup.tsx`, `src/app/_layout.tsx`

**정한 규칙**

- `doc`은 `terms`, `consent`, `privacy`다. 모르는 값이면 앞 화면으로 돌아간다. 로그인 전과 뒤에 모두 열려야 하므로 `Stack.Protected` 밖에 둔다.
- 글은 시안의 문서를 옮긴다. 운영자가 채울 칸은 지어내지 않고 시안처럼 표시해 둔다. 외부 테스터를 부르기 전에 [기술 부채](technical-debt.md#외부-테스터-전--약관과-개인정보)대로 채운다.
- 고른 항목은 가입 화면이 갖는다. 시트는 `Modal`이라 새 화면이 그 아래에 깔리므로, 보기를 누르면 시트를 내리고 문서를 연다. 가입 화면으로 돌아오면(`useIsFocused`) 다시 연다.
- 세 항목을 고르고 계속하면 2단계로 간다. 1단계로 돌아왔다가 다시 다음을 누르면 고른 항목이 남은 시트를 보인다.
- 동의한 사실은 서버로 보내지 않는다. 지금 계약에 없다.

**단계**

- [x] 테스트를 쓴다. "계정 칸에 오류가 있으면 동의 시트를 열지 않는다", "세 항목을 모두 고르기 전에는 계속할 수 없다", "모두 동의를 누르면 셋이 모두 골라지고 다시 누르면 풀린다", "약관을 보고 돌아오면 고른 항목이 남아 있다", "로그인하지 않아도 약관을 볼 수 있다"
- [x] 시트와 문서 화면을 만든다.
- [x] 커밋: `feat: add signup consent and legal documents`

## 작업 6. 내 정보와 수정

**파일**

- 고치기: `src/app/profile.tsx`, `src/app/profile-edit.tsx`, `src/features/guardian/components/GuardianDetails.tsx`, `ProfileEditForm.tsx`, `src/features/guardian/useProfileEdit.ts`, `useWithdraw.ts`, `src/features/auth/useLogout.ts`
- 만들기: `src/components/Switch.tsx`, `src/features/guardian/useDiscoverySwitch.ts`, `src/features/guardian/components/WalkTimeLines.tsx`, `tests/screens/discovery-switch.test.tsx`
- 지우기: `SectionHeader`

**정한 규칙**

- `useDiscoverySwitch(guardian)`는 `formFromGuardian`과 `buildUpdateRequest`로 요청을 만들고 `saveGuardian`으로 보낸다. 새 요청 코드를 만들지 않는다.
- 스위치는 누르는 즉시 요청 중인 값을 보이고, 실패하면 서버 값으로 돌아간다. 캐시를 먼저 고치지 않는다. 요청 중에는 다시 눌러도 보내지 않는다.
- 동네나 시간이 비어 있는데 켜면 요청하지 않고 `/profile-edit?find=on`을 연다. 수정 폼은 `searching`으로 시작하고, 저장하면 찾기 상태도 함께 바뀐다.
- 수정 화면에서 찾기 상태를 고르는 칸은 없앤다. 쉬는 중이면 동네와 산책 시간 줄을 숨기고 요청에서도 뺀다.
- 동네와 산책 시간은 `StepPager`로 같은 라우트 안에서 연다. 저장하지 않은 폼을 라우트로 넘기지 않기 위해서다. 화면 이름과 완료 버튼은 화면 정의를 따른다.
- 고친 내용은 처음 폼과 보낼 요청을 비교해 안다. 고친 내용이 있으면 취소, 뒤로 버튼, 옆으로 밀기에서 모두 확인 창으로 묻는다. 옆으로 밀기는 고친 내용이 있거나 안쪽 화면이 열려 있으면 끈다.
- 저장하면 내 정보로 돌아가 "저장했어요"라고 짧게 알린다.
- 로그아웃과 탈퇴의 `Alert`를 확인 창으로 바꾼다. 훅은 열림 상태와 오류 문구를 돌려주고 page가 창을 그린다. 요청과 세션을 끝내는 순서는 바꾸지 않는다.
- 탈퇴의 결과는 성공과 실패 둘뿐이다. 서버가 탈퇴를 끝냈으면 기기 정리에 실패해도 성공으로 끝내고, 그 밖의 실패는 확인 창의 오류 자리에 쓰고 버튼을 "다시 시도"로 바꾼다.
- 성별 충돌은 알림 창으로 알린다. 그 밖의 저장 실패는 짧은 알림이다.

**단계**

- [x] 테스트를 쓰거나 고친다. "스위치를 켜면 저장된 동네와 시간을 함께 보낸다", "끄면 동네와 시간을 보내지 않는다", "스위치 요청이 실패하면 되돌리고 알린다", "동네가 없으면 요청하지 않고 수정 화면을 연다", "스위치를 연타해도 요청은 한 번이다", "산책 시간을 시간대마다 한 줄로 보여 준다", "줄인 시간은 요일 모두 보기로 볼 수 있다", "고친 내용이 있으면 나가기 전에 묻고, 없으면 바로 나간다", "동네 화면에서 완료를 눌러도 요청을 보내지 않는다"
- [x] 화면을 만들고, 쓰지 않는 컴포넌트를 지운다.
- [x] 기존 저장, 충돌, 재조회, 로그아웃, 탈퇴 테스트는 `Alert` 대신 화면의 글과 버튼을 확인하도록 바꾼다. 요청 횟수와 세션의 기대값은 바꾸지 않는다.
- [x] 커밋: `design: rebuild profile and edit screens`

## 작업 7. 하단 탭과 로그인이 풀렸을 때

**파일**

- 만들기: `src/app/(tabs)/_layout.tsx`, `recommend.tsx`, `match.tsx`, `dogs.tsx`, `src/components/TabBar.tsx`, `src/features/auth/components/SessionEndedDialog.tsx`, `tests/screens/tabs.test.tsx`, `tests/screens/session-ended.test.tsx`
- 옮기기: `src/app/profile.tsx` → `src/app/(tabs)/profile.tsx`
- 고치기: `src/app/_layout.tsx`, `index.tsx`, `login.tsx`, `signup.tsx`, `src/session/notices.ts`, `src/features/guardian/useGuardianQuery.ts`, `@/app/profile`을 가져오는 테스트
- 지우기: `useSessionNoticeAlert.ts`

**정한 규칙**

- `Tabs`는 `expo-router/js-tabs`에서 가져오고 `TabBar`를 `tabBar`로 넘긴다. 시스템 탭은 고른 탭의 배경과 새 소식 점을 그대로 만들기 어려워 고르지 않았다.
- `(tabs)`와 `profile-edit`는 모두 로그인한 사용자만 들어간다. 수정 화면은 탭 밖에 두어 탭 바가 보이지 않는다.
- 로그인, 가입, 복원이 끝나면 `/recommend`로 간다. 수정 뒤에는 `/profile`로 돌아간다.
- 추천, 매칭, 내 반려견은 `StatePanel`로 "준비하고 있어요"만 보인다. 서버를 부르지 않고 빈 결과처럼 쓰지 않는다.
- 탭 화면은 닫히지 않고 남는다. `useGuardianQuery`에 `subscribed: useIsFocused()`를 넣어 화면에 돌아올 때 오래된 정보만 다시 조회한다. 갱신 실패 뒤에 자동으로 다시 조회하지 않는 규칙도 그대로 적용된다.

세션이 끝난 이유에 따라 다르게 보인다.

| 이유 | 화면 |
| --- | --- |
| 보던 중에 세션이 끝남, 새 토큰 저장 실패 | 보던 화면 위에 알림 창. 로그인하기를 누르면 로그인으로 간다 |
| 정지되거나 탈퇴한 계정 | 바로 로그인으로 가고 제목 아래에 오류 문구 |
| 앱을 열 때 복원할 수 없음 | 로그인에서 "다시 로그인해 주세요"라고 짧게 알린다 |
| 직접 탈퇴함 | 로그인에서 "탈퇴했어요"라고 짧게 알린다 |
| 직접 로그아웃함 | 알리지 않는다 |

- 알림 창을 보이는 동안에만 보호 화면을 남긴다. `Stack.Protected`의 조건을 `로그인됨 또는 다시 로그인 안내 중`으로 바꾼다. page마다 있는 `Redirect`는 지우고 이 조건 한 곳에서만 막는다.
- 세션이 끝나면 토큰과 캐시는 지금처럼 바로 지운다. 뒤에 남은 화면은 내용 없이 빈 면만 보인다. 끝난 세션의 정보를 화면에 남기지 않기 위해서다.
- 이유를 구분하는 선택자만 `session/notices.ts`에 더한다. `authSession.ts`의 토큰 코드는 고치지 않는다.

**단계**

- [x] 테스트를 쓴다. "로그인하면 추천 탭으로 간다", "준비 중인 탭은 서버를 부르지 않는다", "지금 있는 탭을 선택 상태로 읽어 준다", "내 정보로 돌아오면 오래된 정보만 다시 조회한다", "보던 중에 세션이 끝나면 알림 창이 뜨고 뒤에 내 정보가 보이지 않는다", "로그인하기를 누르면 로그인으로 가고 알림 창은 한 번만 뜬다", "정지된 계정은 로그인 화면에 이유가 보인다"
- [x] 탭과 이동 경로를 만든다. `expo-router`를 흉내 내는 테스트에 `useIsFocused`를 더한다.
- [x] 세션이 끝났을 때의 안내를 옮긴다. 로그아웃, 탈퇴 뒤에 로그인으로 가는 기존 테스트를 확인한다.
- [x] 커밋: `feat: add the bottom tab shell`

## 작업 8. 로그인과 앱 열기

**파일**

- 고치기: `src/app/login.tsx`, `src/features/auth/login.ts`, `src/features/auth/components/RestoreGate.tsx`
- 만들기: `src/features/auth/components/OpeningScreen.tsx`
- 지우기: `BrandWordmark`, `AuthHeading`, `AuthSwitch`, `ErrorCard`, `Spinner`와 `SpinnerProvider`, `assets/images/paw-print.png`, 쓰지 않게 된 아이콘(`check`, `house`, `leaf`, `sun`, `moon`, `camera`)

**정한 규칙**

- 사진은 화면 폭을 채우고 상태 표시줄 뒤까지 올라간다. 공간이 부족하면 사진이 먼저 줄어들도록 `flexShrink`와 최소 높이를 준다. 키보드가 올라오면 판이 위로 올라온다.
- `LoginOutcome`의 `failed`에 `reason`을 더해 자격 증명 오류, 계정 상태, 그 밖의 실패를 나눈다. 자격 증명 오류는 비밀번호 칸 아래, 계정 상태는 제목 아래, 나머지는 짧은 알림이다. 요청과 응답 검사는 바꾸지 않는다.
- 복원 중과 실패는 같은 `OpeningScreen`을 쓴다. 실패의 이유가 저장소인지 서버인지는 화면에서 나누지 않는다. 다시 시도와 다시 로그인의 동작은 지금과 같다.
- `camera` 아이콘은 `PhotoAvatarButton`이 쓰는 동안 남긴다. F2의 사진 칸을 만들 때 함께 지운다.

**단계**

- [x] 테스트를 쓰거나 고친다. "로그인 정보가 틀리면 비밀번호 칸 아래에 알리고 어느 쪽인지 말하지 않는다", "정지된 계정은 제목 아래에 알린다", "연결에 실패하면 짧게 알리고 이메일은 남는다". 요청과 토큰 저장의 기대값은 바꾸지 않는다.
- [x] 화면을 만들고, 쓰지 않는 컴포넌트와 그림을 지운다.
- [x] 커밋: `design: rebuild login and opening screens`

## 작업 9. 확인

- [ ] iOS Simulator에서 가입, 로그인, 탭 이동, 스위치, 수정, 로그아웃, 탈퇴를 한 번씩 한다.
- [ ] iPhone SE 크기(375×667)와 접근성 XL에서 바뀐 화면을 본다. 잘림이 없으면 [기술 부채](technical-debt.md#큰-글씨에서-글자가-잘림) 항목을 지운다.
- [ ] 화면 읽기로 가입과 산책 시간 고르기를 끝까지 해 본다.
- [ ] 동작 줄이기를 켜고 본다.
- [x] `src`에 `theme.ts` 밖의 색, 글자 크기, 곡률 값이 남지 않았는지 찾는다.
- [x] 쓰지 않는 직접 의존성 `expo-glass-effect`를 `package.json`에서 뺀다.
- [x] DESIGN.md의 [앱 코드와 맞추기](../DESIGN.md#앱-코드와-맞추기) 표를 만든 부품에 맞춘다.
- [x] [현재 위치](frontend-mvp-plan.md#현재-위치)를 갱신한다.

## PR 나누기

| PR | 작업 | 브랜치 |
| --- | --- | --- |
| 1 | 1, 2 | `design/f1-theme-controls` |
| 2 | 3 | `design/f1-walk-times` |
| 3 | 4, 5 | `design/f1-signup` |
| 4 | 6 | `design/f1-profile` |
| 5 | 7, 8, 9 | `design/f1-tabs-login` |

PR을 올리기 전에 code-reviewer 리뷰를 한 번 한다. 작업 7은 세션이 끝났을 때의 화면을 바꾸므로 사용자가 직접 읽는다.
