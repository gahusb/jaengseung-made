'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { BrowserFrame, ArrowRight, ExternalMark, KOR_BODY, KOR_TIGHT } from '@/app/components/ui-kit';
import { DEMO_INDUSTRIES, SHOWCASE_SAMPLES, demoHref, demoThumb, type DemoIndustry } from '@/lib/showcase-samples';
import { formatPackagePrice, getPackage } from '@/lib/website-packages';

// 업종별 예시 사이트 갤러리 — 필터 탭 + 썸네일 카드.
// 카드마다 "라이브로 보기"(새 탭)와 "이 디자인으로 문의"(/contact 프리필) 두 동선.

interface Props {
  /** 표시할 slug 목록 (없으면 전체) */
  only?: string[];
  /** 필터 탭 노출 여부 */
  filter?: boolean;
  /** 최대 개수 */
  limit?: number;
}

export default function DemoGallery({ only, filter = true, limit }: Props) {
  const [active, setActive] = useState<DemoIndustry | 'all'>('all');

  let samples = only ? SHOWCASE_SAMPLES.filter((s) => only.includes(s.slug)) : SHOWCASE_SAMPLES;
  if (filter && active !== 'all') samples = samples.filter((s) => s.industry === active);
  if (limit) samples = samples.slice(0, limit);

  const express = getPackage('express');
  const tabs:{ key: DemoIndustry | 'all'; label: string }[] = [{ key: 'all', label: '전체' }, ...DEMO_INDUSTRIES];

  return (
    <div>
      {filter && (
        <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label="업종 필터">
          {tabs.map((t) => {
            const on = active === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setActive(t.key)}
                className="rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-150"
                style={{
                  background: on ? 'var(--jsm-ink)' : 'var(--jsm-surface)',
                  borderColor: on ? 'var(--jsm-ink)' : 'var(--jsm-line)',
                  color: on ? '#ffffff' : 'var(--jsm-ink-soft)',
                  ...KOR_BODY,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {samples.map((s) => {
          const pkg = getPackage(s.packageSlug);
          return (
            <article
              key={s.slug}
              className="flex flex-col rounded-2xl border p-3 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[var(--jsm-accent)] hover:shadow-[0_24px_60px_-32px_rgba(15,23,42,0.4)]"
              style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}
            >
              <a href={demoHref(s.slug)} target="_blank" rel="noopener noreferrer" aria-label={`${s.title} 라이브 예시 새 탭으로 열기`}>
                <BrowserFrame domain={s.fakeDomain} size="sm">
                  <div className="relative aspect-[16/10]" style={{ background: 'var(--jsm-surface-alt)' }}>
                    <Image src={demoThumb(s.slug)} alt="" fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover object-top" />
                  </div>
                </BrowserFrame>
              </a>
              <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="break-keep text-lg font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                    {s.title}
                  </h3>
                  {pkg && (
                    <Link
                      href={`/websites/${pkg.slug}`}
                      className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{ background: 'var(--jsm-accent-soft)', color: 'var(--jsm-accent)' }}
                    >
                      {pkg.name}
                    </Link>
                  )}
                </div>
                <p className="mt-2 flex-1 break-keep text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  {s.description}
                </p>
                {pkg && (
                  <p className="mt-3 text-xs" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
                    이 구성은 {formatPackagePrice(pkg)}
                    {express?.demoSlugs.includes(s.slug) && ` · 디자인만 쓰는 익스프레스 ${formatPackagePrice(express)}`}
                  </p>
                )}
                <div className="mt-5 flex items-center justify-between border-t pt-4" style={{ borderColor: 'var(--jsm-line)' }}>
                  <a
                    href={demoHref(s.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors hover:text-[var(--jsm-ink)]"
                    style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}
                  >
                    라이브로 보기
                    <ExternalMark />
                  </a>
                  <Link
                    href={`/contact?package=${s.packageSlug}&demo=${s.slug}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors hover:text-[var(--jsm-accent-hover)]"
                    style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}
                  >
                    이 디자인으로 문의
                    <ArrowRight />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
