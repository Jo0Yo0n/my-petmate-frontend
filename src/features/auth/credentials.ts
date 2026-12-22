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

// 로그인은 형식을 검사하지 않는다. 가입 규칙이 바뀌어도 기존 비밀번호로 로그인할 수 있어야 한다.
export function validateLoginPassword(password: string) {
  if (!password) return '비밀번호를 입력해 주세요.';
  if (password.length > 72) return '비밀번호는 72자 이하로 입력해 주세요.';
}

export function validateConfirmation(password: string, confirmation: string) {
  if (!confirmation) return '비밀번호를 한 번 더 입력해 주세요.';
  if (password !== confirmation) return '비밀번호가 일치하지 않아요.';
}
