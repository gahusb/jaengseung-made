import type { Metadata } from 'next';
import NaejipNav from './_components/NaejipNav';

export const metadata: Metadata = {
  title: { default: '내집노트', template: '%s | 내집노트' },
  description: '집 한 채의 자금 장부 · 체크리스트 · 일정',
  robots: { index: false, follow: false },
};

export default function NaejipLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <NaejipNav />
      <main className="page pt-8 pb-section-sm lg:pt-12">{children}</main>
    </div>
  );
}
