# 프론트 기술 부채

## F2 · 서버 계약 확정 후 연동

생년월일·기타 견종명의 서버 구현·이관·검증 상태는 [백엔드 M2 계획](https://github.com/Jo0Yo0n/my-petmate-server/blob/main/docs/backend-mvp-plan.md#m2-반려견-프로필)에서 관리한다. 확정된 OpenAPI 계약을 따르며 서버 연동 완료로 간주하지 않는다.

- [ ] 서버 준비 후 생성 타입과 등록·수정 요청을 birthDate·breedOther로 갱신한다. 서버의 age·ageMonths 응답으로 24·25개월 표시 경계를 검증한다.
- [ ] 저장 후 재조회와 기존 데이터의 목록·상세 표시를 검증한다.


## F1 · 보호자 활동 정보 계약 연동

서버 구현·이관·검증 상태와 지역 데이터 미결 사항은 [백엔드 M1 계획](https://github.com/Jo0Yo0n/my-petmate-server/blob/main/docs/backend-mvp-plan.md#m1-인증-기반)을 따른다.

- [ ] 공개 지역 카탈로그와 본인 조회/수정의 활동 지역·시간을 실제 API에 연결한다. 지역 ID를 이름이나 좌표로 만들지 않는다.
- [ ] 최신 계약으로 타입을 생성하고 반려견 요청의 지역·시간·좌표 및 추천·받은 관심의 거리 필드를 제거한다.
- [ ] F3에서 기본 추천의 프로필 보존과 공개 보호자 지역·시간 표시를 검증한다. 임시 필터 대체·초기화는 백로그다.

## 배포 빌드 · iOS 강력한 암호

- [ ] 가입 비밀번호의 강력한 암호 제안은 꺼 둔 상태다. Expo Go에서는 암호를 만들지 못하고 입력이 지워진다. 앱 전용 빌드에 associated domains를 연결한 뒤 `new-password`로 되돌리고 생성·저장을 확인한다. 가입 뒤 저장한 암호가 로그인 화면에서 자동완성되지 않는 것도 같은 연결이 없어서로 추정한다. 연결 뒤 함께 확인한다.

## 큰 글씨에서 글자가 잘림

- [ ] F1 뒤 재디자인에서 처리한다. 지금은 따로 고치지 않는다. 기준은 로컬 재디자인 지침(`redesign-plan.md`, git 제외)의 "글자 크기"다. 접근성 글자 크기(XL 이상)에서 로그인 화면의 제목·부제·라벨·버튼 글자와 "회원가입" 링크가 위아래로 잘린다. 가입 화면은 단계 번호("01")가 비어 보인다. 고정 높이·줄 높이가 글자 크기를 따라가지 않는 것으로 보인다. 로그인 화면과 [Choices.tsx](../src/components/Choices.tsx)·[SectionHeader.tsx](../src/components/SectionHeader.tsx)부터 고정 `height`·`lineHeight`를 `minHeight`와 글자 크기 비례로 바꾸고, XL에서 모든 화면을 다시 확인한다.

## 백로그 · 보낸 관심 계약 연동

- [ ] 확정된 OpenAPI의 보낸 관심 조회·취소를 연결한다. 서버 구현 상태는 [M4 계획](https://github.com/Jo0Yo0n/my-petmate-server/blob/main/docs/backend-mvp-plan.md#m4-좋아요와-매칭)을 따른다.
- [ ] 반려견별 cursor·빈 목록·취소 재시도·상대 응답과의 경합 및 409 후 첫 페이지 재조회를 검증한다.
