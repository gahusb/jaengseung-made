/**
 * Stage 1 — 판매 시스템 (완성 소프트웨어 계좌이체 판매 + 음악 영상화 발주)
 * 완성 조건 정의: docs/DEFINITION-OF-DONE.md — 각 테스트 이름의 [S1-xx] 가 조건 ID.
 * 라우트 핸들러를 실제로 호출하고 DB·세션·메일·NAS 만 대역으로 바꾼다 (tests/support/harness.ts).
 */
import { describe, it, expect } from 'vitest';
import { createHmac, randomUUID } from 'crypto';
import { h, TEST_ENV, type TestUser } from '../support/harness';
import type { Row } from '../support/fake-supabase';
import * as adminProducts from '@/app/api/admin/products/route';
import * as adminPacks from '@/app/api/admin/packs/route';
import * as adminOrders from '@/app/api/admin/orders/route';
import * as orders from '@/app/api/orders/route';
import * as listMine from '@/app/api/packs/list-mine/route';
import * as signLink from '@/app/api/packs/sign-link/route';
import * as videoProduct from '@/app/api/studio/video-product/route';
import { getListedProducts } from '@/lib/supabase/product-files';

type Handler = (req: Request) => Promise<Response>;

async function call(handler: Handler, method: string, path: string, body?: unknown) {
  const res = await handler(h.req(method, path, body));
  return { status: res.status, body: await res.json() };
}

const ADMIN_EMAIL = 'bgg8988@gmail.com';

function seedProduct(over: Row = {}) {
  return h.db.seed('products', { id: 'test_tool', name: '테스트 자동화 툴', price: 49000, category: 'software', is_listed: true, ...over });
}
function seedFile(productId: string, over: Row = {}) {
  return h.db.seed('pack_files', {
    label: '설치 파일', file_path: `/volume1/packs/${productId}/${randomUUID()}.zip`,
    filename: 'setup.zip', size_bytes: 1024, product_id: productId, ...over,
  });
}
function seedOrder(user: TestUser, productId: string, status: string) {
  return h.db.seed('orders', {
    user_id: user.id, product_id: productId, amount: 49000, status,
    metadata: { method: 'bank_transfer', depositor_name: '테스트' },
  });
}
async function buy(user: TestUser, productId: string, extra: Row = {}) {
  h.loginAs(user);
  return call(orders.POST, 'POST', '/api/orders', { productId, depositorName: '홍길동', ...extra });
}
async function adminPatchOrder(body: Row) {
  h.loginAdmin();
  const r = await call(adminOrders.PATCH, 'PATCH', '/api/admin/orders', body);
  h.logoutAdmin();
  return r;
}
async function myProducts(user: TestUser) {
  h.loginAs(user);
  return (await call(listMine.GET, 'GET', '/api/packs/list-mine')).body.products as { id: string; name: string; files: Row[] }[];
}
async function download(user: TestUser | null, fileId: unknown) {
  if (user) h.loginAs(user); else h.logout();
  return call(signLink.POST, 'POST', '/api/packs/sign-link', { fileId });
}

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 판매 시스템 — 전체 흐름', () => {
  it('[S1-00] 제품 등록 → 파일 배정 → 노출 → 구매 신청 → 입금 확인 → 다운로드', async () => {
    // 1) 관리자 제품 등록
    h.loginAdmin();
    let r = await call(adminProducts.POST, 'POST', '/api/admin/products', {
      id: 'test_tool', name: '테스트 자동화 툴', price: 49000, is_listed: true, features: ['기능 A'],
    });
    expect(r.status).toBe(200);
    expect(r.body.product).toMatchObject({ id: 'test_tool', is_active: true, pay_method: 'bank_transfer', category: 'software' });

    // 2) NAS 업로드로 생긴 파일(pack_files) → 관리자가 제품에 배정
    const file = h.db.seed('pack_files', { label: '설치 파일', file_path: '/volume1/packs/test_tool/v1.zip', filename: 'v1.zip', size_bytes: 2048 });
    r = await call(adminPacks.PATCH, 'PATCH', '/api/admin/packs', { id: file.id, product_id: 'test_tool' });
    expect(r.status).toBe(200);
    h.logoutAdmin();

    // 3) 카탈로그 노출
    expect((await getListedProducts(h.db.client())).map((p) => p.id)).toContain('test_tool');

    // 4) 고객 구매 신청 — 클라이언트가 보낸 금액은 무시되고 DB 가격으로 확정
    const buyer = h.newUser('buyer@test.dev');
    r = await buy(buyer, 'test_tool', { amount: 1 });
    expect(r.status).toBe(200);
    const orderId = r.body.orderId as string;
    expect(h.db.find('orders', orderId)).toMatchObject({
      user_id: buyer.id, product_id: 'test_tool', amount: 49000, status: 'pending',
      metadata: { method: 'bank_transfer', depositor_name: '홍길동' },
    });

    // 5) 접수 메일 — 고객(계좌·입금자명·VAT 포함 금액) + 관리자 알림
    const customerMail = h.emails.find((m) => m.to.includes('buyer@test.dev'));
    const adminMail = h.emails.find((m) => m.to.includes(ADMIN_EMAIL));
    expect(customerMail?.html).toContain('100-116-337157');
    expect(customerMail?.html).toContain('홍길동');
    expect(customerMail?.html).toContain('₩49,000 (VAT 포함)');
    expect(adminMail?.html).toContain(orderId);

    // 6) 입금 전에는 다운로드 불가
    expect(await myProducts(buyer)).toEqual([]);
    expect((await download(buyer, file.id)).status).toBe(403);

    // 7) 관리자 주문 목록 → 입금 확인
    h.loginAdmin();
    r = await call(adminOrders.GET, 'GET', '/api/admin/orders');
    expect(r.body.orders).toEqual([
      expect.objectContaining({ id: orderId, status: 'pending', product_name: '테스트 자동화 툴', customer_email: 'buyer@test.dev' }),
    ]);
    h.emails = [];
    expect((await adminPatchOrder({ id: orderId, status: 'paid' })).status).toBe(200);
    expect(h.db.find('orders', orderId)?.status).toBe('paid');
    expect(h.emails).toEqual([expect.objectContaining({ to: ['buyer@test.dev'], subject: expect.stringContaining('입금 확인') })]);

    // 8) 마이페이지 내 제품 → 다운로드 링크 (NAS 에 HMAC 서명 요청, 4시간 TTL)
    expect(await myProducts(buyer)).toEqual([
      { id: 'test_tool', name: '테스트 자동화 툴', files: [expect.objectContaining({ id: file.id })] },
    ]);
    r = await download(buyer, file.id);
    expect(r.status).toBe(200);
    expect(r.body.url).toMatch(/^https:\/\/nas\.test\/sharing\//);
    expect(h.backendCalls).toEqual([
      { path: '/api/packs/sign-link', body: { file_path: '/volume1/packs/test_tool/v1.zip', expires_in_seconds: 14400 } },
    ]);

    // 9) 전환 통계 (응답 뒤 기록)
    await h.flushAfter();
    expect(h.db.rows('site_events').map((e) => [e.type, e.ref_id])).toEqual([
      ['order_create', 'test_tool'],
      ['download', 'test_tool'],
    ]);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 관리자 제품·파일 관리', () => {
  it('[S1-01] 관리자 인증 없으면 판매 관리 API 전부 401', async () => {
    seedProduct();
    const forbidden = [
      await call(adminProducts.POST, 'POST', '/api/admin/products', { id: 'x_tool', name: 'x', price: 1 }),
      await call(adminProducts.PATCH, 'PATCH', '/api/admin/products', { id: 'test_tool', price: 0 }),
      await call(adminPacks.PATCH, 'PATCH', '/api/admin/packs', { id: 'f', product_id: 'test_tool' }),
      await call(adminOrders.GET, 'GET', '/api/admin/orders'),
      await call(adminOrders.PATCH, 'PATCH', '/api/admin/orders', { id: 'o', status: 'paid' }),
    ];
    expect(forbidden.map((r) => r.status)).toEqual([401, 401, 401, 401, 401]);
    expect(h.db.find('products', 'test_tool')?.price).toBe(49000);
  });

  it('[S1-01] 위조·만료된 관리자 토큰은 거부', async () => {
    h.loginAdmin();
    const [payload, sig] = h.cookies.get('admin_token')!.split('.');
    const encode = (exp: number) => Buffer.from(JSON.stringify({ iat: 0, exp })).toString('base64url');
    const signed = (encoded: string) => createHmac('sha256', TEST_ENV.ADMIN_JWT_SECRET).update(encoded).digest('base64url');
    const expired = encode(Date.now() - 1000);
    const swapped = encode(Date.now() + 1e9);
    for (const token of [`${payload}.${sig}x`, `${swapped}.${sig}`, `${expired}.${signed(expired)}`]) {
      h.cookies.set('admin_token', token);
      expect((await call(adminOrders.GET, 'GET', '/api/admin/orders')).status).toBe(401);
    }
  });

  it('[S1-01] 제품 등록 입력 검증 — id 형식·이름·가격, 중복 id 409', async () => {
    h.loginAdmin();
    const post = (body: Row) => call(adminProducts.POST, 'POST', '/api/admin/products', body);
    expect((await post({ id: 'Bad-ID', name: 'x', price: 1000 })).status).toBe(400);
    expect((await post({ id: 'ok_tool', name: '  ', price: 1000 })).status).toBe(400);
    expect((await post({ id: 'ok_tool', name: 'x', price: -1 })).status).toBe(400);
    expect((await post({ id: 'ok_tool', name: 'x', price: 1000.5 })).status).toBe(400);
    expect((await post({ id: 'ok_tool', name: 'x', price: '1000' })).status).toBe(400);
    expect((await post({ id: 'ok_tool', name: 'x', price: 1000 })).status).toBe(200);
    expect((await post({ id: 'ok_tool', name: 'y', price: 2000 })).status).toBe(409);
    expect(h.db.find('products', 'ok_tool')).toMatchObject({ name: 'x', price: 1000 });
  });

  it('[S1-02] 카탈로그에는 노출(is_listed)·판매중(is_active) 제품만 sort_order 순으로', async () => {
    h.loginAdmin();
    await call(adminProducts.POST, 'POST', '/api/admin/products', { id: 'draft_tool', name: '초안', price: 1000 }); // is_listed 미지정 → 비노출
    seedProduct({ id: 'b_tool', sort_order: 2 });
    seedProduct({ id: 'a_tool', sort_order: 1 });
    seedProduct({ id: 'off_tool', is_active: false });
    seedProduct({ id: 'hidden_tool', is_listed: false });
    expect((await getListedProducts(h.db.client())).map((p) => p.id)).toEqual(['a_tool', 'b_tool']);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 구매 신청', () => {
  it('[S1-03] 비로그인 구매 신청은 401, 주문이 생기지 않는다', async () => {
    seedProduct();
    h.logout();
    expect((await call(orders.POST, 'POST', '/api/orders', { productId: 'test_tool', depositorName: '홍길동' })).status).toBe(401);
    expect(h.db.rows('orders')).toHaveLength(0);
  });

  it('[S1-03] 입력 누락·깨진 요청은 400', async () => {
    seedProduct();
    const u = h.newUser();
    h.loginAs(u);
    expect((await call(orders.POST, 'POST', '/api/orders', { productId: 'test_tool' })).status).toBe(400);
    expect((await call(orders.POST, 'POST', '/api/orders', { productId: 'test_tool', depositorName: '   ' })).status).toBe(400);
    expect((await call(orders.POST, 'POST', '/api/orders', { depositorName: '홍길동' })).status).toBe(400);
    expect((await call(orders.POST, 'POST', '/api/orders', '{not json')).status).toBe(400);
    expect(h.db.rows('orders')).toHaveLength(0);
  });

  it('[S1-03] 없는 상품·판매 중지 상품은 404', async () => {
    seedProduct({ id: 'off_tool', is_active: false });
    const u = h.newUser();
    expect((await buy(u, 'no_such_tool')).status).toBe(404);
    expect((await buy(u, 'off_tool')).status).toBe(404);
    expect(h.db.rows('orders')).toHaveLength(0);
  });

  it('[S1-04] 같은 상품 입금 대기 중 재신청은 기존 주문을 재사용 (메일 재발송 없음)', async () => {
    seedProduct();
    const u = h.newUser();
    const first = await buy(u, 'test_tool');
    const mails = h.emails.length;
    const second = await buy(u, 'test_tool');
    expect(second.body).toEqual({ orderId: first.body.orderId, reused: true });
    expect(h.db.rows('orders')).toHaveLength(1);
    expect(h.emails).toHaveLength(mails);
  });

  it('[S1-04] 취소된 주문 뒤에는 새로 신청할 수 있다', async () => {
    seedProduct();
    const u = h.newUser();
    const cancelled = seedOrder(u, 'test_tool', 'cancelled');
    const r = await buy(u, 'test_tool');
    expect(r.status).toBe(200);
    expect(r.body.orderId).not.toBe(cancelled.id);
    expect(r.body.reused).toBeUndefined();
  });

  it('[S1-05] 메일 서버 장애여도 주문은 접수된다', async () => {
    seedProduct();
    h.failEmails = true;
    const r = await buy(h.newUser(), 'test_tool');
    expect(r.status).toBe(200);
    expect(h.db.find('orders', r.body.orderId)?.status).toBe('pending');
  });

  it('[S1-05] 입금자명은 40자로 자르고, 메일 본문에서 HTML 이스케이프', async () => {
    seedProduct();
    const u = h.newUser();
    const r = await buy(u, 'test_tool', { depositorName: '<img src=x onerror=alert(1)>' + '가'.repeat(40) });
    const depositor = (h.db.find('orders', r.body.orderId)?.metadata as Row).depositor_name as string;
    expect(depositor.length).toBe(40);
    for (const m of h.emails) {
      expect(m.html).not.toContain('<img src=x');
      expect(m.html).toContain('&lt;img src=x');
    }
  });

  it('[S1-06] 같은 회원이 1분에 5회 넘게 신청하면 429', async () => {
    seedProduct();
    const u = h.newUser();
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await buy(u, 'test_tool')).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 입금 확인 (관리자)', () => {
  it('[S1-07] 잘못된 상태값·누락된 id 는 400, 주문은 그대로', async () => {
    seedProduct();
    const o = seedOrder(h.newUser(), 'test_tool', 'pending');
    expect((await adminPatchOrder({ id: o.id, status: 'refunded' })).status).toBe(400);
    expect((await adminPatchOrder({ status: 'paid' })).status).toBe(400);
    expect((await adminPatchOrder({ id: o.id })).status).toBe(400);
    expect(h.db.find('orders', o.id)?.status).toBe('pending');
  });

  it('[S1-07] 존재하지 않는 주문은 성공으로 응답하지 않는다', async () => {
    const r = await adminPatchOrder({ id: randomUUID(), status: 'paid' });
    expect(r.status).toBeGreaterThanOrEqual(400);
    expect(h.emails).toHaveLength(0);
  });

  it('[S1-07] 취소 처리는 메일을 보내지 않는다', async () => {
    seedProduct();
    const o = seedOrder(h.newUser(), 'test_tool', 'pending');
    expect((await adminPatchOrder({ id: o.id, status: 'cancelled' })).status).toBe(200);
    expect(h.db.find('orders', o.id)?.status).toBe('cancelled');
    expect(h.emails).toHaveLength(0);
  });

  it('[S1-07] 입금 확인 메일이 실패해도 결제 상태는 반영된다', async () => {
    seedProduct();
    const o = seedOrder(h.newUser(), 'test_tool', 'pending');
    h.failEmails = true;
    expect((await adminPatchOrder({ id: o.id, status: 'paid' })).status).toBe(200);
    expect(h.db.find('orders', o.id)?.status).toBe('paid');
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 다운로드 권한', () => {
  it('[S1-08] 비로그인·fileId 누락', async () => {
    seedProduct();
    const f = seedFile('test_tool');
    expect((await download(null, f.id)).status).toBe(401);
    expect((await download(h.newUser(), undefined)).status).toBe(400);
    h.logout();
    expect((await call(listMine.GET, 'GET', '/api/packs/list-mine')).body).toEqual({ products: [] });
  });

  it('[S1-08] 구매하지 않은 제품·다른 회원이 산 제품의 파일은 403', async () => {
    seedProduct();
    seedProduct({ id: 'other_tool', name: '다른 툴' });
    const f = seedFile('test_tool');
    const owner = h.newUser();
    const stranger = h.newUser();
    const otherBuyer = h.newUser();
    seedOrder(owner, 'test_tool', 'paid');
    seedOrder(otherBuyer, 'other_tool', 'paid');

    expect((await download(stranger, f.id)).status).toBe(403);
    expect((await download(otherBuyer, f.id)).status).toBe(403);
    expect((await myProducts(otherBuyer)).map((p) => p.id)).not.toContain('test_tool');
    expect((await download(owner, f.id)).status).toBe(200);
    expect(h.backendCalls).toHaveLength(1);
  });

  it('[S1-08] 삭제된 파일은 목록에서 빠지고 링크도 발급되지 않는다', async () => {
    seedProduct();
    const live = seedFile('test_tool', { label: '현행' });
    const gone = seedFile('test_tool', { label: '삭제됨', deleted_at: new Date().toISOString() });
    const u = h.newUser();
    seedOrder(u, 'test_tool', 'paid');
    expect((await myProducts(u))[0].files.map((f) => f.id)).toEqual([live.id]);
    expect((await download(u, gone.id)).status).toBe(403);
  });

  it('[S1-09] 주문 취소(환불) 시 다운로드 권한이 즉시 회수된다', async () => {
    seedProduct();
    const f = seedFile('test_tool');
    const u = h.newUser();
    const o = seedOrder(u, 'test_tool', 'paid');
    expect((await download(u, f.id)).status).toBe(200);
    await adminPatchOrder({ id: o.id, status: 'cancelled' });
    expect((await download(u, f.id)).status).toBe(403);
    expect(await myProducts(u)).toEqual([]);
  });

  it('[S1-10] 판매 중지해도 기존 구매자는 계속 받을 수 있고, 신규 주문만 막힌다', async () => {
    seedProduct();
    const f = seedFile('test_tool');
    const owner = h.newUser();
    seedOrder(owner, 'test_tool', 'paid');
    h.loginAdmin();
    await call(adminProducts.PATCH, 'PATCH', '/api/admin/products', { id: 'test_tool', is_active: false });
    h.logoutAdmin();
    expect((await download(owner, f.id)).status).toBe(200);
    expect((await buy(h.newUser(), 'test_tool')).status).toBe(404);
  });

  it('[S1-11] NAS 장애 시 502 — 링크도, 다운로드 통계도 남기지 않는다', async () => {
    seedProduct();
    const f = seedFile('test_tool');
    const u = h.newUser();
    seedOrder(u, 'test_tool', 'paid');
    h.backendDown = true;
    const r = await download(u, f.id);
    expect(r.status).toBe(502);
    expect(r.body.url).toBeUndefined();
    await h.flushAfter();
    expect(h.db.rows('site_events')).toHaveLength(0);
  });

  it('[S1-12] 음악 팩 상위 tier 구매자는 하위 tier 파일도 받는다', async () => {
    seedProduct({ id: 'music_starter', name: '입문', is_listed: false });
    seedProduct({ id: 'music_master', name: '마스터', is_listed: false });
    const starterFile = seedFile('music_starter');
    const u = h.newUser();
    seedOrder(u, 'music_master', 'paid');
    expect((await download(u, starterFile.id)).status).toBe(200);
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 음악 영상화 발주 (music_video)', () => {
  function seedVideoProduct() {
    return seedProduct({ id: 'music_video', name: '음악 영상화', price: 30000, is_listed: false });
  }
  function seedTrack(user: TestUser) {
    return h.db.seed('music_tracks', { user_id: user.id, title: '내 노래', audio_url: 'https://cdn.test/a.mp3' });
  }

  it('[S1-13] 영상화 상품 조회 — 로그인 필요, 상품 없으면 404', async () => {
    h.logout();
    expect((await videoProduct.GET()).status).toBe(401);
    h.loginAs(h.newUser());
    expect((await videoProduct.GET()).status).toBe(404);
    seedVideoProduct();
    const res = await videoProduct.GET();
    expect(await res.json()).toEqual({ product: { id: 'music_video', name: '음악 영상화', price: 30000, is_active: true } });
  });

  it('[S1-13] 트랙 없이·남의 트랙으로는 신청할 수 없다', async () => {
    seedVideoProduct();
    const me = h.newUser();
    const othersTrack = seedTrack(h.newUser());
    expect((await buy(me, 'music_video')).status).toBe(400);
    expect((await buy(me, 'music_video', { musicTrackId: othersTrack.id })).status).toBe(404);
    expect(h.db.rows('orders')).toHaveLength(0);
    expect(othersTrack.video_status).toBe('none');
  });

  it('[S1-14] 신청 → 제작 중 → 납품: 트랙 영상 상태가 주문과 함께 움직인다', async () => {
    seedVideoProduct();
    const me = h.newUser('creator@test.dev');
    const track = seedTrack(me);

    const r = await buy(me, 'music_video', { musicTrackId: track.id });
    expect(r.status).toBe(200);
    const orderId = r.body.orderId;
    expect(h.db.find('orders', orderId)).toMatchObject({ amount: 30000, status: 'pending', metadata: { music_track_id: track.id } });
    expect(track).toMatchObject({ video_status: 'requested', video_order_id: orderId });

    expect((await adminPatchOrder({ id: orderId, videoStatus: 'in_progress' })).status).toBe(200);
    expect(track.video_status).toBe('in_progress');
    expect(h.db.find('orders', orderId)?.status).toBe('pending');

    h.loginAdmin();
    const list = await call(adminOrders.GET, 'GET', '/api/admin/orders');
    expect(list.body.orders[0].musicTrack).toMatchObject({ id: track.id, title: '내 노래' });
    h.logoutAdmin();

    h.emails = [];
    expect((await adminPatchOrder({ id: orderId, status: 'paid', videoUrl: 'https://cdn.test/v.mp4' })).status).toBe(200);
    expect(h.db.find('orders', orderId)?.status).toBe('paid');
    expect(track).toMatchObject({ video_status: 'delivered', video_url: 'https://cdn.test/v.mp4' });
    expect(h.emails.map((m) => m.to)).toEqual([['creator@test.dev']]);
  });

  it('[S1-15] 중복 가드는 트랙 단위 — 같은 트랙은 재사용, 다른 트랙은 새 주문', async () => {
    seedVideoProduct();
    const me = h.newUser();
    const t1 = seedTrack(me);
    const t2 = seedTrack(me);
    const a = await buy(me, 'music_video', { musicTrackId: t1.id });
    const again = await buy(me, 'music_video', { musicTrackId: t1.id });
    const b = await buy(me, 'music_video', { musicTrackId: t2.id });
    expect(again.body).toEqual({ orderId: a.body.orderId, reused: true });
    expect(b.body.orderId).not.toBe(a.body.orderId);
    expect(h.db.rows('orders')).toHaveLength(2);
  });

  it('[S1-16] 영상화 주문은 영상 URL 없이 입금 확인(paid)할 수 없다 — 납품 완료로만 처리', async () => {
    seedVideoProduct();
    const me = h.newUser();
    const track = seedTrack(me);
    const { body } = await buy(me, 'music_video', { musicTrackId: track.id });
    h.emails = [];

    expect((await adminPatchOrder({ id: body.orderId, status: 'paid' })).status).toBe(400);
    expect((await adminPatchOrder({ id: body.orderId, status: 'paid', videoUrl: '  ' })).status).toBe(400);
    expect(h.db.find('orders', body.orderId)?.status).toBe('pending');
    expect(track.video_status).toBe('requested');
    expect(h.emails).toHaveLength(0);
  });

  it('[S1-16] 납품 메일은 영상이 있는 AI 기록 탭으로 안내한다', async () => {
    seedVideoProduct();
    const me = h.newUser('creator@test.dev');
    const track = seedTrack(me);
    const { body } = await buy(me, 'music_video', { musicTrackId: track.id });
    h.emails = [];
    await adminPatchOrder({ id: body.orderId, status: 'paid', videoUrl: 'https://cdn.test/v.mp4' });
    expect(h.emails).toHaveLength(1);
    expect(h.emails[0].html).toContain('/mypage?tab=ai');
    expect(h.emails[0].html).not.toContain('tab=products');
  });
});

// ─────────────────────────────────────────────────────────────
describe('Stage 1 · 재구매 방지', () => {
  it('[S1-17] 이미 입금 확인된 제품은 다시 주문할 수 없다 (409, 주문·메일 없음)', async () => {
    seedProduct();
    const u = h.newUser();
    seedOrder(u, 'test_tool', 'paid');
    const r = await buy(u, 'test_tool');
    expect(r.status).toBe(409);
    expect(r.body.error).toContain('이미 구매한 제품');
    expect(h.db.rows('orders')).toHaveLength(1);
    expect(h.emails).toHaveLength(0);
  });

  it('[S1-17] 환불(취소)된 뒤에는 다시 주문할 수 있다', async () => {
    seedProduct();
    const u = h.newUser();
    const o = seedOrder(u, 'test_tool', 'paid');
    await adminPatchOrder({ id: o.id, status: 'cancelled' });
    expect((await buy(u, 'test_tool')).status).toBe(200);
  });

  it('[S1-17] 음악 팩 — 상위 tier 보유자는 하위 tier 를 살 수 없고, 하위 보유자의 업그레이드는 가능', async () => {
    seedProduct({ id: 'music_starter', name: '입문', price: 39000, is_listed: false });
    seedProduct({ id: 'music_master', name: '마스터', price: 149000, is_listed: false });
    const master = h.newUser();
    const starter = h.newUser();
    seedOrder(master, 'music_master', 'paid');
    seedOrder(starter, 'music_starter', 'paid');
    expect((await buy(master, 'music_starter')).status).toBe(409);
    expect((await buy(starter, 'music_master')).status).toBe(200);
  });

  it('[S1-17] 영상화는 트랙 단위 — 납품된 트랙은 재주문 불가, 다른 트랙은 가능', async () => {
    seedProduct({ id: 'music_video', name: '음악 영상화', price: 30000, is_listed: false });
    const me = h.newUser();
    const done = h.db.seed('music_tracks', { user_id: me.id, title: '완료곡' });
    const fresh = h.db.seed('music_tracks', { user_id: me.id, title: '새 곡' });
    const { body } = await buy(me, 'music_video', { musicTrackId: done.id });
    await adminPatchOrder({ id: body.orderId, status: 'paid', videoUrl: 'https://cdn.test/v.mp4' });

    expect((await buy(me, 'music_video', { musicTrackId: done.id })).status).toBe(409);
    expect(done.video_status).toBe('delivered');
    expect((await buy(me, 'music_video', { musicTrackId: fresh.id })).status).toBe(200);
  });
});
