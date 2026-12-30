import type { LegalText } from '../types';

export const consent: LegalText = {
  title: '개인정보 수집·이용 동의',
  note: '회원 가입',
  sections: [
    {
      heading: '수집·이용 내용 (필수)',
      blocks: [
        {
          kind: 'uses',
          items: [
            {
              purpose: '회원 가입, 로그인, 계정 관리',
              items: '이메일, 비밀번호, 닉네임',
              period: '[[회원 탈퇴 뒤 보관 기간]]',
            },
            {
              purpose: '산책 친구 추천',
              items:
                '보호자 유형, 성별(개인 유형), 활동 지역, 산책 가능 시간, 반려견 사진, 이름, 견종, 생년월일, 성별, 몸무게, 건강 정보, 성향, 소개',
              period: '[[회원 탈퇴 뒤 보관 기간]]',
            },
            {
              purpose: '상대에게 프로필 표시',
              items:
                '닉네임, 보호자 유형, 성별(개인 유형), 활동 지역, 산책 가능 시간, 반려견 사진, 이름, 견종, 생년월일, 성별, 몸무게, 건강 정보, 성향, 소개',
              period: '[[회원 탈퇴 뒤 보관 기간]]',
            },
            {
              purpose: '매칭 뒤 대화, 차단과 신고 처리',
              items: '관심·매칭 기록, 대화 내용, 신고 내용',
              period: '[[회원 탈퇴 뒤 보관 기간]]',
            },
          ],
        },
      ],
    },
    {
      heading: '동의를 거부할 권리',
      blocks: [
        {
          kind: 'text',
          text: '동의를 거부할 수 있습니다. 다만 서비스 제공에 필요한 정보라서 동의하지 않으면 회원 가입을 할 수 없습니다.',
        },
      ],
    },
    {
      heading: '문의처',
      blocks: [
        {
          kind: 'text',
          text: '[[문의 이메일]]',
        },
        {
          kind: 'link',
          doc: 'privacy',
          label: '개인정보 처리방침 보기',
        },
      ],
    },
  ],
};
