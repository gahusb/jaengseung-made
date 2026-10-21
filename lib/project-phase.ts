/**
 * 외주 프로젝트 진행 단계 — 견적 수락 이후 계약·제작·납품·검수·잔금 상태 머신.
 * DB: quotes.phase (supabase/migrations/2026-10-13-outsourcing-contract.sql CHECK 와 동기)
 *
 * 원칙 (CEO 2026-10-13)
 *  - 모든 단계 전환은 관리자가 확인해 처리한다. 고객은 검수 의견(완료 / 수정 요청)만 제출한다.
 *  - 착수금 비율은 견적서마다 관리자가 정한다 (기본 30%, 잔금은 나머지).
 *  - 무상 수정 횟수를 넘는 수정은 유지보수 재계약. 검수 기한이 지나면 고객 검수 요청은 무효.
 */
export type ProjectPhase =
  | 'awaiting_deposit' | 'in_progress' | 'delivered' | 'review_submitted' | 'awaiting_balance' | 'completed';

export const PROJECT_PHASE: Record<ProjectPhase, { label: string }> = {
  awaiting_deposit: { label: '착수금 입금 대기' },
  in_progress:      { label: '제작 중' },
  delivered:        { label: '납품 · 검수 대기' },
  review_submitted: { label: '검수 의견 확인 중' },
  awaiting_balance: { label: '잔금 입금 대기' },
  completed:        { label: '완료' },
};

export function isProjectPhase(v: unknown): v is ProjectPhase {
  return typeof v === 'string' && v in PROJECT_PHASE;
}

/** 견적서 기본 계약 조건 — 관리자가 견적서마다 조정 */
export const DEFAULT_CONTRACT_TERMS = { depositRate: 30, freeRevisions: 2, reviewDays: 7 } as const;

/** 관리자 처리 — 허용 출발 단계와 도착 단계 */
export const ADMIN_PROJECT_ACTIONS = {
  confirm_deposit:  { from: ['awaiting_deposit'], to: 'in_progress', label: '착수금 입금 확인' },
  deliver:          { from: ['in_progress'], to: 'delivered', label: '납품 등록' },
  confirm_revision: { from: ['review_submitted'], to: 'in_progress', label: '수정 요청 확인' },
  confirm_review:   { from: ['delivered', 'review_submitted'], to: 'awaiting_balance', label: '검수 완료 확인' },
  confirm_balance:  { from: ['awaiting_balance'], to: 'completed', label: '잔금 입금 확인' },
} as const satisfies Record<string, { from: readonly ProjectPhase[]; to: ProjectPhase; label: string }>;

export type AdminProjectAction = keyof typeof ADMIN_PROJECT_ACTIONS;

export function isAdminProjectAction(v: unknown): v is AdminProjectAction {
  return typeof v === 'string' && v in ADMIN_PROJECT_ACTIONS;
}

export function canApply(action: AdminProjectAction, phase: unknown): boolean {
  return (ADMIN_PROJECT_ACTIONS[action].from as readonly unknown[]).includes(phase);
}

/** 착수금·잔금 분할 — 착수금은 원 단위 반올림, 잔금은 나머지 (합계 = 계약 금액) */
export function splitPayment(total: number, depositRate: number): { deposit: number; balance: number } {
  const deposit = Math.round((total * depositRate) / 100);
  return { deposit, balance: total - deposit };
}

/** 관리자 견적 수정 입력의 계약 조건 검증 — 잘못된 필드명, 없으면 null */
export function invalidContractTerm(body: Record<string, unknown>): string | null {
  const rules: Record<string, [number, number]> = {
    deposit_rate: [0, 100],
    free_revisions: [0, Number.MAX_SAFE_INTEGER],
    review_days: [1, Number.MAX_SAFE_INTEGER],
  };
  for (const [key, [min, max]] of Object.entries(rules)) {
    if (!(key in body)) continue;
    const v = body[key];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) return key;
  }
  return null;
}

/** 납품일 + 검수 기한(일) */
export function reviewDueAt(deliveredAt: Date, reviewDays: number): string {
  return new Date(deliveredAt.getTime() + reviewDays * 86_400_000).toISOString();
}

export function isReviewExpired(dueAt: string | null | undefined, now = Date.now()): boolean {
  return !!dueAt && new Date(dueAt).getTime() < now;
}
