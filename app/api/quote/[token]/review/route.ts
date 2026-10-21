import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sanitizeStr, checkRateLimit, getClientIp } from '@/lib/security';
import { sendReviewSubmittedEmail } from '@/lib/request-emails';
import { isReviewExpired } from '@/lib/project-phase';

export const runtime = 'nodejs';

// 고객 검수 의견 제출 (토큰 기반) — 검수 완료 / 수정 요청.
// 단계 전환은 하지 않는다: 'review_submitted' 로 표시만 하고, 처리는 관리자가 확인 후 (lib/project-phase.ts)
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  const rl = checkRateLimit(`quote-review:${getClientIp(request)}`, 60_000, 10);
  if (!rl.allowed) {
    return NextResponse.json({ error: '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요' }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const decision = body.decision;
  if (decision !== 'approve' && decision !== 'revision') {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const comment = sanitizeStr(body.comment, 2000);
  if (decision === 'revision' && !comment) {
    return NextResponse.json({ error: '수정 요청 내용을 입력해 주세요' }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: quote } = await supabase
    .from('quotes')
    .select('id, title, client_name, status, phase, review_due_at, free_revisions, revisions_used')
    .eq('public_token', token)
    .maybeSingle();

  if (!quote) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (quote.phase === 'review_submitted') {
    return NextResponse.json({ error: '이미 검수 의견을 보내셨습니다. 담당자 확인 후 안내드립니다' }, { status: 409 });
  }
  if (quote.status !== 'accepted' || quote.phase !== 'delivered') {
    return NextResponse.json({ error: '검수할 납품물이 없습니다' }, { status: 409 });
  }
  if (isReviewExpired(quote.review_due_at)) {
    return NextResponse.json({ error: '검수 기한이 지나 요청이 무효 처리되었습니다. 담당자에게 문의해 주세요' }, { status: 410 });
  }
  if (decision === 'revision' && quote.revisions_used >= quote.free_revisions) {
    return NextResponse.json(
      { error: `무상 수정 ${quote.free_revisions}회를 모두 사용했습니다. 추가 수정은 유지보수 계약으로 진행됩니다` },
      { status: 409 },
    );
  }

  // 납품 상태일 때만 반영 (동시 제출 방지)
  const { data: updated, error } = await supabase
    .from('quotes')
    .update({
      phase: 'review_submitted',
      review_request: decision,
      review_comment: comment || null,
      review_submitted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', quote.id)
    .eq('phase', 'delivered')
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('[quote review] update failed:', error);
    return NextResponse.json({ error: '처리에 실패했습니다. 잠시 후 다시 시도해 주세요' }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ error: '이미 검수 의견을 보내셨습니다. 담당자 확인 후 안내드립니다' }, { status: 409 });
  }

  try {
    await sendReviewSubmittedEmail({
      decision,
      quoteTitle: quote.title,
      clientName: quote.client_name || '고객',
      comment: comment || null,
    });
  } catch (e) {
    console.error('[quote review] admin email failed:', e);
  }

  return NextResponse.json({ success: true });
}
