import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BTN_PRIMARY, KOR_BODY, KOR_TIGHT, PageHero } from '@/app/components/ui-kit';

// Labs 허브 — 쟁승메이드가 직접 만들어 운영하는 AI 서비스 모음(사주·타로·음악).
// 무료 체험 + "이런 것도 직접 만든다"는 실증 역할. 각 서비스는 기존 경로 그대로 링크.

export const metadata: Metadata = {
  title: 'Labs',
  description: '쟁승메이드가 직접 만들어 운영하는 AI 서비스. AI 사주, 타로 리딩, AI 음악 스튜디오를 무료로 체험해 보세요.',
  alternates: { canonical: '/labs' },
};

const LABS = [
  {
    href: '/work/saju',
    no: '01',
    t: 'AI 사주',
    d: '생년월일시로 사주팔자를 계산하고, AI가 성향·흐름·조언을 풀어 드립니다.',
    free: '사주 계산 무료 · 로그인 시 AI 해석 하루 1회 무료',
    stack: ['절기 기반 만세력 계산', 'AI 해석'],
  },
  {
    href: '/tarot',
    no: '02',
    t: '타로 리딩',
    d: '78장 덱을 셔플해 3장을 뽑고, 과거·현재·미래 흐름을 읽어 드립니다.',
    free: '카드 리딩 무료 · 로그인 시 AI 인사이트',
    stack: ['셔플·드로우 엔진', 'AI 인사이트', '리딩 기록 저장'],
  },
  {
    href: '/music',
    no: '03',
    t: 'AI 음악 스튜디오',
    d: '짧은 이야기를 쓰면 가사를 만들고, 음악으로 완성해 저장합니다.',
    free: '샘플 감상 무료 · 로그인 시 생성·저장',
    stack: ['이야기 → 가사 생성', '음악 생성 큐', '영상화 신청'],
  },
];

export default function LabsPage() {
  return (
    <>
      <PageHero
        eyebrow="labs"
        title={
          <>
            직접 만들고, 직접 운영합니다<span style={{ color: 'var(--jsm-accent)' }}>.</span>
          </>
        }
        desc="쟁승메이드가 기획부터 운영까지 혼자 만든 AI 서비스입니다. 무료로 체험해 보세요."
      />

      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <div className="grid gap-6 md:grid-cols-3">
            {LABS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="group flex flex-col rounded-2xl border p-8 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[var(--jsm-accent)] hover:shadow-[0_24px_60px_-32px_rgba(15,23,42,0.4)]"
                style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}
              >
                <span className="font-mono text-xs font-bold" style={{ color: 'var(--jsm-accent)' }}>
                  {l.no}
                </span>
                <h2 className="mt-4 text-2xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {l.t}
                </h2>
                <p className="mt-3 flex-1 break-keep leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  {l.d}
                </p>
                <div className="mt-6 flex flex-wrap gap-1.5">
                  {l.stack.map((s) => (
                    <span key={s} className="rounded px-2.5 py-1 text-xs" style={{ background: 'var(--jsm-surface-alt)', color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                      {s}
                    </span>
                  ))}
                </div>
                <p className="mt-6 border-t pt-5 text-xs break-keep" style={{ borderColor: 'var(--jsm-line)', color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
                  {l.free}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 font-semibold transition-transform duration-300 group-hover:translate-x-1" style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}>
                  체험하기
                  <ArrowRight />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section style={{ background: 'var(--jsm-navy)' }}>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-16 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="break-keep text-2xl font-bold text-white lg:text-3xl" style={KOR_TIGHT}>
              이런 서비스, 우리 사업에도 붙일 수 있을까요?
            </h2>
            <p className="mt-3 break-keep leading-relaxed text-white/70" style={KOR_BODY}>
              로그인·AI 연동·결제·기록 저장까지 같은 구조로 만들어 드립니다.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/websites/webapp" className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
              웹앱 패키지 보기
              <ArrowRight />
            </Link>
            <Link href="/custom" className="inline-flex items-center justify-center gap-2 rounded-lg border px-6 py-3.5 font-semibold text-white hover:bg-white/10" style={{ borderColor: 'rgba(255,255,255,0.25)', ...KOR_BODY }}>
              맞춤 개발 문의
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
