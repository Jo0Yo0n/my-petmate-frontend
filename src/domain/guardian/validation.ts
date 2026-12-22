// 규칙의 기준은 서버 openapi.yaml이다. 여기 검사는 안내용이고 최종 판단은 서버가 한다.

export function validateNickname(nickname: string) {
  if (!nickname) return '닉네임을 입력해 주세요.';
  if (nickname.length < 2 || nickname.length > 20)
    return '닉네임은 2~20자로 입력해 주세요.';
  if (!/^[a-zA-Z가-힣0-9]+( [a-zA-Z가-힣0-9]+)*$/.test(nickname))
    return '한글·영문·숫자만 쓸 수 있어요. 공백은 가운데에 한 칸씩만 돼요.';
}
