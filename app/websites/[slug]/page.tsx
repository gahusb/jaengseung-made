import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ScrollReveal from '@/app/components/deepfield/ScrollReveal';
import DemoGallery from '@/app/components/showroom/DemoGallery';
import { ArrowRight, BTN_PRIMARY, BTN_SECONDARY, CheckMark, Eyebrow, KOR_BODY, KOR_TIGHT, MinusMark, SectionHeading } from '@/app/components/ui-kit';
import { PRICE_TAX_NOTE, WEBSITE_PACKAGES, formatPackagePrice, getPackage } from '@/lib/website-packages';

// 웹사이트 패키지 상세 — 무엇을 받는지 · 대표 예시 · 진행 일정 · FAQ · 견적 CTA.

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return WEBSITE_PACKAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const pkg = getPackage(slug);
  if (!pkg) return { title: '웹사이트 제작' };
  return {
    title: `${pkg.name} 웹사이트 제작 ${formatPackagePrice(pkg)}`,
    description: `${pkg.tagline}. ${pkg.duration}, ${pkg.pages}, 수정 ${pkg.revisions}. ${pkg.includes.slice(0, 3).join(' · ')}.`,
    alternates: { canonical: `/websites/${pkg.slug}` },
  };
}

export default async function PackageDetailPage({ params }: Props) {
  const { slug } = await params;
  const pkg = getPackage(slug);
  if (!pkg) notFound();

  const idx = WEBSITE_PACKAGES.findIndex((p) => p.slug === pkg.slug);
  const prev = WEBSITE_PACKAGES[idx - 1];
  const next = WEBSITE_PACKAGES[idx + 1];
  const quoteHref = `/contact?package=${pkg.slug}`;

  return (
    <>
      {/* ─── Hero ─── */}
      <section style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 pt-12 pb-16 lg:px-8 lg:pt-16 lg:pb-20">
          <nav aria-label="breadcrumb" className="mb-10">
            <Link href="/websites" className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-[var(--jsm-accent)]" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="m15 18-6-6 6-6" />
              </svg>
              웹사이트 제작
            </Link>
          </nav>

          <div className="grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-16">
            <div>
              {pkg.badge && (
                <span className="inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ background: 'var(--jsm-accent-soft)', color: 'var(--jsm-accent)' }}>
                  {pkg.badge}
                </span>
              )}
              <h1
                className="mt-5 font-extrabold break-keep"
                style={{ color: 'var(--jsm-ink)', fontSize: 'clamp(2.2rem, 5.4vw, 3.4rem)', lineHeight: 1.1, letterSpacing: '-0.035em' }}
              >
                {pkg.name}
                <span style={{ color: 'var(--jsm-accent)' }}>.</span>
              </h1>
              <p className="mt-6 max-w-xl break-keep text-lg leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                {pkg.tagline}
              </p>

              <div className="mt-10">
                <Eyebrow>이런 분께 맞습니다</Eyebrow>
                <ul className="space-y-2.5">
                  {pkg.bestFor.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 break-keep" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
                      <span style={{ color: 'var(--jsm-accent)' }}>
                        <CheckMark />
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 가격 카드 */}
            <aside className="self-start rounded-2xl p-8 lg:sticky lg:top-24" style={{ background: 'var(--jsm-navy)' }}>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/60">price</p>
              <p className="mt-3 text-4xl font-bold text-white" style={{ letterSpacing: '-0.03em' }}>
                {formatPackagePrice(pkg)}
              </p>
              <p className="mt-1 text-sm text-white/55" style={KOR_BODY}>
                {PRICE_TAX_NOTE} · {pkg.priceFrom ? '범위에 따라 확정 견적' : '고정가'}
              </p>
              <dl className="mt-8 space-y-3 border-t pt-6 text-sm" style={{ borderColor: 'rgba(255,255,255,0.12)', ...KOR_BODY }}>
                {[
                  ['기간', pkg.duration],
                  ['분량', pkg.pages],
                  ['무상 수정', pkg.revisions],
                  ['하자보수', '오픈 후 30일'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <dt className="text-white/55">{k}</dt>
                    <dd className="text-right font-medium text-white">{v}</dd>
                  </div>
                ))}
              </dl>
              <Link href={quoteHref} className="mt-8 flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3.5 font-semibold transition-transform duration-200 hover:-translate-y-px" style={{ color: 'var(--jsm-navy)', ...KOR_BODY }}>
                이 패키지로 견적 받기
                <ArrowRight />
              </Link>
              <p className="mt-3 text-center text-xs text-white/50" style={KOR_BODY}>
                영업일 2일 안에 회신드립니다
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* ─── 포함 / 미포함 ─── */}
      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading eyebrow="what you get" title="받으시는 것" />
          </ScrollReveal>
          <div className="mt-10 grid gap-6 md:grid-cols-[1.4fr_1fr]">
            <div className="rounded-2xl border p-7 lg:p-8" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
              <p className="font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>포함</p>
              <ul className="mt-5 space-y-3">
                {pkg.includes.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 break-keep text-sm" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
                    <span style={{ color: 'var(--jsm-accent)' }}>
                      <CheckMark />
                    </span>
                    {it}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border p-7 lg:p-8" style={{ borderColor: 'var(--jsm-line)' }}>
              <p className="font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>포함되지 않는 것</p>
              <ul className="mt-5 space-y-3">
                {pkg.excludes.map((it) => (
                  <li key={it} className="flex items-start gap-2.5 break-keep text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                    <span style={{ color: 'var(--jsm-ink-faint)' }}>
                      <MinusMark />
                    </span>
                    {it}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 대표 예시 ─── */}
      <section style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading
              eyebrow="examples"
              title={pkg.slug === 'express' ? '고를 수 있는 디자인' : '이 패키지로 만드는 사이트'}
              desc={pkg.slug === 'express' ? '아래 디자인 중 하나를 고르면 내 정보로 바꿔 드립니다.' : '실제로 동작하는 예시입니다. 새 탭으로 열어 확인해 보세요.'}
            />
          </ScrollReveal>
          <div className="mt-10">
            <DemoGallery only={pkg.demoSlugs} filter={false} />
          </div>
        </div>
      </section>

      {/* ─── 진행 일정 ─── */}
      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading eyebrow="timeline" title="진행 일정" />
          </ScrollReveal>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {pkg.timeline.map((t, i) => (
              <li key={t.step} className="rounded-2xl border p-7" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
                <span className="font-mono text-xs font-bold" style={{ color: 'var(--jsm-accent)' }}>
                  {String(i + 1).padStart(2, '0')} · {t.step}
                </span>
                <p className="mt-3 break-keep font-semibold leading-snug" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {t.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <section style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-3xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading eyebrow="faq" title="자주 묻는 질문" />
          </ScrollReveal>
          <div className="mt-10 space-y-3">
            {pkg.faq.map((item) => (
              <details key={item.q} className="group overflow-hidden rounded-2xl border" style={{ borderColor: 'var(--jsm-line)' }}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 break-keep px-6 py-5 font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {item.q}
                  <svg className="shrink-0 transition-transform duration-200 group-open:rotate-45" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden style={{ color: 'var(--jsm-ink-soft)' }}>
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="break-keep px-6 pb-5 text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA + 이웃 패키지 ─── */}
      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Link href={quoteHref} className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
              {pkg.name}로 견적 받기
              <ArrowRight />
            </Link>
            <Link href="/websites#compare" className={BTN_SECONDARY} style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', background: 'var(--jsm-surface)', ...KOR_BODY }}>
              다른 패키지와 비교
            </Link>
          </div>
          <div className="mt-12 grid gap-4 border-t pt-8 sm:grid-cols-2" style={{ borderColor: 'var(--jsm-line)' }}>
            {prev ? (
              <Link href={`/websites/${prev.slug}`} className="group rounded-xl p-4 hover:bg-[var(--jsm-surface)]">
                <span className="text-xs" style={{ color: 'var(--jsm-ink-faint)' }}>이전 패키지</span>
                <span className="mt-1 block font-semibold group-hover:text-[var(--jsm-accent)]" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {prev.name} · {formatPackagePrice(prev)}
                </span>
              </Link>
            ) : <span />}
            {next && (
              <Link href={`/websites/${next.slug}`} className="group rounded-xl p-4 text-right hover:bg-[var(--jsm-surface)]">
                <span className="text-xs" style={{ color: 'var(--jsm-ink-faint)' }}>다음 패키지</span>
                <span className="mt-1 block font-semibold group-hover:text-[var(--jsm-accent)]" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {next.name} · {formatPackagePrice(next)}
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
