import { NextResponse, after } from 'next/server';
import { cookies } from 'next/headers';
import { checkRateLimit, getClientIp } from '@/lib/security';
import { verifyAdminTokenNode } from '@/lib/admin-auth';
import { isBot, parseBeacon } from '@/lib/analytics/core';
import { recordEvent } from '@/lib/analytics/events';

export const runtime = 'nodejs';

// POST /api/t — 페이지뷰 비콘 (SiteTracker 가 navigator.sendBeacon 으로 전송)
// 봇·관리자·과다 요청은 조용히 버린다. 응답은 항상 204 (추적 여부를 드러내지 않음).
export async function POST(request: Request) {
  const noContent = new NextResponse(null, { status: 204 });

  const ua = request.headers.get('user-agent');
  if (isBot(ua)) return noContent;

  const ip = getClientIp(request);
  if (!checkRateLimit(`t:${ip}`, 60_000, 120).allowed) return noContent;

  // 관리자 본인의 사이트 탐색은 통계에서 제외
  const adminToken = (await cookies()).get('admin_token')?.value;
  if (adminToken && verifyAdminTokenNode(adminToken)) return noContent;

  let body: unknown;
  try {
    // sendBeacon 은 text/plain 으로 보내므로 text 로 받아 파싱한다
    body = JSON.parse(await request.text());
  } catch {
    return noContent;
  }
  const pv = parseBeacon(body);
  if (!pv) return noContent;

  after(() =>
    recordEvent('page_view', {
      path: pv.path,
      visitorId: pv.visitorId,
      referrerHost: pv.referrerHost,
      utmSource: pv.utmSource,
      utmCampaign: pv.utmCampaign,
      userAgent: ua,
    }),
  );
  return noContent;
}
