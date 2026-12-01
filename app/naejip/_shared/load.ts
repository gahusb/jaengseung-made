import { redirect } from 'next/navigation';
import {
  CHECKLIST_COLUMNS, ensureMember, EVENT_COLUMNS, getFirstHome, getViewer, LEDGER_COLUMNS, type MemberCtx,
} from '@/lib/naejip/server';
import type { ChecklistItem, LedgerItem, NaejipEvent, NaejipHome, NaejipMember } from '@/lib/naejip/constants';

export type Loaded =
  | { kind: 'not_allowed'; email: string }
  | { kind: 'ready'; ctx: MemberCtx; member: NaejipMember; home: NaejipHome | null };

/** 내집노트 화면 공통 — 비로그인은 로그인으로, 초대 밖은 안내, 아니면 회원·집 */
export async function loadNaejip(nextPath: string): Promise<Loaded> {
  const v = await getViewer();
  if (v.kind === 'anonymous') redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (v.kind === 'not_allowed') return { kind: 'not_allowed', email: v.email };
  const ctx = { user: v.user, db: v.db };
  const [member, home] = await Promise.all([ensureMember(v.user), getFirstHome(ctx)]);
  return { kind: 'ready', ctx, member, home };
}

export async function loadLedger(ctx: MemberCtx, homeId: string): Promise<LedgerItem[]> {
  const { data } = await ctx.db.from('naejip_ledger_items').select(LEDGER_COLUMNS)
    .eq('home_id', homeId).eq('user_id', ctx.user.id).order('sort_order', { ascending: true });
  return ((data ?? []) as LedgerItem[]).map((r) => ({
    ...r,
    amount: r.amount === null ? null : Number(r.amount),
    alt_amount: r.alt_amount === null ? null : Number(r.alt_amount),
  }));
}

export async function loadChecklist(ctx: MemberCtx, homeId: string): Promise<ChecklistItem[]> {
  const { data } = await ctx.db.from('naejip_checklist_items').select(CHECKLIST_COLUMNS)
    .eq('home_id', homeId).eq('user_id', ctx.user.id).order('sort_order', { ascending: true });
  return (data ?? []) as ChecklistItem[];
}

export async function loadEvents(ctx: MemberCtx, homeId: string): Promise<NaejipEvent[]> {
  const { data } = await ctx.db.from('naejip_events').select(EVENT_COLUMNS)
    .eq('home_id', homeId).eq('user_id', ctx.user.id).order('event_date', { ascending: true });
  return (data ?? []) as NaejipEvent[];
}
