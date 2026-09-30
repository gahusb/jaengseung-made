/** 서버 측 이벤트 기록 — 다운로드·문의·게시글·주문처럼 서버가 확정하는 전환을 site_events 에 남긴다.
 *  원칙: 기록 실패가 본 기능을 절대 깨지 않는다. 라우트에서는 `after(() => recordEvent(...))` 로 응답 뒤에 실행한다.
 *  테이블 미적용 환경(컷오버 전 클라우드 등)에서는 첫 실패만 로그하고 조용히 생략한다. */
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { VISITOR_COOKIE, cleanPath, cleanVisitorId, deviceOf, type EventType } from './core';

let warned = false;

export interface RecordOptions {
  path?: string | null;
  refId?: string | null;
  userId?: string | null;
  visitorId?: string | null;
  referrerHost?: string | null;
  utmSource?: string | null;
  utmCampaign?: string | null;
  userAgent?: string | null;
}

export async function recordEvent(type: EventType, opts: RecordOptions = {}): Promise<void> {
  try {
    const { error } = await createAdminClient()
      .from('site_events')
      .insert({
        type,
        path: opts.path ? cleanPath(opts.path) : null,
        ref_id: opts.refId ? String(opts.refId).slice(0, 120) : null,
        user_id: opts.userId ?? null,
        visitor_id: opts.visitorId ?? null,
        referrer_host: opts.referrerHost ?? null,
        utm_source: opts.utmSource ?? null,
        utm_campaign: opts.utmCampaign ?? null,
        device: opts.userAgent !== undefined ? deviceOf(opts.userAgent) : null,
      });
    if (error && !warned) {
      warned = true;
      console.warn('[analytics] site_events 기록 생략:', error.message);
    }
  } catch (e) {
    if (!warned) {
      warned = true;
      console.warn('[analytics] site_events 기록 실패:', e);
    }
  }
}

/** 요청 컨텍스트에서 방문자 쿠키·UA 를 읽어 기록 옵션을 채운다 (after() 밖에서 호출할 것 — 요청 스코프 필요) */
export async function requestContext(request: Request): Promise<Pick<RecordOptions, 'visitorId' | 'userAgent'>> {
  let visitorId: string | null = null;
  try {
    visitorId = cleanVisitorId((await cookies()).get(VISITOR_COOKIE)?.value);
  } catch {
    /* 쿠키 스코프 밖 */
  }
  return { visitorId, userAgent: request.headers.get('user-agent') };
}
