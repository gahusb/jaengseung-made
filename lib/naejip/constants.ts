/** 내집노트 공통 상수·타입 — 클라이언트에서도 import 한다(서버 전용 의존성 금지). */

export const LEDGER_STAGES = ['pre_contract', 'contract_to_balance'] as const;
export type LedgerStage = (typeof LEDGER_STAGES)[number];
export const LEDGER_STAGE_LABEL: Record<LedgerStage, string> = {
  pre_contract: '① 계약 전 예산',
  contract_to_balance: '② 계약 ~ 잔금',
};

export const DIRECTIONS = ['in', 'out'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const DIRECTION_LABEL: Record<Direction, string> = { in: '들어오는 돈', out: '나가는 돈' };

/** 볼트 장부 표시 ✅ 확정 · 🔢 계산 · 🟡 확인 필요 · 🔨 견적 대기 와 같은 뜻 */
export const LEDGER_STATUSES = ['fixed', 'calculated', 'to_confirm', 'awaiting_quote'] as const;
export type LedgerStatus = (typeof LEDGER_STATUSES)[number];
export const LEDGER_STATUS_LABEL: Record<LedgerStatus, string> = {
  fixed: '확정',
  calculated: '계산',
  to_confirm: '확인 필요',
  awaiting_quote: '견적 대기',
};

export const CHECKLIST_STAGES = [
  'pre_contract', 'agreement', 'permit', 'contract', 'lease_end', 'interim', 'balance', 'after',
] as const;
export type ChecklistStage = (typeof CHECKLIST_STAGES)[number];
export const CHECKLIST_STAGE_LABEL: Record<ChecklistStage, string> = {
  pre_contract: '계약 전',
  agreement: '약정',
  permit: '토지거래허가',
  contract: '본계약',
  lease_end: '전세 해지',
  interim: '중도금',
  balance: '잔금',
  after: '잔금 뒤',
};

export interface NaejipHome {
  id: string;
  user_id: string;
  name: string;
  purchase_price: number | null;
  ltv_pct: number | null;
  dsr_pct: number | null;
  budget_source: string | null;
  budget_as_of: string | null;
  scenario_label: string | null;
  scenario_on: boolean;
}

export interface LedgerItem {
  id: string;
  stage: LedgerStage;
  direction: Direction;
  group_label: string | null;
  label: string;
  amount: number | null;
  alt_amount: number | null;
  status: LedgerStatus;
  source_label: string | null;
  as_of: string;
  due_date: string | null;
  settled: boolean;
  sort_order: number;
}

export interface ChecklistItem {
  id: string;
  stage: ChecklistStage;
  label: string;
  note: string | null;
  due_date: string | null;
  done_at: string | null;
  sort_order: number;
}

export interface NaejipEvent {
  id: string;
  title: string;
  event_date: string;
  note: string | null;
}

export interface NaejipMember {
  user_id: string;
  email: string;
  notify_email: boolean;
  notify_telegram: boolean;
  telegram_chat_id: string | null;
  telegram_connected_at: string | null;
}

/** 화면 표시용 출처 문구 — 출처가 비면 「직접 입력」 (완료 조건 5) */
export function sourceText(source: string | null | undefined, asOf: string | null | undefined): string {
  const src = source?.trim() ? source.trim() : '직접 입력';
  return asOf ? `${src} · ${asOf}` : src;
}
