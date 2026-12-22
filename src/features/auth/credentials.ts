// 규칙의 기준은 서버 openapi.yaml이다. 여기 검사는 안내용이고 최종 판단은 서버가 한다.

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string) {
  const email = normalizeEmail(value);
  if (!email) return '이메일을 입력해 주세요.';
  if (email.length < 3 || email.length > 254) {
    return '이메일은 3~254자로 입력해 주세요.';
  }
  if (!/^[!-~]+$/.test(email) || !/^[^@]+@[^@.]+(?:\.[^@.]+)*$/.test(email)) {
    return '이메일 주소 형식을 확인해 주세요.';
  }
}

export function validateSignupPassword(password: string) {
  if (!password) return '비밀번호를 입력해 주세요.';
  if (
    !/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@#$%^&*])[A-Za-z0-9!@#$%^&*]{8,72}$/.test(
      password,
    )
  )
    return '비밀번호 조건을 확인해 주세요.';
}
