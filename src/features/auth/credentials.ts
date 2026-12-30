// 규칙의 기준은 서버 openapi.yaml이다. 여기 검사는 안내용이고 최종 판단은 서버가 한다.

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string) {
  const email = normalizeEmail(value);
  if (!email) return '이메일을 입력해 주세요.';
  if (
    email.length < 3 ||
    email.length > 254 ||
    !/^[!-~]+$/.test(email) ||
    !/^[^@]+@[^@.]+(?:\.[^@.]+)*$/.test(email)
  )
    return '이메일 주소를 확인해 주세요.';
}

const MAX_PASSWORD = 72;
/** 화면은 이 글 대신 빠진 조건을 오류 색으로 보여 주고, 화면 읽기에만 쓴다. */
export const PASSWORD_INCOMPLETE = '빠진 것을 모두 넣어 주세요.';

/** 도움말과 검사가 같은 목록을 쓴다. */
export function passwordRules(password: string) {
  return [
    { key: 'upper', label: '대문자', met: /[A-Z]/.test(password) },
    { key: 'lower', label: '소문자', met: /[a-z]/.test(password) },
    { key: 'digit', label: '숫자', met: /[0-9]/.test(password) },
    { key: 'special', label: '특수문자', met: /[!@#$%^&*]/.test(password) },
    { key: 'length', label: '8자 이상', met: password.length >= 8 },
  ];
}

/** 영문, 숫자, 정해진 특수문자가 아닌 글자가 있는지 */
export function hasOddCharacter(password: string) {
  return /[^A-Za-z0-9!@#$%^&*]/.test(password);
}

export function validateSignupPassword(password: string) {
  if (
    passwordRules(password).some(({ met }) => !met) ||
    hasOddCharacter(password)
  )
    return PASSWORD_INCOMPLETE;
  if (password.length > MAX_PASSWORD)
    return `비밀번호는 ${MAX_PASSWORD}자 이하로 써 주세요.`;
}

// 로그인은 형식을 검사하지 않는다. 가입 규칙이 바뀌어도 기존 비밀번호로 로그인할 수 있어야 한다.
export function validateLoginPassword(password: string) {
  if (!password) return '비밀번호를 입력해 주세요.';
  if (password.length > 72) return '비밀번호는 72자 이하로 입력해 주세요.';
}

export const PASSWORD_MISMATCH = '비밀번호가 서로 달라요.';

export function validateConfirmation(password: string, confirmation: string) {
  if (!confirmation) return '비밀번호를 한 번 더 입력해 주세요.';
  if (password !== confirmation) return PASSWORD_MISMATCH;
}
