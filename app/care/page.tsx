import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import CareFinder from './CareFinder';
import RevealRoot from './RevealRoot';
import { CARE_CHAT_PLANS, CARE_CONTENT_PLANS, CARE_TERMS, formatWon, type CarePlan } from '@/lib/care-plans';

// 운영 대행 — 상담 대행 + 콘텐츠 대행 (2026-11-06). 가격·조건은 lib/care-plans.ts 단일 소스.
// 디자인 시스템(design-system/DESIGN.md)만 쓴다: 중립 흰색 바탕 · navy 면 · 황동 행동 · 알약 버튼 · 등장 연출은 결과물 단 한 곳.

export const metadata: Metadata = {
  title: '운영 대행',
  description:
    '카카오톡·홈페이지 손님 문의 답장과 인스타 카드뉴스·쇼츠 제작을 대신 운영합니다. AI를 몰라도 됩니다. 월 99,000원부터, VAT 포함, 첫 30일 환불 보장.',
  alternates: { canonical: '/care' },
};

const order = (n: number) => ({ '--reveal-order': n }) as CSSProperties;

function Check() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-1 flex-none text-primary">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function PainIcon({ children }: { children: ReactNode }) {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none text-navy">
      {children}
    </svg>
  );
}

const PAINS = [
  {
    title: '일하느라 카톡 답장을 놓친다',
    body: '답이 늦으면 손님은 다른 가게에 다시 묻습니다.',
    href: '#chat',
    to: '상담 대행',
    icon: (
      <>
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
        <path d="M12 8v4l2.5 1.5" />
      </>
    ),
  },
  {
    title: '같은 질문에 매일 같은 답을 친다',
    body: '가격, 주차, 영업시간, 예약 방법.',
    href: '#chat',
    to: '상담 대행',
    icon: (
      <>
        <path d="M4 12a8 8 0 0 1 13.7-5.6L20 9" />
        <path d="M20 4v5h-5" />
        <path d="M20 12a8 8 0 0 1-13.7 5.6L4 15" />
        <path d="M4 20v-5h5" />
      </>
    ),
  },
  {
    title: '인스타는 해야 하는데 올릴 게 없다',
    body: '찍어 둔 사진은 많은데 만들 시간이 없습니다.',
    href: '#content',
    to: '콘텐츠 대행',
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="9" cy="9" r="2" />
        <path d="M21 15l-5-5L5 21" />
      </>
    ),
  },
  {
    title: 'AI가 좋다는데 어디서부터 할지 모른다',
    body: '배울 시간도, 맡길 사람도 없습니다.',
    href: '#steps',
    to: '맡기는 방법',
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" />
        <path d="M12 17h.01" />
      </>
    ),
  },
];

const BEFORE_AFTER = [
  {
    scene: '밤 10시에 온 "내일 예약 돼요?"',
    now: '다음 날 아침에 보고 답장합니다. 그사이 손님은 다른 곳을 찾습니다.',
    after: 'AI가 바로 빈 시간을 안내하고, 확정이 필요한 건 사장님께 넘깁니다.',
  },
  {
    scene: '가격·주차·영업시간 질문',
    now: '손님이 물을 때마다 같은 답을 직접 칩니다.',
    after: '가게 자료를 보고 AI가 답합니다. 사장님은 손을 대지 않습니다.',
  },
  {
    scene: '인스타 게시물',
    now: '바쁜 주에는 몇 주씩 비어 있습니다.',
    after: '한 달 치 계획표대로 카드뉴스와 쇼츠가 준비됩니다.',
  },
];

const STEPS = [
  { title: '가게 자료 보내기', body: '가격표, 자주 받는 질문, 사진. 카톡으로 찍어 보내셔도 됩니다.' },
  { title: '1주일 동안 써 보기', body: '직접 질문해 보고 마음에 안 드는 답과 시안을 알려 주세요.' },
  { title: '매주 리포트 보기', body: '넘겨받은 문의만 확인하시면 됩니다.' },
];

const FAQ = [
  {
    q: '카카오에도 AI 응대 기능이 있다던데요?',
    a: '맞습니다. 카카오톡 채널의 「카나나 상담매니저」는 채널에 올린 가게 정보로 답합니다. 그것으로 충분한 가게는 입문 상품으로 세팅만 해 드립니다(카카오 쪽 이용 요금은 카카오 정책을 따릅니다). 예약·주문 조회, 매주 점검, 홈페이지 상담창이 필요하면 운영형·연동형이 맞습니다.',
  },
  {
    q: 'AI가 틀린 답을 하면 어떻게 하나요?',
    a: '가게 자료에 없는 내용은 지어내지 않고 사장님 확인이 필요하다고 답한 뒤 연락처를 안내합니다. 매주 상담 기록을 점검해 틀린 답이 나온 자료를 고칩니다.',
  },
  { q: '컴퓨터를 잘 몰라도 쓸 수 있나요?', a: '됩니다. 사장님은 자료를 카톡으로 보내고 리포트를 읽기만 하시면 됩니다. 설치와 연결은 저희가 합니다.' },
  {
    q: '손님 개인정보는 어떻게 다루나요?',
    a: `상담 기록은 답변 점검에만 쓰고 ${CARE_TERMS.retentionDays}일이 지나면 지웁니다. 계약이 끝나면 30일 안에 모두 지웁니다. 계약할 때 개인정보 처리 위탁 내용을 함께 정합니다.`,
  },
  {
    q: '홈페이지에도 상담창을 붙일 수 있나요?',
    a: '운영형 이상은 카톡 상담봇과 같은 자료로 답하는 상담창을 홈페이지에 붙여 드립니다. 홈페이지에 코드 한 줄을 넣으면 되고, 쟁승메이드에서 만든 홈페이지는 설치까지 해 드립니다.',
  },
  { q: '중간에 상품을 바꿀 수 있나요?', a: '올리는 경우는 바로 바꾸고 남은 기간의 차액만 받습니다. 내리는 경우는 다음 갱신 때 바꿉니다.' },
];

function PlanRow({ plan, highlight }: { plan: CarePlan; highlight?: boolean }) {
  const monthly = plan.monthly ? `월 ${formatWon(plan.monthly)}` : formatWon(plan.once);
  const note =
    plan.monthly === 0
      ? '한 번만 · 월 이용료 없음'
      : plan.line === '상담 대행'
        ? `하루 약 ${formatWon(Math.round(plan.monthly / 30 / 10) * 10)} · ${plan.onceLabel} ${formatWon(plan.once)}${plan.onceFrom ? '부터' : ''}`
        : undefined;
  return (
    <li className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-line px-6 py-6 last:border-b-0 sm:px-8 ${highlight ? 'bg-paper-2' : ''}`}>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-title">
          {plan.name}
          {highlight && <span className="badge">처음이면 추천</span>}
        </p>
        <p className="mt-0.5 text-body-sm text-ink-2">{plan.summary}</p>
      </div>
      <div className="sm:text-right">
        <p className="font-display text-h2 tabular-nums">{monthly}</p>
        {note && <p className="text-caption text-ink-3">{note}</p>}
      </div>
    </li>
  );
}

export default function CarePage() {
  return (
    <RevealRoot>
      {/* 1. 첫 화면 — 무엇을 대신 하는지 + 바로 써 보는 구성 찾기 */}
      <section id="top" className="section-navy section-navy-fade scroll-mt-20 pb-section-sm pt-16 lg:pb-28 lg:pt-14">
        <div className="page grid items-center gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="flex min-w-0 flex-col gap-7">
            <h1 className="font-display text-h1 text-on-navy lg:text-display">손님 문의 답장과 인스타 게시물, 대신 해 드립니다</h1>
            <p className="max-w-prose text-body-lg text-on-navy">AI를 몰라도 됩니다. 가게 자료만 보내 주시면 세팅부터 매주 점검까지 저희가 합니다.</p>
            <ul className="flex flex-col gap-3">
              {['밤이나 쉬는 날에 온 카톡에도 바로 답합니다', '가격·예약·주차처럼 매일 받는 질문은 알아서 답합니다', '카드뉴스와 쇼츠를 매달 정해진 만큼 만들어 드립니다'].map((t) => (
                <li key={t} className="flex items-start gap-3 text-body-lg text-on-navy">
                  <Check />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <a className="link-more" href="#price">
                가격 전체 보기 <Chevron />
              </a>
              <span className="text-body-sm text-on-navy">VAT 포함 · 첫 {CARE_TERMS.refundDays}일 안에 그만두면 월 이용료 전액 환불</span>
            </div>
          </div>
          <CareFinder />
        </div>
      </section>

      {/* 2. 고민 찾기 — 카드 대신 줄 */}
      <section className="section bg-paper">
        <div className="page">
          <h2 className="font-display text-h2 lg:text-h1">이 중에 하나라도 해당하시나요?</h2>
          <ul className="mt-10 border-b border-line">
            {PAINS.map((p) => (
              <li key={p.title} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line py-7">
                <PainIcon>{p.icon}</PainIcon>
                <div className="min-w-0 flex-1 basis-80">
                  <p className="font-display text-h3">{p.title}</p>
                  <p className="mt-1 text-body-lg text-ink-2">{p.body}</p>
                </div>
                <a className="link-more flex-none" href={p.href}>
                  {p.to} <Chevron />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. 지금 → 맡긴 뒤 */}
      <section className="section section-sunk border-t border-line">
        <div className="page">
          <h2 className="font-display text-h2 lg:text-h1">맡기면 이렇게 달라집니다</h2>
          <div className="mt-10 border-b border-line">
            {BEFORE_AFTER.map((r) => (
              <div key={r.scene} className="grid gap-x-10 gap-y-4 border-t border-line py-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <p className="text-title">{r.scene}</p>
                <div>
                  <p className="text-label text-ink-3">지금</p>
                  <p className="mt-2 text-body-lg text-ink-2">{r.now}</p>
                </div>
                <div>
                  <p className="text-label text-primary-deep">맡긴 뒤</p>
                  <p className="mt-2 text-body-lg font-semibold">{r.after}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. 받아 보는 것 — 이 페이지의 등장 연출은 여기 한 곳 */}
      <section className="section section-fade border-t border-line">
        <div className="page flex flex-col gap-20 lg:gap-28">
          <h2 className="font-display text-h2 lg:text-h1">말 대신, 받아 보시는 것을 보여 드립니다</h2>

          <div id="chat" className="grid scroll-mt-20 items-center gap-10 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <h3 className="font-display text-h3 lg:text-h2">상담 대행: 손님 문의에 이렇게 답합니다</h3>
              <p className="max-w-prose text-body-lg text-ink-2">
                카카오톡 채널과 홈페이지 상담창에서 같은 가게 자료로 답합니다. 자료에 없는 건 지어내지 않고 사장님 연락처를 안내합니다.
              </p>
            </div>
            <figure className="reveal flex flex-col items-center gap-1" style={order(0)}>
              <Image
                src="/care/chat-demo.webp"
                width={872}
                height={1312}
                sizes="(min-width: 1024px) 436px, 90vw"
                alt="예시 공방 홈페이지 상담창. 손님이 토요일 물레 수업 시간과 주차를 묻자 수업 시간·가격과 공영주차장을 안내한 화면"
                className="h-auto w-full max-w-md"
              />
              <figcaption className="text-body-sm text-ink-3">실제 상담창 화면 · 예시 가게와 예시 대화</figcaption>
            </figure>
          </div>

          <div className="grid items-center gap-10 lg:grid-cols-2">
            <figure className="reveal panel order-2 overflow-hidden p-0 lg:order-1" style={order(0)}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4">
                <span className="text-title">주간 상담 리포트 · 예시 도자기 공방</span>
                <span className="badge">예시</span>
              </div>
              <div className="flex flex-col gap-5 px-6 py-5">
                <div>
                  <p className="text-label text-ink-2">많이 물어본 질문</p>
                  <ol className="mt-2 list-decimal pl-5">
                    <li>토요일 수업 시간</li>
                    <li>주차</li>
                    <li>완성품 받는 날</li>
                  </ol>
                </div>
                <div>
                  <p className="text-label text-ink-2">사장님께 넘긴 문의</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2">
                    15명 단체 수업 가능 여부 <span className="badge badge-warn">확인 필요</span>
                  </p>
                </div>
                <div>
                  <p className="text-label text-ink-2">이번 주에 고친 답변</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2">
                    택배 수령은 착불이라는 안내를 추가했습니다 <span className="badge badge-success">반영 완료</span>
                  </p>
                </div>
              </div>
            </figure>
            <div className="order-1 flex flex-col gap-4 lg:order-2">
              <h3 className="font-display text-h3 lg:text-h2">매주 리포트 한 장으로 확인합니다</h3>
              <p className="max-w-prose text-body-lg text-ink-2">
                많이 물은 질문, AI가 넘긴 문의, 고친 답변을 정리해 보내 드립니다. 사장님은 넘겨받은 문의만 처리하시면 됩니다.
              </p>
            </div>
          </div>

          <div id="content" className="flex scroll-mt-20 flex-col gap-6">
            <div className="flex max-w-prose flex-col gap-4">
              <h3 className="font-display text-h3 lg:text-h2">콘텐츠 대행: 카드뉴스와 쇼츠를 매달 계획표대로</h3>
              <p className="text-body-lg text-ink-2">가게 색과 로고로 만든 전용 틀에, 보내 주신 사진과 이번 달 소식을 넣어 만듭니다.</p>
            </div>
            <figure className="reveal -mx-gutter flex flex-col gap-2 lg:mx-0" style={order(0)}>
              <div className="overflow-x-auto px-gutter lg:px-0">
                <Image
                  src="/care/content-samples.webp"
                  width={2148}
                  height={757}
                  sizes="1074px"
                  alt="예시 공방 카드뉴스 세 장(토요일 원데이 2자리 남음, 물레 원데이 진행 순서, 완성품 받는 법)과 15초 쇼츠 구성표"
                  className="h-auto max-w-none"
                  style={{ width: 1074 }}
                />
              </div>
              <figcaption className="px-gutter text-body-sm text-ink-3 lg:px-0">
                예시 시안입니다. 실제 결과물은 가게 사진과 색으로 만듭니다. 촬영은 하지 않고, 보내 주신 사진·영상으로 만듭니다.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 5. 가격 */}
      <section id="price" className="section section-sunk scroll-mt-20 border-t border-line">
        <div className="page flex flex-col gap-10">
          <div>
            <h2 className="font-display text-h2 lg:text-h1">가격은 이렇게 시작합니다</h2>
            <p className="mt-3 max-w-prose text-body-lg text-ink-2">모든 금액 VAT 포함입니다. 건수 초과 같은 세부 조건은 맨 아래에서 펼쳐 볼 수 있습니다.</p>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div className="panel overflow-hidden p-0">
              <div className="border-b border-line px-6 py-5 sm:px-8">
                <p className="font-display text-h3">상담 대행</p>
                <p className="mt-1 text-body-sm text-ink-3">카톡·홈페이지 문의에 AI가 먼저 답합니다</p>
              </div>
              <ul>
                {CARE_CHAT_PLANS.map((p) => (
                  <PlanRow key={p.key} plan={p} highlight={p.key === 'operate'} />
                ))}
              </ul>
            </div>
            <div className="panel overflow-hidden p-0">
              <div className="border-b border-line px-6 py-5 sm:px-8">
                <p className="font-display text-h3">콘텐츠 대행</p>
                <p className="mt-1 text-body-sm text-ink-3">시작비 {formatWon(CARE_CONTENT_PLANS[0].once)}(처음 한 번) · 가게 전용 틀과 첫 달 계획표</p>
              </div>
              <ul>
                {CARE_CONTENT_PLANS.map((p) => (
                  <PlanRow key={p.key} plan={p} />
                ))}
              </ul>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="section-navy flex items-center gap-5 rounded-lg px-6 py-5">
              <span className="font-display text-h2 tabular-nums text-primary">{Math.round(CARE_TERMS.bundleDiscount * 100)}%</span>
              <p className="text-body-lg">상담과 콘텐츠를 함께 맡기면 월 이용료를 {Math.round(CARE_TERMS.bundleDiscount * 100)}% 할인합니다.</p>
            </div>
            <div className="section-navy flex items-center gap-5 rounded-lg px-6 py-5">
              <span className="font-display text-h2 tabular-nums text-primary">{CARE_TERMS.refundDays}일</span>
              <p className="text-body-lg">첫 {CARE_TERMS.refundDays}일 안에 그만두시면 월 이용료를 전액 돌려 드립니다.</p>
            </div>
          </div>
          <details className="group panel px-6 py-0 sm:px-8">
            <summary className="flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-4 py-5 text-title">
              계약 조건 자세히 보기
              <Chevron className="flex-none rotate-90 transition-transform duration-200 ease-standard group-open:-rotate-90" />
            </summary>
            <ul className="flex list-disc flex-col gap-2 pb-6 pl-5 text-body-sm text-ink-2">
              <li>
                {CARE_TERMS.contractMonths}개월 단위로 계약하고 {CARE_TERMS.contractMonths}개월 이용료를 먼저 받습니다. 갱신일 7일 전까지 알려 주시면 다음 기간 결제 없이 끝납니다.
              </li>
              <li>환불 보장은 월 이용료에 대한 것입니다. 설치비와 시작비는 이미 들어간 작업이라 돌려 드리지 않습니다.</li>
              <li>
                상담 건수: 운영형 월 {CARE_CHAT_PLANS[1].quota?.toLocaleString('ko-KR')}건, 연동형 월 {CARE_CHAT_PLANS[2].quota?.toLocaleString('ko-KR')}건 포함. 넘어도 답은 끊기지 않고, 넘긴 건수는 1,000건당{' '}
                {formatWon(CARE_TERMS.overagePer1000)}을 다음 달에 청구합니다.
              </li>
              <li>연동형 설치비는 연결할 예약·주문 시스템을 확인한 뒤 견적서로 확정합니다.</li>
              <li>
                콘텐츠는 편마다 수정 1회. AI로 만든 이미지·영상을 넣은 편은 그렇다고 표시합니다. 품질을 지키려고 동시에 {CARE_TERMS.contentCapacity}곳까지만 받습니다.
              </li>
              <li>운영형 이상은 홈페이지 상담창을 같은 자료로 붙여 드립니다.</li>
            </ul>
          </details>
        </div>
      </section>

      {/* 6. 사장님이 하실 일 */}
      <section id="steps" className="section scroll-mt-20 border-t border-line bg-paper">
        <div className="page">
          <h2 className="font-display text-h2 lg:text-h1">사장님이 하실 일은 세 가지뿐입니다</h2>
          <p className="mt-3 max-w-prose text-body-lg text-ink-2">나머지 세팅, 점검, 고치기는 저희가 합니다.</p>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3 border-t-2 border-ink pt-6">
                <span className="font-display text-h1 tabular-nums text-primary-deep">{i + 1}</span>
                <p className="font-display text-h3">{s.title}</p>
                <p className="text-body-lg text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 7. 자주 묻는 질문 */}
      <section className="section section-sunk border-t border-line">
        <div className="page max-w-4xl">
          <h2 className="font-display text-h2 lg:text-h1">자주 묻는 질문</h2>
          <div className="mt-8 border-t border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-4 py-6 text-title">
                  {f.q}
                  <Chevron className="flex-none rotate-90 transition-transform duration-200 ease-standard group-open:-rotate-90" />
                </summary>
                <p className="max-w-prose pb-6 text-body-lg text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 8. 마지막 행동 */}
      <section className="section section-navy section-navy-fade">
        <div className="page grid items-center gap-8 lg:grid-cols-[minmax(0,1.2fr)_auto]">
          <div>
            <h2 className="font-display text-h2 text-on-navy lg:text-h1">어떤 걸 맡길지 몰라도 괜찮습니다</h2>
            <p className="mt-4 max-w-prose text-body-lg text-on-navy">
              업종과 요즘 가장 귀찮은 일을 남겨 주시면 영업일 기준 2일 안에 맞는 구성과 견적을 보내 드립니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link className="btn btn-primary btn-lg" href="/contact?package=care#form">
              운영 대행 상담 신청
            </Link>
            <a className="link-more" href="#top">
              맞는 구성 다시 찾기 <Chevron />
            </a>
          </div>
        </div>
      </section>
    </RevealRoot>
  );
}
