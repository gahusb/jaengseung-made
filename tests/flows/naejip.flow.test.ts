/**
 * Stage 5 — 내집노트 (자금 장부 · 체크리스트 · 일정 · D-7/D-1 알림)
 * 완성 조건 정의: docs/DEFINITION-OF-DONE.md — 각 테스트 이름의 [S5-xx] 가 조건 ID.
 * 라우트 핸들러를 실제로 호출한다. 사용자 데이터는 세션 클라이언트(RLS 흉내)로, 알림은 service role 로 흐른다.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { h, type TestUser } from '../support/harness';
import * as home from '@/app/api/naejip/home/route';
import * as ledger from '@/app/api/naejip/ledger/route';
import * as ledgerItem from '@/app/api/naejip/ledger/[id]/route';
import * as checklist from '@/app/api/naejip/checklist/route';
import * as checklistItem from '@/app/api/naejip/checklist/[id]/route';
import * as events from '@/app/api/naejip/events/route';
import * as eventItem from '@/app/api/naejip/events/[id]/route';
import * as settings from '@/app/api/naejip/settings/route';
import * as tgConnect from '@/app/api/naejip/telegram/connect/route';
import * as tgWebhook from '@/app/api/naejip/telegram/webhook/route';
import * as notifyTest from '@/app/api/naejip/notify/test/route';
import * as cron from '@/app/api/naejip/cron/reminders/route';
import { templateRows } from '@/lib/naejip/checklist-template';

type AnyHandler = (req: Request, ctx: never) => Promise<Response>;

async function call(handler: AnyHandler, method: string, path: string, body?: unknown, params?: Record<string, string>, headers?: Record<string, string>) {
  const req = h.req(method, path, body);
  for (const [k, v] of Object.entries(headers ?? {})) req.headers.set(k, v);
  const res = await handler(req, { params: Promise.resolve(params ?? {}) } as never);
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const OWNER = 'owner@naejip.test';
const FRIEND = 'friend@naejip.test';
const BOT_TOKEN = 'naejip-bot-token';
const WEBHOOK_SECRET = 'naejip-webhook-secret';
const CRON_SECRET = 'naejip-cron-secret';
const ENV = {
  NAEJIP_ALLOWED_EMAILS: `${OWNER}, ${FRIEND}`,
  NAEJIP_TELEGRAM_BOT_TOKEN: BOT_TOKEN,
  NAEJIP_TELEGRAM_BOT_USERNAME: 'naejip_test_bot',
  NAEJIP_TELEGRAM_WEBHOOK_SECRET: WEBHOOK_SECRET,
  NAEJIP_CRON_SECRET: CRON_SECRET,
  TELEGRAM_BOT_TOKEN: 'lotto-bot-token', // 로또 봇 — 내집노트가 쓰면 안 된다
};

beforeEach(() => { Object.assign(process.env, ENV); });
afterEach(() => {
  for (const k of Object.keys(ENV)) delete process.env[k];
  vi.useRealTimers();
});

async function createHome(user: TestUser, name = '우리 집') {
  h.loginAs(user);
  const r = await call(home.POST as AnyHandler, 'POST', '/api/naejip/home', { name });
  expect(r.status).toBe(201);
  return r.body.home as { id: string };
}
async function addLedger(user: TestUser, homeId: string, item: Record<string, unknown>) {
  h.loginAs(user);
  return call(ledger.POST as AnyHandler, 'POST', '/api/naejip/ledger', { homeId, ...item });
}
async function runCron(auth = `Bearer ${CRON_SECRET}`) {
  return call(cron.POST as AnyHandler, 'POST', '/api/naejip/cron/reminders', undefined, undefined, { authorization: auth });
}
function webhook(text: string, chatId = 777, secret = WEBHOOK_SECRET) {
  return call(tgWebhook.POST as AnyHandler, 'POST', '/api/naejip/telegram/webhook',
    { update_id: 1, message: { message_id: 1, chat: { id: chatId, type: 'private' }, from: { id: chatId }, text, date: 0 } },
    undefined, { 'x-telegram-bot-api-secret-token': secret });
}
const at = (iso: string) => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(iso)); };

// ─────────────────────────────────────────────────────────────
describe('Stage 5 · 내집노트', () => {
  it('[S5-01] 로그인 안 하면 401 · 초대 목록 밖 403 · 목록이 비면 아무도 못 씀', async () => {
    h.logout();
    expect((await call(home.GET as AnyHandler, 'GET', '/api/naejip/home')).status).toBe(401);

    h.loginAs(h.newUser('stranger@naejip.test'));
    expect((await call(home.GET as AnyHandler, 'GET', '/api/naejip/home')).status).toBe(403);
    expect((await call(ledger.POST as AnyHandler, 'POST', '/api/naejip/ledger', {})).status).toBe(403);

    const owner = h.newUser(OWNER);
    h.loginAs(owner);
    const r = await call(home.GET as AnyHandler, 'GET', '/api/naejip/home');
    expect(r).toEqual({ status: 200, body: { home: null } });
    expect(h.db.rows('naejip_members')).toHaveLength(1); // 첫 방문에 members 행

    process.env.NAEJIP_ALLOWED_EMAILS = '';
    expect((await call(home.GET as AnyHandler, 'GET', '/api/naejip/home')).status).toBe(403);
  });

  it('[S5-02] 집 만들기 → 체크리스트 8단계 템플릿 · 두 번째 집은 409', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);
    const rows = h.db.rows('naejip_checklist_items');
    expect(rows).toHaveLength(templateRows().length);
    expect(new Set(rows.map((r) => r.stage)).size).toBe(8);
    expect(rows.every((r) => r.user_id === owner.id && r.home_id === hm.id)).toBe(true);

    const again = await call(home.POST as AnyHandler, 'POST', '/api/naejip/home', { name: '두 번째' });
    expect(again.status).toBe(409);
    expect((await call(home.POST as AnyHandler, 'POST', '/api/naejip/home', { name: '' })).status).toBe(400);

    const patched = await call(home.PATCH as AnyHandler, 'PATCH', '/api/naejip/home',
      { id: hm.id, scenario_on: true, scenario_label: '대안 시나리오', purchase_price: '500,000,000' });
    expect(patched.status).toBe(200);
    expect(patched.body.home).toMatchObject({ scenario_on: true, scenario_label: '대안 시나리오', purchase_price: 500_000_000 });
  });

  it('[S5-03] 장부 항목 추가 · 여러 건 가져오기 · 수정 · 삭제 · 잘못된 값 400', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);

    let r = await addLedger(owner, hm.id, {
      stage: 'contract_to_balance', direction: 'out', group_label: '잔금일', label: '잔금', amount: '480,000,000',
      status: 'fixed', source_label: '본계약서', due_date: '2030-03-20', user_id: 'someone-else',
    });
    expect(r.status).toBe(201);
    const item = r.body.items[0];
    expect(item).toMatchObject({ label: '잔금', amount: 480_000_000, due_date: '2030-03-20', settled: false });
    expect(h.db.find('naejip_ledger_items', item.id)?.user_id).toBe(owner.id); // 소유 필드는 서버가 채운다

    r = await addLedger(owner, hm.id, { items: [
      { stage: 'contract_to_balance', direction: 'in', label: '대출', amount: 400_000_000, alt_amount: 350_000_000, status: 'calculated' },
      { stage: 'contract_to_balance', direction: 'out', label: '관리비 정산', status: 'to_confirm' },
    ] });
    expect(r.status).toBe(201);
    expect(r.body.items).toHaveLength(2);

    // 하나라도 틀리면 전부 거절 (몇 번째인지 알려 준다)
    r = await addLedger(owner, hm.id, { items: [
      { stage: 'contract_to_balance', direction: 'in', label: '정상' },
      { stage: 'contract_to_balance', direction: 'sideways', label: '이상' },
    ] });
    expect(r.status).toBe(400);
    expect(r.body.error).toContain('2번째');
    expect(h.db.rows('naejip_ledger_items')).toHaveLength(3);

    expect((await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '음수', amount: -1 })).status).toBe(400);
    expect((await addLedger(owner, 'not-a-uuid', { stage: 'contract_to_balance', direction: 'out', label: 'x' })).status).toBe(400);

    r = await call(ledgerItem.PATCH as AnyHandler, 'PATCH', `/api/naejip/ledger/${item.id}`, { settled: true, amount: '' }, { id: item.id });
    expect(r.status).toBe(200);
    expect(r.body.item).toMatchObject({ settled: true, amount: null });

    r = await call(ledgerItem.DELETE as AnyHandler, 'DELETE', `/api/naejip/ledger/${item.id}`, undefined, { id: item.id });
    expect(r.status).toBe(200);
    expect(h.db.find('naejip_ledger_items', item.id)).toBeUndefined();

    // 체크리스트 완료 표시 · 일정 추가/삭제
    const ck = h.db.rows('naejip_checklist_items')[0];
    r = await call(checklistItem.PATCH as AnyHandler, 'PATCH', `/api/naejip/checklist/${ck.id}`, { done: true }, { id: String(ck.id) });
    expect(r.status).toBe(200);
    expect(r.body.item.done_at).toBeTruthy();
    r = await call(checklist.POST as AnyHandler, 'POST', '/api/naejip/checklist', { homeId: hm.id, stage: 'balance', label: '열쇠 받기', due_date: '2030-03-20' });
    expect(r.status).toBe(201);
    r = await call(events.POST as AnyHandler, 'POST', '/api/naejip/events', { homeId: hm.id, title: '이사', event_date: '2030-03-20' });
    expect(r.status).toBe(201);
    const ev = r.body.items[0];
    r = await call(eventItem.PATCH as AnyHandler, 'PATCH', `/api/naejip/events/${ev.id}`, { title: '이사 (오전)' }, { id: ev.id });
    expect(r.body.item.title).toBe('이사 (오전)');
    expect((await call(eventItem.DELETE as AnyHandler, 'DELETE', `/api/naejip/events/${ev.id}`, undefined, { id: ev.id })).status).toBe(200);
  });

  it('[S5-04] 다른 회원은 내 데이터를 보거나 고치거나 지울 수 없다', async () => {
    const owner = h.newUser(OWNER);
    const friend = h.newUser(FRIEND);
    const hm = await createHome(owner);
    const { body } = await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '잔금', amount: 1 });
    const mine = body.items[0];

    h.loginAs(friend);
    expect((await call(home.GET as AnyHandler, 'GET', '/api/naejip/home')).body.home).toBeNull();
    let r = await call(ledgerItem.PATCH as AnyHandler, 'PATCH', `/api/naejip/ledger/${mine.id}`, { amount: 999 }, { id: mine.id });
    expect(r.status).toBe(404);
    r = await call(ledgerItem.DELETE as AnyHandler, 'DELETE', `/api/naejip/ledger/${mine.id}`, undefined, { id: mine.id });
    expect(r.status).toBe(404);
    expect(h.db.find('naejip_ledger_items', mine.id)?.amount).toBe(1);

    // 남의 집 id 로 항목을 달 수 없다
    r = await addLedger(friend, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '침입' });
    expect(r.status).toBe(404);
    r = await call(home.PATCH as AnyHandler, 'PATCH', '/api/naejip/home', { id: hm.id, name: '내 것' });
    expect(r.status).toBe(404);

    // 세션 클라이언트로 직접 조회해도 0건 (RLS)
    for (const t of ['naejip_homes', 'naejip_ledger_items', 'naejip_checklist_items', 'naejip_events']) {
      const { data } = await h.db.sessionClient(friend.id).from(t).select('*');
      expect(data).toEqual([]);
    }
    const { data: none } = await h.db.sessionClient(null).from('naejip_ledger_items').select('*');
    expect(none).toEqual([]);
  });

  it('[S5-07] 알림 cron — 비밀값 · 이메일+텔레그램 · 한 번만 · 실패 시 재시도 · 금액 비노출', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);
    h.db.rows('naejip_members')[0].telegram_chat_id = '777';

    delete process.env.NAEJIP_CRON_SECRET;
    expect((await runCron()).status).toBe(503);
    process.env.NAEJIP_CRON_SECRET = CRON_SECRET;
    expect((await runCron('Bearer wrong')).status).toBe(401);
    expect((await runCron('')).status).toBe(401);

    at('2029-12-31T23:30:00Z'); // KST 2030-01-01 08:30
    h.loginAs(owner);
    await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '중도금', amount: 30_000_000, due_date: '2030-01-08' }); // D-7
    await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '이미 낸 돈', amount: 1, due_date: '2030-01-04', settled: true });
    await call(checklist.POST as AnyHandler, 'POST', '/api/naejip/checklist', { homeId: hm.id, stage: 'interim', label: '이체 한도 확인', due_date: '2030-01-02' }); // D-1
    await call(events.POST as AnyHandler, 'POST', '/api/naejip/events', { homeId: hm.id, title: '먼 일정', event_date: '2030-01-20' });

    let r = await runCron();
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ today: '2030-01-01', due: 2, sent: { email: 2, telegram: 2 }, failed: 0 });
    expect(h.emails).toHaveLength(1); // 회원·채널마다 한 통
    expect(h.emails[0].to).toEqual([OWNER]);
    expect(h.emails[0].subject).toContain('2건');
    expect(h.telegram).toHaveLength(1);
    expect(h.telegram[0]).toMatchObject({ botToken: BOT_TOKEN, chatId: '777' }); // 로또 봇이 아니라 내집노트 봇
    expect(h.telegram[0].parseMode).toBeUndefined();
    expect(h.telegram[0].text).toContain('D-1');
    expect(h.telegram[0].text).toContain('D-7');
    for (const body of [h.emails[0].html, h.telegram[0].text]) {
      expect(body).not.toMatch(/30,000,000|3000만|30000000/);
      expect(body).toContain('중도금');
    }

    // 같은 날 다시 불러도 다시 보내지 않는다
    r = await runCron();
    expect(r.body).toMatchObject({ sent: { email: 0, telegram: 0 }, alreadySent: 4 });
    expect(h.emails).toHaveLength(1);

    // 하루 뒤 중도금은 D-6 → 이미 d7 보냄. 체크리스트는 D-day 지만 d1 이미 보냄 → 0건
    at('2030-01-01T23:30:00Z');
    expect((await runCron()).body.sent).toEqual({ email: 0, telegram: 0 });

    // 1/7 → 중도금 D-1. 텔레그램 실패 → 기록 삭제 → 다음 실행에서 텔레그램만 재발송
    at('2030-01-06T23:30:00Z');
    h.failTelegram = true;
    r = await runCron();
    expect(r.body).toMatchObject({ sent: { email: 1, telegram: 0 }, failed: 1 });
    h.failTelegram = false;
    r = await runCron();
    expect(r.body).toMatchObject({ sent: { email: 0, telegram: 1 }, failed: 0 });

    // 날짜를 바꾸면 새 날짜로 다시 알린다
    const mid = h.db.rows('naejip_ledger_items').find((x) => x.label === '중도금')!;
    await call(ledgerItem.PATCH as AnyHandler, 'PATCH', `/api/naejip/ledger/${mid.id}`, { due_date: '2030-01-09' }, { id: String(mid.id) });
    r = await runCron();
    expect(r.body.sent).toEqual({ email: 1, telegram: 1 }); // D-2 → d7 새로

    // 끈 채널 · 초대에서 빠진 계정에는 보내지 않는다
    await call(settings.PATCH as AnyHandler, 'PATCH', '/api/naejip/settings', { notify_email: false });
    await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '새 일정', due_date: '2030-01-08' });
    r = await runCron();
    expect(r.body.sent).toEqual({ email: 0, telegram: 1 });
    process.env.NAEJIP_ALLOWED_EMAILS = FRIEND;
    h.db.seed('naejip_events', { user_id: owner.id, home_id: hm.id, title: '빠진 계정 일정', event_date: '2030-01-08' });
    r = await runCron();
    expect(r.body.sent).toEqual({ email: 0, telegram: 0 });
  });

  it('[S5-08] 텔레그램 연결 — 연결 코드 → /start → chat_id 저장 · 만료·비밀값 검사 · 해제', async () => {
    const owner = h.newUser(OWNER);
    h.loginAs(owner);

    let r = await call(tgConnect.POST as AnyHandler, 'POST', '/api/naejip/telegram/connect');
    expect(r.status).toBe(200);
    expect(r.body.deepLink).toMatch(/^https:\/\/t\.me\/naejip_test_bot\?start=[0-9a-f]{32}$/);
    const token = r.body.deepLink.split('start=')[1];

    delete process.env.NAEJIP_TELEGRAM_WEBHOOK_SECRET;
    expect((await webhook(`/start ${token}`)).status).toBe(503);
    process.env.NAEJIP_TELEGRAM_WEBHOOK_SECRET = WEBHOOK_SECRET;
    expect((await webhook(`/start ${token}`, 777, 'wrong')).status).toBe(401);
    expect(h.db.rows('naejip_members')[0].telegram_chat_id).toBeNull();

    r = await webhook(`/start ${token}`);
    expect(r.status).toBe(200);
    const m = h.db.rows('naejip_members')[0];
    expect(m).toMatchObject({ telegram_chat_id: '777', telegram_connect_token: null });
    expect(h.telegram.at(-1)).toMatchObject({ botToken: BOT_TOKEN, chatId: '777' });
    expect(h.telegram.at(-1)!.text).toContain('연결했습니다');

    // 같은 코드 재사용 · 만료 코드는 연결 안 됨
    await webhook(`/start ${token}`, 888);
    expect(h.db.rows('naejip_members')[0].telegram_chat_id).toBe('777');
    r = await call(tgConnect.POST as AnyHandler, 'POST', '/api/naejip/telegram/connect');
    const token2 = r.body.deepLink.split('start=')[1];
    h.db.rows('naejip_members')[0].telegram_token_expires_at = new Date(Date.now() - 1000).toISOString();
    await webhook(`/start ${token2}`, 999);
    expect(h.db.rows('naejip_members')[0].telegram_chat_id).toBe('777');
    expect(h.telegram.at(-1)!.text).toContain('15분');

    // 테스트 알림 → 이메일 + 텔레그램
    r = await call(notifyTest.POST as AnyHandler, 'POST', '/api/naejip/notify/test');
    expect(r.body).toEqual({ email: 'sent', telegram: 'sent' });

    // 해제
    r = await call(tgConnect.DELETE as AnyHandler, 'DELETE', '/api/naejip/telegram/connect');
    expect(r.status).toBe(200);
    expect(h.db.rows('naejip_members')[0].telegram_chat_id).toBeNull();
    r = await call(notifyTest.POST as AnyHandler, 'POST', '/api/naejip/notify/test');
    expect(r.body).toEqual({ email: 'sent', telegram: 'not_connected' });

    // 봇 설정이 없으면 연결 버튼이 닫힌다
    delete process.env.NAEJIP_TELEGRAM_BOT_USERNAME;
    expect((await call(tgConnect.POST as AnyHandler, 'POST', '/api/naejip/telegram/connect')).status).toBe(503);
  });

  // ── 2026-12-02 Codex 리뷰 반영 ────────────────────────────────
  it('[S5-02] 「집 만들기」를 동시에 두 번 → 한 채만 생기고 하나는 409', async () => {
    const owner = h.newUser(OWNER);
    h.loginAs(owner);
    const [a, b] = await Promise.all([
      call(home.POST as AnyHandler, 'POST', '/api/naejip/home', { name: '첫 번째' }),
      call(home.POST as AnyHandler, 'POST', '/api/naejip/home', { name: '두 번째' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(h.db.rows('naejip_homes')).toHaveLength(1);
    expect(h.db.rows('naejip_checklist_items')).toHaveLength(templateRows().length);
  });

  it('[S5-07] 끊긴 발송 예약은 다음 실행에서 다시 보내고, 진행 중인 예약은 건드리지 않는다', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);
    at('2029-12-31T23:30:00Z'); // KST 2030-01-01
    const { body } = await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '끊긴 알림', due_date: '2030-01-08' });
    const itemId = body.items[0].id;
    const log = { user_id: owner.id, source: 'ledger', source_id: itemId, due_date: '2030-01-08', kind: 'd7', channel: 'email' };

    // 11분 전에 예약만 되고 sent_at 이 비어 있음 = 지난 실행이 중간에 끊김 → 지우고 다시 보낸다
    h.db.seed('naejip_reminder_log', { ...log, claimed_at: new Date(Date.now() - 11 * 60 * 1000).toISOString(), sent_at: null });
    let r = await runCron();
    expect(r.body.sent.email).toBe(1);
    expect(h.emails).toHaveLength(1);
    const rows = h.db.rows('naejip_reminder_log');
    expect(rows).toHaveLength(1);
    expect(rows[0].sent_at).toBeTruthy();

    // 방금(2분 전) 잡힌 예약은 다른 실행이 보내는 중일 수 있다 → 건드리지 않는다
    h.db.rows('naejip_reminder_log').length = 0;
    h.db.seed('naejip_reminder_log', { ...log, claimed_at: new Date(Date.now() - 2 * 60 * 1000).toISOString(), sent_at: null });
    r = await runCron();
    expect(r.body).toMatchObject({ sent: { email: 0 }, alreadySent: 1 });
    expect(h.emails).toHaveLength(1);
  });

  it('[S5-07] 알림은 계정의 「지금」 이메일로 — 바뀌면 동기화, 예전 주소로는 보내지 않는다', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);
    at('2029-12-31T23:30:00Z');
    await addLedger(owner, hm.id, { stage: 'contract_to_balance', direction: 'out', label: '이메일 변경 확인', due_date: '2030-01-08' });

    // 계정 이메일을 바꿈(새 주소도 초대 목록에 있음) → 새 주소로 보내고 members 도 맞춘다
    const NEW = 'owner-new@naejip.test';
    process.env.NAEJIP_ALLOWED_EMAILS = `${OWNER}, ${NEW}`;
    h.db.rows('profiles').find((p) => p.id === owner.id)!.email = NEW;
    let r = await runCron();
    expect(r.body.sent.email).toBe(1);
    expect(h.emails.at(-1)!.to).toEqual([NEW]);
    expect(h.db.rows('naejip_members')[0].email).toBe(NEW);

    // 새 주소가 초대 목록에 없으면(예전 주소만 남아 있어도) 보내지 않는다
    process.env.NAEJIP_ALLOWED_EMAILS = OWNER;
    h.db.seed('naejip_events', { user_id: owner.id, home_id: hm.id, title: '예전 주소 확인', event_date: '2030-01-08' });
    const before = h.emails.length;
    r = await runCron();
    expect(r.body).toMatchObject({ sent: { email: 0 }, skippedMembers: 1 });
    expect(h.emails).toHaveLength(before);
  });

  it('[S5-07] 일정이 몰려도 텔레그램은 4,096자 안으로 나눠 모두 보낸다', async () => {
    const owner = h.newUser(OWNER);
    const hm = await createHome(owner);
    await call(settings.PATCH as AnyHandler, 'PATCH', '/api/naejip/settings', { notify_email: false });
    h.db.rows('naejip_members')[0].telegram_chat_id = '777';
    at('2029-12-31T23:30:00Z');
    for (let i = 0; i < 40; i++) {
      h.db.seed('naejip_events', { user_id: owner.id, home_id: hm.id, title: `${'아주 긴 일정 이름 '.repeat(7)}${i}`, event_date: '2030-01-05' });
    }
    const r = await runCron();
    expect(r.body).toMatchObject({ due: 40, sent: { telegram: 40 }, failed: 0 });
    expect(h.telegram.length).toBeGreaterThan(1);
    for (const m of h.telegram) expect(m.text.length).toBeLessThanOrEqual(4096);
    expect(h.db.rows('naejip_reminder_log').every((l) => l.sent_at)).toBe(true);
  });

  it('[S5-08] 같은 연결 코드가 동시에 두 번 와도 한 번만 연결된다', async () => {
    const owner = h.newUser(OWNER);
    h.loginAs(owner);
    const r = await call(tgConnect.POST as AnyHandler, 'POST', '/api/naejip/telegram/connect');
    const token = r.body.deepLink.split('start=')[1];
    await Promise.all([webhook(`/start ${token}`, 111), webhook(`/start ${token}`, 222)]);
    const ok = h.telegram.filter((m) => m.text.includes('연결했습니다'));
    expect(ok).toHaveLength(1);
    expect(h.db.rows('naejip_members')[0].telegram_chat_id).toBe(ok[0].chatId);
    expect(h.telegram.filter((m) => m.text.includes('15분'))).toHaveLength(1);
  });
});
