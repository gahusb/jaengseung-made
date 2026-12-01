/**
 * 로그인 뒤 돌아갈 주소(base URL) 판정 — /login(구글 콜백 주소) · /auth/callback 공용. 순수 함수.
 *
 * 예전에는 운영에서 항상 NEXT_PUBLIC_SITE_URL(www)로 돌아가서, home.(내집노트)에서 로그인하면 www 로 튕겼다.
 * 이제 허용 목록에 있는 호스트면 그 호스트로 돌아간다. 목록 밖(apex·미리보기 등)은 예전처럼 SITE_URL.
 *  - apex(jaengseung-made.com)는 www 로 리다이렉트되며 쿠키가 따라가지 않으므로 목록에 넣지 않는다.
 *  - 호스트 헤더는 손님이 꾸밀 수 있으므로 반드시 목록과 정확히 일치할 때만 믿는다(오픈 리다이렉트 방지).
 */

export const AUTH_HOSTS = [
  'www.jaengseung-made.com',
  'home.jaengseung-made.com',
  'app.jaengseung-made.com',
] as const;

export function resolveAuthBase(opts: {
  host: string | null | undefined;
  siteUrl: string | undefined;
  origin: string;
  isDev: boolean;
}): string {
  if (opts.isDev) return opts.origin;
  const host = (opts.host ?? '').toLowerCase().trim();
  if ((AUTH_HOSTS as readonly string[]).includes(host)) return `https://${host}`;
  return opts.siteUrl ?? opts.origin;
}

/**
 * 로그인 실패 이유 — 콜백이 /login?reason= 으로 넘겨 화면에 짧게 보여 준다(원인 파악용).
 * Supabase 가 콜백에 붙여 주는 error_code · error_description, 또는 세션 교환 실패 메시지.
 * 화면·주소에 실리므로 글자·숫자·기본 문장부호만 남기고 160자로 자른다.
 */
export function sanitizeAuthReason(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.replace(/[^\p{L}\p{N} _.,:'()/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  return s || null;
}
