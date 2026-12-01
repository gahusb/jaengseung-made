/** D-7 · D-1 알림 판정 — 순수 함수 (설계 「일정·알림」) */
import { daysBetween } from './dates';

export type ReminderSource = 'ledger' | 'checklist' | 'event';
export type ReminderKind = 'd7' | 'd1';
export type ReminderChannel = 'email' | 'telegram';

export interface DatedItem {
  source: ReminderSource;
  sourceId: string;
  userId: string;
  title: string;
  dueDate: string;
}

export interface DueReminder extends DatedItem {
  kind: ReminderKind;
  daysLeft: number;
}

/** 가장 먼저 알림이 나가는 시점(일) — cron 이 조회할 범위 */
export const REMINDER_WINDOW_DAYS = 7;

/**
 * 남은 날 n 으로 지금 보낼 알림 종류를 정한다.
 *  - d1: 0 ≤ n ≤ 1 (전날 · 실행을 놓쳤으면 당일)
 *  - d7: 1 < n ≤ 7 (일주일 안. 늦게 등록하거나 실행을 놓친 일정도 다음 실행에서 따라잡는다)
 * 같은 (일정, 날짜, 종류, 채널) 은 발송 기록(naejip_reminder_log)이 한 번만 보내게 막는다.
 */
export function reminderKind(daysLeft: number): ReminderKind | null {
  if (daysLeft >= 0 && daysLeft <= 1) return 'd1';
  if (daysLeft > 1 && daysLeft <= REMINDER_WINDOW_DAYS) return 'd7';
  return null;
}

export function dueReminders(items: DatedItem[], today: string): DueReminder[] {
  const out: DueReminder[] = [];
  for (const it of items) {
    const daysLeft = daysBetween(today, it.dueDate);
    const kind = reminderKind(daysLeft);
    if (kind) out.push({ ...it, kind, daysLeft });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title));
}
