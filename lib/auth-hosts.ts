/**
 * 로그인 뒤 돌아갈 주소(base URL) 판정 — /login(구글 콜백 주소) · /auth/callback 공용. 순수 함수.
 *
 * 예전에는 운영에서 항상 NEXT_PUBLIC_SITE_URL(www)로 돌아가서, home.(내집노트)에서 로그인하면 www 로 튕겼다.
 * 이제 허용 목록에 있는 호스트면 그 호스트로 돌아간다. 목록 밖(apex·미리보기 등)은 예전처럼 SITE_URL.
 *  - apex(jaengseung-made.com)는 www 로 리다이렉트되며 쿠키가 따라가지 않으므로 목록에 넣지 않는다.
 *  - 호스트 헤더는 손님이 꾸밀 수 있으므로 반드시 목록과 정확히 일치할 때만 믿는다(오픈 리다이렉트 방지).
 */

const AUTH_HOSTS = [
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

/** 로그인 뒤 돌아갈 내부 경로 — '/' 로 시작하고 '//'·'/\' (프로토콜-상대) 가 아닐 때만. 아니면 기본값 */
export function safeNextPath(raw: string | null | undefined, fallback: string): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}

/**
 * 콜백이 /login?reason= 으로 넘기는 실패 종류 — 원문(Supabase 메시지·코드 조각)은 주소·통계·방문 기록에
 * 퍼지지 않게 싣지 않고, 정해 둔 코드만 싣는다. 화면 문구는 AUTH_FAILURE_MESSAGE.
 */
export const AUTH_FAILURE_MESSAGE = {
  provider: '구글 로그인 단계에서 실패했습니다.',
  exchange: '로그인 확인 단계에서 실패했습니다.',
  no_code: '로그인 정보를 받지 못했습니다.',
} as const;

export function authFailureMessage(reason: string | null | undefined): string | null {
  return reason && Object.prototype.hasOwnProperty.call(AUTH_FAILURE_MESSAGE, reason)
    ? AUTH_FAILURE_MESSAGE[reason as keyof typeof AUTH_FAILURE_MESSAGE]
    : null;
}

/** Supabase error_code 를 로그용으로만 — 영문 소문자·숫자·_ 40자까지, 아니면 'other' */
export function authErrorCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  return /^[a-z0-9_]{1,40}$/.test(raw) ? raw : 'other';
}
