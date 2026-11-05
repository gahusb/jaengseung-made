/** 운영 대행(/care) 상품 단일 소스 — 상담 대행 + 콘텐츠 대행 (2026-11-06 CEO 구조 확정, 금액은 HR 가안).
 *  /care 가격표 · 구성 찾기 · /contact?package=care&plan=… 프리필이 모두 이 파일을 참조한다.
 *  금액 변경은 이 파일만 고친다. 표시가 = VAT 포함 최종 금액(website-packages.ts 의 PRICE_TAX_NOTE 와 같은 원칙). */

export type CareChatKey = 'starter' | 'operate' | 'connect';
export type CareContentKey = 'light' | 'standard' | 'pro';
export type CarePlanKey = CareChatKey | CareContentKey;

export interface CarePlan {
  key: CarePlanKey;
  line: '상담 대행' | '콘텐츠 대행';
  name: string;
  /** 한 줄 설명 */
  summary: string;
  /** 월 이용료(원). 0 이면 월 이용료 없음 */
  monthly: number;
  /** 처음 한 번 내는 돈(설치비·세팅비·시작비) */
  once: number;
  onceLabel: '설치비' | '세팅비' | '시작비';
  /** true 면 처음 한 번 금액에 "부터" — 연결할 시스템을 본 뒤 견적서로 확정 */
  onceFrom?: boolean;
  /** 상담 대행: 월 포함 상담 건수 */
  quota?: number;
}

export const CARE_CHAT_PLANS: CarePlan[] = [
  { key: 'starter', line: '상담 대행', name: '입문', summary: '카카오 기본 AI 응대(카나나)를 대신 세팅', monthly: 0, once: 99_000, onceLabel: '세팅비' },
  { key: 'operate', line: '상담 대행', name: '운영형', summary: '가게 자료로 답하고 매주 점검·리포트', monthly: 99_000, once: 390_000, onceLabel: '설치비', quota: 1_000 },
  { key: 'connect', line: '상담 대행', name: '연동형', summary: '예약·주문 시스템까지 직접 조회', monthly: 199_000, once: 890_000, onceLabel: '설치비', onceFrom: true, quota: 3_000 },
];

export const CARE_CONTENT_PLANS: CarePlan[] = [
  { key: 'light', line: '콘텐츠 대행', name: '라이트', summary: '카드뉴스 월 8편', monthly: 199_000, once: 99_000, onceLabel: '시작비' },
  { key: 'standard', line: '콘텐츠 대행', name: '스탠다드', summary: '카드뉴스 월 8편 + 쇼츠 월 4편', monthly: 399_000, once: 99_000, onceLabel: '시작비' },
  { key: 'pro', line: '콘텐츠 대행', name: '프로', summary: '카드뉴스 12편 + 쇼츠 8편 + 업로드까지', monthly: 699_000, once: 99_000, onceLabel: '시작비' },
];

/** 계약 조건 — 페이지 문구와 계산이 같은 값을 쓴다 */
export const CARE_TERMS = {
  bundleDiscount: 0.1, // 상담(운영형 이상) + 콘텐츠를 함께 맡기면 월 이용료 10% 할인
  overagePer1000: 33_000, // 상담 건수 초과 1,000건당
  refundDays: 30, // 첫 30일 안 해지 시 월 이용료 전액 환불(처음 한 번 금액 제외)
  contractMonths: 3, // 3개월 단위 계약·선결제
  retentionDays: 90, // 상담 기록 보관
  contentCapacity: 5, // 콘텐츠 대행 동시 수용
} as const;

const ALL_PLANS = [...CARE_CHAT_PLANS, ...CARE_CONTENT_PLANS];

export function getCarePlan(key: string): CarePlan | undefined {
  return ALL_PLANS.find((p) => p.key === key);
}

export function formatWon(n: number): string {
  return `${n.toLocaleString('ko-KR')}원`;
}

/** 구성 찾기 질문 — id 는 recommendCare 의 입력 키 */
export const CARE_QUESTIONS = [
  { id: 'replyLate', text: '일하느라 카톡·전화 답장이 자주 밀린다' },
  { id: 'bookings', text: '예약 가능 시간이나 주문 상태를 묻는 문의가 많다' },
  { id: 'noPosts', text: '인스타에 올릴 게시물을 만들 시간이 없다' },
  { id: 'wantShorts', text: '짧은 영상(쇼츠·릴스)도 올리고 싶다' },
] as const;

export type CareQuestionId = (typeof CARE_QUESTIONS)[number]['id'];
export type CarePicks = Partial<Record<CareQuestionId, boolean>>;

export interface CareRecommendation {
  plans: CarePlan[];
  /** 할인 전 월 합계 */
  monthlySum: number;
  /** 할인 후 월 합계 */
  monthly: number;
  bundle: boolean;
  once: number;
  onceFrom: boolean;
  /** 하루 금액(30일 기준, 10원 단위 반올림) */
  perDay: number;
}

/** 고른 고민 → 맞는 구성. 예약·주문 문의가 있으면 연동형, 답장이 밀리면 운영형. 쇼츠를 원하면 스탠다드, 게시물만이면 라이트. */
export function recommendCare(picks: CarePicks): CareRecommendation {
  const chat = picks.bookings ? getCarePlan('connect') : picks.replyLate ? getCarePlan('operate') : undefined;
  const content = picks.wantShorts ? getCarePlan('standard') : picks.noPosts ? getCarePlan('light') : undefined;
  const plans = [chat, content].filter((p): p is CarePlan => Boolean(p));
  return summarize(plans);
}

function summarize(plans: CarePlan[]): CareRecommendation {
  const hasChatMonthly = plans.some((p) => p.line === '상담 대행' && p.monthly > 0);
  const hasContent = plans.some((p) => p.line === '콘텐츠 대행');
  const bundle = hasChatMonthly && hasContent;
  const monthlySum = plans.reduce((s, p) => s + p.monthly, 0);
  const monthly = bundle ? Math.round(monthlySum * (1 - CARE_TERMS.bundleDiscount)) : monthlySum;
  return {
    plans,
    monthlySum,
    monthly,
    bundle,
    once: plans.reduce((s, p) => s + p.once, 0),
    onceFrom: plans.some((p) => p.onceFrom),
    perDay: Math.round(monthly / 30 / 10) * 10,
  };
}

/** /contact?package=care&plan=operate,light → 고른 구성(상담 1개·콘텐츠 1개까지). 모르는 키는 버린다. */
export function parseCarePlanParam(param: string | undefined): CareRecommendation {
  const keys = (param ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const chat = keys.map(getCarePlan).find((p) => p?.line === '상담 대행');
  const content = keys.map(getCarePlan).find((p) => p?.line === '콘텐츠 대행');
  return summarize([chat, content].filter((p): p is CarePlan => Boolean(p)));
}

export function carePlanParam(rec: CareRecommendation): string {
  return rec.plans.map((p) => p.key).join(',');
}
