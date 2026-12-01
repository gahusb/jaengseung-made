import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { authErrorCode, resolveAuthBase, safeNextPath } from '@/lib/auth-hosts';
import { defaultNextPath } from '@/lib/naejip/host';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const code = searchParams.get('code');
  // 기본 목적지: 쟁승메이드는 /mypage, 내집노트(home.)는 /naejip — home. 의 /mypage 는 없는 경로다
  const next = safeNextPath(searchParams.get('next'), defaultNextPath(host, process.env.NAEJIP_HOST || undefined));

  // 리다이렉트 기준 URL 결정 (lib/auth-hosts.ts)
  // - dev: 항상 현재 request의 origin (localhost)
  // - prod: 허용 호스트(www·home·app)면 그 호스트 — 세션 쿠키가 방금 그 호스트에 설정됐다
  //         그 밖(apex·미리보기)은 NEXT_PUBLIC_SITE_URL > origin
  const baseUrl = resolveAuthBase({
    host,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    origin,
    isDev: process.env.NODE_ENV === 'development',
  });

  let failure: 'provider' | 'exchange' | 'no_code';
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${baseUrl}${next}`);
    }
    failure = 'exchange';
    // 서버 로그에는 오류 종류만 — 원문(코드 조각 등)은 남기지 않는다
    console.error('[auth/callback] 세션 교환 실패', { code: (error as { code?: string }).code ?? error.name, status: (error as { status?: number }).status });
  } else {
    // 구글 단계 실패 — Supabase 가 붙여 준 error_code 만 남긴다(error_description 은 버린다)
    failure = searchParams.get('error') || searchParams.get('error_code') ? 'provider' : 'no_code';
    console.error('[auth/callback] 로그인 실패', { failure, code: authErrorCode(searchParams.get('error_code')) });
  }

  // 주소에는 정해 둔 코드만 싣고, 다시 시도할 때 같은 곳으로 돌아가도록 next 를 유지한다
  const params = new URLSearchParams({ error: 'auth-callback-error', reason: failure, next });
  return NextResponse.redirect(`${baseUrl}/login?${params}`);
}
