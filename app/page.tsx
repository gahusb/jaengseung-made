import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { getListedProducts, type ProductRow } from '@/lib/supabase/product-files';
import { KAKAO_OPENCHAT_URL } from '@/lib/contact';

import ScrollReveal from './components/deepfield/ScrollReveal';
import CountUp from './components/deepfield/CountUp';
import HeroDemoRotator from './components/showroom/HeroDemoRotator';
import ScrollShowcase from './components/showroom/ScrollShowcase';
import PackageCards from './components/showroom/PackageCards';
import { ArrowRight, BTN_PRIMARY, BTN_SECONDARY, KOR_BODY, KOR_TIGHT, SectionHeading } from './components/ui-kit';

// 쟁승메이드 메인 — "보고 고르는 웹사이트 제작" 쇼룸 (서버 컴포넌트).
// 메인 상품 = 웹사이트 제작 패키지, 2순위 = 완성 소프트웨어, 실증 = Labs·운영 서비스.
// 섹션은 surface ↔ surface-alt 교차, 히어로 브라우저 프레임이 기억 포인트.

export const dynamic = 'force-dynamic';

const TRUST = [
  { v: '8종', t: '실제로 동작하는 예시 사이트' },
  { v: '15+', t: '직접 운영 중인 실서비스' },
  { v: '2일', t: '영업일 기준 견적 회신' },
];

const PROCESS = [
  { n: '01', t: '문의', d: '게시판·카카오톡·견적 폼 중 편한 곳으로 남겨 주세요. 아이디어 단계여도 괜찮습니다.' },
  { n: '02', t: '견적 회신', d: '영업일 2일 안에 범위·기간·금액을 정리한 견적서를 보내 드립니다.' },
  { n: '03', t: '제작·중간 확인', d: '미리보기 링크로 중간 결과를 확인하고, 진행 상황은 조회 페이지에서 언제든 봅니다.' },
  { n: '04', t: '오픈·하자보수', d: '도메인 연결까지 마치고 오픈합니다. 오픈 후 30일간 오류는 무상으로 고칩니다.' },
];

const PROOF = [
  { t: '주식 자동매매 시스템', d: '실시간 주문 집행과 체결·손익 리포트를 텔레그램으로 자동 전송합니다.' },
  { t: '부동산 청약 자동 매칭', d: '공고를 주기적으로 수집해 조건에 맞는 매물만 골라 즉시 알립니다.' },
  { t: 'AI 콘텐츠 파이프라인', d: '음악·영상·이미지 생성 워커를 큐 기반으로 상시 운영합니다.' },
];

const LABS = [
  { t: 'AI 사주', d: '생년월일시로 보는 사주 해석', href: '/work/saju' },
  { t: '타로 리딩', d: '3장 셔플과 AI 인사이트', href: '/tarot' },
  { t: 'AI 음악 스튜디오', d: '이야기를 가사와 음악으로', href: '/music' },
];

const FAQ = [
  { q: '가장 저렴하게 시작하려면요?', a: '익스프레스(99,000원)는 예시 디자인을 골라 로고·문구·사진만 바꿔 3영업일 안에 오픈합니다.' },
  { q: '표시된 가격에 부가세가 포함되나요?', a: '네. 사이트에 표시된 모든 가격은 VAT 포함 최종 금액입니다. 결제 단계에서 금액이 늘어나지 않습니다.' },
  { q: '도메인과 호스팅 비용은 따로인가요?', a: '도메인 구매비(연 1~2만 원 수준)는 별도이고, 호스팅은 트래픽이 많지 않다면 무료 플랜으로 세팅해 드립니다. 견적 단계에서 유지비까지 안내합니다.' },
  { q: '수정은 몇 번까지 되나요?', a: '익스프레스는 1회, 나머지 패키지는 합의한 범위 안에서 2회까지 무상입니다. 범위 밖 변경은 미리 금액을 안내하고 진행합니다.' },
  { q: '제가 직접 글이나 사진을 바꿀 수 있나요?', a: '브랜드·기업 사이트부터 공지·사례를 직접 올리는 관리자 화면을 함께 드립니다. 익스프레스는 요청 시 대신 반영해 드립니다.' },
  { q: '진행 상황은 어떻게 확인하나요?', a: '문의를 접수하면 진행 조회 링크를 메일로 보내 드립니다. 견적 확인·수락도 같은 링크에서 할 수 있습니다.' },
  { q: '결제는 어떻게 하나요?', a: '계좌이체로 진행합니다. 익스프레스는 착수 시 전액, 그 외 패키지는 착수금과 잔금으로 나눠 받습니다.' },
];

async function loadFeaturedProducts(): Promise<ProductRow[]> {
  try {
    const all = await getListedProducts(createAdminClient());
    return all.slice(0, 3);
  } catch (err) {
    console.error('[Home] getListedProducts failed, falling back to empty:', err);
    return [];
  }
}

export default async function Home() {
  const featuredProducts = await loadFeaturedProducts();

  return (
    <>
      {/* ─────────────────── 1. HERO ─────────────────── */}
      <section className="home-hero" style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-16 pb-14 lg:grid-cols-[1fr_1.1fr] lg:gap-14 lg:px-8 lg:pt-24 lg:pb-20">
          <div className="home-hero__copy">
            <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--jsm-accent)' }}>
              <span className="inline-block h-1 w-1 rounded-full" style={{ background: 'var(--jsm-accent)' }} />
              website · software
            </span>
            <h1
              className="mt-6 font-extrabold break-keep"
              style={{ color: 'var(--jsm-ink)', fontSize: 'clamp(2.2rem, 5.6vw, 3.6rem)', lineHeight: 1.12, letterSpacing: '-0.035em' }}
            >
              우리 가게·회사에 맞는
              <br />
              웹사이트, <span style={{ color: 'var(--jsm-accent)' }}>보고 고르세요</span>
            </h1>
            <p className="mt-6 max-w-xl break-keep text-lg leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
              랜딩부터 쇼핑몰·예약·대시보드까지. 실제로 동작하는 예시를 먼저 열어 보고, 정해진 가격으로 시작합니다.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/websites#examples" className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
                예시 사이트 보기
                <ArrowRight />
              </Link>
              <Link href="/contact" className={BTN_SECONDARY} style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', ...KOR_BODY }}>
                무료 견적 문의
              </Link>
            </div>
            <p className="mt-5 text-sm" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
              <span className="font-semibold" style={{ color: 'var(--jsm-ink)' }}>익스프레스 99,000원</span>부터 · VAT 포함 · 3영업일 오픈
            </p>
          </div>

          <div className="home-hero__visual">
            <HeroDemoRotator />
          </div>
        </div>

        {/* 신뢰 스트립 */}
        <div className="mx-auto max-w-6xl px-6 pb-16 lg:px-8 lg:pb-20">
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border sm:grid-cols-3" style={{ borderColor: 'var(--jsm-line)', background: 'var(--jsm-line)' }}>
            {TRUST.map((s) => (
              <div key={s.t} className="flex items-baseline gap-3 px-6 py-5" style={{ background: 'var(--jsm-surface)' }}>
                <span className="text-2xl font-bold" style={{ color: 'var(--jsm-accent)', letterSpacing: '-0.03em' }}>
                  {s.v}
                </span>
                <span className="break-keep text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  {s.t}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─────────────────── 2. 패키지 ─────────────────── */}
      <section className="home-packages" style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading eyebrow="packages" title="목적과 예산에 맞춰 고르세요" desc="가격은 공개합니다. 필요한 만큼만 고르면 됩니다." />
              <Link href="/websites#compare" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-[var(--jsm-accent-hover)]" style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}>
                패키지 비교표
                <ArrowRight />
              </Link>
            </div>
          </ScrollReveal>
          <div className="mt-12">
            <PackageCards compact />
          </div>
        </div>
      </section>

      {/* ─────────────────── 3. 스크롤 쇼케이스 ─────────────────── */}
      <section className="home-showcase" style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
          <ScrollReveal>
            <SectionHeading
              eyebrow="examples"
              title="화면을 넘겨 보듯, 결과물을 보세요"
              desc="가게 사이트부터 쇼핑몰, 운영 대시보드까지. 스크롤하면서 살펴보고, 궁금한 예시는 직접 열어 보세요."
            />
          </ScrollReveal>
          <div className="mt-12 lg:mt-16">
            <ScrollShowcase />
          </div>
          <div className="mt-10 flex justify-center">
            <Link href="/websites#examples" className={BTN_SECONDARY} style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', ...KOR_BODY }}>
              예시 8종 전체 보기
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* ─────────────────── 4. 소프트웨어 (있을 때만) ─────────────────── */}
      {featuredProducts.length > 0 && (
        <section style={{ background: 'var(--jsm-surface-alt)' }}>
          <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
            <ScrollReveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionHeading eyebrow="software" title="설치해서 바로 쓰는 소프트웨어" desc="직접 운영하며 다듬은 도구입니다. 구매 후 버튼 한 번으로 내려받습니다." />
                <Link href="/software" className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-[var(--jsm-accent-hover)]" style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}>
                  전체 보기
                  <ArrowRight />
                </Link>
              </div>
            </ScrollReveal>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {featuredProducts.map((p, i) => (
                <ScrollReveal key={p.id} delay={i * 100}>
                  <Link
                    href={`/software/${p.id}`}
                    className="group flex h-full flex-col rounded-2xl border p-7 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-[var(--jsm-accent)] hover:shadow-[0_24px_60px_-32px_rgba(15,23,42,0.4)]"
                    style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}
                  >
                    <h3 className="break-keep text-lg font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                      {p.name}
                    </h3>
                    {p.description && (
                      <p className="mt-2.5 flex-1 break-keep text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                        {p.description}
                      </p>
                    )}
                    <div className="mt-6 flex items-center justify-between border-t pt-5" style={{ borderColor: 'var(--jsm-line)' }}>
                      <span className="text-lg font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                        &#8361;{p.price.toLocaleString('ko-KR')}
                        <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--jsm-ink-faint)' }}>VAT 포함</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold group-hover:text-[var(--jsm-accent-hover)]" style={{ color: 'var(--jsm-accent)', ...KOR_BODY }}>
                        자세히
                        <ArrowRight />
                      </span>
                    </div>
                  </Link>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─────────────────── 5. 진행 방식 ─────────────────── */}
      <section style={{ background: featuredProducts.length > 0 ? 'var(--jsm-surface)' : 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
          <ScrollReveal>
            <SectionHeading eyebrow="process" title="문의부터 오픈까지, 네 단계" />
          </ScrollReveal>
          <div className="relative mt-12">
            <span aria-hidden className="absolute left-[12%] right-[12%] top-7 hidden h-px lg:block" style={{ background: 'var(--jsm-line)' }} />
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS.map((s, i) => (
                <ScrollReveal key={s.n} delay={i * 100}>
                  <div className="relative h-full rounded-2xl border p-7 lg:p-8" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
                    <span
                      className="relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full font-mono text-sm font-bold"
                      style={{ color: 'var(--jsm-accent)', background: 'var(--jsm-surface)', boxShadow: 'inset 0 0 0 1px var(--jsm-line)' }}
                    >
                      {s.n}
                    </span>
                    <h3 className="mt-5 break-keep text-lg font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                      {s.t}
                    </h3>
                    <p className="mt-2 break-keep text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                      {s.d}
                    </p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────── 6. 운영 실증 + Labs (navy) ─────────────────── */}
      <section style={{ background: 'var(--jsm-navy)' }}>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
          <ScrollReveal>
            <SectionHeading
              light
              eyebrow="in production"
              title="만들고 끝내지 않습니다. 직접 운영합니다"
              desc="아래 서비스는 모두 쟁승메이드가 직접 만들어 매일 운영하는 시스템입니다. 의뢰하신 사이트도 같은 방식으로 만듭니다."
            />
          </ScrollReveal>

          <div className="mt-12 grid gap-px overflow-hidden rounded-2xl sm:grid-cols-3" style={{ background: 'rgba(255,255,255,0.1)' }}>
            <div className="px-8 py-9" style={{ background: 'var(--jsm-navy)' }}>
              <p className="text-4xl font-bold text-white lg:text-5xl" style={{ letterSpacing: '-0.03em' }}>
                <CountUp to={15} suffix="+" />
              </p>
              <p className="mt-2 text-sm text-white/60" style={KOR_BODY}>직접 운영 중인 실서비스</p>
            </div>
            <div className="px-8 py-9" style={{ background: 'var(--jsm-navy)' }}>
              <p className="text-4xl font-bold text-white lg:text-5xl" style={{ letterSpacing: '-0.03em' }}>24/7</p>
              <p className="mt-2 text-sm text-white/60" style={KOR_BODY}>무중단 운영</p>
            </div>
            <div className="px-8 py-9" style={{ background: 'var(--jsm-navy)' }}>
              <p className="text-4xl font-bold text-white lg:text-5xl" style={{ letterSpacing: '-0.03em' }}>1인</p>
              <p className="mt-2 text-sm text-white/60" style={KOR_BODY}>기획부터 운영까지 한 사람이 책임</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {PROOF.map((p, i) => (
              <ScrollReveal key={p.t} delay={i * 100}>
                <div className="h-full rounded-2xl border p-7" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
                  <h3 className="break-keep text-lg font-bold text-white" style={KOR_TIGHT}>{p.t}</h3>
                  <p className="mt-2.5 break-keep text-sm leading-relaxed text-white/65" style={KOR_BODY}>{p.d}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>

          <div className="mt-14 border-t pt-10" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/60">labs</p>
                <p className="mt-2 break-keep text-xl font-bold text-white" style={KOR_TIGHT}>
                  직접 만든 서비스를 무료로 체험해 보세요
                </p>
              </div>
              <Link href="/labs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white" style={KOR_BODY}>
                Labs 전체
                <ArrowRight />
              </Link>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {LABS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="group flex items-center justify-between gap-4 rounded-xl px-5 py-4 transition-colors duration-200 hover:bg-white/10"
                  style={{ background: 'rgba(255,255,255,0.06)' }}
                >
                  <span>
                    <span className="block font-semibold text-white" style={KOR_TIGHT}>{l.t}</span>
                    <span className="mt-0.5 block text-sm text-white/60" style={KOR_BODY}>{l.d}</span>
                  </span>
                  <span className="text-white/60 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-white">
                    <ArrowRight />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────── 7. FAQ + CTA ─────────────────── */}
      <section style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 py-20 lg:px-8 lg:py-28">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
            <ScrollReveal>
              <SectionHeading eyebrow="faq" title="자주 묻는 질문" desc="더 궁금한 점은 문의 게시판이나 카카오톡으로 편하게 물어보세요." />
            </ScrollReveal>
            <div className="space-y-3">
              {FAQ.map((item) => (
                <details key={item.q} className="group overflow-hidden rounded-2xl border" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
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

          <ScrollReveal className="mt-20 lg:mt-28">
            <div className="rounded-3xl px-8 py-14 lg:px-16 lg:py-16" style={{ background: 'var(--jsm-surface-alt)', boxShadow: 'inset 0 0 0 1px var(--jsm-line)' }}>
              <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <h2 className="break-keep text-3xl font-bold leading-tight lg:text-[2.4rem]" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                    어떤 패키지가 맞을지 모르겠다면
                  </h2>
                  <p className="mt-4 break-keep text-lg leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                    하고 싶은 것만 알려 주세요. 맞는 구성과 예상 비용을 무료로 정리해 드립니다.
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
                  <Link href="/contact" className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
                    무료 견적 받기
                    <ArrowRight />
                  </Link>
                  <a
                    href={KAKAO_OPENCHAT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={BTN_SECONDARY}
                    style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', background: 'var(--jsm-surface)', ...KOR_BODY }}
                  >
                    카카오톡 1:1 상담
                  </a>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
