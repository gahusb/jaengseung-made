import type { Metadata } from 'next';
import { Suspense } from 'react';
import DemoCta from './DemoCta';
import SiteTracker from '@/app/components/SiteTracker';

// 예시 사이트(데모) 8종 — 셸 없이 독립 사이트처럼 렌더(DashboardShell STANDALONE).
// 검색엔진에는 노출하지 않고(/websites 가 정식 랜딩), 하단에 견적 문의 플로팅 CTA만 얹는다.
export const metadata: Metadata = {
  title: '예시 사이트',
  description: '쟁승메이드 웹사이트 제작 예시. 실제로 동작하는 데모입니다.',
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <DemoCta />
      </Suspense>
      {/* 예시 사이트 조회도 퍼널 신호라 수집 (셸 밖이라 별도 마운트) */}
      <SiteTracker />
    </>
  );
}
