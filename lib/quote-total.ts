/**
 * 견적 금액 계산 단일 소스 — 고객 수락(/api/quote/[token])과 진행 현황(/api/projects)이 같은 규칙을 쓴다.
 * 필수 항목은 항상 포함, 선택 항목은 고객이 고른 것만, 견적서에 없는 id 는 무시한다.
 * 금액은 클라이언트가 보낸 값이 아니라 항상 이 함수로 계산한다.
 */
export interface QuoteLineItem {
  id: string;
  quantity?: number;
  unitPrice?: number;
  optional?: boolean;
}

export interface QuoteMaintenancePlan {
  id: string;
}

export function computeQuoteAcceptance(
  items: QuoteLineItem[] | null | undefined,
  maintenance: QuoteMaintenancePlan[] | null | undefined,
  selectedItems: unknown,
  selectedMaintenance: unknown,
): { acceptedItems: string[]; acceptedMaintenance: string | null; total: number } {
  const picked = new Set(
    Array.isArray(selectedItems) ? selectedItems.filter((v): v is string => typeof v === 'string') : [],
  );
  const accepted = (items ?? []).filter((i) => !i.optional || picked.has(i.id));
  const plan = (maintenance ?? []).find((p) => p.id === selectedMaintenance);
  return {
    acceptedItems: accepted.map((i) => i.id),
    acceptedMaintenance: plan ? plan.id : null,
    total: accepted.reduce((s, i) => s + (i.unitPrice ?? 0) * (i.quantity ?? 1), 0),
  };
}
