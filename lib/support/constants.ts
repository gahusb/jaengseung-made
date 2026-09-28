/** 문의 게시판 상수·타입 — crypto 의존 없음(클라이언트 컴포넌트에서도 import 가능). */

export const SUPPORT_CATEGORIES = [
  { key: 'website', label: '웹사이트 제작' },
  { key: 'software', label: '소프트웨어' },
  { key: 'custom', label: '맞춤 개발' },
  { key: 'etc', label: '기타' },
] as const;

export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number]['key'];
export type SupportStatus = 'open' | 'answered' | 'closed';

export const SUPPORT_STATUS_LABEL: Record<SupportStatus, string> = {
  open: '답변 대기',
  answered: '답변 완료',
  closed: '종료',
};

export const SUPPORT_PAGE_SIZE = 20;
export const UNLOCK_TTL_MS = 10 * 60 * 1000;

export const SUPPORT_LIMITS = {
  TITLE: 100,
  BODY: 5000,
  BODY_MIN: 10,
  NAME: 20,
  EMAIL: 200,
  PASSWORD_MIN: 4,
  PASSWORD_MAX: 32,
  ANSWER: 5000,
} as const;

export function isCategory(v: unknown): v is SupportCategory {
  return SUPPORT_CATEGORIES.some((c) => c.key === v);
}

export function categoryLabel(key: string): string {
  return SUPPORT_CATEGORIES.find((c) => c.key === key)?.label ?? '기타';
}
