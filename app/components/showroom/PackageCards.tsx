import Link from 'next/link';
import { ArrowRight, CheckMark, KOR_BODY, KOR_TIGHT } from '@/app/components/ui-kit';
import { PRICE_TAX_NOTE, WEBSITE_PACKAGES, formatPackagePrice } from '@/lib/website-packages';

// 웹사이트 제작 패키지 5종 카드 스트립 (홈 · /websites 공용, 서버 컴포넌트).
// compact: 홈용(포함 항목 2개), 기본: /websites용(포함 항목 전체)

export default function PackageCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {WEBSITE_PACKAGES.map((p) => {
        const featured = p.slug === 'brand';
        const items = compact ? p.includes.slice(0, 2) : p.includes;
        return (
          <Link
            key={p.slug}
            href={`/websites/${p.slug}`}
            className="group relative flex flex-col rounded-2xl border p-6 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[var(--jsm-accent)] hover:shadow-[0_24px_60px_-32px_rgba(15,23,42,0.4)]"
            style={{
              background: featured ? 'var(--jsm-navy)' : 'var(--jsm-surface)',
              borderColor: featured ? 'var(--jsm-navy)' : 'var(--jsm-line)',
            }}
          >
            <span
              className="self-start rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{
                visibility: p.badge ? 'visible' : 'hidden',
                background: featured ? 'rgba(255,255,255,0.12)' : 'var(--jsm-accent-soft)',
                color: featured ? '#ffffff' : 'var(--jsm-accent)',
              }}
            >
              {p.badge ?? '-'}
            </span>
            <h3 className="mt-4 break-keep text-lg font-bold" style={{ color: featured ? '#ffffff' : 'var(--jsm-ink)', ...KOR_TIGHT }}>
              {p.name}
            </h3>
            <p className="mt-1.5 min-h-[2.8em] break-keep text-sm leading-snug" style={{ color: featured ? 'rgba(255,255,255,0.7)' : 'var(--jsm-ink-soft)', ...KOR_BODY }}>
              {p.tagline}
            </p>
            <p className="mt-5 text-2xl font-bold" style={{ color: featured ? '#ffffff' : 'var(--jsm-ink)', letterSpacing: '-0.03em' }}>
              {formatPackagePrice(p)}
            </p>
            <p className="mt-1 font-mono text-xs" style={{ color: featured ? 'rgba(255,255,255,0.55)' : 'var(--jsm-ink-faint)' }}>
              {PRICE_TAX_NOTE} · {p.duration} · {p.pages}
            </p>
            <ul className="mt-5 flex-1 space-y-2 border-t pt-5" style={{ borderColor: featured ? 'rgba(255,255,255,0.12)' : 'var(--jsm-line)' }}>
              {items.map((it) => (
                <li key={it} className="flex items-start gap-2 break-keep text-[13px] leading-snug" style={{ color: featured ? 'rgba(255,255,255,0.85)' : 'var(--jsm-ink)', ...KOR_BODY }}>
                  <span style={{ color: featured ? '#ffffff' : 'var(--jsm-accent)' }}>
                    <CheckMark size={13} />
                  </span>
                  <span>{it}</span>
                </li>
              ))}
            </ul>
            <span
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold transition-transform duration-300 group-hover:translate-x-1"
              style={{ color: featured ? '#ffffff' : 'var(--jsm-accent)', ...KOR_BODY }}
            >
              자세히 보기
              <ArrowRight />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
