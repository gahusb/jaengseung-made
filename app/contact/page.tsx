import type { Metadata } from 'next';
import Link from 'next/link';
import OutsourcingRequestForm from '@/app/components/OutsourcingRequestForm';
import { ArrowRight, KOR_BODY, KOR_TIGHT, PageHero } from '@/app/components/ui-kit';
import { KAKAO_OPENCHAT_URL } from '@/lib/contact';
import { formatPackagePrice, getPackage } from '@/lib/website-packages';
import { getSample } from '@/lib/showcase-samples';
import { formatWon, parseCarePlanParam } from '@/lib/care-plans';

// 문의 허브 — 견적 폼(패키지·데모 프리필) · 문의 게시판(비밀글) · 카카오 1:1 · 이메일/전화.

export const metadata: Metadata = {
  title: '문의하기',
  description: '웹사이트 제작·소프트웨어·맞춤 개발 문의. 견적 폼, 카카오톡 1:1, 이메일로 편하게 남겨 주세요. 영업일 2일 안에 회신드립니다.',
  alternates: { canonical: '/contact' },
};

interface Props {
  searchParams: Promise<{ package?: string; demo?: string; plan?: string }>;
}

/** /care 구성 찾기에서 넘어온 운영 대행 문의 — plan=operate,light (lib/care-plans.ts) */
function careContext(plan: string | undefined) {
  const rec = parseCarePlanParam(plan);
  const names = rec.plans.map((p) => `${p.line} ${p.name}`);
  return {
    kind: '운영 대행',
    label: names.length
      ? `${names.join(' + ')} (월 ${formatWon(rec.monthly)}${rec.bundle ? ', 함께 맡겨 10% 할인' : ''})`
      : '운영 대행 — 상담 대행·콘텐츠 대행',
    projectType: 'AI 연동' as const,
    message: `운영 대행 상담을 신청합니다.${names.length ? `\n고른 구성: ${names.join(' + ')}` : ''}\n\n업종/상호: \n하루 문의량(대략): \n요즘 가장 귀찮은 일: \n`,
  };
}

export default async function ContactPage({ searchParams }: Props) {
  const { package: pkgSlug, demo, plan } = await searchParams;
  const pkg = pkgSlug ? getPackage(pkgSlug) : undefined;
  const sample = demo ? getSample(demo) : undefined;

  const context = pkgSlug === 'care'
    ? careContext(plan)
    : pkg
    ? {
        label: `${pkg.name} (${formatPackagePrice(pkg)})${sample ? ` · 참고 디자인: ${sample.title}` : ''}`,
        projectType: '웹사이트' as const,
        message: sample
          ? `예시 사이트 "${sample.title}" 디자인으로 ${pkg.name} 제작을 문의합니다.\n\n업종/상호: \n원하는 오픈 시기: \n`
          : `${pkg.name} 패키지로 제작을 문의합니다.\n\n업종/상호: \n원하는 오픈 시기: \n`,
      }
    : undefined;

  const channels = [
    {
      k: 'board',
      t: '문의 게시판',
      d: '가벼운 질문을 비밀글로 남기고 싶을 때. 로그인 없이 이름과 비밀번호만 있으면 됩니다.',
      meta: '답변 등록 시 메일 알림',
      href: '/support/new',
      external: false,
      cta: '글쓰기',
    },
    {
      k: 'kakao',
      t: '카카오톡 1:1',
      d: '간단한 질문, 빠른 상담이 필요할 때',
      meta: '짧은 질문에 가장 빠른 채널',
      href: KAKAO_OPENCHAT_URL,
      external: true,
      cta: '오픈채팅 열기',
    },
    {
      k: 'mail',
      t: '이메일',
      d: '자료·기획서를 첨부해 보내고 싶을 때',
      meta: 'bgg8988@gmail.com',
      href: 'mailto:bgg8988@gmail.com',
      external: true,
      cta: '메일 쓰기',
    },
    {
      k: 'track',
      t: '내 문의 확인',
      d: '게시판에 남긴 글은 게시판에서, 견적 요청은 메일로 받은 조회 링크에서 확인하세요.',
      meta: '견적 진행은 접수 메일 참고',
      href: '/support',
      external: false,
      cta: '게시판 보기',
    },
  ];

  return (
    <>
      <PageHero
        eyebrow="contact"
        title={
          <>
            무엇이든 편하게
            <br />
            물어보세요<span style={{ color: 'var(--jsm-accent)' }}>.</span>
          </>
        }
        desc="견적 폼으로 남기시면 영업일 2일 안에 범위·기간·금액을 정리해 회신드립니다. 가벼운 질문은 문의 게시판이나 카카오톡이 편합니다."
      />

      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[1fr_1.5fr] lg:gap-12 lg:px-8 lg:py-24">
          {/* 채널 */}
          <div className="space-y-4">
            {channels.map((c) => (
              <a
                key={c.k}
                href={c.href}
                {...(c.external && c.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="group block rounded-2xl border p-6 transition-[border-color,box-shadow] duration-200 hover:border-[var(--jsm-accent)] hover:shadow-[0_24px_60px_-32px_rgba(15,23,42,0.35)]"
                style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}
              >
                <p className="font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {c.t}
                </p>
                <p className="mt-1.5 break-keep text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  {c.d}
                </p>
                <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm" style={{ borderColor: 'var(--jsm-line)' }}>
                  <span className="font-mono text-xs" style={{ color: 'var(--jsm-ink-faint)' }}>{c.meta}</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold transition-transform duration-200 group-hover:translate-x-0.5" style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}>
                    {c.cta}
                    <ArrowRight size={14} />
                  </span>
                </div>
              </a>
            ))}
            <p className="px-1 text-xs break-keep" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
              전화 010-3907-1392 · 가격이 궁금하면{' '}
              <Link href="/websites#compare" className="underline" style={{ color: 'var(--jsm-ink-soft)' }}>
                패키지 비교표
              </Link>
              를 먼저 확인해 보세요.
            </p>
          </div>

          {/* 견적 폼 */}
          <div id="form" className="scroll-mt-24 rounded-2xl border p-6 shadow-[0_24px_60px_-32px_rgba(15,23,42,0.3)] lg:p-8" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
            <p className="mb-6 text-xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
              견적 요청
            </p>
            <OutsourcingRequestForm key={`${pkgSlug ?? ''}-${demo ?? ''}-${plan ?? ''}`} context={context} />
          </div>
        </div>
      </section>
    </>
  );
}
