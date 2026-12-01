/**
 * flow 프로젝트 공통 setup — 외부 의존성을 harness 대역으로 교체한다.
 * env 는 라우트 모듈이 import 되기 전에 세팅되어야 한다(web-backend.ts 가 로드 시점에 읽음).
 */
import { vi, beforeEach, afterEach } from 'vitest';
import { TEST_ENV } from './harness';

Object.assign(process.env, TEST_ENV, {
  NEXT_PUBLIC_SUPABASE_URL: 'https://supabase.test',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
  RESEND_API_KEY: 're_test',
});

vi.mock('next/headers', async () => {
  const { h } = await import('./harness');
  return { cookies: async () => h.cookieStore(), headers: async () => new Headers() };
});

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  const { h } = await import('./harness');
  return { ...actual, after: (task: () => unknown) => h.after(task) };
});

vi.mock('@supabase/ssr', async () => {
  const { h } = await import('./harness');
  return { createServerClient: () => h.authClient() };
});

// 로그인 세션 클라이언트 — auth.getUser + 내집노트 테이블 from()(RLS 흉내)
vi.mock('@/lib/supabase/server', async () => {
  const { h } = await import('./harness');
  return { createClient: async () => h.authClient() };
});

vi.mock('@/lib/supabase/admin', async () => {
  const { h } = await import('./harness');
  return { createAdminClient: () => h.db.client() };
});

vi.mock('resend', async () => {
  const { h } = await import('./harness');
  return {
    Resend: class {
      emails = { send: (msg: Parameters<typeof h.sendEmail>[0]) => h.sendEmail(msg) };
    },
  };
});

beforeEach(async () => {
  const { h } = await import('./harness');
  h.reset();
  vi.stubGlobal('fetch', h.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
});
