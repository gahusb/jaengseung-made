'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { PRICE_TAX_NOTE } from '@/lib/website-packages';
import { splitPayment } from '@/lib/project-phase';
import ProjectStatus, { type ProjectQuote } from './ProjectStatus';

interface WBSTask { id: string; name: string; duration: string; description: string; }
interface WBSPhase { id: string; phase: string; tasks: WBSTask[]; }
interface QuoteItem {
  id: string; category: string; name: string; description: string;
  quantity: number; unitPrice: number; optional: boolean;
}
interface MaintenancePlan {
  id: string; name: string; period: string; monthlyFee: number;
  includes: string[]; recommended: boolean;
}
interface Quote extends ProjectQuote {
  id: string; title: string; client_name: string; valid_until: string | null;
  status: string; wbs: WBSPhase[]; items: QuoteItem[];
  maintenance: MaintenancePlan[]; notes: string; created_at: string;
  deposit_rate: number; review_days: number; // 계약 조건 (free_revisions 는 ProjectQuote)
}

/** 수락·거절 실패 응답(미발송·만료·서버 오류)의 안내 문구 — 실패를 성공 화면으로 보여주지 않기 위함 */
async function errorMessage(res: Response): Promise<string> {
  const d = await res.json().catch(() => null);
  return d?.error || '처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
}

const CATEGORY_COLORS: Record<string, string> = {
  기획: '#2563eb', 디자인: '#db2777', 개발: '#059669', 인프라: '#ea580c',
  유지보수: '#7c3aed', 기타: '#64748b',
};

export default function QuotePage() {
  const { token } = useParams<{ token: string }>();
  const searchParams = useSearchParams();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // 선택 상태
  const [checkedOptional, setCheckedOptional] = useState<Record<string, boolean>>({});
  const [selectedMaintenance, setSelectedMaintenance] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'wbs' | 'quote' | 'maintenance'>('overview');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [alreadyProcessed, setAlreadyProcessed] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [agreed, setAgreed] = useState(false); // 계약 조건 동의 (수락 = 계약 체결)

  useEffect(() => {
    const handleAfterPrint = () => setIsPrinting(false);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  useEffect(() => {
    fetch(`/api/quote/${token}`)
      .then((r) => r.ok ? r.json() : Promise.reject())
      .then((d) => {
        setQuote(d.quote);
        // 기본값: 필수 항목은 항상 체크, 선택 항목은 기본 체크
        const init: Record<string, boolean> = {};
        (d.quote.items as QuoteItem[]).forEach((i) => { init[i.id] = true; });
        setCheckedOptional(init);
        // 추천 유지보수 플랜 기본 선택
        const rec = (d.quote.maintenance as MaintenancePlan[]).find((p) => p.recommended);
        if (rec) setSelectedMaintenance(rec.id);
        else if (d.quote.maintenance.length > 0) setSelectedMaintenance(d.quote.maintenance[0].id);
        // ?print=1 파라미터 시 자동 인쇄 다이얼로그
        if (searchParams.get('print') === '1') {
          setTimeout(() => {
            setIsPrinting(true);
            setTimeout(() => window.print(), 300);
          }, 800);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  const isExpired = quote?.valid_until ? new Date(quote.valid_until) < new Date() : false;

  const requiredItems = quote?.items.filter((i) => !i.optional) ?? [];
  const optionalItems = quote?.items.filter((i) => i.optional) ?? [];

  const requiredTotal = requiredItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const DISCOUNT_RATE = 0.4; // 40% 할인
  const requiredOriginal = Math.round(requiredTotal / (1 - DISCOUNT_RATE));
  const optionalTotal = optionalItems
    .filter((i) => checkedOptional[i.id])
    .reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const selectedPlan = quote?.maintenance.find((p) => p.id === selectedMaintenance);
  const maintenanceTotal = selectedPlan ? selectedPlan.monthlyFee : 0;
  const grandTotal = requiredTotal + optionalTotal;

  const payment = splitPayment(grandTotal, quote?.deposit_rate ?? 30);

  async function handleAccept() {
    if (!quote || !agreed) return;
    setSubmitting(true);
    const selectedItems = quote.items.filter((i) => !i.optional || checkedOptional[i.id]).map((i) => i.id);
    const res = await fetch(`/api/quote/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selectedItems, selectedMaintenance, agreeTerms: agreed }), // 금액은 서버가 견적서로 계산
    });
    setSubmitting(false);
    if (res.status === 409) { setAlreadyProcessed(true); return; }
    if (!res.ok) { alert(await errorMessage(res)); return; }
    setSubmitted(true);
  }

  async function handleReject() {
    if (!quote) return;
    const confirmed = window.confirm('견적을 거절하시겠습니까? 조건 조정이 필요하시면 회신으로 말씀해 주세요.');
    if (!confirmed) return;
    setSubmitting(true);
    const res = await fetch(`/api/quote/${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject' }),
    });
    setSubmitting(false);
    if (res.status === 409) { setAlreadyProcessed(true); return; }
    if (!res.ok) { alert(await errorMessage(res)); return; }
    setRejected(true);
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--jsm-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 40, height: 40, border: '3px solid var(--jsm-accent-soft)', borderTopColor: 'var(--jsm-accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
          <p style={{ color: 'var(--jsm-ink-soft)', fontFamily: 'sans-serif' }}>견적서를 불러오는 중...</p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (notFound || !quote) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--jsm-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 64 }}>🔍</div>
        <h1 style={{ color: 'var(--jsm-ink)', fontSize: 24, fontWeight: 700, fontFamily: 'sans-serif' }}>견적서를 찾을 수 없습니다</h1>
        <p style={{ color: 'var(--jsm-ink-soft)', fontFamily: 'sans-serif' }}>링크가 만료되었거나 잘못된 주소입니다</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--jsm-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 20, padding: 24 }}>
        <style>{`@keyframes pop { 0% { transform: scale(0.5); opacity: 0; } 70% { transform: scale(1.1); } 100% { transform: scale(1); opacity: 1; } }`}</style>
        <div style={{ fontSize: 80, animation: 'pop 0.5s ease forwards' }}>🎉</div>
        <h1 style={{ color: 'var(--jsm-ink)', fontSize: 28, fontWeight: 800, fontFamily: 'sans-serif', textAlign: 'center' }}>견적을 수락해 주셨습니다!</h1>
        <p style={{ color: 'var(--jsm-ink-soft)', fontFamily: 'sans-serif', textAlign: 'center', lineHeight: 1.7 }}>
          계약이 체결되었습니다. 착수금 {payment.deposit.toLocaleString()}원 입금 안내를 메일로 보내드렸습니다.<br />
          입금이 확인되면 제작을 시작하며, 진행 현황은 이 페이지에서 확인하실 수 있습니다.
        </p>
        <div style={{ background: 'var(--jsm-surface)', border: '1px solid var(--jsm-accent-soft)', borderRadius: 16, padding: '24px 32px', textAlign: 'center', boxShadow: '0 4px 20px rgba(29,78,216,0.08)' }}>
          <div style={{ color: 'var(--jsm-ink-soft)', fontSize: 14, fontFamily: 'sans-serif', marginBottom: 8 }}>최종 견적 금액</div>
          <div style={{ color: 'var(--jsm-ink)', fontSize: 36, fontWeight: 800, fontFamily: 'sans-serif' }}>{grandTotal.toLocaleString()}원</div>
          {maintenanceTotal > 0 && (
            <div style={{ color: 'var(--jsm-accent)', fontSize: 14, fontFamily: 'sans-serif', marginTop: 6 }}>+ 유지보수 {maintenanceTotal.toLocaleString()}원/월</div>
          )}
        </div>
      </div>
    );
  }

  if (rejected) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--jsm-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 20, padding: 24 }}>
        <style>{`@keyframes pop { 0% { transform: scale(0.5); opacity: 0; } 70% { transform: scale(1.1); } 100% { transform: scale(1); opacity: 1; } }`}</style>
        <div style={{ fontSize: 80, animation: 'pop 0.5s ease forwards' }}>🙏</div>
        <h1 style={{ color: 'var(--jsm-ink)', fontSize: 28, fontWeight: 800, fontFamily: 'sans-serif', textAlign: 'center' }}>의견 감사합니다</h1>
        <p style={{ color: 'var(--jsm-ink-soft)', fontFamily: 'sans-serif', textAlign: 'center', lineHeight: 1.7 }}>
          조건 조정이 필요하시면 언제든 회신 주세요.<br />
          더 나은 견적으로 다시 찾아뵙겠습니다.
        </p>
      </div>
    );
  }

  if (alreadyProcessed) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--jsm-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, padding: 24 }}>
        <div style={{ fontSize: 64 }}>📋</div>
        <h1 style={{ color: 'var(--jsm-ink)', fontSize: 24, fontWeight: 700, fontFamily: 'sans-serif', textAlign: 'center' }}>이미 처리된 견적입니다</h1>
        <p style={{ color: 'var(--jsm-ink-soft)', fontFamily: 'sans-serif', textAlign: 'center' }}>이 견적은 이미 수락 또는 거절 처리되었습니다.</p>
      </div>
    );
  }

  const tabs = [
    { key: 'overview', label: '개요' },
    { key: 'wbs', label: 'WBS', show: quote.wbs.length > 0 },
    { key: 'quote', label: '견적 항목', show: quote.items.length > 0 },
    { key: 'maintenance', label: '향후 관리', show: quote.maintenance.length > 0 },
  ].filter((t) => t.show !== false);

  return (
    <div style={{ background: 'var(--jsm-bg)', minHeight: '100vh', color: 'var(--jsm-ink)', fontFamily: "'Pretendard Variable', Pretendard, 'Noto Sans KR', sans-serif" }}>
      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        * { box-sizing: border-box; }
        input[type=checkbox] { accent-color: var(--jsm-accent); width: 18px; height: 18px; cursor: pointer; }
        input[type=radio] { accent-color: var(--jsm-accent); width: 18px; height: 18px; cursor: pointer; }
        @media print {
          html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; background: white !important; color: #1e293b !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          * { overflow: visible !important; }
          .no-print { display: none !important; }
          .print-break { page-break-before: always; }
          .print-section-title { display: block !important; color: #1e293b !important; }
          div[style] { background: white !important; color: #1e293b !important; min-height: 0 !important; height: auto !important; }
          [style*="position: fixed"] { display: none !important; }
          table { page-break-inside: auto; background: white !important; }
          tr { page-break-inside: avoid; }
          th, td { color: #1e293b !important; border-color: #e2e8f0 !important; }
          span, p, h2, h3, div { color: #1e293b !important; }
        }
        .print-section-title { display: none; }
      `}</style>

      {/* 헤더 */}
      <div style={{ background: 'var(--jsm-navy)', borderBottom: '1px solid rgba(255,255,255,0.08)', padding: '32px 24px 0' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          {/* 브랜드 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--jsm-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 700, color: 'white' }}>쟁</div>
            <div>
              <div style={{ color: 'white', fontWeight: 700, fontSize: 14 }}>쟁승메이드</div>
              <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>jaengseung-made.com</div>
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: 600, padding: '4px 12px', borderRadius: 100 }}>
                공식 견적서
              </span>
              <button
                className="no-print"
                onClick={() => {
                  setIsPrinting(true);
                  setTimeout(() => {
                    window.print();
                    setIsPrinting(false);
                  }, 500);
                }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.18)',
                  color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: 600,
                  padding: '6px 14px', borderRadius: 8, cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.18)'; e.currentTarget.style.color = 'white'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = 'rgba(255,255,255,0.8)'; }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                PDF 저장
              </button>
            </div>
          </div>

          {/* 제목 */}
          <div style={{ animation: 'fadeUp 0.6s ease forwards', paddingBottom: 28 }}>
            <h1 style={{ fontSize: 'clamp(22px, 4vw, 36px)', fontWeight: 800, color: 'white', marginBottom: 12, lineHeight: 1.2 }}>
              {quote.title}
            </h1>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {quote.client_name && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
                  <span>👤</span> {quote.client_name} 고객님
                </div>
              )}
              {quote.valid_until && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
                  <span>📅</span> 유효기간: {quote.valid_until.slice(0, 10)}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.6)', fontSize: 14 }}>
                <span>📄</span> 발행일: {new Date(quote.created_at).toLocaleDateString('ko-KR')}
              </div>
            </div>
          </div>

          {/* 탭 */}
          <div className="no-print" style={{ display: isPrinting ? 'none' : 'flex', gap: 0, borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
            {tabs.map((t) => (
              <button key={t.key} onClick={() => setActiveTab(t.key as typeof activeTab)}
                style={{
                  padding: '12px 20px', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer',
                  background: 'none', color: activeTab === t.key ? 'white' : 'rgba(255,255,255,0.5)',
                  borderBottom: `2px solid ${activeTab === t.key ? 'var(--jsm-accent)' : 'transparent'}`,
                  transition: 'all 0.2s', marginBottom: -1,
                }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 만료 배너 */}
      {isExpired && (
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '16px 24px 0' }}>
          <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 12, padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>&#9888;</span>
            <div>
              <div style={{ color: '#b45309', fontWeight: 700, fontSize: 14 }}>이 견적서는 만료되었습니다</div>
              <div style={{ color: '#92400e', fontSize: 13 }}>유효기간({quote.valid_until?.slice(0, 10)})이 지났습니다. 새 견적이 필요하시면 문의해 주세요.</div>
            </div>
          </div>
        </div>
      )}

      {/* 본문 */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 24px' }}>

        {/* 수락된 견적 — 계약 이후 진행 현황 (착수금·납품·검수·잔금) */}
        {quote.status === 'accepted' && !isPrinting && <ProjectStatus token={token} quote={quote} />}

        {/* ── 개요 ── */}
        {(isPrinting || activeTab === 'overview') && (
          <div style={{ animation: 'fadeUp 0.4s ease' }}>
          {isPrinting && <h2 className="print-section-title" style={{ fontSize: 20, fontWeight: 800, color: 'var(--jsm-accent)', marginBottom: 16, paddingBottom: 8, borderBottom: '2px solid var(--jsm-accent-soft)' }}>개요</h2>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
            <StatCard label="총 필수 항목" value={requiredItems.length + '개'} sub="반드시 포함" color="#2563eb" />
            <StatCard label="총 선택 항목" value={optionalItems.length + '개'} sub="고객 선택 가능" color="#7c3aed" />
            <StatCard label="필수 견적 합계" value={requiredTotal.toLocaleString() + '원'} sub={'정가 ' + requiredOriginal.toLocaleString() + '원 → 40% 할인'} color="#059669" />
            <StatCard
              label="선택 포함 합계"
              value={grandTotal.toLocaleString() + '원'}
              sub={optionalItems.filter(i => checkedOptional[i.id]).length + '개 선택됨'}
              color="#d97706"
            />
          </div>
          </div>
        )}

        {/* ── WBS ── */}
        {(isPrinting || activeTab === 'wbs') && quote.wbs.length > 0 && (
          <div style={{ animation: 'fadeUp 0.4s ease', marginTop: isPrinting ? 40 : 0 }}>
            {isPrinting && <h2 className="print-section-title" style={{ fontSize: 20, fontWeight: 800, color: 'var(--jsm-accent)', marginBottom: 16, paddingBottom: 8, borderBottom: '2px solid var(--jsm-accent-soft)' }}>WBS (작업 분류 체계)</h2>}
            {quote.wbs.map((phase, pi) => (
              <div key={phase.id} style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--jsm-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0, color: 'white' }}>
                    {pi + 1}
                  </div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--jsm-ink)' }}>{phase.phase}</h3>
                </div>
                <div style={{ background: 'var(--jsm-surface)', borderRadius: 12, border: '1px solid var(--jsm-line)', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
                    <colgroup>
                      <col style={{ width: '28%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '60%' }} />
                    </colgroup>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--jsm-line)', background: 'var(--jsm-surface-alt)' }}>
                        <th style={thStyle}>작업명</th>
                        <th style={thStyle}>기간</th>
                        <th style={thStyle}>설명</th>
                      </tr>
                    </thead>
                    <tbody>
                      {phase.tasks.map((task) => (
                        <tr key={task.id} style={{ borderBottom: '1px solid var(--jsm-line)' }}>
                          <td style={{ ...tdStyle, wordBreak: 'keep-all' }}>{task.name}</td>
                          <td style={{ ...tdStyle, color: 'var(--jsm-accent)', fontWeight: 600, whiteSpace: 'nowrap' }}>{task.duration}</td>
                          <td style={{ ...tdStyle, color: 'var(--jsm-ink-soft)' }}>{task.description || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── 견적 항목 ── */}
        {(isPrinting || activeTab === 'quote') && (
          <div style={{ animation: 'fadeUp 0.4s ease', marginTop: isPrinting ? 40 : 0 }}>
            {isPrinting && <h2 className="print-section-title" style={{ fontSize: 20, fontWeight: 800, color: 'var(--jsm-accent)', marginBottom: 16, paddingBottom: 8, borderBottom: '2px solid var(--jsm-accent-soft)' }}>견적 항목</h2>}
            {/* 필수 항목 */}
            {requiredItems.length > 0 && (
              <section style={{ marginBottom: 32 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#2563eb', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} />
                  필수 항목
                  <span style={{ background: 'linear-gradient(135deg, #ef4444, #f97316)', color: 'white', fontSize: 11, fontWeight: 700, padding: '2px 10px', borderRadius: 100, marginLeft: 4 }}>40% 할인 적용</span>
                </h3>
                <div style={{ background: 'var(--jsm-surface)', borderRadius: 12, border: '1px solid var(--jsm-line)', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: 700 }}>
                    <colgroup>
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '18%' }} />
                      <col style={{ width: '42%' }} />
                      <col style={{ width: '6%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '12%' }} />
                    </colgroup>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--jsm-line)', background: 'var(--jsm-surface-alt)' }}>
                        <th style={thStyle}>카테고리</th>
                        <th style={thStyle}>항목명</th>
                        <th style={thStyle}>설명</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>수량</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>단가</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>금액</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requiredItems.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--jsm-line)' }}>
                          <td style={tdStyle}>
                            <span style={{ background: (CATEGORY_COLORS[item.category] || '#64748b') + '18', color: CATEGORY_COLORS[item.category] || '#64748b', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 100, whiteSpace: 'nowrap', display: 'inline-block' }}>
                              {item.category}
                            </span>
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 600, color: 'var(--jsm-ink)' }}>{item.name}</td>
                          <td style={{ ...tdStyle, color: 'var(--jsm-ink-soft)' }}>{item.description || '—'}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', color: 'var(--jsm-ink-soft)', whiteSpace: 'nowrap' }}>{item.quantity}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', color: 'var(--jsm-ink-soft)', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{item.unitPrice.toLocaleString()}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: 'var(--jsm-ink)', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>{(item.unitPrice * item.quantity).toLocaleString()}원</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {/* 필수 항목 할인 소계 */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--jsm-ink-faint)', fontSize: 13, textDecoration: 'line-through', fontFamily: 'monospace' }}>정가 {requiredOriginal.toLocaleString()}원</span>
                  <span style={{ color: '#ef4444', fontSize: 13, fontWeight: 600 }}>−{(requiredOriginal - requiredTotal).toLocaleString()}원 할인</span>
                  <span style={{ color: '#059669', fontSize: 15, fontWeight: 700, fontFamily: 'monospace' }}>{requiredTotal.toLocaleString()}원</span>
                </div>
              </section>
            )}

            {/* 선택 항목 */}
            {optionalItems.length > 0 && (
              <section style={{ marginBottom: 32 }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#7c3aed', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#7c3aed', display: 'inline-block' }} />
                  선택 항목
                </h3>
                <p style={{ color: 'var(--jsm-ink-soft)', fontSize: 13, marginBottom: 12 }}>아래 항목 중 원하시는 것을 선택하세요 — 총 금액에 실시간으로 반영됩니다</p>
                <div style={{ background: 'var(--jsm-surface)', borderRadius: 12, border: '1px solid rgba(29,78,216,0.2)', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: 700 }}>
                    <colgroup>
                      <col style={{ width: '6%' }} />
                      <col style={{ width: '10%' }} />
                      <col style={{ width: '16%' }} />
                      <col style={{ width: '42%' }} />
                      <col style={{ width: '6%' }} />
                      <col style={{ width: '12%' }} />
                    </colgroup>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--jsm-line)', background: 'var(--jsm-surface-alt)' }}>
                        <th style={thStyle}>선택</th>
                        <th style={thStyle}>카테고리</th>
                        <th style={thStyle}>항목명</th>
                        <th style={thStyle}>설명</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>수량</th>
                        <th style={{ ...thStyle, textAlign: 'right' }}>금액</th>
                      </tr>
                    </thead>
                    <tbody>
                      {optionalItems.map((item) => (
                        <tr key={item.id}
                          onClick={() => setCheckedOptional((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                          style={{ borderBottom: '1px solid var(--jsm-line)', cursor: 'pointer', background: checkedOptional[item.id] ? 'rgba(29,78,216,0.06)' : 'transparent', transition: 'background 0.2s' }}>
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <input type="checkbox" checked={!!checkedOptional[item.id]} onChange={() => {}} />
                          </td>
                          <td style={tdStyle}>
                            <span style={{ background: (CATEGORY_COLORS[item.category] || '#64748b') + '18', color: CATEGORY_COLORS[item.category] || '#64748b', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 100, whiteSpace: 'nowrap', display: 'inline-block' }}>
                              {item.category}
                            </span>
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 600, color: checkedOptional[item.id] ? 'var(--jsm-ink)' : 'var(--jsm-ink-soft)' }}>{item.name}</td>
                          <td style={{ ...tdStyle, color: 'var(--jsm-ink-soft)' }}>{item.description || '—'}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', color: 'var(--jsm-ink-faint)', whiteSpace: 'nowrap' }}>{item.quantity}</td>
                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: checkedOptional[item.id] ? '#7c3aed' : 'var(--jsm-ink-faint)', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                            {(item.unitPrice * item.quantity).toLocaleString()}원
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* 합계 */}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <div style={{ background: 'var(--jsm-surface)', border: '1px solid var(--jsm-line)', borderRadius: 16, padding: '24px 28px', width: 360, boxShadow: '0 4px 16px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: 'var(--jsm-ink-soft)', fontSize: 14 }}>필수 항목 정가</span>
                  <span style={{ color: 'var(--jsm-ink-faint)', fontSize: 13, fontFamily: 'monospace', textDecoration: 'line-through' }}>{requiredOriginal.toLocaleString()}원</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ color: '#ef4444', fontSize: 13, fontWeight: 600 }}>40% 할인 적용</span>
                  <span style={{ color: '#059669', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>{requiredTotal.toLocaleString()}원</span>
                </div>
                {optionalTotal > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                    <span style={{ color: 'var(--jsm-ink-soft)', fontSize: 14 }}>선택 항목</span>
                    <span style={{ color: '#7c3aed', fontSize: 14, fontFamily: 'monospace' }}>+{optionalTotal.toLocaleString()}원</span>
                  </div>
                )}
                <div style={{ borderTop: '1px solid var(--jsm-line)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ color: 'var(--jsm-ink)', fontWeight: 700, fontSize: 16 }}>합계 ({PRICE_TAX_NOTE})</span>
                  <span style={{ color: 'var(--jsm-ink)', fontWeight: 800, fontSize: 24, fontFamily: 'monospace' }}>{grandTotal.toLocaleString()}원</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 향후 관리 ── */}
        {(isPrinting || activeTab === 'maintenance') && quote.maintenance.length > 0 && (
          <div style={{ animation: 'fadeUp 0.4s ease', marginTop: isPrinting ? 40 : 0 }}>
            {isPrinting && <h2 className="print-section-title" style={{ fontSize: 20, fontWeight: 800, color: 'var(--jsm-accent)', marginBottom: 16, paddingBottom: 8, borderBottom: '2px solid var(--jsm-accent-soft)' }}>향후 관리</h2>}
            <p style={{ color: 'var(--jsm-ink-soft)', fontSize: 14, marginBottom: 20 }}>납품 후 유지보수 플랜을 선택해주세요 (선택 사항)</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
              {quote.maintenance.map((plan) => {
                const isSelected = selectedMaintenance === plan.id;
                return (
                  <div key={plan.id} onClick={() => setSelectedMaintenance(isSelected ? null : plan.id)}
                    style={{
                      background: isSelected ? 'rgba(29,78,216,0.06)' : 'var(--jsm-surface)',
                      border: `1px solid ${isSelected ? 'var(--jsm-accent)' : 'var(--jsm-line)'}`,
                      borderRadius: 16, padding: 24, cursor: 'pointer', transition: 'all 0.25s', position: 'relative',
                      boxShadow: isSelected ? '0 4px 16px rgba(29,78,216,0.1)' : '0 2px 8px rgba(0,0,0,0.04)',
                    }}>
                    {plan.recommended && (
                      <div style={{ position: 'absolute', top: 16, right: 16, background: 'var(--jsm-accent)', color: 'white', fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 100 }}>추천</div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                      <input type="radio" checked={isSelected} onChange={() => {}} />
                      <div>
                        <div style={{ color: 'var(--jsm-ink)', fontWeight: 700, fontSize: 16 }}>{plan.name}</div>
                        <div style={{ color: 'var(--jsm-ink-soft)', fontSize: 13 }}>{plan.period}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: isSelected ? 'var(--jsm-accent)' : 'var(--jsm-ink)', marginBottom: 16, fontFamily: 'monospace' }}>
                      {plan.monthlyFee === 0 ? '무료' : plan.monthlyFee.toLocaleString() + '원/월'}
                    </div>
                    <div style={{ borderTop: '1px solid var(--jsm-line)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {plan.includes.map((inc, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--jsm-ink-soft)' }}>
                          <span style={{ color: 'var(--jsm-accent)', flexShrink: 0, marginTop: 1 }}>✓</span>
                          {inc}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 계약 조건 — 수락 시 동의 (2026-10-13 CEO 결정) */}
        <div id="contract-terms" style={{ marginTop: 40, background: 'var(--jsm-surface)', borderRadius: 12, border: '1px solid var(--jsm-line)', padding: 24 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--jsm-ink-soft)', marginBottom: 12, letterSpacing: '0.1em' }}>계약 조건</h3>
          <ul style={{ color: 'var(--jsm-ink-soft)', fontSize: 14, lineHeight: 1.9, paddingLeft: 18, margin: 0 }}>
            <li>
              착수금 {quote.deposit_rate}% · 잔금 {100 - quote.deposit_rate}%
              {quote.status !== 'accepted' && <> — 현재 선택 기준 착수금 {payment.deposit.toLocaleString()}원 · 잔금 {payment.balance.toLocaleString()}원 ({PRICE_TAX_NOTE})</>}
            </li>
            <li>착수금 입금이 확인되면 제작을 시작합니다.</li>
            <li>납품 후 {quote.review_days}일 안에 검수 완료 또는 수정 요청을 남겨 주세요. 기한이 지나면 검수 요청은 무효 처리되며, 담당자가 확인 후 안내드립니다.</li>
            <li>무상 수정은 {quote.free_revisions}회까지이며, 이후 추가 수정은 유지보수 계약으로 진행됩니다.</li>
            <li>검수 완료 확인 후 잔금을 안내드리며, 잔금 입금이 확인되면 프로젝트가 완료됩니다.</li>
            <li>모든 단계는 담당자가 확인한 뒤 처리됩니다.</li>
          </ul>
        </div>

        {/* 특이사항 */}
        {quote.notes && (
          <div style={{ marginTop: 40, background: 'var(--jsm-surface)', borderRadius: 12, border: '1px solid var(--jsm-line)', padding: 24 }}>
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--jsm-ink-soft)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.1em' }}>특이사항 및 참고사항</h3>
            <p style={{ color: 'var(--jsm-ink-soft)', fontSize: 14, lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>{quote.notes}</p>
          </div>
        )}
      </div>

      {/* 하단 고정 바 — 견적 수락 */}
      {quote.status !== 'accepted' && quote.status !== 'rejected' && !isExpired && (
        <div className="no-print" style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'var(--jsm-navy)', borderTop: '1px solid rgba(255,255,255,0.1)', padding: '16px 24px' }}>
          <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 13 }}>현재 선택된 견적 합계</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ color: 'white', fontSize: 24, fontWeight: 800, fontFamily: 'monospace' }}>{grandTotal.toLocaleString()}원</span>
                {maintenanceTotal > 0 && selectedPlan && (
                  <span style={{ color: 'rgba(255,255,255,0.65)', fontSize: 13 }}>+ {maintenanceTotal.toLocaleString()}원/월 ({selectedPlan.name})</span>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,0.85)', fontSize: 14, cursor: 'pointer' }}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: 18, height: 18 }} />
                <span><a href="#contract-terms" style={{ color: 'white', textDecoration: 'underline' }}>계약 조건</a>에 동의합니다</span>
              </label>
              <button onClick={handleReject} disabled={submitting}
                style={{
                  padding: '14px 24px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.25)', cursor: 'pointer',
                  background: 'transparent',
                  color: 'rgba(255,255,255,0.75)', fontSize: 15, fontWeight: 600, transition: 'all 0.2s',
                  opacity: submitting ? 0.5 : 1,
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = 'white'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.75)'; }}>
                정중히 거절
              </button>
              <button onClick={handleAccept} disabled={submitting || !agreed}
                title={agreed ? undefined : '계약 조건에 동의해 주세요'}
                style={{
                  padding: '14px 36px', borderRadius: 12, border: 'none', cursor: agreed ? 'pointer' : 'not-allowed',
                  background: 'var(--jsm-accent)',
                  color: 'white', fontSize: 16, fontWeight: 700, transition: 'all 0.2s',
                  boxShadow: '0 8px 32px rgba(29,78,216,0.4)',
                  opacity: submitting || !agreed ? 0.5 : 1,
                }}>
                {submitting ? '처리 중...' : '이 견적으로 진행하겠습니다 →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 수락된 경우 */}
      {quote.status === 'accepted' && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(5,150,105,0.08)', borderTop: '1px solid rgba(5,150,105,0.3)', padding: '16px 24px', textAlign: 'center' }}>
          <p style={{ color: '#059669', fontWeight: 600, fontSize: 16 }}>계약된 견적서입니다 — 위 진행 현황에서 단계를 확인하세요</p>
        </div>
      )}

      {/* 거절된 경우 */}
      {quote.status === 'rejected' && (
        <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: 'rgba(100,116,139,0.08)', borderTop: '1px solid rgba(100,116,139,0.3)', padding: '16px 24px', textAlign: 'center' }}>
          <p style={{ color: '#64748b', fontWeight: 600, fontSize: 16 }}>✕ 거절된 견적서입니다 — 조정이 필요하시면 회신 주세요</p>
        </div>
      )}

      {/* 하단 여백 */}
      <div style={{ height: 80 }} />
    </div>
  );
}

function StatCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div style={{ background: 'var(--jsm-surface)', border: `1px solid ${color}28`, borderRadius: 16, padding: 24, boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
      <div style={{ color: 'var(--jsm-ink-soft)', fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>{label}</div>
      <div style={{ color, fontSize: 28, fontWeight: 800, fontFamily: 'monospace', marginBottom: 4 }}>{value}</div>
      <div style={{ color: 'var(--jsm-ink-faint)', fontSize: 12 }}>{sub}</div>
    </div>
  );
}

const thStyle: React.CSSProperties = { padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--jsm-ink-soft)', textTransform: 'uppercase', letterSpacing: '0.08em' };
const tdStyle: React.CSSProperties = { padding: '14px 16px', fontSize: 14, color: 'var(--jsm-ink-soft)' };
