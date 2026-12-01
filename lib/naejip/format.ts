/** 금액 표시 — 원 단위 정수 */

export function formatWon(n: number): string {
  return `${n < 0 ? '-' : ''}${Math.abs(n).toLocaleString('ko-KR')}원`;
}

/** 494,420,000 → '4억 9,442만' (만 원 아래는 버림 — 어림 표시용, 정확한 값은 formatWon) */
export function formatKoreanUnits(n: number): string {
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const eok = Math.floor(abs / 100_000_000);
  const man = Math.floor((abs % 100_000_000) / 10_000);
  if (eok === 0 && man === 0) return `${sign}${abs.toLocaleString('ko-KR')}원`;
  const parts: string[] = [];
  if (eok) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`);
  return sign + parts.join(' ');
}

/** 입력 문자열 → 원 단위 정수. '480,000,000' · '480000000원' · ' 1 500 000 ' 허용. 빈 값 → null, 잘못된 값 → NaN */
export function parseWon(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isSafeInteger(raw) ? raw : NaN;
  if (typeof raw !== 'string') return NaN;
  const s = raw.replace(/[,\s원]/g, '');
  if (s === '') return null;
  if (!/^\d+$/.test(s)) return NaN;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : NaN;
}
