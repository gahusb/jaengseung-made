'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

// 자체 방문 통계 비콘 — 경로가 바뀔 때마다 /api/t 로 페이지뷰 1건.
// 방문자 ID 는 무작위 값 1st-party 쿠키(jsm_vid, 1년). 개인 식별 정보는 보내지 않는다.
// Do Not Track / Global Privacy Control 을 켠 브라우저는 수집하지 않는다.

const COOKIE = 'jsm_vid';

function visitorId(): string {
  const m = document.cookie.match(/(?:^|;\s*)jsm_vid=([A-Za-z0-9_-]{8,64})/);
  if (m) return m[1];
  const id = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  document.cookie = `${COOKIE}=${id}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  return id;
}

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
}

export default function SiteTracker() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || pathname.startsWith('/admin') || optedOut()) return;
    // StrictMode·동일 경로 재렌더 중복 방지
    if (lastSent.current === pathname) return;
    lastSent.current = pathname;

    const params = new URLSearchParams(window.location.search);
    const payload = JSON.stringify({
      path: pathname,
      vid: visitorId(),
      ref: document.referrer || null,
      utm_source: params.get('utm_source'),
      utm_campaign: params.get('utm_campaign'),
    });
    try {
      if (!navigator.sendBeacon?.('/api/t', payload)) {
        void fetch('/api/t', { method: 'POST', body: payload, keepalive: true }).catch(() => undefined);
      }
    } catch {
      /* 통계 실패는 무시 */
    }
  }, [pathname]);

  return null;
}
