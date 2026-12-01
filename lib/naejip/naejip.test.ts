/**
 * 내집노트 순수 로직 — DoD Stage 5 의 unit 조건 (S5-05 · S5-06 · S5-09)
 */
import { describe, it, expect } from 'vitest';
import { summarizeLedger, effectiveAmount } from './ledger';
import { dueReminders, reminderKind } from './reminders';
import { addDays, daysBetween, dDayLabel, formatKoreanDate, isIsoDate, kstToday } from './dates';
import { formatKoreanUnits, formatWon, parseWon } from './format';
import { parseLedgerItem, parseHome, parseChecklistItem, parseEvent, parseSettings, isAllowedEmail, isUuid } from './validate';
import { parseLedgerPaste } from './import';
import { templateRows, CHECKLIST_TEMPLATE } from './checklist-template';
import { CHECKLIST_STAGES, sourceText } from './constants';
import { naejipHostDecision } from './host';
import { resolveAuthBase, sanitizeAuthReason } from '../auth-hosts';

type T = Parameters<typeof summarizeLedger>[0][number];
let order = 0;
const item = (direction: 'in' | 'out', group: string | null, amount: number | null, extra: Partial<T> = {}): T => ({
  direction, group_label: group, label: `항목${order}`, amount, alt_amount: null, settled: false, sort_order: order++, ...extra,
});

/**
 * 지어낸 장부 (실데이터를 레포에 두지 않는다 — 볼트 장부 대조는 레포 밖 붙여넣기 표로 한다).
 * 들어오는 돈 500,000,000 (대안 시나리오 450,000,000) / 나가는 돈 494,420,000 + 공사·청소 5,500,000
 * 결론: 여유 80,000 (대안 시나리오 부족 49,920,000)
 */
function sampleLedger(): T[] {
  order = 0;
  return [
    item('in', '들어오는 돈', 400_000_000, { alt_amount: 350_000_000 }),
    item('in', '들어오는 돈', 100_000_000),
    ...[480_000_000, 12_000_000, 1_200_000, 0, 900_000, 300_000, 20_000, null]
      .map((a) => item('out', '잔금일 나가는 돈', a)),
    item('out', '공사·청소', 3_000_000),
    item('out', '공사·청소', 2_000_000),
    item('out', '공사·청소', 500_000),
  ];
}

describe('[S5-05] 자금 장부 계산', () => {
  it('묶음별 소계 · 합계 · 부족/여유', () => {
    const s = summarizeLedger(sampleLedger(), false);
    const g = Object.fromEntries(s.groups.map((x) => [x.label, x]));
    expect(g['들어오는 돈'].total).toBe(500_000_000);
    expect(g['잔금일 나가는 돈'].total).toBe(494_420_000);
    expect(g['잔금일 나가는 돈'].unknownCount).toBe(1); // 관리비 정산(금액 미정)
    expect(g['공사·청소'].total).toBe(5_500_000);
    expect(s.inTotal).toBe(500_000_000);
    expect(s.outTotal).toBe(499_920_000);
    expect(s.gap).toBe(80_000);
    expect(s.unknownCount).toBe(1);
    expect(s.groups[0].direction).toBe('in'); // 들어오는 돈 먼저
  });

  it('시나리오(대안 금액)를 켜면 대안 금액 기준', () => {
    const s = summarizeLedger(sampleLedger(), true);
    expect(s.inTotal).toBe(450_000_000);
    expect(s.gap).toBe(-49_920_000);
  });

  it('끝난 항목은 남은 돈(부족/여유)에서 빠지고 합계에는 남는다', () => {
    order = 0;
    const s = summarizeLedger([
      item('out', '계약금', 76_000_000, { settled: true }),
      item('out', '중도금', 50_000_000),
      item('in', '현금', 30_000_000),
    ], false);
    expect(s.outTotal).toBe(126_000_000);
    expect(s.remainingOut).toBe(50_000_000);
    expect(s.gap).toBe(-20_000_000);
  });

  it('대안 금액이 없으면 시나리오를 켜도 원래 금액', () => {
    expect(effectiveAmount({ amount: 10, alt_amount: null }, true)).toBe(10);
    expect(effectiveAmount({ amount: null, alt_amount: 5 }, true)).toBe(5);
    expect(effectiveAmount({ amount: null, alt_amount: 5 }, false)).toBeNull();
  });

  it('묶음이 없으면 「기타」', () => {
    order = 0;
    expect(summarizeLedger([item('out', null, 1)], false).groups[0].label).toBe('기타');
  });
});

describe('[S5-06] D-7 · D-1 알림 판정', () => {
  it('남은 날 → 종류', () => {
    expect(reminderKind(8)).toBeNull();
    expect(reminderKind(7)).toBe('d7');
    expect(reminderKind(2)).toBe('d7');
    expect(reminderKind(1)).toBe('d1');
    expect(reminderKind(0)).toBe('d1'); // 전날 실행을 놓쳤으면 당일
    expect(reminderKind(-1)).toBeNull();
  });

  it('일정 2030-03-10 → 3/3 에 D-7, 3/9 에 D-1', () => {
    const it8 = [{ source: 'ledger' as const, sourceId: 'a', userId: 'u', title: '중도금', dueDate: '2030-03-10' }];
    expect(dueReminders(it8, '2030-03-02')).toHaveLength(0);
    expect(dueReminders(it8, '2030-03-03')[0]).toMatchObject({ kind: 'd7', daysLeft: 7 });
    expect(dueReminders(it8, '2030-03-07')[0]).toMatchObject({ kind: 'd7', daysLeft: 3 }); // 따라잡기
    expect(dueReminders(it8, '2030-03-09')[0]).toMatchObject({ kind: 'd1', daysLeft: 1 });
    expect(dueReminders(it8, '2030-03-11')).toHaveLength(0);
  });

  it('가까운 일정 먼저', () => {
    const r = dueReminders([
      { source: 'event', sourceId: 'b', userId: 'u', title: '나중', dueDate: '2027-01-07' },
      { source: 'event', sourceId: 'a', userId: 'u', title: '먼저', dueDate: '2027-01-02' },
    ], '2027-01-01');
    expect(r.map((x) => x.title)).toEqual(['먼저', '나중']);
  });

  it('KST 날짜 — UTC 15:00 이후는 다음 날', () => {
    expect(kstToday(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31');
    expect(kstToday(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
  });

  it('날짜 계산 · 표시', () => {
    expect(daysBetween('2029-12-31', '2030-01-08')).toBe(8);
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(dDayLabel(3)).toBe('D-3');
    expect(dDayLabel(0)).toBe('D-day');
    expect(formatKoreanDate('2030-03-10')).toBe('3월 10일 (일)');
  });
});

describe('[S5-09] 호스트 연결 · 로그인 돌아갈 주소', () => {
  it('home 호스트는 /naejip 으로 rewrite', () => {
    const h = 'home.jaengseung-made.com';
    expect(naejipHostDecision(h, '/')).toEqual({ type: 'rewrite', pathname: '/naejip' });
    expect(naejipHostDecision(h, '/ledger')).toEqual({ type: 'rewrite', pathname: '/naejip/ledger' });
    expect(naejipHostDecision(`${h}:443`, '/checklist')).toEqual({ type: 'rewrite', pathname: '/naejip/checklist' });
    for (const p of ['/naejip', '/naejip/ledger', '/login', '/auth/callback', '/api/naejip/home', '/robots.txt']) {
      expect(naejipHostDecision(h, p)).toBeNull();
    }
    expect(naejipHostDecision(h, '/naejipx')).toEqual({ type: 'rewrite', pathname: '/naejip/naejipx' });
  });

  it('www 의 /naejip 은 home 으로 보내고, 그 밖은 건드리지 않는다', () => {
    expect(naejipHostDecision('www.jaengseung-made.com', '/naejip/ledger'))
      .toEqual({ type: 'redirect', url: 'https://home.jaengseung-made.com/naejip/ledger' });
    expect(naejipHostDecision('www.jaengseung-made.com', '/care')).toBeNull();
    expect(naejipHostDecision('localhost:3000', '/naejip')).toBeNull();
    expect(naejipHostDecision('app.jaengseung-made.com', '/naejip')).toBeNull();
    expect(naejipHostDecision(null, '/')).toBeNull();
  });

  it('로그인 뒤 돌아갈 주소 — 허용 호스트만 믿는다', () => {
    const base = { siteUrl: 'https://www.jaengseung-made.com', origin: 'https://x.vercel.app', isDev: false };
    expect(resolveAuthBase({ ...base, host: 'home.jaengseung-made.com' })).toBe('https://home.jaengseung-made.com');
    expect(resolveAuthBase({ ...base, host: 'www.jaengseung-made.com' })).toBe('https://www.jaengseung-made.com');
    expect(resolveAuthBase({ ...base, host: 'evil.example.com' })).toBe('https://www.jaengseung-made.com');
    expect(resolveAuthBase({ ...base, host: 'jaengseung-made.com' })).toBe('https://www.jaengseung-made.com');
    expect(resolveAuthBase({ ...base, host: null, siteUrl: undefined })).toBe('https://x.vercel.app');
    expect(resolveAuthBase({ ...base, host: 'home.jaengseung-made.com', isDev: true, origin: 'http://localhost:3000' }))
      .toBe('http://localhost:3000');
  });

  it('로그인 실패 이유 — 기호 제거 · 160자 제한', () => {
    expect(sanitizeAuthReason('server_error: Unable to exchange external code: 4/0Ab')).toBe('server_error: Unable to exchange external code: 4/0Ab');
    expect(sanitizeAuthReason('<script>alert(1)</script>')).toBe('script alert(1) /script');
    expect(sanitizeAuthReason('a'.repeat(300))).toHaveLength(160);
    expect(sanitizeAuthReason('  ')).toBeNull();
    expect(sanitizeAuthReason(null)).toBeNull();
  });
});

describe('입력 검증 · 가져오기 · 표시', () => {
  it('장부 항목 create — 필수값 · 금액 · 날짜', () => {
    const ok = parseLedgerItem({ stage: 'contract_to_balance', direction: 'out', label: ' 잔금 ', amount: '480,000,000원', due_date: '2030-03-20', user_id: 'x' }, 'create');
    expect(ok).toEqual({ ok: true, value: { stage: 'contract_to_balance', direction: 'out', label: '잔금', amount: 480_000_000, due_date: '2030-03-20' } });
    expect(parseLedgerItem({ stage: 'x', direction: 'out', label: 'a' }, 'create').ok).toBe(false);
    expect(parseLedgerItem({ stage: 'pre_contract', direction: 'out', label: '' }, 'create').ok).toBe(false);
    expect(parseLedgerItem({ stage: 'pre_contract', direction: 'out', label: 'a', amount: '-5' }, 'create').ok).toBe(false);
    expect(parseLedgerItem({ stage: 'pre_contract', direction: 'out', label: 'a', due_date: '2027-13-01' }, 'create').ok).toBe(false);
    expect(parseLedgerItem({ stage: 'pre_contract', direction: 'out', label: 'a', amount: '' }, 'create'))
      .toMatchObject({ ok: true, value: { amount: null } });
    expect(parseLedgerItem([], 'create').ok).toBe(false);
  });

  it('patch 는 들어온 필드만, 비면 거절', () => {
    expect(parseLedgerItem({ settled: true }, 'patch')).toEqual({ ok: true, value: { settled: true } });
    expect(parseLedgerItem({ home_id: 'x' }, 'patch').ok).toBe(false);
    expect(parseChecklistItem({ done: true }, 'patch')).toEqual({ ok: true, value: { done: true } });
    expect(parseEvent({ title: '이사' }, 'create').ok).toBe(false); // 날짜 필수
    expect(parseEvent({ title: '이사', event_date: '2030-03-20' }, 'create').ok).toBe(true);
    expect(parseHome({ name: '우리 집', ltv_pct: '70' }, 'create')).toEqual({ ok: true, value: { name: '우리 집', ltv_pct: 70 } });
    expect(parseHome({ ltv_pct: 120 }, 'patch').ok).toBe(false);
    expect(parseSettings({}).ok).toBe(false);
    expect(parseSettings({ notify_email: 'yes' }).ok).toBe(false);
  });

  it('허용 이메일 목록 — 비면 아무도 안 됨', () => {
    expect(isAllowedEmail('A@x.com', 'a@x.com, b@y.com')).toBe(true);
    expect(isAllowedEmail('c@x.com', 'a@x.com')).toBe(false);
    expect(isAllowedEmail('a@x.com', '')).toBe(false);
    expect(isAllowedEmail('a@x.com', undefined)).toBe(false);
    expect(isUuid('3f1c2b9e-0a4d-4c55-9e1f-2b3c4d5e6f70')).toBe(true);
    expect(isUuid('nope')).toBe(false);
  });

  it('표 붙여넣기 — 탭/| 구분, 머리줄·빈 줄 건너뜀, 줄 번호와 함께 오류', () => {
    const r = parseLedgerPaste([
      '방향\t묶음\t항목\t금액\t상태\t출처',
      '들어옴\t들어오는 돈\t대출\t400,000,000\t계산\t은행 답 전\t2030-03-20\t350,000,000',
      '',
      '나감 | 잔금일 | 관리비 정산 |  | 확인 필요 | 관리사무소 문의',
      '옆집\t?\t?\t1',
      '나감\t공사\t도배\t2,500,000\t대충',
    ].join('\n'), 'contract_to_balance');
    expect(r.items).toHaveLength(2);
    expect(r.items[0]).toMatchObject({ direction: 'in', amount: 400_000_000, alt_amount: 350_000_000, status: 'calculated', due_date: '2030-03-20' });
    expect(r.items[1]).toMatchObject({ direction: 'out', amount: null, status: 'to_confirm', source_label: '관리사무소 문의' });
    expect(r.errors.map((e) => e.line)).toEqual([5, 6]);
  });

  it('체크리스트 템플릿 — 8단계 모두 채움', () => {
    expect(Object.keys(CHECKLIST_TEMPLATE)).toEqual([...CHECKLIST_STAGES]);
    const rows = templateRows();
    expect(new Set(rows.map((r) => r.stage)).size).toBe(8);
    expect(rows.every((r) => r.label.length <= 200)).toBe(true);
  });

  it('금액 · 출처 표시', () => {
    expect(formatWon(49_920_000)).toBe('49,920,000원');
    expect(formatWon(-5)).toBe('-5원');
    expect(formatKoreanUnits(494_420_000)).toBe('4억 9,442만');
    expect(formatKoreanUnits(-49_920_000)).toBe('-4,992만');
    expect(formatKoreanUnits(5_000)).toBe('5,000원');
    expect(parseWon('1 500 000')).toBe(1_500_000);
    expect(parseWon('1.5')).toBeNaN();
    expect(sourceText(null, '2026-12-01')).toBe('직접 입력 · 2026-12-01');
    expect(sourceText('은행 답', '2030-01-02')).toBe('은행 답 · 2030-01-02');
  });
});
