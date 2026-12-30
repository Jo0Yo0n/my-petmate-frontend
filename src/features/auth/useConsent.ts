import { useState } from 'react';

export const consentItems = [
  { key: 'age', label: '만 14세 이상이에요' },
  {
    key: 'terms',
    label: '이용약관에 동의해요',
    doc: 'terms',
    readLabel: '이용약관 보기',
  },
  {
    key: 'privacy',
    label: '개인정보 수집과 이용에 동의해요',
    doc: 'consent',
    readLabel: '개인정보 수집과 이용 보기',
  },
] as const;
export type ConsentKey = (typeof consentItems)[number]['key'];

/** 가입 동의 시트에서 고른 것. 시트를 닫거나 약관을 보고 와도 남는다. 서버로 보내지 않는다. */
export function useConsent(onAgree: () => void) {
  const [isOpen, setIsOpen] = useState(false);
  const [agreed, setAgreed] = useState<ConsentKey[]>([]);
  const allAgreed = agreed.length === consentItems.length;

  return {
    isOpen,
    agreed,
    allAgreed,
    open: () => setIsOpen(true),
    onClose: () => setIsOpen(false),
    onToggle: (key: ConsentKey) =>
      setAgreed((current) =>
        current.includes(key)
          ? current.filter((item) => item !== key)
          : [...current, key],
      ),
    onToggleAll: () =>
      setAgreed(allAgreed ? [] : consentItems.map(({ key }) => key)),
    onContinue: () => {
      if (!allAgreed) return;
      setIsOpen(false);
      onAgree();
    },
  };
}
