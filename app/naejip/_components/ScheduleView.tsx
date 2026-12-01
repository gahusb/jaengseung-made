'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatKoreanDate } from '@/lib/naejip/dates';
import type { ScheduleEntry } from '@/lib/naejip/schedule';
import { api } from './api';
import { DDay } from './parts';

const SOURCE = {
  ledger: { label: '장부', href: '/naejip/ledger' },
  checklist: { label: '체크리스트', href: '/naejip/checklist' },
  event: { label: '일정', href: null },
} as const;

function monthKey(date: string) {
  return `${date.slice(0, 4)}년 ${Number(date.slice(5, 7))}월`;
}

export default function ScheduleView({ homeId, entries, today }: { homeId: string; entries: ScheduleEntry[]; today: string }) {
  const router = useRouter();
  const [f, setF] = useState({ title: '', event_date: '', note: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const coming = entries.filter((e) => e.daysLeft >= 0 && !e.done);
  const past = entries.filter((e) => e.daysLeft < 0 || e.done);
  const months = [...new Set(coming.map((e) => monthKey(e.date)))];

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await api('POST', '/api/naejip/events', { homeId, ...f });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setF({ title: '', event_date: '', note: '' });
    router.refresh();
  }
  async function remove(e: ScheduleEntry) {
    if (!window.confirm(`「${e.title}」 일정을 지울까요?`)) return;
    const r = await api('DELETE', `/api/naejip/events/${e.id}`);
    if (!r.ok) setError(r.error);
    else router.refresh();
  }

  const row = (e: ScheduleEntry) => (
    <li key={e.key} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
      <span className="w-28 flex-none text-body-sm tabular-nums">{formatKoreanDate(e.date)}</span>
      <DDay daysLeft={e.daysLeft} done={e.done} />
      {/* 좁은 화면: 제목을 다음 줄 전체 폭으로 */}
      <span className="order-last min-w-0 basis-full sm:order-none sm:flex-1 sm:basis-0">{e.title}</span>
      <span className="flex-1 sm:hidden" aria-hidden />

      {SOURCE[e.source].href ? (
        <Link href={SOURCE[e.source].href!} className="text-caption text-ink-3 hover:text-ink">{SOURCE[e.source].label}</Link>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => remove(e)}>지우기</button>
      )}
    </li>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="flex flex-col gap-6 lg:col-span-2">
        {coming.length === 0 && (
          <p className="text-body-sm text-ink-3">다가오는 일정이 없습니다. 오른쪽에서 일정을 넣거나, 장부·체크리스트 항목에 날짜를 넣어 주세요.</p>
        )}
        {months.map((m) => (
          <section key={m} className="panel" aria-label={m}>
            <h2 className="text-title">{m}</h2>
            <ul className="mt-2 divide-y divide-line">{coming.filter((e) => monthKey(e.date) === m).map(row)}</ul>
          </section>
        ))}
        {past.length > 0 && (
          <details className="panel">
            <summary className="cursor-pointer text-title">지난 일정 · 끝난 일 {past.length}건</summary>
            <ul className="mt-2 divide-y divide-line">{[...past].reverse().map(row)}</ul>
          </details>
        )}
      </div>

      <form onSubmit={add} className="panel flex h-fit flex-col gap-4" aria-labelledby="nj-add-event">
        <h2 id="nj-add-event" className="text-title">일정 넣기</h2>
        <p className="text-caption text-ink-3">
          장부·체크리스트에 없는 날짜만 넣습니다. 7일 전과 전날 알림이 갑니다. 오늘은 {formatKoreanDate(today)}입니다.
        </p>
        <label className="field"><span className="field-label">일정 이름</span>
          <input className="input" value={f.title} maxLength={80} required onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="예: 이사" /></label>
        <label className="field"><span className="field-label">날짜</span>
          <input className="input" type="date" value={f.event_date} required onChange={(e) => setF({ ...f, event_date: e.target.value })} /></label>
        <label className="field"><span className="field-label">메모 (선택)</span>
          <input className="input" value={f.note} maxLength={1000} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? '넣는 중…' : '일정 넣기'}</button>
      </form>
    </div>
  );
}
