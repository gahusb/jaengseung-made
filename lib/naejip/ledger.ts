/** 자금 장부 계산 — 순수 함수 (설계 「계산」) */
import type { Direction, LedgerItem } from './constants';

type Item = Pick<LedgerItem, 'direction' | 'group_label' | 'label' | 'amount' | 'alt_amount' | 'settled' | 'sort_order'>;

/** 시나리오가 켜져 있고 대안 금액이 있으면 대안 금액 */
export function effectiveAmount(item: Pick<Item, 'amount' | 'alt_amount'>, scenarioOn: boolean): number | null {
  if (scenarioOn && item.alt_amount !== null && item.alt_amount !== undefined) return item.alt_amount;
  return item.amount ?? null;
}

export interface GroupSummary<T extends Item = Item> {
  direction: Direction;
  label: string;          // group_label 이 없으면 '기타'
  total: number;          // 금액이 있는 항목만
  unknownCount: number;   // 금액 미정
  items: T[];
}

export interface LedgerSummary<T extends Item = Item> {
  inTotal: number;
  outTotal: number;
  /** 아직 안 끝난(settled=false) 항목 기준 */
  remainingIn: number;
  remainingOut: number;
  /** 남은 들어올 돈 − 남은 나갈 돈. 음수 = 부족 */
  gap: number;
  unknownCount: number;
  groups: GroupSummary<T>[];
}

export const UNGROUPED = '기타';

export function summarizeLedger<T extends Item>(items: T[], scenarioOn: boolean): LedgerSummary<T> {
  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
  const groups = new Map<string, GroupSummary<T>>();
  const s: LedgerSummary<T> = { inTotal: 0, outTotal: 0, remainingIn: 0, remainingOut: 0, gap: 0, unknownCount: 0, groups: [] };

  for (const item of sorted) {
    const label = item.group_label?.trim() || UNGROUPED;
    const key = `${item.direction}:${label}`;
    let g = groups.get(key);
    if (!g) {
      g = { direction: item.direction, label, total: 0, unknownCount: 0, items: [] };
      groups.set(key, g);
    }
    g.items.push(item);

    const amt = effectiveAmount(item, scenarioOn);
    if (amt === null) {
      g.unknownCount++;
      s.unknownCount++;
      continue;
    }
    g.total += amt;
    if (item.direction === 'in') {
      s.inTotal += amt;
      if (!item.settled) s.remainingIn += amt;
    } else {
      s.outTotal += amt;
      if (!item.settled) s.remainingOut += amt;
    }
  }

  s.gap = s.remainingIn - s.remainingOut;
  // 들어오는 돈 묶음 먼저, 그 안에서는 처음 나온 순서
  s.groups = [...groups.values()].sort((a, b) => (a.direction === b.direction ? 0 : a.direction === 'in' ? -1 : 1));
  return s;
}
