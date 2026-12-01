import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { resolveAuthBase } from '@/lib/auth-hosts';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const rawNext = searchParams.get('next') ?? '/mypage';
  const next =
    rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')
      ? rawNext
      : '/mypage';

  // 리다이렉트 기준 URL 결정 (lib/auth-hosts.ts)
  // - dev: 항상 현재 request의 origin (localhost)
  // - prod: 허용 호스트(www·home·app)면 그 호스트 — 세션 쿠키가 방금 그 호스트에 설정됐다
  //         그 밖(apex·미리보기)은 NEXT_PUBLIC_SITE_URL > origin
  const baseUrl = resolveAuthBase({
    host: request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    origin,
    isDev: process.env.NODE_ENV === 'development',
  });

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${baseUrl}${next}`);
    }
  }

  return NextResponse.redirect(`${baseUrl}/login?error=auth-callback-error`);
}
