/** 방문·전환 이벤트 — 순수 함수(검증·정제·봇 판별). 서버 기록(events.ts)과 /api/t 가 공유. 테스트 대상. */

export const EVENT_TYPES = ['page_view', 'download', 'contact_submit', 'support_post', 'order_create', 'cta_click'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const VISITOR_COOKIE = 'jsm_vid';
export const SITE_HOSTS = ['jaengseung-made.com', 'www.jaengseung-made.com', 'app.jaengseung-made.com', 'localhost'];

/** 수집하지 않는 경로 (관리자·API·내부) */
const EXCLUDED_PREFIXES = ['/admin', '/api', '/_next', '/auth'];

const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|kakaotalk-scrap|yeti|daum|bingpreview|curl|wget|python-requests|axios|node-fetch|go-http/i;

export function isBot(ua: string | null | undefined): boolean {
  if (!ua) return true; // UA 없는 요청은 사람 브라우저가 아니다
  return BOT_RE.test(ua);
}

export function deviceOf(ua: string | null | undefined): 'mobile' | 'desktop' {
  return ua && /Mobi|Android|iPhone|iPad|iPod/i.test(ua) ? 'mobile' : 'desktop';
}

/** 경로 정제 — 쿼리·해시 제거, 길이 제한, 토큰형 경로는 뭉친다(개인 링크 노출 방지) */
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return null;
  let p = raw.split(/[?#]/)[0].slice(0, 300);
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (EXCLUDED_PREFIXES.some((x) => p === x || p.startsWith(x + '/'))) return null;
  // 비회원 추적·견적 링크 토큰, 게시글 id 는 개별 값 대신 패턴으로 기록
  p = p
    .replace(/^\/(track|quote|portfolio)\/[^/]+/, '/$1/:token')
    .replace(/^\/support\/[0-9a-f-]{36}$/i, '/support/:id');
  return p || '/';
}

/** 외부 유입 도메인만 남긴다 (자기 사이트·잘못된 값은 null) */
export function referrerHost(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || SITE_HOSTS.some((h) => h.replace(/^www\./, '') === host)) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

function short(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().slice(0, max);
  return s || null;
}

/** 방문자 ID — 클라이언트가 만든 무작위 값만 받는다(형식 검증) */
export function cleanVisitorId(v: unknown): string | null {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : null;
}

export interface PageViewInput {
  path: string;
  visitorId: string | null;
  referrerHost: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
}

/** /api/t 비콘 본문 검증 → 기록할 값 (null 이면 기록하지 않음) */
export function parseBeacon(body: unknown): PageViewInput | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const path = cleanPath(b.path);
  if (!path) return null;
  return {
    path,
    visitorId: cleanVisitorId(b.vid),
    referrerHost: referrerHost(b.ref),
    utmSource: short(b.utm_source, 80),
    utmCampaign: short(b.utm_campaign, 80),
  };
}
