'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DIRECTION_LABEL, LEDGER_STAGE_LABEL, LEDGER_STAGES, LEDGER_STATUS_LABEL, LEDGER_STATUSES,
  type Direction, type LedgerItem, type LedgerStage, type LedgerStatus, type NaejipHome,
} from '@/lib/naejip/constants';
import { formatKoreanDate } from '@/lib/naejip/dates';
import { parseLedgerPaste } from '@/lib/naejip/import';
import { effectiveAmount, summarizeLedger } from '@/lib/naejip/ledger';
import { api } from './api';
import { Money, Source, StatusBadge } from './parts';

interface Props { home: NaejipHome; items: LedgerItem[]; stage: LedgerStage; today: string }

export default function LedgerView({ home, items, stage, today }: Props) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<LedgerItem | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const stageItems = useMemo(() => items.filter((i) => i.stage === stage), [items, stage]);
  const summary = useMemo(() => summarizeLedger(stageItems, home.scenario_on), [stageItems, home.scenario_on]);
  const hasAlt = stageItems.some((i) => i.alt_amount !== null);
  const groupNames = [...new Set(stageItems.map((i) => i.group_label).filter(Boolean))] as string[];
  const nextOrder = stageItems.reduce((m, i) => Math.max(m, i.sort_order), -1) + 1;

  async function run(p: Promise<{ ok: boolean; error?: string }>) {
    setError('');
    const r = await p;
    if (!r.ok) setError(r.error ?? '');
    else router.refresh();
    return r.ok;
  }
  const patchHome = (body: Record<string, unknown>) => run(api('PATCH', '/api/naejip/home', { id: home.id, ...body }));
  const patchItem = (id: string, body: Record<string, unknown>) => run(api('PATCH', `/api/naejip/ledger/${id}`, body));
  async function removeItem(item: LedgerItem) {
    if (!window.confirm(`「${item.label}」 항목을 지울까요?`)) return;
    await run(api('DELETE', `/api/naejip/ledger/${item.id}`));
    if (editing?.id === item.id) setEditing(null);
  }
  function edit(item: LedgerItem) {
    setEditing(item);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="장부 단계" className="flex flex-wrap gap-2">
        {LEDGER_STAGES.map((s) => (
          <Link
            key={s}
            href={`/naejip/ledger?stage=${s}`}
            aria-current={s === stage ? 'page' : undefined}
            className={`btn btn-sm ${s === stage ? 'btn-primary' : 'btn-secondary'}`}
          >
            {LEDGER_STAGE_LABEL[s]}
          </Link>
        ))}
      </nav>

      {error && <div className="notice notice-danger" role="alert"><p className="text-body-sm">{error}</p></div>}

      {stage === 'pre_contract' && <BudgetPanel home={home} onSave={patchHome} />}

      {/* 합계 · 부족/여유 */}
      <section className="panel" aria-labelledby="nj-sum">
        <h2 id="nj-sum" className="sr-only">합계</h2>
        <dl className="grid gap-6 sm:grid-cols-3">
          <div>
            <dt className="text-caption text-ink-3">{DIRECTION_LABEL.in} 합계</dt>
            <dd className="mt-1 text-title"><Money value={summary.inTotal} units /></dd>
          </div>
          <div>
            <dt className="text-caption text-ink-3">{DIRECTION_LABEL.out} 합계</dt>
            <dd className="mt-1 text-title"><Money value={summary.outTotal} units /></dd>
          </div>
          <div>
            <dt className="text-caption text-ink-3">아직 안 끝난 항목 기준</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-title">
              <span className={summary.gap < 0 ? 'badge badge-danger' : 'badge badge-success'}>{summary.gap < 0 ? '부족' : '여유'}</span>
              <Money value={Math.abs(summary.gap)} units />
            </dd>
          </div>
        </dl>
        {(summary.unknownCount > 0 || hasAlt) && (
          <div className="mt-5 flex flex-col gap-3 border-t border-line pt-4">
            {summary.unknownCount > 0 && (
              <p className="text-body-sm text-ink-2">
                <span className="badge badge-warn mr-2">금액 미정 {summary.unknownCount}건</span>
                금액이 정해지지 않은 항목은 합계에서 빠져 있습니다.
              </p>
            )}
            {hasAlt && (
              <ScenarioSwitch home={home} onSave={patchHome} />
            )}
          </div>
        )}
      </section>

      {/* 묶음별 표 */}
      {summary.groups.length === 0 ? (
        <p className="text-body-sm text-ink-3">
          아직 항목이 없습니다. 아래에서 하나씩 넣거나, 표를 붙여넣어 한꺼번에 넣을 수 있습니다.
        </p>
      ) : (
        summary.groups.map((g) => (
          <section key={`${g.direction}:${g.label}`} aria-label={`${DIRECTION_LABEL[g.direction]} · ${g.label}`}>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-title">
                {g.label !== DIRECTION_LABEL[g.direction] && (
                  <span className="mr-2 text-caption text-ink-3">{DIRECTION_LABEL[g.direction]}</span>
                )}
                {g.label}
              </h2>
              <p className="text-body-sm">
                소계 <Money value={g.total} />
                {g.unknownCount > 0 && <span className="ml-2 text-caption text-ink-3">+ 금액 미정 {g.unknownCount}건</span>}
              </p>
            </div>
            {/* relative: 표 안 sr-only(절대 위치)가 스크롤 상자 밖 문서 폭을 늘리지 않게 */}
            <div className="table-scroll relative">
              <table className="table min-w-240 table-fixed">
                <colgroup>
                  <col className="w-1/5" />
                  <col className="w-2/12" />
                  <col className="w-1/12" />
                  <col className="w-3/12" />
                  <col className="w-1/12" />
                  <col className="w-16" />
                  <col className="w-40" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">항목</th>
                    <th scope="col" className="num">금액</th>
                    <th scope="col">상태</th>
                    <th scope="col">출처 · 기준일</th>
                    <th scope="col">날짜</th>
                    <th scope="col">끝남</th>
                    <th scope="col"><span className="sr-only">고치기</span></th>
                  </tr>
                </thead>
                <tbody>
                  {g.items.map((it) => {
                    const item = it as LedgerItem;
                    const usingAlt = home.scenario_on && item.alt_amount !== null;
                    return (
                      <tr key={item.id}>
                        <td className={item.settled ? 'text-ink-3' : undefined}>{item.label}</td>
                        <td className="num">
                          <Money value={effectiveAmount(item, home.scenario_on)} />
                          {usingAlt && <span className="block text-caption text-ink-3">대안 금액</span>}
                        </td>
                        <td><StatusBadge status={item.status} /></td>
                        <td><Source source={item.source_label} asOf={item.as_of} /></td>
                        <td className="whitespace-nowrap text-body-sm tabular-nums">{item.due_date ? formatKoreanDate(item.due_date) : ''}</td>
                        <td>
                          <input
                            type="checkbox"
                            className="size-5 cursor-pointer accent-primary"
                            checked={item.settled}
                            aria-label={`${item.label} 끝남 표시`}
                            onChange={(e) => patchItem(item.id, { settled: e.target.checked })}
                          />
                        </td>
                        <td className="whitespace-nowrap">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => edit(item)}>고치기</button>
                          <button type="button" className="btn btn-secondary btn-sm ml-2" onClick={() => removeItem(item)}>지우기</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      <div ref={formRef}>
        <ItemForm
          key={editing?.id ?? 'new'}
          homeId={home.id}
          stage={stage}
          today={today}
          editing={editing}
          groupNames={groupNames}
          nextOrder={nextOrder}
          onDone={() => { setEditing(null); router.refresh(); }}
          onCancel={() => setEditing(null)}
        />
      </div>

      <ImportPanel homeId={home.id} stage={stage} nextOrder={nextOrder} onDone={() => router.refresh()} />
    </div>
  );
}

// ── 시나리오 스위치 ──────────────────────────────────────────────────
function ScenarioSwitch({ home, onSave }: { home: NaejipHome; onSave: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [label, setLabel] = useState(home.scenario_label ?? '');
  return (
    <div className="flex flex-wrap items-center gap-3 text-body-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          className="size-5 cursor-pointer accent-primary"
          checked={home.scenario_on}
          onChange={(e) => onSave({ scenario_on: e.target.checked })}
        />
        <span>대안 금액으로 계산</span>
      </label>
      <label className="flex items-center gap-2">
        <span className="text-caption text-ink-3">시나리오 이름</span>
        <input
          className="input w-48"
          value={label}
          maxLength={40}
          placeholder="예: 모기지보험 X"
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => { if (label !== (home.scenario_label ?? '')) onSave({ scenario_label: label }); }}
        />
      </label>
    </div>
  );
}

// ── ① 계약 전 예산 — 매매가 · LTV · DSR ────────────────────────────────
function BudgetPanel({ home, onSave }: { home: NaejipHome; onSave: (b: Record<string, unknown>) => Promise<boolean> }) {
  const [f, setF] = useState({
    purchase_price: home.purchase_price?.toLocaleString('ko-KR') ?? '',
    ltv_pct: home.ltv_pct?.toString() ?? '',
    dsr_pct: home.dsr_pct?.toString() ?? '',
    budget_source: home.budget_source ?? '',
    budget_as_of: home.budget_as_of ?? '',
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const limit = home.purchase_price !== null && home.ltv_pct !== null ? Math.floor((home.purchase_price * home.ltv_pct) / 100) : null;

  return (
    <section className="panel" aria-labelledby="nj-budget">
      <h2 id="nj-budget" className="text-title">매매가와 대출 조건</h2>
      <p className="mt-1 text-body-sm text-ink-2">
        은행·상담사에게 들은 값을 그대로 적습니다. 정책 수치는 바뀌므로 어디서 들었는지와 날짜를 함께 남겨 주세요.
      </p>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        onSubmit={(e) => { e.preventDefault(); onSave(f); }}
      >
        <label className="field"><span className="field-label">매매가 (원)</span>
          <input className="input tabular-nums" inputMode="numeric" value={f.purchase_price} onChange={set('purchase_price')} /></label>
        <label className="field"><span className="field-label">LTV (%)</span>
          <input className="input tabular-nums" inputMode="decimal" value={f.ltv_pct} onChange={set('ltv_pct')} /></label>
        <label className="field"><span className="field-label">DSR (%)</span>
          <input className="input tabular-nums" inputMode="decimal" value={f.dsr_pct} onChange={set('dsr_pct')} /></label>
        <label className="field sm:col-span-2"><span className="field-label">출처</span>
          <input className="input" value={f.budget_source} onChange={set('budget_source')} placeholder="예: 대출상담사 통화" maxLength={200} /></label>
        <label className="field"><span className="field-label">기준일</span>
          <input className="input" type="date" value={f.budget_as_of} onChange={set('budget_as_of')} /></label>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-4">
          <button className="btn btn-secondary">조건 저장하기</button>
          {limit !== null && (
            <p className="text-body-sm">
              매매가 × LTV = <Money value={limit} units />
              <span className="ml-2 text-caption text-ink-3">직접 입력한 값 기준 · {home.budget_source || '직접 입력'}{home.budget_as_of ? ` · ${home.budget_as_of}` : ''}</span>
            </p>
          )}
        </div>
      </form>
    </section>
  );
}

// ── 항목 넣기 · 고치기 ───────────────────────────────────────────────
function ItemForm({ homeId, stage, today, editing, groupNames, nextOrder, onDone, onCancel }: {
  homeId: string; stage: LedgerStage; today: string; editing: LedgerItem | null; groupNames: string[]; nextOrder: number;
  onDone: () => void; onCancel: () => void;
}) {
  const [f, setF] = useState({
    direction: (editing?.direction ?? 'out') as Direction,
    group_label: editing?.group_label ?? '',
    label: editing?.label ?? '',
    amount: editing?.amount?.toLocaleString('ko-KR') ?? '',
    alt_amount: editing?.alt_amount?.toLocaleString('ko-KR') ?? '',
    status: (editing?.status ?? 'fixed') as LedgerStatus,
    source_label: editing?.source_label ?? '',
    as_of: editing?.as_of ?? today,
    due_date: editing?.due_date ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = editing
      ? await api('PATCH', `/api/naejip/ledger/${editing.id}`, f)
      : await api('POST', '/api/naejip/ledger', { homeId, stage, sort_order: nextOrder, ...f });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onDone();
  }

  return (
    <form onSubmit={submit} className="panel" aria-labelledby="nj-item-form">
      <h2 id="nj-item-form" className="text-title">{editing ? `「${editing.label}」 고치기` : '항목 넣기'}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="field"><span className="field-label">들어옴 / 나감</span>
          <select className="input" value={f.direction} onChange={set('direction')}>
            <option value="out">{DIRECTION_LABEL.out}</option>
            <option value="in">{DIRECTION_LABEL.in}</option>
          </select></label>
        <label className="field"><span className="field-label">묶음</span>
          <input className="input" list="nj-groups" value={f.group_label} onChange={set('group_label')} placeholder="예: 세금" maxLength={40} />
          <datalist id="nj-groups">{groupNames.map((g) => <option key={g} value={g} />)}</datalist></label>
        <label className="field sm:col-span-2"><span className="field-label">항목 이름</span>
          <input className="input" value={f.label} onChange={set('label')} required maxLength={80} placeholder="예: 취득세" /></label>
        <label className="field"><span className="field-label">금액 (원)</span>
          <input className="input tabular-nums" inputMode="numeric" value={f.amount} onChange={set('amount')} placeholder="비우면 금액 미정" /></label>
        <label className="field"><span className="field-label">대안 금액 (선택)</span>
          <input className="input tabular-nums" inputMode="numeric" value={f.alt_amount} onChange={set('alt_amount')} placeholder="다른 경우의 금액" /></label>
        <label className="field"><span className="field-label">상태</span>
          <select className="input" value={f.status} onChange={set('status')}>
            {LEDGER_STATUSES.map((s) => <option key={s} value={s}>{LEDGER_STATUS_LABEL[s]}</option>)}
          </select></label>
        <label className="field"><span className="field-label">날짜 (알림)</span>
          <input className="input" type="date" value={f.due_date} onChange={set('due_date')} /></label>
        <label className="field sm:col-span-2 lg:col-span-3"><span className="field-label">출처</span>
          <input className="input" value={f.source_label} onChange={set('source_label')} maxLength={200} placeholder="비우면 「직접 입력」 — 예: 본계약서, 은행 상담" /></label>
        <label className="field"><span className="field-label">기준일</span>
          <input className="input" type="date" value={f.as_of} onChange={set('as_of')} /></label>
      </div>
      {error && <p className="field-error mt-3" role="alert">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn btn-primary" disabled={busy}>{busy ? '저장 중…' : editing ? '고친 내용 저장하기' : '항목 넣기'}</button>
        {editing && <button type="button" className="btn btn-secondary" onClick={onCancel}>고치기 그만두기</button>}
      </div>
    </form>
  );
}

// ── 표 붙여넣기 ─────────────────────────────────────────────────────
function ImportPanel({ homeId, stage, nextOrder, onDone }: { homeId: string; stage: LedgerStage; nextOrder: number; onDone: () => void }) {
  const [raw, setRaw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => (raw.trim() ? parseLedgerPaste(raw, stage) : null), [raw, stage]);

  async function save() {
    if (!parsed || parsed.errors.length || !parsed.items.length) return;
    setBusy(true);
    const r = await api<{ items: unknown[] }>('POST', '/api/naejip/ledger', { homeId, items: parsed.items.map((it, i) => ({ ...it, sort_order: nextOrder + i })) });
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    setMsg(`${r.data.items.length}건을 넣었습니다.`);
    setRaw('');
    onDone();
  }

  return (
    <details className="panel">
      <summary className="cursor-pointer text-title">표 붙여넣기로 한꺼번에 넣기</summary>
      <p className="mt-3 text-body-sm text-ink-2">
        스프레드시트에서 복사한 줄을 그대로 붙여넣습니다. 칸 순서: 방향(들어옴/나감) · 묶음 · 항목 · 금액 · 상태(확정/계산/확인 필요/견적 대기) · 출처 · 날짜(선택) · 대안 금액(선택).
        칸은 탭이나 | 로 나눕니다.
      </p>
      <textarea
        className="input mt-3 h-40 w-full font-mono text-body-sm"
        value={raw}
        onChange={(e) => { setRaw(e.target.value); setMsg(''); }}
        placeholder={'나감\t세금\t취득세\t10,000,000\t계산\t위택스 미리계산\t2027-03-15'}
        aria-label="붙여넣을 표"
      />
      {parsed && (
        <div className="mt-3 text-body-sm">
          <p>읽은 항목 {parsed.items.length}건{parsed.errors.length > 0 && ` · 고칠 줄 ${parsed.errors.length}개`}</p>
          {parsed.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-danger">
              {parsed.errors.map((e) => <li key={e.line}>{e.line > 0 ? `${e.line}번째 줄: ` : ''}{e.message}</li>)}
            </ul>
          )}
        </div>
      )}
      {msg && <p className="mt-2 text-body-sm" role="status">{msg}</p>}
      <button
        type="button"
        className="btn btn-secondary mt-3"
        disabled={busy || !parsed || parsed.errors.length > 0 || parsed.items.length === 0}
        onClick={save}
      >
        {busy ? '넣는 중…' : '읽은 항목 넣기'}
      </button>
    </details>
  );
}
