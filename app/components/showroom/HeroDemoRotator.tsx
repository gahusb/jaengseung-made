'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { BrowserFrame } from '@/app/components/ui-kit';
import { SHOWCASE_SAMPLES, demoHref, demoThumb } from '@/lib/showcase-samples';

// 홈 히어로의 "라이브 브라우저 프레임". 예시 사이트 썸네일을 4초 간격으로 교차 전환하고
// 주소창에 가상 도메인을 띄운다. 클릭 시 실제 데모를 새 탭으로 연다.
// hover/focus 중에는 멈추고, prefers-reduced-motion이면 자동 전환하지 않는다.

const INTERVAL_MS = 4000;

export default function HeroDemoRotator() {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    // reduced-motion은 렌더에 영향이 없고(자동 전환 여부만 결정) effect 안에서만 읽는다
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setIdx((i) => (i + 1) % SHOWCASE_SAMPLES.length), INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [paused]);

  const current = SHOWCASE_SAMPLES[idx];

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <BrowserFrame domain={current.fakeDomain}>
        <a
          href={demoHref(current.slug)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${current.title} 예시 사이트 새 탭으로 열기`}
          className="group relative block aspect-[16/10] overflow-hidden"
          style={{ background: 'var(--jsm-surface-alt)' }}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          {SHOWCASE_SAMPLES.map((s, i) => (
            <Image
              key={s.slug}
              src={demoThumb(s.slug)}
              alt=""
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              priority={i === 0}
              className="object-cover object-top transition-opacity duration-700"
              style={{ opacity: i === idx ? 1 : 0 }}
            />
          ))}
          <span
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
            style={{ background: 'var(--jsm-navy)', color: '#ffffff' }}
          >
            실제 사이트 열어보기
          </span>
        </a>
      </BrowserFrame>

      {/* 캡션 + 인디케이터 */}
      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="min-w-0 truncate text-sm" style={{ color: 'var(--jsm-ink-soft)', letterSpacing: '-0.01em' }}>
          <span className="font-semibold" style={{ color: 'var(--jsm-ink)' }}>{current.title}</span>
          <span className="mx-2" style={{ color: 'var(--jsm-line)' }}>|</span>
          예시 {idx + 1} / {SHOWCASE_SAMPLES.length}
        </p>
        <div className="flex shrink-0 items-center gap-1.5" role="tablist" aria-label="예시 사이트 선택">
          {SHOWCASE_SAMPLES.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              role="tab"
              aria-selected={i === idx}
              aria-label={s.title}
              onClick={() => setIdx(i)}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: i === idx ? 20 : 6,
                background: i === idx ? 'var(--jsm-accent)' : 'var(--jsm-line)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
