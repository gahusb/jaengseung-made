import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyAdminTokenNode } from '@/lib/admin-auth';
import { sanitizeStr } from '@/lib/security';
import { sendProjectEmail, type ProjectMailEvent } from '@/lib/request-emails';
import {
  ADMIN_PROJECT_ACTIONS, PROJECT_PHASE, canApply, isAdminProjectAction, isProjectPhase, reviewDueAt,
  type AdminProjectAction,
} from '@/lib/project-phase';
import type { RequestStatus } from '@/lib/request-status';

export const runtime = 'nodejs';

async function checkAuth() {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return token && verifyAdminTokenNode(token);
}

/** 처리별 고객 안내 메일 · 의뢰(contact_requests) 상태 동기화 */
const EFFECTS: Record<AdminProjectAction, { mail: ProjectMailEvent; contactStatus?: RequestStatus }> = {
  confirm_deposit:  { mail: 'deposit_confirmed', contactStatus: 'in_progress' },
  deliver:          { mail: 'delivered' },
  confirm_revision: { mail: 'revision_confirmed' },
  confirm_review:   { mail: 'balance_requested' },
  confirm_balance:  { mail: 'completed', contactStatus: 'completed' },
};

// 외주 진행 처리 — 모든 단계 전환은 관리자가 확인해 여기서 처리한다 (lib/project-phase.ts)
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await checkAuth())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const action = body.action;
  if (!isAdminProjectAction(action)) {
    return NextResponse.json({ error: '알 수 없는 처리입니다' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: quote } = await supabase
    .from('quotes')
    .select('id, title, client_name, client_email, public_token, status, contact_request_id, phase, deposit_amount, balance_amount, free_revisions, revisions_used, review_days, review_request')
    .eq('id', id)
    .maybeSingle();
  if (!quote) return NextResponse.json({ error: '견적서를 찾을 수 없습니다' }, { status: 404 });

  const rule = ADMIN_PROJECT_ACTIONS[action];
  if (quote.status !== 'accepted' || !canApply(action, quote.phase)) {
    const current = isProjectPhase(quote.phase) ? PROJECT_PHASE[quote.phase].label : '계약 전';
    return NextResponse.json({ error: `현재 단계(${current})에서는 ${rule.label}을(를) 할 수 없습니다` }, { status: 409 });
  }
  if (action === 'confirm_revision' && quote.review_request !== 'revision') {
    return NextResponse.json({ error: '고객의 수정 요청이 없습니다' }, { status: 409 });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const update: Record<string, unknown> = { phase: rule.to, updated_at: nowIso };
  if (action === 'confirm_deposit') update.deposit_paid_at = nowIso;
  if (action === 'deliver') {
    const deliveryUrl = sanitizeStr(body.deliveryUrl, 500);
    if (!/^https?:\/\/\S+$/.test(deliveryUrl)) {
      return NextResponse.json({ error: '결과물 링크(https://…)를 입력하세요' }, { status: 400 });
    }
    Object.assign(update, {
      delivery_url: deliveryUrl,
      delivery_note: sanitizeStr(body.deliveryNote, 2000) || null,
      delivered_at: nowIso,
      review_due_at: reviewDueAt(now, quote.review_days),
      review_request: null,
      review_comment: null,
      review_submitted_at: null,
    });
  }
  if (action === 'confirm_revision') {
    Object.assign(update, { revisions_used: quote.revisions_used + 1, review_request: null });
  }
  if (action === 'confirm_review') update.review_approved_at = nowIso;
  if (action === 'confirm_balance') update.balance_paid_at = nowIso;

  // 조회 시점의 단계일 때만 반영 (중복 클릭·동시 처리 방지)
  const { data: updated, error } = await supabase
    .from('quotes')
    .update(update)
    .eq('id', quote.id)
    .eq('phase', quote.phase)
    .select('id, review_due_at, delivery_note, revisions_used')
    .maybeSingle();
  if (error) {
    console.error('[quote project] update failed:', error);
    return NextResponse.json({ error: '처리에 실패했습니다' }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: '다른 처리와 겹쳤습니다. 새로고침 후 다시 시도하세요' }, { status: 409 });
  }

  const effect = EFFECTS[action];
  if (effect.contactStatus && quote.contact_request_id) {
    const { error: syncError } = await supabase
      .from('contact_requests')
      .update({ status: effect.contactStatus, updated_at: nowIso })
      .eq('id', quote.contact_request_id);
    if (syncError) console.error('[quote project] contact sync failed:', syncError);
  }

  // 고객 안내 메일 — 실패해도 단계 전환은 유지, 관리자에게 실패 여부 반환
  let emailSent = false;
  if (quote.client_email) {
    try {
      await sendProjectEmail(effect.mail, {
        clientName: quote.client_name || '고객',
        clientEmail: quote.client_email,
        quoteTitle: quote.title,
        quoteToken: quote.public_token,
        depositAmount: quote.deposit_amount,
        balanceAmount: quote.balance_amount,
        reviewDueAt: updated.review_due_at,
        deliveryNote: updated.delivery_note,
        freeRevisions: quote.free_revisions,
        revisionsUsed: updated.revisions_used,
      });
      emailSent = true;
    } catch (e) {
      console.error('[quote project] email failed:', e);
    }
  }

  return NextResponse.json({ success: true, phase: rule.to, emailSent });
}
