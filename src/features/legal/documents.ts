import { consent } from './texts/consent';
import { privacy } from './texts/privacy';
import { terms } from './texts/terms';
import type { LegalDoc, LegalText } from './types';

export function isLegalDoc(value: unknown): value is LegalDoc {
  return typeof value === 'string' && Object.hasOwn(legalTexts, value);
}

export const legalTexts: Record<LegalDoc, LegalText> = {
  terms,
  consent,
  privacy,
};
