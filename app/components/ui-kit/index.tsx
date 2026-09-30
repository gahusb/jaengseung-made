// 공개 페이지 공용 프리미티브 — 페이지마다 복제되던 Eyebrow/ArrowRight/타이포 상수를 한곳으로.
// 디자인: --jsm-* 토큰만 사용. gradient/blur/보라/이모지 금지.

export const KOR_TIGHT = { letterSpacing: '-0.02em' } as const;
export const KOR_BODY = { letterSpacing: '-0.01em' } as const;

export function ArrowRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14" />
      <path d="m13 5 7 7-7 7" />
    </svg>
  );
}

export function CheckMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function MinusMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden>
      <path d="M6 12h12" />
    </svg>
  );
}

export function ExternalMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 4h6v6" />
      <path d="M20 4 10 14" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </svg>
  );
}

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <p
      className="mb-3 font-mono text-[11px] uppercase tracking-[0.22em]"
      style={{ color: light ? 'rgba(255,255,255,0.6)' : 'var(--jsm-accent)' }}
    >
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  desc,
  light = false,
}: {
  eyebrow: string;
  title: React.ReactNode;
  desc?: React.ReactNode;
  light?: boolean;
}) {
  return (
    <div>
      <Eyebrow light={light}>{eyebrow}</Eyebrow>
      <h2
        className="max-w-2xl break-keep text-3xl font-bold lg:text-[2.6rem] lg:leading-[1.12]"
        style={{ color: light ? '#ffffff' : 'var(--jsm-ink)', letterSpacing: '-0.03em' }}
      >
        {title}
      </h2>
      {desc && (
        <p
          className="mt-4 max-w-xl break-keep leading-relaxed"
          style={{ color: light ? 'rgba(255,255,255,0.7)' : 'var(--jsm-ink-soft)', ...KOR_BODY }}
        >
          {desc}
        </p>
      )}
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  desc,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  desc?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="public-page-hero" style={{ background: 'var(--jsm-surface)' }}>
      <div className="mx-auto max-w-6xl px-6 pt-20 pb-16 lg:px-8 lg:pt-28 lg:pb-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--jsm-accent)' }}>
            <span className="inline-block h-1 w-1 rounded-full" style={{ background: 'var(--jsm-accent)' }} />
            {eyebrow}
          </span>
          <h1
            className="mt-6 font-extrabold break-keep"
            style={{ color: 'var(--jsm-ink)', fontSize: 'clamp(2.3rem, 6vw, 3.6rem)', lineHeight: 1.1, letterSpacing: '-0.035em' }}
          >
            {title}
          </h1>
          {desc && (
            <p className="mt-7 break-keep text-lg leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
              {desc}
            </p>
          )}
          {children}
        </div>
      </div>
    </section>
  );
}

/** 주 CTA(accent 채움) / 보조 CTA(테두리) 버튼 클래스 */
export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3.5 font-semibold text-white transition-colors duration-200 hover:bg-[var(--jsm-accent-hover)]';
export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-lg border px-6 py-3.5 font-semibold transition-colors duration-200 hover:bg-[var(--jsm-surface-alt)]';

/** 브라우저 창 크롬 — 예시 사이트 썸네일을 "실제 사이트"처럼 보이게 감싼다. */
export function BrowserFrame({
  domain,
  children,
  size = 'md',
}: {
  domain: string;
  children: React.ReactNode;
  size?: 'sm' | 'md';
}) {
  const bar = size === 'sm' ? 'h-7 px-3 gap-1.5' : 'h-10 px-4 gap-2';
  const dot = size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5';
  return (
    <div
      className="overflow-hidden rounded-xl border"
      style={{
        background: 'var(--jsm-surface)',
        borderColor: 'var(--jsm-line)',
        boxShadow: size === 'md' ? '0 40px 80px -40px rgba(11,31,58,0.45), 0 2px 6px rgba(15,23,42,0.06)' : undefined,
      }}
    >
      <div className={`flex items-center border-b ${bar}`} style={{ borderColor: 'var(--jsm-line)', background: 'var(--jsm-surface-alt)' }}>
        <span className={`${dot} rounded-full`} style={{ background: 'var(--jsm-line)' }} />
        <span className={`${dot} rounded-full`} style={{ background: 'var(--jsm-line)' }} />
        <span className={`${dot} rounded-full`} style={{ background: 'var(--jsm-line)' }} />
        <span
          className={`ml-2 flex min-w-0 flex-1 items-center gap-1.5 rounded-md ${size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs'}`}
          style={{ background: 'var(--jsm-surface)', color: 'var(--jsm-ink-soft)' }}
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden className="shrink-0">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          <span className="truncate font-mono">{domain}</span>
        </span>
      </div>
      {children}
    </div>
  );
}
