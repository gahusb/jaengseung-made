/**
 * 내집노트 알림 발송 — 이메일(Resend) · 텔레그램(내집노트 전용 봇).
 * 본문에 금액을 넣지 않는다(메일함·잠금화면 노출 최소화). 항목 이름 · 날짜 · 남은 날만.
 * 텔레그램은 parse_mode 없이 평문으로 보낸다(사용자 입력이 마크다운으로 해석되지 않게).
 */
import { Resend } from 'resend';
import { escapeHtml } from '@/lib/security';
import { dDayLabel, formatKoreanDate } from './dates';
import { DEFAULT_NAEJIP_HOST } from './host';
import type { DueReminder } from './reminders';

const FROM = '내집노트 <noreply@jaengseung-made.com>';

export function naejipUrl(path = '/'): string {
  return `https://${process.env.NAEJIP_HOST || DEFAULT_NAEJIP_HOST}${path}`;
}

export async function sendNaejipEmail(to: string, subject: string, html: string): Promise<void> {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({ from: FROM, to: [to], subject, html });
  if (error) throw new Error(`resend: ${error.message ?? String(error)}`);
}

export function telegramConfigured(): boolean {
  return !!process.env.NAEJIP_TELEGRAM_BOT_TOKEN;
}

export async function sendNaejipTelegram(chatId: string | number, text: string): Promise<void> {
  const token = process.env.NAEJIP_TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error('NAEJIP_TELEGRAM_BOT_TOKEN 이 설정되지 않았습니다.');
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; description?: string } | null;
  if (!res.ok || !body?.ok) throw new Error(`telegram: ${body?.description ?? res.status}`);
}

const SOURCE_LABEL = { ledger: '장부', checklist: '체크리스트', event: '일정' } as const;

function line(r: DueReminder) {
  return `${dDayLabel(r.daysLeft)} · ${formatKoreanDate(r.dueDate)} · ${r.title} (${SOURCE_LABEL[r.source]})`;
}

/** 한 회원에게 한 번에 보낼 알림 묶음 */
export function formatReminderMessage(reminders: DueReminder[]) {
  const nearest = reminders[0];
  const subject = reminders.length === 1
    ? `[내집노트] ${dDayLabel(nearest.daysLeft)} ${nearest.title}`
    : `[내집노트] 다가오는 일정 ${reminders.length}건 (가장 가까운 것 ${dDayLabel(nearest.daysLeft)})`;
  const link = naejipUrl('/naejip/schedule');

  const text = ['내집노트 — 다가오는 일정', '', ...reminders.map(line), '', `일정 보기: ${link}`].join('\n');

  const items = reminders.map((r) => `<li style="margin:4px 0">${escapeHtml(line(r))}</li>`).join('');
  const html = `
    <h2 style="font-size:18px">다가오는 일정</h2>
    <ul style="padding-left:18px">${items}</ul>
    <p><a href="${link}">내집노트에서 일정 보기</a></p>
    <p style="font-size:12px">알림은 내집노트 설정에서 끌 수 있습니다.</p>
  `;
  return { subject, text, html };
}

/** 텔레그램 sendMessage 본문 상한은 4,096자 — 여유를 두고 이 길이 안으로 나눈다 */
export const TELEGRAM_CHUNK_LIMIT = 3_800;

/**
 * 알림 묶음을 텔레그램 한 통 길이 안으로 나눈다. 순서는 유지(가까운 일정 먼저).
 * 한 줄이 상한을 넘는 일은 없다(항목 이름 최대 200자).
 */
export function chunkForTelegram<T extends DueReminder>(reminders: T[], limit = TELEGRAM_CHUNK_LIMIT): T[][] {
  const groups: T[][] = [];
  let cur: T[] = [];
  for (const r of reminders) {
    const next = [...cur, r];
    if (cur.length > 0 && formatReminderMessage(next).text.length > limit) {
      groups.push(cur);
      cur = [r];
    } else {
      cur = next;
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
}

export function formatTestMessage() {
  const link = naejipUrl('/naejip/settings');
  return {
    subject: '[내집노트] 테스트 알림',
    text: `내집노트 테스트 알림입니다. 이 메시지가 보이면 알림이 제대로 연결된 것입니다.\n${link}`,
    html: `<p>내집노트 테스트 알림입니다. 이 메일이 보이면 알림이 제대로 연결된 것입니다.</p><p><a href="${link}">설정 열기</a></p>`,
  };
}
