/**
 * home.jaengseung-made.com ↔ /naejip 경로 연결 — proxy.ts(Edge)에서 쓴다. 순수 함수, 의존성 없음.
 *
 *  - 내집노트 호스트: '/' → '/naejip' · '/ledger' → '/naejip/ledger' 로 **리다이렉트**(307)
 *    rewrite 를 쓰지 않는다 — 주소창과 실제 경로가 달라지면 usePathname 기반 셸 선택(DashboardShell)·
 *    메뉴 강조(NaejipNav)가 어긋나고 hydration 불일치가 난다(2026-12-02 Codex 리뷰).
 *    '/naejip' '/login' '/auth' '/api' '/_next' 와 확장자 있는 파일은 그대로 통과
 *  - 쟁승메이드 호스트(www · apex): '/naejip/**' → 내집노트 호스트로 308
 *  - 그 밖(localhost · app. 리허설 · 미리보기): 아무것도 하지 않는다 → /naejip 직접 접근
 */

export const DEFAULT_NAEJIP_HOST = 'home.jaengseung-made.com';
const MAIN_HOSTS = new Set(['jaengseung-made.com', 'www.jaengseung-made.com']);
const PASS_PREFIXES = ['/naejip', '/login', '/auth', '/api', '/_next'];

type HostDecision = { status: 307 | 308; url: string } | null;

function startsWithSegment(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + '/');
}

function normalizeHost(rawHost: string | null | undefined) {
  return (rawHost ?? '').toLowerCase().trim().replace(/:\d+$/, '');
}

/** 내집노트 호스트로 들어온 요청인지 (로그인 뒤 기본 목적지 판정에도 쓴다) */
export function isNaejipHost(rawHost: string | null | undefined, naejipHost = DEFAULT_NAEJIP_HOST): boolean {
  return normalizeHost(rawHost) === naejipHost;
}

/** 로그인 뒤 기본 목적지 — 내집노트 호스트면 /naejip, 아니면 /mypage */
export function defaultNextPath(rawHost: string | null | undefined, naejipHost = DEFAULT_NAEJIP_HOST): string {
  return isNaejipHost(rawHost, naejipHost) ? '/naejip' : '/mypage';
}

export function naejipHostDecision(rawHost: string | null, pathname: string, naejipHost = DEFAULT_NAEJIP_HOST): HostDecision {
  const host = normalizeHost(rawHost);
  if (!host) return null;

  if (host === naejipHost) {
    if (PASS_PREFIXES.some((p) => startsWithSegment(pathname, p))) return null;
    if (/\.[a-z0-9]+$/i.test(pathname)) return null; // robots.txt · 이미지 등
    return { status: 307, url: `https://${naejipHost}${pathname === '/' ? '/naejip' : `/naejip${pathname}`}` };
  }

  if (MAIN_HOSTS.has(host) && startsWithSegment(pathname, '/naejip')) {
    return { status: 308, url: `https://${naejipHost}${pathname}` };
  }
  return null;
}
