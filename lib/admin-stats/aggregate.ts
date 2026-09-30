/** 관리자 대시보드 집계 — 순수 함수(기간 계산·일별 버킷·순방문자·상위 N·퍼널). DB 접근 없음, 테스트 대상.
 *  날짜 버킷은 한국 시간(KST, UTC+9) 기준. */

export const RANGE_KEYS = ['7d', '30d', '90d', 'month'] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];

const DAY = 86_400_000;
const KST = 9 * 3_600_000;

export function isRangeKey(v: unknown): v is RangeKey {
  return RANGE_KEYS.includes(v as RangeKey);
}

/** KST 날짜 키 'YYYY-MM-DD' */
export function kstDay(t: number | string | Date): string {
  const ms = typeof t === 'number' ? t : new Date(t).getTime();
  return new Date(ms + KST).toISOString().slice(0, 10);
}

/** KST 자정의 UTC ms */
function kstMidnight(ms: number): number {
  return Math.floor((ms + KST) / DAY) * DAY - KST;
}

export interface Period {
  key: RangeKey;
  from: number; // 포함 (UTC ms)
  to: number; // 제외
  prevFrom: number;
  prevTo: number;
  days: string[]; // KST 날짜 키 목록
}

/** 기간 계산 — 'month' 는 이번 달 1일~오늘, 나머지는 오늘 포함 N일. 비교 구간은 바로 앞 같은 길이. */
export function periodOf(key: RangeKey, now = Date.now()): Period {
  const todayStart = kstMidnight(now);
  const to = todayStart + DAY;
  let from: number;
  if (key === 'month') {
    const d = new Date(now + KST);
    from = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - KST;
  } else {
    const n = key === '7d' ? 7 : key === '30d' ? 30 : 90;
    from = todayStart - (n - 1) * DAY;
  }
  const len = to - from;
  const days: string[] = [];
  for (let t = from; t < to; t += DAY) days.push(kstDay(t));
  return { key, from, to, prevFrom: from - len, prevTo: from, days };
}

export function inRange(t: string | null | undefined, from: number, to: number): boolean {
  if (!t) return false;
  const ms = new Date(t).getTime();
  return ms >= from && ms < to;
}

/** 일별 합계 버킷 (값이 없으면 1건=1) */
export function bucketByDay<T>(
  rows: T[],
  days: string[],
  timeOf: (r: T) => string | null | undefined,
  valueOf: (r: T) => number = () => 1,
): { day: string; value: number }[] {
  const map = new Map(days.map((d) => [d, 0]));
  for (const r of rows) {
    const t = timeOf(r);
    if (!t) continue;
    const k = kstDay(t);
    if (map.has(k)) map.set(k, (map.get(k) ?? 0) + valueOf(r));
  }
  return days.map((day) => ({ day, value: map.get(day) ?? 0 }));
}

/** 일별 순방문자 — 같은 날 같은 방문자는 1명 */
export function uniqueVisitorsByDay(
  rows: { visitor_id: string | null; created_at: string }[],
  days: string[],
): { day: string; value: number }[] {
  const sets = new Map(days.map((d) => [d, new Set<string>()]));
  for (const r of rows) {
    if (!r.visitor_id) continue;
    sets.get(kstDay(r.created_at))?.add(r.visitor_id);
  }
  return days.map((day) => ({ day, value: sets.get(day)?.size ?? 0 }));
}

export function uniqueCount<T>(rows: T[], keyOf: (r: T) => string | null | undefined): number {
  const s = new Set<string>();
  for (const r of rows) {
    const k = keyOf(r);
    if (k) s.add(k);
  }
  return s.size;
}

export function topN<T>(rows: T[], keyOf: (r: T) => string | null | undefined, n: number): { key: string; count: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = keyOf(r);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([key, count]) => ({ key, count }));
}

/** 증감률(%) — 이전 값이 0이면 null(비교 불가) */
export function deltaPct(cur: number, prev: number): number | null {
  if (prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** 견적 금액 = 필수 항목 단가×수량 합 (선택 항목 제외) — 견적 화면과 같은 규칙 */
export function quoteTotal(items: unknown): number {
  if (!Array.isArray(items)) return 0;
  return items.reduce((s: number, i) => {
    if (!i || typeof i !== 'object') return s;
    const it = i as { unitPrice?: unknown; quantity?: unknown; optional?: unknown };
    if (it.optional) return s;
    const p = Number(it.unitPrice) || 0;
    const q = Number(it.quantity) || 0;
    return s + p * q;
  }, 0);
}

/** 원 단위 축약: 1,234 / 12.3만 / 1.2억 */
export function compactWon(n: number): string {
  if (Math.abs(n) >= 100_000_000) return `${(n / 100_000_000).toFixed(1).replace(/\.0$/, '')}억`;
  if (Math.abs(n) >= 10_000) return `${(n / 10_000).toFixed(1).replace(/\.0$/, '')}만`;
  return n.toLocaleString('ko-KR');
}
