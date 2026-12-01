/**
 * home.jaengseung-made.com ↔ /naejip 경로 연결 — proxy.ts(Edge)에서 쓴다. 순수 함수, 의존성 없음.
 *
 *  - 내집노트 호스트: '/' → '/naejip' · '/ledger' → '/naejip/ledger' 로 rewrite
 *    '/naejip' '/login' '/auth' '/api' '/_next' 와 확장자 있는 파일은 그대로 통과
 *  - 쟁승메이드 호스트(www · apex): '/naejip/**' → 내집노트 호스트로 308
 *  - 그 밖(localhost · app. 리허설 · 미리보기): 아무것도 하지 않는다 → /naejip 직접 접근
 */

export const DEFAULT_NAEJIP_HOST = 'home.jaengseung-made.com';
const MAIN_HOSTS = new Set(['jaengseung-made.com', 'www.jaengseung-made.com']);
const PASS_PREFIXES = ['/naejip', '/login', '/auth', '/api', '/_next'];

export type HostDecision =
  | { type: 'rewrite'; pathname: string }
  | { type: 'redirect'; url: string }
  | null;

function startsWithSegment(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(prefix + '/');
}

export function naejipHostDecision(rawHost: string | null, pathname: string, naejipHost = DEFAULT_NAEJIP_HOST): HostDecision {
  const host = (rawHost ?? '').toLowerCase().replace(/:\d+$/, '');
  if (!host) return null;

  if (host === naejipHost) {
    if (PASS_PREFIXES.some((p) => startsWithSegment(pathname, p))) return null;
    if (/\.[a-z0-9]+$/i.test(pathname)) return null; // robots.txt · 이미지 등
    return { type: 'rewrite', pathname: pathname === '/' ? '/naejip' : `/naejip${pathname}` };
  }

  if (MAIN_HOSTS.has(host) && startsWithSegment(pathname, '/naejip')) {
    return { type: 'redirect', url: `https://${naejipHost}${pathname}` };
  }
  return null;
}
