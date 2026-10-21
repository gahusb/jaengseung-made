/**
 * Stage 2 — 맞춤 개발·웹사이트 제작 외주 (의뢰 → 견적 → 계약 → 제작 → 납품 → 검수 → 잔금)
 * 완성 조건 정의: docs/DEFINITION-OF-DONE.md — 각 테스트 이름의 [S2-xx] 가 조건 ID.
 * 라우트 핸들러를 실제로 호출하고 DB·세션·메일만 대역으로 바꾼다 (tests/support/harness.ts).
 */
import { describe, it, expect } from 'vitest';
import { randomUUID } from 'crypto';
import { h } from '../support/harness';
import type { Row } from '../support/fake-supabase';
import * as contact from '@/app/api/contact/route';
import * as adminContacts from '@/app/api/admin/contacts/route';
import * as adminQuotes from '@/app/api/admin/quotes/route';
import * as adminQuote from '@/app/api/admin/quotes/[id]/route';
import * as adminQuoteSend from '@/app/api/admin/quotes/[id]/send/route';
import * as publicQuote from '@/app/api/quote/[token]/route';
import * as adminMilestones from '@/app/api/admin/milestones/route';
import * as adminMilestone from '@/app/api/admin/milestones/[id]/route';
import * as projects from '@/app/api/projects/route';
import * as projectLink from '@/app/api/projects/link/route';
import * as adminProject from '@/app/api/admin/quotes/[id]/project/route';
import * as quoteReview from '@/app/api/quote/[token]/review/route';

type AnyHandler = (req: Request, ctx: never) => Promise<Response>;

async function call(handler: AnyHandler, method: string, path: string, body?: unknown, params: Record<string, string> = {}) {
  const res = await handler(h.req(method, path, body), { params: Promise.resolve(params) } as never);
  return { status: res.status, body: await res.json() };
}

const ADMIN_EMAIL = 'bgg8988@gmail.com';
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

// 필수 130만 + 선택(관리자 페이지 50만 · 로고 15만)
const ITEMS = [
  { id: 'i1', category: '기획', name: '요구사항 정의', description: '', quantity: 1, unitPrice: 300_000, optional: false },
  { id: 'i2', category: '개발', name: '반응형 페이지', description: '', quantity: 5, unitPrice: 200_000, optional: false },
  { id: 'o1', category: '개발', name: '관리자 페이지', description: '', quantity: 1, unitPrice: 500_000, optional: true },
  { id: 'o2', category: '디자인', name: '로고', description: '', quantity: 1, unitPrice: 150_000, optional: true },
];
const MAINTENANCE = [
  { id: 'm1', name: '베이직', period: '월', monthlyFee: 50_000, includes: ['호스팅'], recommended: true },
];
const REQUIRED_TOTAL = 1_300_000;

function submitRequest(over: Row = {}) {
  return call(contact.POST, 'POST', '/api/contact', {
    name: '김고객', email: 'client@test.dev', phone: '010-1234-5678', service: '웹사이트 제작 — 브랜드',
    message: '병원 홈페이지 리뉴얼을 문의드립니다.', projectType: 'brand', budget: '200~300만원', timeline: '1개월',
    ...over,
  });
}
function seedRequest(over: Row = {}) {
  return h.db.seed('contact_requests', { name: '김고객', email: 'client@test.dev', service: '웹사이트 제작', message: '문의', ...over });
}
function seedQuote(over: Row = {}) {
  return h.db.seed('quotes', {
    title: '브랜드 홈페이지 제작', client_name: '김고객', client_email: 'client@test.dev',
    items: ITEMS, maintenance: MAINTENANCE, status: 'sent', valid_until: inDays(14), ...over,
  });
}
function accept(token: unknown, over: Row = {}) {
  return call(publicQuote.POST, 'POST', `/api/quote/${token}`, {
    selectedItems: ['i1', 'i2', 'o1'], selectedMaintenance: 'm1', total: 1_800_000, agreeTerms: true, ...over,
  }, { token: String(token) });
}
function reject(token: unknown) {
  return call(publicQuote.POST, 'POST', `/api/quote/${token}`, { action: 'reject' }, { token: String(token) });
}
/** 관리자 진행 처리 (착수금 확인·납품·수정 확인·검수 확인·잔금 확인) */
function adminAct(quoteId: unknown, action: string, extra: Row = {}) {
  h.loginAdmin();
  return call(adminProject.POST, 'POST', `/api/admin/quotes/${quoteId}/project`, { action, ...extra }, { id: String(quoteId) });
}
/** 고객 검수 의견 (approve | revision) */
function review(token: unknown, decision: string, comment?: string) {
  return call(quoteReview.POST, 'POST', `/api/quote/${token}/review`, { decision, comment }, { token: String(token) });
}
/** 수락·계약까지 끝난 견적 (기본: 착수금 입금 대기, 180만 = 착수금 54만 + 잔금 126만) */
function seedContracted(over: Row = {}) {
  return seedQuote({
    status: 'accepted', accepted_items: ['i1', 'i2', 'o1'], accepted_total: 1_800_000,
    deposit_amount: 540_000, balance_amount: 1_260_000, contract_agreed_at: new Date().toISOString(),
    phase: 'awaiting_deposit', ...over,
  });
}
/** 납품까지 끝난 견적 (검수 기한 7일 남음) */
function seedDelivered(over: Row = {}) {
  return seedContracted({
    phase: 'delivered', deposit_paid_at: new Date().toISOString(), delivered_at: new Date().toISOString(),
    delivery_url: 'https://preview.test/site', review_due_at: inDays(7), ...over,
  });
}

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 외주 — 전체 흐름', () => {
  it('[S2-00] 의뢰 → 검토 → 견적 작성 → 발송 → 고객 확인 → 수락 → 계정 연결 → 착수 → 진행 공유 → 완료', async () => {
    // 1) 고객 의뢰 접수 (회원)
    const client = h.newUser('client@test.dev');
    h.loginAs(client);
    let r = await submitRequest();
    expect(r.status).toBe(200);
    const req = h.db.rows('contact_requests')[0];
    expect(req).toMatchObject({ status: 'pending', user_id: client.id, project_type: 'brand', budget: '200~300만원', timeline: '1개월' });
    expect(r.body.trackUrl).toBe(`/track/${req.public_token}`);
    expect(h.emails).toEqual(expect.arrayContaining([
      expect.objectContaining({ to: [ADMIN_EMAIL], replyTo: 'client@test.dev' }),
      expect.objectContaining({ to: ['client@test.dev'], html: expect.stringContaining(`/track/${req.public_token}`) }),
    ]));

    // 2) 관리자 검토
    h.loginAdmin();
    r = await call(adminContacts.GET, 'GET', '/api/admin/contacts');
    expect(r.body.contacts).toEqual([expect.objectContaining({ id: req.id, quotes: [] })]);
    expect((await call(adminContacts.PATCH, 'PATCH', '/api/admin/contacts', { id: req.id, status: 'reviewing' })).status).toBe(200);

    // 3) 견적서 작성 (의뢰에서 생성 → 항목·유지보수·유효기간 입력)
    r = await call(adminQuotes.POST, 'POST', '/api/admin/quotes', {
      title: '브랜드 홈페이지 제작', contact_request_id: req.id, client_name: '김고객', client_email: 'client@test.dev',
    });
    expect(r.status).toBe(201);
    const quoteId = r.body.quote.id as string;
    expect(r.body.quote).toMatchObject({ status: 'draft', contact_request_id: req.id });
    r = await call(adminQuote.PUT, 'PUT', `/api/admin/quotes/${quoteId}`, { items: ITEMS, maintenance: MAINTENANCE, valid_until: inDays(14) }, { id: quoteId });
    expect(r.status).toBe(200);

    // 4) 발송 → 의뢰 '견적 발송' 동기화 + 고객 메일(견적 링크)
    h.emails = [];
    r = await call(adminQuoteSend.POST, 'POST', `/api/admin/quotes/${quoteId}/send`, undefined, { id: quoteId });
    expect(r.body).toEqual({ success: true, emailSent: true });
    const quote = h.db.find('quotes', quoteId)!;
    expect(quote.status).toBe('sent');
    expect(req.status).toBe('quoted');
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], html: expect.stringContaining(`/quote/${quote.public_token}`) })]);

    // 5) 고객 견적 확인
    r = await call(publicQuote.GET, 'GET', `/api/quote/${quote.public_token}`, undefined, { token: String(quote.public_token) });
    expect(r.status).toBe(200);
    expect(r.body.expired).toBe(false);
    expect(r.body.quote.items).toHaveLength(4);

    // 6) 수락 = 계약 조건 동의 — 선택 항목 o1 포함, 클라이언트가 보낸 금액(1원)은 무시하고 서버가 계산
    //    착수금 30%(기본) 54만 / 잔금 126만 확정 + 고객에게 착수금 입금 안내
    h.emails = [];
    r = await accept(quote.public_token, { total: 1 });
    expect(r.status).toBe(200);
    expect(quote).toMatchObject({
      status: 'accepted', accepted_items: ['i1', 'i2', 'o1'], accepted_maintenance: 'm1', accepted_total: 1_800_000,
      phase: 'awaiting_deposit', deposit_amount: 540_000, balance_amount: 1_260_000, contract_agreed_at: expect.any(String),
    });
    expect(req.status).toBe('accepted');
    expect(h.emails).toEqual(expect.arrayContaining([
      expect.objectContaining({ to: [ADMIN_EMAIL], html: expect.stringContaining('₩1,800,000') }),
      expect.objectContaining({ to: ['client@test.dev'], html: expect.stringMatching(/₩540,000 \(VAT 포함\)[\s\S]*100-116-337157/) }),
    ]));

    // 7) 고객이 견적 코드로 계정 연결
    h.loginAs(client);
    expect((await call(projectLink.POST, 'POST', '/api/projects/link', { token: quote.public_token })).body).toEqual({ success: true, quoteId });

    // 8) 착수금 입금 확인(관리자) → 제작 중 + 의뢰 '진행중' + 착수 메일, 기본 마일스톤
    h.emails = [];
    expect((await adminAct(quoteId, 'confirm_deposit')).status).toBe(200);
    expect(quote).toMatchObject({ phase: 'in_progress', deposit_paid_at: expect.any(String) });
    expect(req.status).toBe('in_progress');
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], subject: expect.stringContaining('착수금') })]);
    r = await call(adminMilestones.POST, 'POST', '/api/admin/milestones', { useDefaults: true, quoteId });
    expect(r.status).toBe(201);
    const milestones = h.db.rows('project_milestones');
    expect(milestones.map((m) => m.title)).toEqual(['의뢰 접수', '계약·착수금', '기획/와이어프레임', '디자인 시안', '개발 진행', '납품', '검수', '잔금·완료']);

    // 9) 진행 공유 — 관리자가 단계 완료 → 고객 마이페이지에 반영 (금액은 계약 금액, 단계 표시)
    const step1 = milestones.find((m) => m.step_number === 1)!;
    r = await call(adminMilestone.PATCH, 'PATCH', `/api/admin/milestones/${step1.id}`, { status: 'completed', note: '요구사항 확정' }, { id: String(step1.id) });
    expect(r.body.milestone).toMatchObject({ status: 'completed', note: '요구사항 확정' });
    expect(r.body.milestone.completed_at).toEqual(expect.any(String));
    r = await call(projects.GET, 'GET', '/api/projects');
    expect(r.body.projects).toEqual([
      expect.objectContaining({ id: quoteId, status: 'accepted', phase: 'in_progress', total: 1_800_000, milestones: expect.any(Array) }),
    ]);
    expect(r.body.projects[0].milestones[0]).toMatchObject({ step_number: 1, status: 'completed' });

    // 10) 납품 → 검수 요청 메일 (기한 = 납품 + 7일)
    h.emails = [];
    r = await adminAct(quoteId, 'deliver', { deliveryUrl: 'https://preview.test/site', deliveryNote: '관리자 계정은 메일로 보냈습니다' });
    expect(r.status).toBe(200);
    expect(quote).toMatchObject({ phase: 'delivered', delivery_url: 'https://preview.test/site' });
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], html: expect.stringContaining(`/quote/${quote.public_token}`) })]);
    r = await call(publicQuote.GET, 'GET', '/x', undefined, { token: String(quote.public_token) });
    expect(r.body.quote).toMatchObject({ phase: 'delivered', delivery_url: 'https://preview.test/site', free_revisions: 2, revisions_used: 0 });

    // 11) 고객 검수 완료 → 관리자 확인 전까지는 잔금 단계로 가지 않는다
    h.emails = [];
    expect((await review(quote.public_token, 'approve')).status).toBe(200);
    expect(quote).toMatchObject({ phase: 'review_submitted', review_request: 'approve' });
    expect(h.emails).toEqual([expect.objectContaining({ to: [ADMIN_EMAIL] })]);

    // 12) 관리자 검수 확인 → 잔금 안내 메일
    h.emails = [];
    expect((await adminAct(quoteId, 'confirm_review')).status).toBe(200);
    expect(quote.phase).toBe('awaiting_balance');
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], html: expect.stringContaining('₩1,260,000 (VAT 포함)') })]);

    // 13) 잔금 입금 확인 → 완료 + 의뢰 완료 + 완료 메일
    h.emails = [];
    expect((await adminAct(quoteId, 'confirm_balance')).status).toBe(200);
    expect(quote).toMatchObject({ phase: 'completed', balance_paid_at: expect.any(String) });
    expect(req.status).toBe('completed');
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], subject: expect.stringContaining('완료') })]);

    await h.flushAfter();
    expect(h.db.rows('site_events').map((e) => e.type)).toEqual(['contact_submit']);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 의뢰 접수', () => {
  it('[S2-01] 비회원 의뢰도 접수되고 추적 링크를 받는다', async () => {
    h.logout();
    const r = await submitRequest();
    expect(r.status).toBe(200);
    expect(h.db.rows('contact_requests')[0]).toMatchObject({ user_id: null, status: 'pending' });
    expect(r.body.trackUrl).toMatch(/^\/track\/[0-9a-f-]{36}$/);
  });

  it('[S2-02] 이름·이메일·내용 누락, 잘못된 이메일은 400 — 저장·메일 없음', async () => {
    expect((await submitRequest({ name: '' })).status).toBe(400);
    expect((await submitRequest({ email: '' })).status).toBe(400);
    expect((await submitRequest({ message: '   ' })).status).toBe(400);
    expect((await submitRequest({ email: 'not-an-email' })).status).toBe(400);
    expect(h.db.rows('contact_requests')).toHaveLength(0);
    expect(h.emails).toHaveLength(0);
  });

  it('[S2-02] 관리자 메일 본문은 HTML 이스케이프, 내용은 3000자로 제한', async () => {
    await submitRequest({ name: '<b>악성</b>', message: '<script>x</script>' + '가'.repeat(4000) });
    const adminMail = h.emails.find((m) => m.to.includes(ADMIN_EMAIL))!;
    expect(adminMail.html).not.toContain('<script>');
    expect(adminMail.html).toContain('&lt;script&gt;');
    expect((h.db.rows('contact_requests')[0].message as string).length).toBe(3000);
  });

  it('[S2-02] 같은 IP 에서 1분에 5회 넘게 의뢰하면 429', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await submitRequest()).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('[S2-03] 관리자 알림 메일이 실패해도 접수된 의뢰는 성공으로 응답한다 (재전송 중복 방지)', async () => {
    h.failEmails = true;
    const r = await submitRequest();
    expect(r.status).toBe(200);
    expect(r.body.trackUrl).toEqual(expect.stringMatching(/^\/track\//));
    expect(h.db.rows('contact_requests')).toHaveLength(1);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 관리자 검토·견적서 작성', () => {
  it('[S2-04] 관리자 인증 없으면 의뢰·견적·마일스톤 관리 API 전부 401', async () => {
    const q = seedQuote();
    const p = { id: String(q.id) };
    const results = [
      await call(adminContacts.GET, 'GET', '/api/admin/contacts'),
      await call(adminContacts.PATCH, 'PATCH', '/api/admin/contacts', { id: 'x', status: 'reviewing' }),
      await call(adminQuotes.GET, 'GET', '/api/admin/quotes'),
      await call(adminQuotes.POST, 'POST', '/api/admin/quotes', { title: 'x' }),
      await call(adminQuote.GET, 'GET', `/api/admin/quotes/${q.id}`, undefined, p),
      await call(adminQuote.PUT, 'PUT', `/api/admin/quotes/${q.id}`, { status: 'accepted' }, p),
      await call(adminQuote.DELETE, 'DELETE', `/api/admin/quotes/${q.id}`, undefined, p),
      await call(adminQuoteSend.POST, 'POST', `/api/admin/quotes/${q.id}/send`, undefined, p),
      await call(adminMilestones.GET, 'GET', `/api/admin/milestones?quoteId=${q.id}`),
      await call(adminMilestones.POST, 'POST', '/api/admin/milestones', { useDefaults: true, quoteId: q.id }),
      await call(adminMilestone.PATCH, 'PATCH', '/api/admin/milestones/m', { status: 'completed' }, { id: 'm' }),
    ];
    expect(results.every((r) => r.status === 401)).toBe(true);
    expect(h.db.find('quotes', q.id)?.status).toBe('sent');
  });

  it('[S2-04] 정의되지 않은 의뢰 상태로는 바꿀 수 없다', async () => {
    const req = seedRequest();
    h.loginAdmin();
    expect((await call(adminContacts.PATCH, 'PATCH', '/api/admin/contacts', { id: req.id, status: 'paid' })).status).toBe(400);
    expect(req.status).toBe('pending');
  });

  it('[S2-05] 견적 수정은 화이트리스트 필드만 — 공개 토큰·의뢰 연결·수락 금액·고객 계정은 변조 불가', async () => {
    const q = seedQuote({ status: 'draft' });
    const before = { ...q };
    h.loginAdmin();
    await call(adminQuote.PUT, 'PUT', `/api/admin/quotes/${q.id}`, {
      title: '수정된 제목', public_token: 'hijack', contact_request_id: randomUUID(), accepted_total: 1, user_id: randomUUID(),
    }, { id: String(q.id) });
    expect(q).toMatchObject({
      title: '수정된 제목', public_token: before.public_token, contact_request_id: before.contact_request_id,
      accepted_total: before.accepted_total, user_id: before.user_id,
    });
  });

  it('[S2-06] 고객 이메일 없는 견적은 발송 불가, 발송된 견적은 재발송하지 않는다', async () => {
    h.loginAdmin();
    const noEmail = seedQuote({ status: 'draft', client_email: '' });
    expect((await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: String(noEmail.id) })).status).toBe(400);
    expect(noEmail.status).toBe('draft');

    const sent = seedQuote({ status: 'sent' });
    const r = await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: String(sent.id) });
    expect(r.body).toMatchObject({ alreadySent: true, emailSent: false });
    expect(h.emails).toHaveLength(0);

    expect((await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: randomUUID() })).status).toBe(404);
  });

  it('[S2-06] 견적 메일이 실패해도 발송 상태는 반영되고, 관리자에게 실패를 알린다', async () => {
    h.loginAdmin();
    const req = seedRequest({ status: 'reviewing' });
    const q = seedQuote({ status: 'draft', contact_request_id: req.id });
    h.failEmails = true;
    const r = await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: String(q.id) });
    expect(r.body).toEqual({ success: true, emailSent: false });
    expect(q.status).toBe('sent');
    expect(req.status).toBe('quoted');
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 고객 견적 확인·수락', () => {
  it('[S2-07] 공개 견적 조회 — 없는 토큰 404, 만료 표시, 고객 연락처는 응답에 없음', async () => {
    const q = seedQuote({ valid_until: inDays(-1), client_phone: '010-0000-0000' });
    expect((await call(publicQuote.GET, 'GET', '/x', undefined, { token: 'nope' })).status).toBe(404);
    const r = await call(publicQuote.GET, 'GET', '/x', undefined, { token: String(q.public_token) });
    expect(r.body.expired).toBe(true);
    expect(r.body.quote).not.toHaveProperty('client_email');
    expect(r.body.quote).not.toHaveProperty('client_phone');
    expect(r.body.quote).not.toHaveProperty('public_token');
  });

  it('[S2-08] 수락 금액·항목은 서버가 견적서로 계산 — 필수 항목은 빠질 수 없고, 없는 항목·플랜은 무시', async () => {
    const q = seedQuote();
    const r = await accept(q.public_token, { selectedItems: ['o2', 'ghost'], selectedMaintenance: 'ghost-plan', total: 99 });
    expect(r.status).toBe(200);
    expect(q).toMatchObject({
      status: 'accepted', accepted_items: ['i1', 'i2', 'o2'], accepted_maintenance: null, accepted_total: REQUIRED_TOTAL + 150_000,
    });
  });

  it('[S2-08] 선택 항목을 고르지 않으면 필수 항목 합계로 수락된다', async () => {
    const q = seedQuote();
    await accept(q.public_token, { selectedItems: [], selectedMaintenance: null });
    expect(q).toMatchObject({ accepted_items: ['i1', 'i2'], accepted_total: REQUIRED_TOTAL });
  });

  it('[S2-09] 발송 전(초안) 견적은 수락·거절할 수 없다 (관리자 미리보기 보호)', async () => {
    const req = seedRequest({ status: 'reviewing' });
    const q = seedQuote({ status: 'draft', contact_request_id: req.id });
    expect((await accept(q.public_token)).status).toBe(400);
    expect((await reject(q.public_token)).status).toBe(400);
    expect(q.status).toBe('draft');
    expect(req.status).toBe('reviewing');
    expect(h.emails).toHaveLength(0);
  });

  it('[S2-09] 유효기간이 지난 견적은 수락할 수 없다 (410)', async () => {
    const req = seedRequest({ status: 'quoted' });
    const q = seedQuote({ valid_until: inDays(-1), contact_request_id: req.id });
    expect((await accept(q.public_token)).status).toBe(410);
    expect(q.status).toBe('sent');
    expect(req.status).toBe('quoted');
  });

  it('[S2-09] 이미 처리된 견적 409, 없는 토큰 404, 깨진 요청 400', async () => {
    const q = seedQuote();
    expect((await accept(q.public_token)).status).toBe(200);
    expect((await accept(q.public_token)).status).toBe(409);
    expect((await reject(q.public_token)).status).toBe(409);
    expect((await accept('nope')).status).toBe(404);
    const fresh = seedQuote();
    expect((await call(publicQuote.POST, 'POST', '/x', '{broken', { token: String(fresh.public_token) })).status).toBe(400);
    expect(fresh.status).toBe('sent');
  });

  it('[S2-10] 거절 → 의뢰 보류 + 관리자 알림 → 재견적 발송 → 수락', async () => {
    const req = seedRequest({ status: 'quoted' });
    const first = seedQuote({ contact_request_id: req.id });
    expect((await reject(first.public_token)).status).toBe(200);
    expect(first.status).toBe('rejected');
    expect(first.accepted_total).toBeNull();
    expect(req.status).toBe('on_hold');
    expect(h.emails).toEqual([expect.objectContaining({ to: [ADMIN_EMAIL], subject: expect.stringContaining('거절') })]);

    h.loginAdmin();
    const second = seedQuote({ status: 'draft', contact_request_id: req.id, items: ITEMS.filter((i) => !i.optional) });
    await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: String(second.id) });
    expect(req.status).toBe('quoted');
    expect((await accept(second.public_token, { selectedItems: ['i1', 'i2'] })).status).toBe(200);
    expect(req.status).toBe('accepted');
    expect(second.accepted_total).toBe(REQUIRED_TOTAL);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 계약·착수·진행 공유', () => {
  it('[S2-11] 계약 조건에 동의하지 않으면 수락되지 않는다 (거절은 동의 불필요)', async () => {
    const req = seedRequest({ status: 'quoted' });
    const q = seedQuote({ contact_request_id: req.id });
    expect((await accept(q.public_token, { agreeTerms: false })).status).toBe(400);
    expect((await accept(q.public_token, { agreeTerms: 'yes' })).status).toBe(400);
    expect(q).toMatchObject({ status: 'sent', phase: null, deposit_amount: null });
    expect(req.status).toBe('quoted');
    expect(h.emails).toHaveLength(0);
    expect((await reject(q.public_token)).status).toBe(200);
  });

  it('[S2-11] 착수금 비율은 견적서마다 — 관리자가 발송 전에 정한 비율로 착수금·잔금 확정', async () => {
    h.loginAdmin();
    const q = seedQuote({ status: 'draft' });
    const put = (body: Row) => call(adminQuote.PUT, 'PUT', '/x', body, { id: String(q.id) });
    expect((await put({ deposit_rate: 50, free_revisions: 3, review_days: 10 })).status).toBe(200);
    await call(adminQuoteSend.POST, 'POST', '/x', undefined, { id: String(q.id) });
    await accept(q.public_token, { selectedItems: [] }); // 필수만 130만
    expect(q).toMatchObject({ accepted_total: 1_300_000, deposit_amount: 650_000, balance_amount: 650_000 });

    // 원 단위 반올림 — 착수금만 반올림하고 잔금은 나머지 (각각 반올림하면 합계가 1원 어긋남)
    const odd = seedQuote({ deposit_rate: 50, items: [{ id: 'x', quantity: 1, unitPrice: 1_000_005, optional: false }] });
    await accept(odd.public_token);
    expect(odd).toMatchObject({ deposit_amount: 500_003, balance_amount: 500_002 });
  });

  it('[S2-11] 계약 조건 입력 검증 — 비율 0~100 정수, 무상 수정 0회 이상, 검수 기한 1일 이상', async () => {
    h.loginAdmin();
    const q = seedQuote({ status: 'draft' });
    const put = (body: Row) => call(adminQuote.PUT, 'PUT', '/x', body, { id: String(q.id) });
    for (const bad of [{ deposit_rate: 101 }, { deposit_rate: -1 }, { deposit_rate: 30.5 }, { deposit_rate: '30' },
      { free_revisions: -1 }, { review_days: 0 }]) {
      expect((await put(bad)).status).toBe(400);
    }
    expect(q).toMatchObject({ deposit_rate: 30, free_revisions: 2, review_days: 7 });
    expect((await put({ deposit_rate: 0 })).status).toBe(200);
    expect((await put({ deposit_rate: 100 })).status).toBe(200);
  });

  it('[S2-11] 착수금 확인 전에는 납품·검수 확인·잔금 확인을 할 수 없다', async () => {
    const req = seedRequest({ status: 'accepted' });
    const q = seedContracted({ contact_request_id: req.id });
    for (const action of ['deliver', 'confirm_revision', 'confirm_review', 'confirm_balance']) {
      expect((await adminAct(q.id, action, { deliveryUrl: 'https://x.test' })).status).toBe(409);
    }
    expect(q.phase).toBe('awaiting_deposit');
    expect((await adminAct(q.id, 'confirm_deposit')).status).toBe(200);
    expect(q.phase).toBe('in_progress');
    expect(req.status).toBe('in_progress');
    expect((await adminAct(q.id, 'confirm_deposit')).status).toBe(409); // 중복 확인 불가
  });

  it('[S2-11] 수락 전 견적·이전 방식 견적(단계 없음)은 진행 처리 불가, 처리 API 는 관리자 전용', async () => {
    const sent = seedQuote();
    const legacy = seedQuote({ status: 'accepted', accepted_total: 1_000_000 });
    expect((await adminAct(sent.id, 'confirm_deposit')).status).toBe(409);
    expect((await adminAct(legacy.id, 'confirm_deposit')).status).toBe(409);
    expect((await adminAct(randomUUID(), 'confirm_deposit')).status).toBe(404);
    expect((await adminAct(sent.id, 'teleport')).status).toBe(400);
    h.logoutAdmin();
    const q = seedContracted();
    expect((await call(adminProject.POST, 'POST', '/x', { action: 'confirm_deposit' }, { id: String(q.id) })).status).toBe(401);
    expect(q.phase).toBe('awaiting_deposit');
  });

  it('[S2-12] 견적 코드 계정 연결 — 로그인 필요, 초안·남의 견적 불가, 재연결은 멱등', async () => {
    const me = h.newUser();
    const other = h.newUser();
    const draft = seedQuote({ status: 'draft' });
    const mine = seedQuote();
    const taken = seedQuote({ user_id: other.id });
    const link = (token: unknown) => call(projectLink.POST, 'POST', '/api/projects/link', { token });

    h.logout();
    expect((await link(mine.public_token)).status).toBe(401);
    h.loginAs(me);
    expect((await link('')).status).toBe(400);
    expect((await link('nope')).status).toBe(404);
    expect((await link(draft.public_token)).status).toBe(400);
    expect((await link(taken.public_token)).status).toBe(400);
    expect(taken.user_id).toBe(other.id);
    expect((await link(mine.public_token)).body).toEqual({ success: true, quoteId: mine.id });
    expect((await link(mine.public_token)).body).toMatchObject({ alreadyLinked: true });
  });

  it('[S2-13] 진행 현황은 본인 프로젝트만 보이고, 금액은 실제 계약 금액이다', async () => {
    const me = h.newUser();
    const stranger = h.newUser();
    const accepted = seedQuote({ user_id: me.id, status: 'accepted', accepted_items: ['i1', 'i2'], accepted_total: REQUIRED_TOTAL });
    seedQuote({ user_id: me.id, status: 'draft' });
    const pending = seedQuote({ user_id: me.id, status: 'sent' });

    h.loginAs(me);
    const mine = (await call(projects.GET, 'GET', '/api/projects')).body.projects as Row[];
    expect(mine.map((p) => [p.id, p.total]).sort()).toEqual([
      [accepted.id, REQUIRED_TOTAL],
      [pending.id, REQUIRED_TOTAL], // 수락 전: 선택 항목 제외 기본 금액
    ].sort());

    h.loginAs(stranger);
    expect((await call(projects.GET, 'GET', '/api/projects')).body.projects).toEqual([]);
    h.logout();
    expect((await call(projects.GET, 'GET', '/api/projects')).status).toBe(401);
  });

  it('[S2-13] 마일스톤 — 기본 단계 재초기화는 중복 없이, 완료 해제 시 완료 시각도 지운다', async () => {
    h.loginAdmin();
    const q = seedQuote({ status: 'accepted' });
    await call(adminMilestones.POST, 'POST', '/api/admin/milestones', { useDefaults: true, quoteId: q.id });
    await call(adminMilestones.POST, 'POST', '/api/admin/milestones', { useDefaults: true, quoteId: q.id });
    expect(h.db.rows('project_milestones')).toHaveLength(8);

    const m = h.db.rows('project_milestones')[0];
    const patch = (body: Row) => call(adminMilestone.PATCH, 'PATCH', '/x', body, { id: String(m.id) });
    await patch({ status: 'completed' });
    expect(m.completed_at).toEqual(expect.any(String));
    await patch({ status: 'in_progress' });
    expect(m.completed_at).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 2 · 납품·검수·잔금', () => {
  it('[S2-14] 결과물 링크 없이는 납품 불가, 검수 기한 = 납품일 + 견적서의 검수 기한(일)', async () => {
    const q = seedContracted({ phase: 'in_progress', review_days: 5 });
    expect((await adminAct(q.id, 'deliver')).status).toBe(400);
    expect((await adminAct(q.id, 'deliver', { deliveryUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect(q.phase).toBe('in_progress');

    h.emails = [];
    expect((await adminAct(q.id, 'deliver', { deliveryUrl: 'https://preview.test/v1' })).status).toBe(200);
    const due = new Date(q.review_due_at as string).getTime();
    expect(Math.abs(due - (Date.now() + 5 * 86_400_000))).toBeLessThan(60_000);
    expect(h.emails[0].html).toContain('무상 수정');
  });

  it('[S2-15] 검수 완료 의견은 관리자 확인 전까지 잔금 단계로 넘어가지 않고, 중복 제출은 409', async () => {
    const q = seedDelivered();
    expect((await review(q.public_token, 'approve')).status).toBe(200);
    expect(q).toMatchObject({ phase: 'review_submitted', review_request: 'approve' });
    expect((await review(q.public_token, 'approve')).status).toBe(409);
    expect((await review(q.public_token, 'revision', '추가 요청')).status).toBe(409);
    expect((await adminAct(q.id, 'confirm_revision')).status).toBe(409); // 수정 요청이 아닌 건
    expect(q.phase).toBe('review_submitted');
  });

  it('[S2-15] 수정 요청은 사유 필수 → 관리자 확인 시 무상 횟수 차감·재제작 → 재납품', async () => {
    const q = seedDelivered();
    expect((await review(q.public_token, 'revision')).status).toBe(400);
    expect((await review(q.public_token, 'revision', '   ')).status).toBe(400);
    expect((await review(q.public_token, 'revision', '메인 배너 문구 수정')).status).toBe(200);
    expect(q).toMatchObject({ phase: 'review_submitted', review_request: 'revision', review_comment: '메인 배너 문구 수정', revisions_used: 0 });

    h.emails = [];
    expect((await adminAct(q.id, 'confirm_revision')).status).toBe(200);
    expect(q).toMatchObject({ phase: 'in_progress', revisions_used: 1 });
    expect(h.emails).toEqual([expect.objectContaining({ to: ['client@test.dev'], html: expect.stringContaining('1회') })]); // 남은 무상 수정

    expect((await adminAct(q.id, 'deliver', { deliveryUrl: 'https://preview.test/v2' })).status).toBe(200);
    expect(q).toMatchObject({ phase: 'delivered', delivery_url: 'https://preview.test/v2', review_request: null });
  });

  it('[S2-15] 무상 수정 횟수를 다 쓰면 수정 요청 불가 — 유지보수 계약 안내, 검수 완료는 가능', async () => {
    const q = seedDelivered({ free_revisions: 2, revisions_used: 2 });
    const r = await review(q.public_token, 'revision', '한 번 더');
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('유지보수');
    expect(q.phase).toBe('delivered');
    expect((await review(q.public_token, 'approve')).status).toBe(200);
  });

  it('[S2-15] 검수 기한이 지나면 고객 검수 요청은 무효(410) — 관리자가 확인해 처리', async () => {
    const q = seedDelivered({ review_due_at: inDays(-1) });
    expect((await review(q.public_token, 'approve')).status).toBe(410);
    expect((await review(q.public_token, 'revision', '늦은 요청')).status).toBe(410);
    expect(q).toMatchObject({ phase: 'delivered', review_request: null });
    expect((await adminAct(q.id, 'confirm_review')).status).toBe(200);
    expect(q.phase).toBe('awaiting_balance');
  });

  it('[S2-15] 납품 전·계약 전 견적에는 검수 의견을 낼 수 없다', async () => {
    expect((await review(seedContracted({ phase: 'in_progress' }).public_token, 'approve')).status).toBe(409);
    expect((await review(seedQuote().public_token, 'approve')).status).toBe(409);
    expect((await review('nope', 'approve')).status).toBe(404);
    expect((await review(seedDelivered().public_token, 'maybe')).status).toBe(400);
  });

  it('[S2-16] 잔금 확인은 검수 확인 뒤에만 — 완료 시 의뢰 완료 + 완료 메일', async () => {
    const req = seedRequest({ status: 'in_progress' });
    const q = seedDelivered({ contact_request_id: req.id });
    expect((await adminAct(q.id, 'confirm_balance')).status).toBe(409);
    await adminAct(q.id, 'confirm_review');
    expect(q).toMatchObject({ phase: 'awaiting_balance', review_approved_at: expect.any(String) });

    h.emails = [];
    expect((await adminAct(q.id, 'confirm_balance')).status).toBe(200);
    expect(q).toMatchObject({ phase: 'completed', balance_paid_at: expect.any(String) });
    expect(req.status).toBe('completed');
    expect(h.emails).toHaveLength(1);
    expect((await adminAct(q.id, 'confirm_balance')).status).toBe(409);
  });

  it('[S2-16] 진행 메일이 실패해도 단계는 반영되고 관리자에게 실패를 알린다', async () => {
    const q = seedContracted();
    h.failEmails = true;
    const r = await adminAct(q.id, 'confirm_deposit');
    expect(r.body).toMatchObject({ success: true, emailSent: false });
    expect(q.phase).toBe('in_progress');
  });
});
