import * as SecureStore from 'expo-secure-store';

// 기기에 영속 저장하는 값은 refresh token 하나뿐이다.
// access token·비밀번호·Guardian은 메모리에만 둔다.
const REFRESH_TOKEN_KEY = 'my-petmate.refresh-token';

// 세 함수 모두 SecureStore 오류를 그대로 던진다. 호출자가 try/catch로
// 저장소 실패를 통신·인증 실패와 구분해 처리한다.

/** 저장된 refresh token을 읽는다. 값이 없으면 null이다. */
export function readRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

/** refresh token을 저장한다. 기존 값은 교체된다. */
export function writeRefreshToken(refreshToken: string): Promise<void> {
  // 잠금 해제 중에만 접근하고 백업·기기 이전으로 다른 기기에 복원되지 않게 한다.
  return SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

/** 저장된 refresh token을 삭제한다. 값이 없어도 성공한다. */
export function deleteRefreshToken(): Promise<void> {
  return SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}
