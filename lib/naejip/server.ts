/**
 * 내집노트 서버 공통 — 회원 확인 · 허용 목록 · members 행 보장 · 집 조회.
 *
 * 사용자 데이터는 로그인 세션 클라이언트(db)로 읽고 쓴다 → 실 DB 에서 RLS(user_id = auth.uid())가 걸린다.
 * 그래도 쿼리마다 .eq('user_id', user.id) 를 한 번 더 건다(이중 방어).
 * naejip_members 쓰기만 service role(admin) — telegram_chat_id 를 사용자가 직접 바꾸지 못하게.
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isAllowedEmail } from './validate';
import type { NaejipHome, NaejipMember } from './constants';

export type SessionDb = Awaited<ReturnType<typeof createClient>>;
export interface NaejipUser { id: string; email: string }
export interface MemberCtx { user: NaejipUser; db: SessionDb }

export const HOME_COLUMNS =
  'id, user_id, name, purchase_price, ltv_pct, dsr_pct, budget_source, budget_as_of, scenario_label, scenario_on';
export const LEDGER_COLUMNS =
  'id, stage, direction, group_label, label, amount, alt_amount, status, source_label, as_of, due_date, settled, sort_order';
export const CHECKLIST_COLUMNS = 'id, stage, label, note, due_date, done_at, sort_order';
export const EVENT_COLUMNS = 'id, title, event_date, note';
export const MEMBER_COLUMNS = 'user_id, email, notify_email, notify_telegram, telegram_chat_id, telegram_connected_at';

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export type ViewerState =
  | { kind: 'anonymous' }
  | { kind: 'not_allowed'; email: string }
  | { kind: 'member'; user: NaejipUser; db: SessionDb };

/** 화면·API 공용 — 로그인·허용 목록 판정 */
export async function getViewer(): Promise<ViewerState> {
  const db = await createClient();
  const { data, error } = await db.auth.getUser();
  const u = data?.user;
  if (error || !u || !u.email) return { kind: 'anonymous' };
  if (!isAllowedEmail(u.email, process.env.NAEJIP_ALLOWED_EMAILS)) return { kind: 'not_allowed', email: u.email };
  return { kind: 'member', user: { id: u.id, email: u.email }, db };
}

/** API 용 — 실패면 바로 돌려줄 응답 */
export async function requireMember(): Promise<MemberCtx | NextResponse> {
  const v = await getViewer();
  if (v.kind === 'anonymous') return jsonError(401, '로그인이 필요합니다.');
  if (v.kind === 'not_allowed') return jsonError(403, '내집노트는 지금 초대받은 계정만 쓸 수 있습니다.');
  return { user: v.user, db: v.db };
}

/** naejip_members 행이 없으면 만든다 (첫 방문). 알림 cron 은 이 행의 이메일로 보낸다 */
export async function ensureMember(user: NaejipUser): Promise<NaejipMember> {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('naejip_members').select(MEMBER_COLUMNS).eq('user_id', user.id).maybeSingle();
  if (existing) return existing as NaejipMember;

  const { data, error } = await admin
    .from('naejip_members').insert({ user_id: user.id, email: user.email }).select(MEMBER_COLUMNS).single();
  if (error) {
    // 동시에 두 요청이 만들었으면 다시 읽는다
    const { data: again } = await admin
      .from('naejip_members').select(MEMBER_COLUMNS).eq('user_id', user.id).maybeSingle();
    if (again) return again as NaejipMember;
    throw new Error(`naejip_members insert 실패: ${error.message}`);
  }
  return data as NaejipMember;
}

/** v1 은 첫 집 하나만 쓴다 */
export async function getFirstHome(ctx: MemberCtx): Promise<NaejipHome | null> {
  const { data } = await ctx.db
    .from('naejip_homes').select(HOME_COLUMNS).eq('user_id', ctx.user.id)
    .order('created_at', { ascending: true }).limit(1);
  return ((data as NaejipHome[] | null) ?? [])[0] ?? null;
}

/** 본인 집인지 확인 */
export async function getOwnHome(ctx: MemberCtx, homeId: string): Promise<NaejipHome | null> {
  const { data } = await ctx.db
    .from('naejip_homes').select(HOME_COLUMNS).eq('id', homeId).eq('user_id', ctx.user.id).maybeSingle();
  return (data as NaejipHome | null) ?? null;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}
