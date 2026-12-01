'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CHECKLIST_STAGES, CHECKLIST_STAGE_LABEL, type ChecklistItem, type ChecklistStage } from '@/lib/naejip/constants';
import { daysBetween } from '@/lib/naejip/dates';
import { api } from './api';
import { DDay } from './parts';

export default function ChecklistView({ homeId, items, today }: { homeId: string; items: ChecklistItem[]; today: string }) {
  const router = useRouter();
  const [error, setError] = useState('');

  async function run(p: ReturnType<typeof api>) {
    setError('');
    const r = await p;
    if (!r.ok) setError(r.error);
    else router.refresh();
    return r.ok;
  }

  return (
    <div className="flex flex-col gap-8">
      {error && <div className="notice notice-danger" role="alert"><p className="text-body-sm">{error}</p></div>}
      {CHECKLIST_STAGES.map((stage, idx) => {
        const list = items.filter((i) => i.stage === stage).sort((a, b) => a.sort_order - b.sort_order);
        const done = list.filter((i) => i.done_at).length;
        const nextOrder = list.reduce((m, i) => Math.max(m, i.sort_order), -1) + 1;
        return (
          <section key={stage} className="panel" aria-labelledby={`nj-stage-${stage}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`nj-stage-${stage}`} className="text-title">
                <span className="mr-2 text-primary-deep tabular-nums">{idx + 1}</span>
                {CHECKLIST_STAGE_LABEL[stage]}
              </h2>
              <span className={done === list.length && list.length > 0 ? 'badge badge-success' : 'badge'}>
                <span className="tabular-nums">{done} / {list.length}</span>
              </span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {list.map((item) => (
                <Row key={item.id} item={item} today={today} run={run} />
              ))}
            </ul>
            <AddRow stage={stage} homeId={homeId} sortOrder={nextOrder} run={run} />
          </section>
        );
      })}
    </div>
  );
}

function Row({ item, today, run }: { item: ChecklistItem; today: string; run: (p: ReturnType<typeof api>) => Promise<boolean> }) {
  const done = !!item.done_at;
  const [dating, setDating] = useState(false);
  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <input
        type="checkbox"
        className="mt-1 size-5 flex-none cursor-pointer accent-primary"
        checked={done}
        aria-label={`${item.label} 끝남 표시`}
        onChange={(e) => run(api('PATCH', `/api/naejip/checklist/${item.id}`, { done: e.target.checked }))}
      />
      <div className="min-w-0 flex-1">
        <p className={done ? 'text-ink-3 line-through' : 'text-ink'}>{item.label}</p>
        {item.note && <p className="mt-1 text-caption text-ink-3">{item.note}</p>}
      </div>
      <div className="flex items-center gap-2">
        {item.due_date && <DDay daysLeft={daysBetween(today, item.due_date)} done={done} />}
        {item.due_date || dating ? (
          <input
            type="date"
            className="input w-40"
            aria-label={`${item.label} 날짜`}
            defaultValue={item.due_date ?? ''}
            autoFocus={dating && !item.due_date}
            onBlur={(e) => {
              setDating(false);
              if (e.target.value !== (item.due_date ?? '')) run(api('PATCH', `/api/naejip/checklist/${item.id}`, { due_date: e.target.value }));
            }}
          />
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDating(true)}>날짜 넣기</button>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => { if (window.confirm(`「${item.label}」을(를) 지울까요?`)) run(api('DELETE', `/api/naejip/checklist/${item.id}`)); }}
        >
          지우기
        </button>
      </div>
    </li>
  );
}

function AddRow({ stage, homeId, sortOrder, run }: {
  stage: ChecklistStage; homeId: string; sortOrder: number; run: (p: ReturnType<typeof api>) => Promise<boolean>;
}) {
  const [label, setLabel] = useState('');
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(api('POST', '/api/naejip/checklist', { homeId, stage, label, sort_order: sortOrder }))) setLabel('');
      }}
    >
      <input
        className="input min-w-0 flex-1"
        value={label}
        maxLength={200}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="할 일 더하기"
        aria-label={`${CHECKLIST_STAGE_LABEL[stage]} 단계에 할 일 더하기`}
        required
      />
      <button className="btn btn-secondary btn-sm">더하기</button>
    </form>
  );
}
