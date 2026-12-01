/**
 * 플로우 테스트 하네스 — 라우트 핸들러를 실제로 호출하되 외부 의존성만 대역으로 바꾼다.
 *
 *  - DB:        FakeDb (createAdminClient 대역)
 *  - 고객 세션: h.loginAs(user) → @supabase/ssr auth.getUser() 가 이 유저를 돌려준다
 *  - 관리자:    h.loginAdmin() → 실제 createAdminToken() 으로 admin_token 쿠키 발급 (검증 로직은 진짜)
 *  - 메일:      Resend 대역 → h.emails 에 쌓임 (h.failEmails = true 면 발송 실패)
 *  - NAS:       fetch 대역 → sign-link 요청의 HMAC 서명을 실제로 검증, h.backendCalls 에 기록
 *  - after():   응답 뒤 작업 → h.flushAfter() 로 완료 대기
 * 대역 연결은 tests/support/setup-flow.ts.
 */
import { createHmac, randomUUID } from 'crypto';
import { createAdminToken } from '@/lib/admin-auth';
import { FakeDb } from './fake-supabase';

export interface TestUser { id: string; email: string }
export interface SentEmail { from: string; to: string[]; subject: string; html: string }
export interface BackendCall { path: string; body: Record<string, unknown> }
export interface SentTelegram { botToken: string; chatId: string; text: string; parseMode?: string }

export const TEST_ENV = {
  ADMIN_JWT_SECRET: 'test-admin-secret',
  BACKEND_HMAC_SECRET: 'test-backend-hmac-secret',
  WEB_BACKEND_BASE: 'https://nas.test',
} as const;

class Harness {
  db = new FakeDb();
  user: TestUser | null = null;
  cookies = new Map<string, string>();
  emails: SentEmail[] = [];
  failEmails = false;
  backendCalls: BackendCall[] = [];
  backendDown = false;
  telegram: SentTelegram[] = [];
  failTelegram = false;
  /** 요청 IP (x-real-ip) — 테스트마다 새로 발급되어 IP 기준 rate limit 이 테스트 간에 섞이지 않는다 */
  ip = '';
  private afterTasks: Promise<unknown>[] = [];

  reset() {
    this.ip = `test-${randomUUID()}`;
    this.db.reset();
    this.user = null;
    this.cookies.clear();
    this.emails = [];
    this.failEmails = false;
    this.backendCalls = [];
    this.backendDown = false;
    this.telegram = [];
    this.failTelegram = false;
    this.afterTasks = [];
  }

  // ── 액터 ───────────────────────────────────────────────
  /** 가입 회원 생성 (profiles 행 포함) — id 는 매번 새로 발급되어 rate limit 이 테스트 간에 섞이지 않는다 */
  newUser(email = `user-${randomUUID().slice(0, 8)}@test.dev`): TestUser {
    const user = { id: randomUUID(), email };
    this.db.seed('profiles', { id: user.id, email });
    return user;
  }
  loginAs(user: TestUser) { this.user = user; }
  logout() { this.user = null; }
  loginAdmin() { this.cookies.set('admin_token', createAdminToken()); }
  logoutAdmin() { this.cookies.delete('admin_token'); }

  // ── 대역 구현 ──────────────────────────────────────────
  cookieStore() {
    const jar = this.cookies;
    return {
      get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      set: () => {},
      delete: () => {},
    };
  }

  /** createClient()(로그인 세션) 대역 — from() 은 내집노트 테이블만, RLS 흉내 (fake-supabase sessionClient) */
  authClient() {
    return {
      auth: { getUser: async () => ({ data: { user: this.user }, error: null }) },
      from: (table: string) => this.db.sessionClient(this.user?.id ?? null).from(table),
    };
  }

  async sendEmail(msg: SentEmail) {
    if (this.failEmails) throw new Error('resend down (test)');
    this.emails.push(msg);
    return { data: { id: randomUUID() }, error: null };
  }

  after(task: () => unknown) {
    this.afterTasks.push(Promise.resolve().then(task));
  }
  async flushAfter() {
    await Promise.all(this.afterTasks);
    this.afterTasks = [];
  }

  /** NAS web-backend 대역 — 서명 검증 실패·미지원 경로는 실제 네트워크로 새지 않고 에러 */
  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    if (url.origin === 'https://api.telegram.org') return this.telegramApi(url, init);
    if (url.origin !== TEST_ENV.WEB_BACKEND_BASE) throw new Error(`테스트 중 외부 네트워크 호출 금지: ${url}`);

    const raw = Buffer.from(init?.body as Uint8Array ?? Buffer.alloc(0));
    const headers = new Headers(init?.headers);
    const ts = headers.get('X-Timestamp') ?? '';
    const expected = createHmac('sha256', TEST_ENV.BACKEND_HMAC_SECRET)
      .update(Buffer.concat([Buffer.from(`${ts}.`), raw]))
      .digest('hex');
    if (headers.get('X-Signature') !== expected) return new Response('bad signature', { status: 401 });

    if (url.pathname === '/api/packs/sign-link' && init?.method === 'POST') {
      if (this.backendDown) return new Response('dsm unavailable', { status: 503 });
      const body = JSON.parse(raw.toString()) as Record<string, unknown>;
      this.backendCalls.push({ path: url.pathname, body });
      return Response.json({
        url: `https://nas.test/sharing/${randomUUID().slice(0, 8)}`,
        expires_at: new Date(Date.now() + Number(body.expires_in_seconds) * 1000).toISOString(),
      });
    }
    throw new Error(`fake NAS: 미지원 경로 ${init?.method ?? 'GET'} ${url.pathname}`);
  };

  /** 텔레그램 Bot API 대역 — sendMessage 만. h.telegram 에 쌓이고 h.failTelegram 이면 실패 */
  private telegramApi(url: URL, init?: RequestInit): Response {
    const m = /^\/bot([^/]+)\/sendMessage$/.exec(url.pathname);
    if (!m || init?.method !== 'POST') throw new Error(`fake Telegram: 미지원 경로 ${url.pathname}`);
    if (this.failTelegram) return Response.json({ ok: false, description: 'telegram down (test)' }, { status: 502 });
    const body = JSON.parse(String(init.body)) as { chat_id: string | number; text: string; parse_mode?: string };
    this.telegram.push({ botToken: m[1], chatId: String(body.chat_id), text: body.text, parseMode: body.parse_mode });
    return Response.json({ ok: true, result: { message_id: this.telegram.length } });
  }

  // ── 요청 빌더 ──────────────────────────────────────────
  req(method: string, path: string, body?: unknown): Request {
    return new Request(`https://jaengseung-made.test${path}`, {
      method,
      headers: { 'content-type': 'application/json', 'user-agent': 'vitest', 'x-real-ip': this.ip },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
  }
}

export const h = new Harness();
