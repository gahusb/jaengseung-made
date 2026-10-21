'use client';

import { useState } from 'react';
import { BANK_INFO } from '@/lib/bank';
import { PRICE_TAX_NOTE } from '@/lib/website-packages';
import { PROJECT_PHASE, isProjectPhase, isReviewExpired, type ProjectPhase } from '@/lib/project-phase';

// 수락된 견적의 진행 현황 (계약 → 착수 → 납품 → 검수 → 잔금 → 완료).
// 고객은 납품 단계에서 검수 의견(완료 / 수정 요청)만 보낸다 — 단계 전환은 담당자 확인 후 (lib/project-phase.ts).

export interface ProjectQuote {
  phase: string | null;
  accepted_total: number | null;
  deposit_amount: number | null;
  balance_amount: number | null;
  deposit_paid_at: string | null;
  delivery_url: string | null;
  delivery_note: string | null;
  review_due_at: string | null;
  free_revisions: number;
  revisions_used: number;
  review_request: 'approve' | 'revision' | null;
  balance_paid_at: string | null;
}

const ORDER: ProjectPhase[] = ['awaiting_deposit', 'in_progress', 'delivered', 'review_submitted', 'awaiting_balance', 'completed'];

const won = (n: number | null) => `${(n ?? 0).toLocaleString('ko-KR')}원`;
const kstDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }) : '';

const box = { background: 'var(--jsm-surface)', border: '1px solid var(--jsm-line)', borderRadius: 12, padding: 20 } as const;
const note = { color: 'var(--jsm-ink-soft)', fontSize: 14, lineHeight: 1.7 } as const;

export default function ProjectStatus({ token, quote }: { token: string; quote: ProjectQuote }) {
  const [submitted, setSubmitted] = useState<'approve' | 'revision' | null>(null);
  const [revising, setRevising] = useState(false);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  if (!isProjectPhase(quote.phase)) return null; // 이 기능 이전에 수락된 견적
  const phase: ProjectPhase = submitted ? 'review_submitted' : quote.phase;
  const request = submitted ?? quote.review_request;
  const revisionsLeft = Math.max(0, quote.free_revisions - quote.revisions_used);
  const expired = isReviewExpired(quote.review_due_at);

  async function send(decision: 'approve' | 'revision') {
    if (decision === 'approve' && !confirm('결과물을 확인하셨나요? 검수 완료 의견을 보내면 담당자 확인 후 잔금을 안내드립니다.')) return;
    setSending(true);
    const res = await fetch(`/api/quote/${token}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment }),
    });
    setSending(false);
    if (!res.ok) {
      const d = await res.json().catch(() => null);
      alert(d?.error || '처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }
    setSubmitted(decision);
  }

  return (
    <section style={{ ...box, marginBottom: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <h2 style={{ color: 'var(--jsm-ink)', fontSize: 18, fontWeight: 800 }}>프로젝트 진행 현황</h2>
        <span style={{
          fontSize: 13, fontWeight: 700, padding: '4px 12px', borderRadius: 999,
          background: phase === 'completed' ? 'var(--jsm-success-soft)' : 'var(--jsm-warn-soft)',
          color: phase === 'completed' ? 'var(--jsm-success)' : 'var(--jsm-warn)',
        }}>
          {PROJECT_PHASE[phase].label}
        </span>
      </div>

      {/* 단계 표시 */}
      <ol style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 20, padding: 0, listStyle: 'none' }}>
        {ORDER.map((p, i) => {
          const done = i < ORDER.indexOf(phase);
          const current = p === phase;
          return (
            <li key={p} style={{
              fontSize: 12, padding: '4px 10px', borderRadius: 999,
              border: `1px solid ${current ? 'var(--jsm-accent)' : 'var(--jsm-line)'}`,
              background: done ? 'var(--jsm-accent-soft)' : 'transparent',
              color: current ? 'var(--jsm-accent)' : done ? 'var(--jsm-ink)' : 'var(--jsm-ink-faint)',
              fontWeight: current ? 700 : 500,
            }}>
              {PROJECT_PHASE[p].label}
            </li>
          );
        })}
      </ol>

      {/* 금액 */}
      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
        <Amount label={`계약 금액 (${PRICE_TAX_NOTE})`} value={won(quote.accepted_total)} />
        <Amount label="착수금" value={won(quote.deposit_amount)} sub={quote.deposit_paid_at ? `${kstDate(quote.deposit_paid_at)} 입금 확인` : '입금 대기'} />
        <Amount label="잔금" value={won(quote.balance_amount)} sub={quote.balance_paid_at ? `${kstDate(quote.balance_paid_at)} 입금 확인` : '검수 완료 후 안내'} />
      </dl>

      {/* 단계별 안내 */}
      {phase === 'awaiting_deposit' && (
        <p style={note}>
          착수금 <strong>{won(quote.deposit_amount)}</strong>을 <strong>{BANK_INFO}</strong>로 입금해 주세요.
          담당자가 입금을 확인하면 제작을 시작합니다.
        </p>
      )}
      {phase === 'in_progress' && (
        <p style={note}>제작 중입니다. 세부 진행 단계는 마이페이지 &quot;발주·진행&quot;에서 확인하실 수 있습니다.</p>
      )}
      {phase === 'delivered' && (
        <div style={{ display: 'grid', gap: 12 }}>
          {quote.delivery_url && (
            <a href={quote.delivery_url} target="_blank" rel="noopener noreferrer"
              style={{ display: 'inline-block', width: 'fit-content', padding: '10px 18px', borderRadius: 8, background: 'var(--jsm-accent)', color: '#ffffff', fontWeight: 700, fontSize: 14 }}>
              결과물 확인하기
            </a>
          )}
          {quote.delivery_note && <p style={{ ...note, whiteSpace: 'pre-wrap' }}>{quote.delivery_note}</p>}
          {expired ? (
            <p style={{ ...note, color: 'var(--jsm-warn)' }}>
              검수 기한({kstDate(quote.review_due_at)})이 지나 검수 요청이 무효 처리되었습니다. 담당자가 확인 후 안내드립니다.
            </p>
          ) : (
            <>
              <p style={note}>
                <strong>{kstDate(quote.review_due_at)}까지</strong> 검수 완료 또는 수정 요청을 남겨 주세요.
                남은 무상 수정 {revisionsLeft}회 · 이후 추가 수정은 유지보수 계약으로 진행됩니다.
              </p>
              {revising ? (
                <div style={{ display: 'grid', gap: 8 }}>
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} maxLength={2000}
                    placeholder="수정이 필요한 부분을 구체적으로 적어 주세요"
                    style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid var(--jsm-line)', fontSize: 14, color: 'var(--jsm-ink)', background: 'var(--jsm-surface)' }} />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={() => send('revision')} disabled={sending || !comment.trim()} style={primaryBtn(sending || !comment.trim())}>
                      {sending ? '보내는 중...' : '수정 요청 보내기'}
                    </button>
                    <button type="button" onClick={() => setRevising(false)} style={secondaryBtn}>취소</button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => send('approve')} disabled={sending} style={primaryBtn(sending)}>검수 완료</button>
                  {revisionsLeft > 0 ? (
                    <button type="button" onClick={() => setRevising(true)} style={secondaryBtn}>수정 요청</button>
                  ) : (
                    <span style={{ ...note, fontSize: 13 }}>무상 수정 {quote.free_revisions}회를 모두 사용했습니다. 추가 수정은 유지보수 계약으로 진행됩니다.</span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
      {phase === 'review_submitted' && (
        <p style={note}>
          {request === 'revision' ? '수정 요청' : '검수 완료 의견'}을 보내셨습니다. 담당자가 확인 후 안내드립니다.
        </p>
      )}
      {phase === 'awaiting_balance' && (
        <p style={note}>
          검수가 완료되었습니다. 잔금 <strong>{won(quote.balance_amount)}</strong>을 <strong>{BANK_INFO}</strong>로 입금해 주세요.
          담당자가 입금을 확인하면 프로젝트가 완료됩니다.
        </p>
      )}
      {phase === 'completed' && <p style={note}>프로젝트가 완료되었습니다. 함께해 주셔서 감사합니다.</p>}
    </section>
  );
}

function Amount({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ border: '1px solid var(--jsm-line)', borderRadius: 10, padding: 14 }}>
      <dt style={{ color: 'var(--jsm-ink-soft)', fontSize: 12, marginBottom: 4 }}>{label}</dt>
      <dd style={{ color: 'var(--jsm-ink)', fontSize: 18, fontWeight: 800, fontFamily: 'monospace', margin: 0 }}>{value}</dd>
      {sub && <dd style={{ color: 'var(--jsm-ink-faint)', fontSize: 12, marginTop: 4, marginLeft: 0 }}>{sub}</dd>}
    </div>
  );
}

const primaryBtn = (disabled: boolean) => ({
  padding: '10px 18px', borderRadius: 8, border: 'none', background: 'var(--jsm-accent)', color: '#ffffff',
  fontWeight: 700, fontSize: 14, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1,
}) as const;

const secondaryBtn = {
  padding: '10px 18px', borderRadius: 8, border: '1px solid var(--jsm-line)', background: 'var(--jsm-surface)',
  color: 'var(--jsm-ink)', fontWeight: 600, fontSize: 14, cursor: 'pointer',
} as const;
