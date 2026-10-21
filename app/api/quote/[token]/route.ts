import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendQuoteDecisionEmail, sendProjectEmail } from '@/lib/request-emails';
import { computeQuoteAcceptance } from '@/lib/quote-total';
import { DEFAULT_CONTRACT_TERMS, splitPayment } from '@/lib/project-phase';

export const runtime = 'nodejs';

// 고객에게 보여도 되는 필드만 (연락처·토큰 제외). 계약 조건 + 진행 단계 포함 (2026-10-13-outsourcing-contract.sql)
const PUBLIC_QUOTE_FIELDS = [
  'id, title, client_name, valid_until, status, wbs, items, maintenance, notes, created_at',
  'deposit_rate, free_revisions, review_days, phase, accepted_items, accepted_total, deposit_amount, balance_amount',
  'deposit_paid_at, delivered_at, delivery_url, delivery_note, review_due_at, revisions_used, review_request',
  'review_submitted_at, balance_paid_at',
].join(', ');

// 고객용 공개 견적서 조회 (토큰 기반)
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('quotes')
    .select(PUBLIC_QUOTE_FIELDS)
    .eq('public_token', token)
    .single();

  if (error || !data) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // 만료 검증: valid_until이 현재 시간보다 과거이면 expired 플래그 추가
  const validUntil = (data as { valid_until?: string | null }).valid_until;
  const expired = validUntil ? new Date(validUntil).getTime() < Date.now() : false;

  return NextResponse.json({ quote: data, expired });
}

// 고객이 견적 수락(= 계약 조건 동의) / 거절
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json(); // { action?, selectedItems, selectedMaintenance, agreeTerms } — 금액은 서버가 계산
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다' }, { status: 400 });
  }
  const action: 'accept' | 'reject' = body.action === 'reject' ? 'reject' : 'accept';
  const supabase = createAdminClient();

  const { data: quote, error: findErr } = await supabase
    .from('quotes')
    .select('id, title, client_name, client_email, public_token, status, contact_request_id, valid_until, items, maintenance, deposit_rate')
    .eq('public_token', token)
    .single();

  if (findErr || !quote) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // 발송 전(초안) 견적은 관리자 미리보기 전용 — 고객 결정 불가
  if (quote.status === 'draft') {
    return NextResponse.json({ error: '아직 발송되지 않은 견적입니다' }, { status: 400 });
  }
  // 이미 처리된 견적 중복 처리 방지
  if (quote.status !== 'sent') {
    return NextResponse.json({ error: '이미 처리된 견적입니다' }, { status: 409 });
  }
  // 유효기간이 지난 견적은 수락 불가 (거절은 허용)
  if (action === 'accept' && quote.valid_until && new Date(quote.valid_until).getTime() < Date.now()) {
    return NextResponse.json({ error: '유효기간이 지난 견적입니다. 재견적을 요청해 주세요' }, { status: 410 });
  }
  // 수락 = 계약 체결 — 계약 조건(착수금·무상 수정·검수 기한) 동의 필수
  if (action === 'accept' && body.agreeTerms !== true) {
    return NextResponse.json({ error: '계약 조건에 동의해 주세요' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const acceptance = action === 'accept'
    ? computeQuoteAcceptance(quote.items, quote.maintenance, body.selectedItems, body.selectedMaintenance)
    : null;
  const payment = acceptance
    ? splitPayment(acceptance.total, quote.deposit_rate ?? DEFAULT_CONTRACT_TERMS.depositRate)
    : null;

  const { error: updateErr } = await supabase
    .from('quotes')
    .update(
      acceptance && payment
        ? {
            status: 'accepted',
            accepted_items: acceptance.acceptedItems,
            accepted_maintenance: acceptance.acceptedMaintenance,
            accepted_total: acceptance.total,
            contract_agreed_at: now,
            deposit_amount: payment.deposit,
            balance_amount: payment.balance,
            phase: 'awaiting_deposit',
            updated_at: now,
          }
        : { status: 'rejected', updated_at: now }, // accepted_* 미기록
    )
    .eq('id', quote.id);

  // 저장 실패 시 의뢰 동기화·관리자 알림 없이 실패 응답 (거짓 성공 금지)
  if (updateErr) {
    console.error('[quote POST] quote update failed:', updateErr);
    return NextResponse.json({ error: '처리에 실패했습니다. 잠시 후 다시 시도해 주세요' }, { status: 500 });
  }

  // 연결된 의뢰 상태 동기화 (실패 시 무시)
  if (quote.contact_request_id) {
    try {
      const crStatus = action === 'accept' ? 'accepted' : 'on_hold';
      await supabase
        .from('contact_requests')
        .update({ status: crStatus, updated_at: now })
        .eq('id', quote.contact_request_id);
    } catch (e) {
      console.error('[quote POST] contact_request sync failed:', e);
    }
  }

  // 관리자 알림 메일 (실패 시 무시)
  try {
    const decision = action === 'accept' ? 'accepted' : 'rejected';
    await sendQuoteDecisionEmail({
      decision,
      quoteTitle: quote.title,
      clientName: quote.client_name || '고객',
      total: acceptance?.total,
    });
  } catch (e) {
    console.error('[quote POST] sendQuoteDecisionEmail failed:', e);
  }

  // 고객 계약 체결 + 착수금 입금 안내 (실패 시 무시 — 관리자가 수동 안내)
  if (payment && quote.client_email) {
    try {
      await sendProjectEmail('contract', {
        clientName: quote.client_name || '고객',
        clientEmail: quote.client_email,
        quoteTitle: quote.title,
        quoteToken: quote.public_token,
        depositAmount: payment.deposit,
        balanceAmount: payment.balance,
      });
    } catch (e) {
      console.error('[quote POST] contract email failed:', e);
    }
  }

  return NextResponse.json({ success: true });
}
