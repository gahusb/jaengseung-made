import Link from 'next/link';
import type { Metadata } from 'next';
import ScrollReveal from '@/app/components/deepfield/ScrollReveal';
import DemoGallery from '@/app/components/showroom/DemoGallery';
import PackageCards from '@/app/components/showroom/PackageCards';
import { ArrowRight, BTN_PRIMARY, BTN_SECONDARY, CheckMark, KOR_BODY, KOR_TIGHT, MinusMark, PageHero, SectionHeading } from '@/app/components/ui-kit';
import { PRICE_TAX_NOTE, WEBSITE_PACKAGES, formatPackagePrice, type PackageSlug } from '@/lib/website-packages';

// 웹사이트 제작 — 메인 상품 페이지. 패키지 카드 → 비교표 → 업종별 예시 갤러리 → 맞춤 개발 안내.

export const metadata: Metadata = {
  title: '웹사이트 제작',
  description:
    '홈페이지·랜딩·쇼핑몰·예약·대시보드 웹사이트 제작. 실제 동작하는 예시를 보고 고르고, 익스프레스 99,000원부터 공개 가격으로 시작합니다.',
  alternates: { canonical: '/websites' },
};

type Cell = boolean | string;

// 비교표 — 행: 항목, 열: 패키지 순서(WEBSITE_PACKAGES)
const COMPARE: { label: string; values: Record<PackageSlug, Cell> }[] = [
  { label: '제작 기간', values: { express: '3영업일', landing: '1주', brand: '2~3주', commerce: '3~5주', webapp: '4주~' } },
  { label: '페이지 수', values: { express: '1', landing: '1', brand: '5 내외', commerce: '흐름 전체', webapp: '협의' } },
  { label: '무상 수정', values: { express: '1회', landing: '2회', brand: '2회', commerce: '2회', webapp: '2회' } },
  { label: '맞춤 디자인', values: { express: false, landing: true, brand: true, commerce: true, webapp: true } },
  { label: '모바일 반응형', values: { express: true, landing: true, brand: true, commerce: true, webapp: true } },
  { label: '문의·신청 폼', values: { express: false, landing: true, brand: true, commerce: true, webapp: true } },
  { label: '게시판 + 관리자 화면', values: { express: false, landing: false, brand: true, commerce: true, webapp: true } },
  { label: '회원가입·로그인', values: { express: false, landing: false, brand: false, commerce: true, webapp: true } },
  { label: '결제·예약', values: { express: false, landing: false, brand: false, commerce: true, webapp: '옵션' } },
  { label: '데이터 대시보드', values: { express: false, landing: false, brand: false, commerce: false, webapp: true } },
  { label: '오픈 후 무상 하자보수', values: { express: '30일', landing: '30일', brand: '30일', commerce: '30일', webapp: '30일' } },
];

function CellView({ v }: { v: Cell }) {
  if (v === true) {
    return (
      <span className="inline-flex justify-center" style={{ color: 'var(--jsm-accent)' }} aria-label="포함">
        <CheckMark size={16} />
      </span>
    );
  }
  if (v === false) {
    return (
      <span className="inline-flex justify-center" style={{ color: 'var(--jsm-line)' }} aria-label="미포함">
        <MinusMark size={16} />
      </span>
    );
  }
  return <span>{v}</span>;
}

export default function WebsitesPage() {
  return (
    <>
      <PageHero
        eyebrow="website"
        title={
          <>
            목적에 맞는 웹사이트,
            <br />
            정해진 가격으로<span style={{ color: 'var(--jsm-accent)' }}>.</span>
          </>
        }
        desc="가게 소개부터 쇼핑몰·업무용 대시보드까지 다섯 가지 패키지로 정리했습니다. 예시를 열어 보고, 가장 가까운 패키지로 문의하세요."
      >
        <div className="mt-9 flex flex-col gap-3 sm:flex-row">
          <Link href="#examples" className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
            예시 사이트 보기
            <ArrowRight />
          </Link>
          <Link href="/contact" className={BTN_SECONDARY} style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', ...KOR_BODY }}>
            무료 견적 문의
          </Link>
        </div>
      </PageHero>

      {/* ─── 패키지 카드 ─── */}
      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading eyebrow="packages" title="다섯 가지 패키지" desc={`표시 가격은 모두 ${PRICE_TAX_NOTE} 최종 금액입니다. 도메인 구매비는 별도이고, 범위가 커지면 상담 후 확정 견적을 드립니다.`} />
          </ScrollReveal>
          <div className="mt-12">
            <PackageCards />
          </div>
        </div>
      </section>

      {/* ─── 비교표 ─── */}
      <section id="compare" className="scroll-mt-20" style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading eyebrow="compare" title="한눈에 비교" desc={`가격은 ${PRICE_TAX_NOTE}입니다.`} />
          </ScrollReveal>
          <div className="mt-10 overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--jsm-line)' }}>
            <table className="w-full min-w-[720px] border-collapse text-sm" style={KOR_BODY}>
              <thead>
                <tr style={{ background: 'var(--jsm-surface-alt)' }}>
                  <th scope="col" className="sticky left-0 px-5 py-4 text-left font-medium" style={{ color: 'var(--jsm-ink-soft)', background: 'var(--jsm-surface-alt)' }}>
                    항목
                  </th>
                  {WEBSITE_PACKAGES.map((p) => (
                    <th key={p.slug} scope="col" className="px-4 py-4 text-center" style={{ color: 'var(--jsm-ink)' }}>
                      <Link href={`/websites/${p.slug}`} className="block hover:text-[var(--jsm-accent)]">
                        <span className="block font-bold" style={KOR_TIGHT}>{p.name}</span>
                        <span className="mt-1 block text-base font-bold" style={{ color: 'var(--jsm-accent)' }}>{formatPackagePrice(p)}</span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row) => (
                  <tr key={row.label} className="border-t" style={{ borderColor: 'var(--jsm-line)' }}>
                    <th scope="row" className="sticky left-0 px-5 py-3.5 text-left font-medium" style={{ color: 'var(--jsm-ink)', background: 'var(--jsm-surface)' }}>
                      {row.label}
                    </th>
                    {WEBSITE_PACKAGES.map((p) => (
                      <td key={p.slug} className="px-4 py-3.5 text-center" style={{ color: 'var(--jsm-ink-soft)' }}>
                        <CellView v={row.values[p.slug]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── 예시 갤러리 ─── */}
      <section id="examples" className="scroll-mt-20" style={{ background: 'var(--jsm-surface-alt)' }}>
        {/* 하위 호환: 구 /showcase·/outsourcing#showcase 링크 */}
        <div id="showcase" className="scroll-mt-20" />
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-24">
          <ScrollReveal>
            <SectionHeading
              eyebrow="examples"
              title="업종별 예시 사이트"
              desc="모두 실제로 동작합니다. 카드를 눌러 새 탭에서 열어 보세요."
            />
          </ScrollReveal>
          <div className="mt-10">
            <DemoGallery />
          </div>
        </div>
      </section>

      {/* ─── 맞춤 개발 안내 ─── */}
      <section style={{ background: 'var(--jsm-surface)' }}>
        <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 lg:py-20">
          <div className="flex flex-col gap-6 rounded-2xl border p-8 lg:flex-row lg:items-center lg:justify-between lg:p-10" style={{ borderColor: 'var(--jsm-line)' }}>
            <div>
              <h2 className="break-keep text-2xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                패키지에 딱 맞는 게 없나요?
              </h2>
              <p className="mt-2 break-keep leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                업무 자동화·봇·API처럼 웹사이트 밖의 개발도 맞춤으로 진행합니다.
              </p>
            </div>
            <Link href="/custom" className={BTN_SECONDARY} style={{ color: 'var(--jsm-ink)', borderColor: 'var(--jsm-line)', ...KOR_BODY }}>
              맞춤 개발 보기
              <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
