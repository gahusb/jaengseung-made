'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { getSample } from '@/lib/showcase-samples';
import { formatPackagePrice, getPackage } from '@/lib/website-packages';

// 예시 사이트 하단 플로팅 CTA — "이 디자인으로 견적 받기".
// ?shot=1 이면 숨긴다(scripts/capture-demos.mjs 썸네일 캡처용).

export default function DemoCta() {
  const pathname = usePathname();
  const params = useSearchParams();
  const slug = pathname.split('/')[2] ?? '';
  const sample = getSample(slug);
  const pkg = sample ? getPackage(sample.packageSlug) : undefined;

  if (!sample || !pkg || params.get('shot') === '1') return null;

  return (
    <div
      className="fixed inset-x-0 bottom-4 z-[1000] mx-auto flex w-[calc(100%-2rem)] max-w-xl items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5"
      style={{ background: '#0b1f3a', boxShadow: '0 20px 50px -20px rgba(11,31,58,0.6)', fontFamily: "'Pretendard Variable', Pretendard, sans-serif" }}
    >
      <div className="min-w-0">
        <p className="truncate text-[11px] text-white/55" style={{ letterSpacing: '-0.01em' }}>
          쟁승메이드 예시 사이트 · {sample.title}
        </p>
        <p className="truncate text-sm font-semibold text-white" style={{ letterSpacing: '-0.01em' }}>
          {pkg.name} {formatPackagePrice(pkg)}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/websites#examples" className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-white/80 hover:text-white sm:inline-block">
          다른 예시
        </Link>
        <Link
          href={`/contact?package=${pkg.slug}&demo=${sample.slug}`}
          className="rounded-lg bg-white px-3.5 py-2 text-xs font-bold sm:text-sm"
          style={{ color: '#0b1f3a', letterSpacing: '-0.01em' }}
        >
          이 디자인으로 견적
        </Link>
      </div>
    </div>
  );
}
