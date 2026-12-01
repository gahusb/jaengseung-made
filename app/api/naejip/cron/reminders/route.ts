import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { addDays, kstToday } from '@/lib/naejip/dates';
import { formatReminderMessage, sendNaejipEmail, sendNaejipTelegram, telegramConfigured } from '@/lib/naejip/notify';
import {
  dueReminders, REMINDER_WINDOW_DAYS, type DatedItem, type DueReminder, type ReminderChannel,
} from '@/lib/naejip/reminders';
import { MEMBER_COLUMNS } from '@/lib/naejip/server';
import { isAllowedEmail } from '@/lib/naejip/validate';
import type { NaejipMember } from '@/lib/naejip/constants';

export const maxDuration = 60;

function authorized(req: Request, secret: string) {
  const got = Buffer.from(req.headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/**
 * POST /api/naejip/cron/reminders — D-7 · D-1 알림 발송.
 * NAS jsm-watch 가 하루 1회(08:00 KST) 공개 주소로 호출한다(DNS 를 따라가므로 컷오버 전후 그대로).
 *   curl -fsS -X POST -H "Authorization: Bearer $NAEJIP_CRON_SECRET" https://home.jaengseung-made.com/api/naejip/cron/reminders
 * 여러 번 불려도 같은 알림은 한 번만 나간다(naejip_reminder_log 유니크). 발송 실패분은 기록을 지워 다음 실행에서 다시 보낸다.
 */
export async function POST(req: Request) {
  const secret = process.env.NAEJIP_CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'NOT_CONFIGURED' }, { status: 503 });
  if (!authorized(req, secret)) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const admin = createAdminClient();
  const today = kstToday();
  const until = addDays(today, REMINDER_WINDOW_DAYS);

  const [ledger, checklist, events] = await Promise.all([
    admin.from('naejip_ledger_items').select('id, user_id, label, due_date')
      .gte('due_date', today).lte('due_date', until).eq('settled', false),
    admin.from('naejip_checklist_items').select('id, user_id, label, due_date')
      .gte('due_date', today).lte('due_date', until).is('done_at', null),
    admin.from('naejip_events').select('id, user_id, title, event_date')
      .gte('event_date', today).lte('event_date', until),
  ]);
  const queryError = ledger.error ?? checklist.error ?? events.error;
  if (queryError) {
    console.error('[naejip] cron 조회 실패', queryError.message);
    return NextResponse.json({ error: 'QUERY_FAILED' }, { status: 500 });
  }

  type Row = Record<string, string>;
  const items: DatedItem[] = [
    ...((ledger.data ?? []) as Row[]).map((r) => ({ source: 'ledger' as const, sourceId: r.id, userId: r.user_id, title: r.label, dueDate: r.due_date })),
    ...((checklist.data ?? []) as Row[]).map((r) => ({ source: 'checklist' as const, sourceId: r.id, userId: r.user_id, title: r.label, dueDate: r.due_date })),
    ...((events.data ?? []) as Row[]).map((r) => ({ source: 'event' as const, sourceId: r.id, userId: r.user_id, title: r.title, dueDate: r.event_date })),
  ];
  const due = dueReminders(items, today);
  const result = { today, due: due.length, sent: { email: 0, telegram: 0 }, alreadySent: 0, failed: 0 };
  if (due.length === 0) return NextResponse.json(result);

  const userIds = [...new Set(due.map((r) => r.userId))];
  const { data: memberRows } = await admin.from('naejip_members').select(MEMBER_COLUMNS).in('user_id', userIds);
  const allowList = process.env.NAEJIP_ALLOWED_EMAILS;

  for (const member of (memberRows ?? []) as NaejipMember[]) {
    if (!isAllowedEmail(member.email, allowList)) continue; // 초대에서 빠진 계정에는 보내지 않는다
    const mine = due.filter((r) => r.userId === member.user_id);

    const channels: ReminderChannel[] = [];
    if (member.notify_email) channels.push('email');
    if (member.notify_telegram && member.telegram_chat_id && telegramConfigured()) channels.push('telegram');

    for (const channel of channels) {
      // 1) 보낼 몫을 기록으로 먼저 잡는다 — 이미 보낸 것은 유니크 충돌로 빠진다
      const claimed: { r: DueReminder; logId: string }[] = [];
      for (const r of mine) {
        const { data, error } = await admin
          .from('naejip_reminder_log')
          .insert({ user_id: member.user_id, source: r.source, source_id: r.sourceId, due_date: r.dueDate, kind: r.kind, channel })
          .select('id')
          .single();
        if (error) {
          if (error.code === '23505') result.alreadySent++;
          else console.error('[naejip] 발송 기록 실패', error.message);
          continue;
        }
        claimed.push({ r, logId: (data as { id: string }).id });
      }
      if (claimed.length === 0) continue;

      // 2) 회원·채널마다 한 통으로 묶어 보낸다
      const msg = formatReminderMessage(claimed.map((c) => c.r));
      try {
        if (channel === 'email') await sendNaejipEmail(member.email, msg.subject, msg.html);
        else await sendNaejipTelegram(member.telegram_chat_id!, msg.text);
        result.sent[channel] += claimed.length;
      } catch (e) {
        // 3) 실패하면 기록을 지워 다음 실행에서 다시 보낸다
        console.error(`[naejip] ${channel} 발송 실패`, e instanceof Error ? e.message : e);
        result.failed += claimed.length;
        await admin.from('naejip_reminder_log').delete().in('id', claimed.map((c) => c.logId));
      }
    }
  }

  return NextResponse.json(result);
}
