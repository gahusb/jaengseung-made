'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ADMIN_PROJECT_ACTIONS, PROJECT_PHASE, canApply, isProjectPhase, isReviewExpired, type AdminProjectAction,
} from '@/lib/project-phase';

// 외주 진행 처리 패널 — 계약 이후 모든 단계 전환은 관리자가 여기서 확인해 처리한다 (POST /api/admin/quotes/[id]/project)

interface ProjectQuote {
  status: string;
  phase: string | null;
  accepted_total: number | null;
  deposit_amount: number | null;
  balance_amount: number | null;
  deposit_paid_at: string | null;
  delivered_at: string | null;
  delivery_url: string | null;
  review_due_at: string | null;
  free_revisions: number;
  revisions_used: number;
  review_request: 'approve' | 'revision' | null;
  review_comment: string | null;
  review_submitted_at: string | null;
  balance_paid_at: string | null;
}

const won = (n: number | null) => `${(n ?? 0).toLocaleString('ko-KR')}원`;
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

const CONFIRM: Record<AdminProjectAction, string> = {
  confirm_deposit: '착수금 입금을 확인했습니까? 고객에게 착수 안내 메일이 발송되고 의뢰가 진행중으로 바뀝니다.',
  deliver: '납품을 등록합니까? 고객에게 검수 요청 메일이 발송되고 검수 기한이 시작됩니다.',
  confirm_revision: '수정 요청을 받아들입니까? 무상 수정 1회가 차감되고 제작 중으로 돌아갑니다.',
  confirm_review: '검수 완료로 확인합니까? 고객에게 잔금 안내 메일이 발송됩니다.',
  confirm_balance: '잔금 입금을 확인했습니까? 프로젝트가 완료 처리되고 완료 메일이 발송됩니다.',
};

export default function ProjectPanel({ quoteId }: { quoteId: string }) {
  const [quote, setQuote] = useState<ProjectQuote | null>(null);
  const [deliveryUrl, setDeliveryUrl] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/quotes/${quoteId}`);
    const d = await res.json();
    if (d.quote) setQuote(d.quote);
  }, [quoteId]);

  useEffect(() => { load(); }, [load]);

  if (!quote) return null;
  if (quote.status !== 'accepted') {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm text-slate-400">
        고객이 견적을 수락(계약 조건 동의)하면 착수금·납품·검수·잔금 처리가 여기에 표시됩니다.
      </div>
    );
  }
  if (!isProjectPhase(quote.phase)) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-sm text-slate-400">
        계약 단계 기능 이전에 수락된 견적입니다 — 진행 처리는 기존 방식(의뢰 상태·마일스톤)으로 관리하세요.
      </div>
    );
  }

  async function act(action: AdminProjectAction) {
    if (!confirm(CONFIRM[action])) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/quotes/${quoteId}/project`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'deliver' ? { action, deliveryUrl, deliveryNote } : { action }),
      });
      const d = await res.json();
      if (!res.ok) {
        alert(d.error || '처리에 실패했습니다');
        return;
      }
      if (d.emailSent === false) alert('처리는 완료됐지만 고객 메일 발송에 실패했습니다 — 수동 안내가 필요합니다');
      if (action === 'deliver') { setDeliveryUrl(''); setDeliveryNote(''); }
      await load();
    } finally {
      setBusy(false);
    }
  }

  const phase = quote.phase;
  const expired = phase === 'delivered' && isReviewExpired(quote.review_due_at);
  const actions = (Object.keys(ADMIN_PROJECT_ACTIONS) as AdminProjectAction[])
    .filter((a) => canApply(a, phase))
    .filter((a) => a !== 'confirm_revision' || quote.review_request === 'revision')
    .filter((a) => a !== 'deliver'); // 납품은 아래 입력 폼으로

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-white font-bold">계약 진행</h3>
        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-600/20 text-blue-300">{PROJECT_PHASE[phase].label}</span>
      </div>

      <div className="grid grid-cols-3 gap-3 text-sm">
        <Info label="계약 금액 (VAT 포함)" value={won(quote.accepted_total)} />
        <Info label="착수금" value={won(quote.deposit_amount)} sub={quote.deposit_paid_at ? `확인 ${when(quote.deposit_paid_at)}` : '입금 대기'} />
        <Info label="잔금" value={won(quote.balance_amount)} sub={quote.balance_paid_at ? `확인 ${when(quote.balance_paid_at)}` : '-'} />
      </div>

      {quote.delivered_at && (
        <div className="text-sm text-slate-300 space-y-1">
          <p>납품 {when(quote.delivered_at)} · <a href={quote.delivery_url ?? '#'} target="_blank" rel="noreferrer" className="text-blue-400 underline">결과물</a></p>
          <p>검수 기한 {when(quote.review_due_at)} {expired && <span className="text-amber-400">— 기한 지남 (고객 검수 요청 무효)</span>}</p>
          <p>무상 수정 {quote.revisions_used}/{quote.free_revisions}회 사용</p>
        </div>
      )}

      {phase === 'review_submitted' && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <p className="text-amber-300 font-semibold">고객 {quote.review_request === 'revision' ? '수정 요청' : '검수 완료'} · {when(quote.review_submitted_at)}</p>
          {quote.review_comment && <p className="text-slate-200 whitespace-pre-wrap mt-1">{quote.review_comment}</p>}
          {quote.review_request === 'revision' && (
            <p className="text-slate-400 text-xs mt-2">범위를 벗어난 요청이면 유지보수 계약을 안내하고, 검수 완료 확인으로 처리할 수 있습니다.</p>
          )}
        </div>
      )}

      {canApply('deliver', phase) && (
        <div className="space-y-2">
          <input className={inp} value={deliveryUrl} onChange={(e) => setDeliveryUrl(e.target.value)} placeholder="결과물 링크 (https://…)" />
          <textarea className={inp} rows={2} value={deliveryNote} onChange={(e) => setDeliveryNote(e.target.value)} placeholder="고객 안내 (접속 방법·확인할 부분 등, 선택)" />
          <button onClick={() => act('deliver')} disabled={busy || !deliveryUrl.trim()} className={btn}>납품 등록 · 검수 요청</button>
        </div>
      )}

      {actions.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          {actions.map((a) => (
            <button key={a} onClick={() => act(a)} disabled={busy} className={btn}>{ADMIN_PROJECT_ACTIONS[a].label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function Info({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-slate-800/60 rounded-lg p-3">
      <div className="text-slate-500 text-xs">{label}</div>
      <div className="text-white font-bold font-mono">{value}</div>
      {sub && <div className="text-slate-500 text-xs mt-0.5">{sub}</div>}
    </div>
  );
}

const inp = 'w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500';
const btn = 'px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 disabled:cursor-not-allowed';
