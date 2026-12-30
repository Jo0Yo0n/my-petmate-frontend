/**
 * 이용약관은 데모데이, 처리방침은 재봉툴 라이트, 수집·이용 동의는 에브리원툴즈에서 만든 글이다.
 * [[ ]]는 운영자가 채울 자리다. 외부 테스터를 부르기 전에 docs/technical-debt.md대로 채운다.
 */
export type LegalDoc = 'terms' | 'consent' | 'privacy';
export type LegalBlock =
  | { kind: 'text'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }
  /** 목적, 항목, 기간. 폰에서 좁아지지 않게 표 대신 한 묶음씩 쓴다. */
  | {
      kind: 'uses';
      items: { purpose: string; items: string; period: string }[];
    }
  | { kind: 'link'; doc: LegalDoc; label: string };
export type LegalText = {
  title: string;
  note: string;
  sections: { heading?: string; blocks: LegalBlock[] }[];
};
