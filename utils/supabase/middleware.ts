import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';

/**
 * Supabase 세션 갱신. rewriteTo 가 있으면 같은 요청을 그 경로로 rewrite 하면서 갱신한다
 * (home.jaengseung-made.com → /naejip — proxy.ts).
 */
export async function updateSession(request: NextRequest, rewriteTo?: URL) {
  const pass = () => (rewriteTo ? NextResponse.rewrite(rewriteTo, { request }) : NextResponse.next({ request }));

  // Supabase 환경변수가 없으면 그냥 통과
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return pass();
  }

  let supabaseResponse = pass();

  const cookieMethods: CookieMethodsServer = {
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
      supabaseResponse = pass();
      cookiesToSet.forEach(({ name, value, options }) =>
        supabaseResponse.cookies.set(name, value, options)
      );
    },
  };

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { cookies: cookieMethods }
  );

  // 세션 갱신 — 실패해도 응답 반환 (외부 네트워크 오류로 hang 방지)
  try {
    await supabase.auth.getUser();
  } catch {
    // Supabase 일시 오류 시 세션 갱신 생략하고 통과
  }

  return supabaseResponse;
}
