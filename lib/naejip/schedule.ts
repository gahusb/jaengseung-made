/** 일정 목록 — 장부·체크리스트의 날짜와 따로 넣은 일정을 하나로 합친다 (순수 함수) */
import type { ChecklistItem, LedgerItem, NaejipEvent } from './constants';
import { daysBetween } from './dates';
import type { ReminderSource } from './reminders';

export interface ScheduleEntry {
  key: string;
  id: string;
  source: ReminderSource;
  date: string;
  title: string;
  done: boolean;
  daysLeft: number;
}

export function buildSchedule(
  ledger: Pick<LedgerItem, 'id' | 'label' | 'due_date' | 'settled'>[],
  checklist: Pick<ChecklistItem, 'id' | 'label' | 'due_date' | 'done_at'>[],
  events: Pick<NaejipEvent, 'id' | 'title' | 'event_date'>[],
  today: string,
): ScheduleEntry[] {
  const out: ScheduleEntry[] = [];
  for (const l of ledger) {
    if (l.due_date) out.push({ key: `ledger:${l.id}`, id: l.id, source: 'ledger', date: l.due_date, title: l.label, done: l.settled, daysLeft: daysBetween(today, l.due_date) });
  }
  for (const c of checklist) {
    if (c.due_date) out.push({ key: `checklist:${c.id}`, id: c.id, source: 'checklist', date: c.due_date, title: c.label, done: !!c.done_at, daysLeft: daysBetween(today, c.due_date) });
  }
  for (const e of events) {
    out.push({ key: `event:${e.id}`, id: e.id, source: 'event', date: e.event_date, title: e.title, done: false, daysLeft: daysBetween(today, e.event_date) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** 오늘 이후 · 안 끝난 것 */
export function upcoming(entries: ScheduleEntry[]): ScheduleEntry[] {
  return entries.filter((e) => e.daysLeft >= 0 && !e.done);
}
