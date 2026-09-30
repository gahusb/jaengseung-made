import { describe, it, expect } from 'vitest';
import { bucketByDay, compactWon, deltaPct, kstDay, periodOf, quoteTotal, topN, uniqueVisitorsByDay } from '../admin-stats/aggregate';

// 2026-09-30 14:00 KST = 05:00 UTC
const NOW = Date.UTC(2026, 8, 30, 5, 0, 0);

describe('기간', () => {
  it('7d 는 오늘 포함 7일(KST), 비교 구간은 바로 앞 7일', () => {
    const p = periodOf('7d', NOW);
    expect(p.days).toHaveLength(7);
    expect(p.days[0]).toBe('2026-09-24');
    expect(p.days[6]).toBe('2026-09-30');
    expect(p.to - p.from).toBe(p.prevTo - p.prevFrom);
    expect(p.prevTo).toBe(p.from);
  });
  it('month 는 이번 달 1일부터', () => {
    const p = periodOf('month', NOW);
    expect(p.days[0]).toBe('2026-09-01');
    expect(p.days).toHaveLength(30);
  });
  it('KST 자정 경계 — UTC 15:00 은 다음 날', () => {
    expect(kstDay('2026-09-29T14:59:59Z')).toBe('2026-09-29');
    expect(kstDay('2026-09-29T15:00:00Z')).toBe('2026-09-30');
  });
});

describe('버킷·순방문자', () => {
  const days = ['2026-09-29', '2026-09-30'];
  it('일별 합계, 범위 밖은 무시', () => {
    const rows = [
      { t: '2026-09-29T01:00:00Z', v: 1000 },
      { t: '2026-09-29T20:00:00Z', v: 500 }, // KST 30일
      { t: '2026-08-01T00:00:00Z', v: 9999 },
    ];
    expect(bucketByDay(rows, days, (r) => r.t, (r) => r.v)).toEqual([
      { day: '2026-09-29', value: 1000 },
      { day: '2026-09-30', value: 500 },
    ]);
  });
  it('같은 날 같은 방문자는 1명, ID 없는 건 제외', () => {
    const rows = [
      { visitor_id: 'a', created_at: '2026-09-29T01:00:00Z' },
      { visitor_id: 'a', created_at: '2026-09-29T02:00:00Z' },
      { visitor_id: 'b', created_at: '2026-09-29T03:00:00Z' },
      { visitor_id: null, created_at: '2026-09-29T03:00:00Z' },
      { visitor_id: 'a', created_at: '2026-09-30T01:00:00Z' },
    ];
    expect(uniqueVisitorsByDay(rows, days).map((d) => d.value)).toEqual([2, 1]);
  });
});

describe('보조 계산', () => {
  it('topN 은 많은 순, 같으면 이름순', () => {
    expect(topN(['/b', '/a', '/b', '/c', '/a', '/b'], (x) => x, 2)).toEqual([
      { key: '/b', count: 3 },
      { key: '/a', count: 2 },
    ]);
  });
  it('증감률 — 이전 0이면 비교 불가', () => {
    expect(deltaPct(150, 100)).toBe(50);
    expect(deltaPct(50, 100)).toBe(-50);
    expect(deltaPct(10, 0)).toBeNull();
  });
  it('견적 금액은 선택 항목을 빼고 단가×수량', () => {
    expect(quoteTotal([
      { unitPrice: 500000, quantity: 2 },
      { unitPrice: 100000, quantity: 1, optional: true },
      { unitPrice: '30000', quantity: '1' },
    ])).toBe(1_030_000);
    expect(quoteTotal(null)).toBe(0);
  });
  it('원 축약', () => {
    expect(compactWon(9900)).toBe('9,900');
    expect(compactWon(1_100_000)).toBe('110만');
    expect(compactWon(125_000)).toBe('12.5만');
    expect(compactWon(230_000_000)).toBe('2.3억');
  });
});
