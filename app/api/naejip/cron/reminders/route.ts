import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { addDays, kstToday } from '@/lib/naejip/dates';
import {
  chunkForTelegram, formatReminderMessage, sendNaejipEmail, sendNaejipTelegram, telegramConfigured,
} from '@/lib/naejip/notify';
import {
  dueReminders, REMINDER_WINDOW_DAYS, type DatedItem, type DueReminder, type ReminderChannel,
} from '@/lib/naejip/reminders';
import { MEMBER_COLUMNS } from '@/lib/naejip/server';
import { isAllowedEmail } from '@/lib/naejip/validate';
import type { NaejipMember } from '@/lib/naejip/constants';

export const maxDuration = 60;

/** 이만큼 지나도 sent_at 이 비어 있는 예약은 「중간에 끊긴 발송」으로 보고 지운 뒤 다시 보낸다 */
const STALE_CLAIM_MS = 10 * 60 * 1000;

function authorized(req: Request, secret: string) {
  const got = Buffer.from(req.headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

type Admin = ReturnType<typeof createAdminClient>;
type Claim = DueReminder & { logId: string };

/**
 * POST /api/naejip/cron/reminders — D-7 · D-1 알림 발송.
 * NAS jsm-watch 가 하루 1회(08:00 KST) 공개 주소로 호출한다(DNS 를 따라가므로 컷오버 전후 그대로).
 *   curl -fsS -X POST -H "Authorization: Bearer $NAEJIP_CRON_SECRET" https://home.jaengseung-made.com/api/naejip/cron/reminders
 *
 * 한 번만 보내기: naejip_reminder_log 의 유니크 키(일정·날짜·종류·채널)로 「예약」을 먼저 잡고(claimed_at),
 * 보낸 묶음만 sent_at 으로 확정한다. 보내다 실패하면 예약을 지우고, 중간에 끊겨 남은 오래된 예약은
 * 다음 실행이 지운다 → 어느 경우에도 다음 실행에서 다시 보낸다.
 */
export async function POST(req: Request) {
  const secret = process.env.NAEJIP_CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'NOT_CONFIGURED' }, { status: 503 });
  if (!authorized(req, secret)) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });

  const admin = createAdminClient();
  const today = kstToday();
  const until = addDays(today, REMINDER_WINDOW_DAYS);

  // 0) 지난 실행에서 끊긴 예약 정리
  const { error: staleError } = await admin
    .from('naejip_reminder_log').delete()
    .is('sent_at', null).lt('claimed_at', new Date(Date.now() - STALE_CLAIM_MS).toISOString());
  if (staleError) console.error('[naejip] 끊긴 예약 정리 실패', staleError.message);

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
  const result = { today, due: due.length, sent: { email: 0, telegram: 0 }, alreadySent: 0, failed: 0, skippedMembers: 0 };
  if (due.length === 0) return NextResponse.json(result);

  const userIds = [...new Set(due.map((r) => r.userId))];
  const { data: memberRows, error: memberError } = await admin
    .from('naejip_members').select(MEMBER_COLUMNS).in('user_id', userIds);
  if (memberError) {
    console.error('[naejip] cron 회원 조회 실패', memberError.message);
    return NextResponse.json({ error: 'QUERY_FAILED' }, { status: 500 });
  }
  const allowList = process.env.NAEJIP_ALLOWED_EMAILS;

  for (const member of (memberRows ?? []) as NaejipMember[]) {
    // 알림은 계정의 「지금」 이메일로 보내고 초대 여부도 그 주소로 본다(예전 주소로 새지 않게)
    const email = await currentEmail(admin, member);
    if (!email || !isAllowedEmail(email, allowList)) {
      result.skippedMembers++;
      continue;
    }
    const mine = due.filter((r) => r.userId === member.user_id);

    const channels: ReminderChannel[] = [];
    if (member.notify_email) channels.push('email');
    if (member.notify_telegram && member.telegram_chat_id && telegramConfigured()) channels.push('telegram');

    for (const channel of channels) {
      // 1) 예약 — 이미 예약·발송된 것은 유니크 충돌로 빠진다
      const claimed: Claim[] = [];
      for (const r of mine) {
        const { data, error } = await admin
          .from('naejip_reminder_log')
          .insert({ user_id: member.user_id, source: r.source, source_id: r.sourceId, due_date: r.dueDate, kind: r.kind, channel })
          .select('id')
          .single();
        if (error) {
          if (error.code === '23505') result.alreadySent++;
          else {
            console.error('[naejip] 발송 예약 실패', error.message);
            result.failed++;
          }
          continue;
        }
        claimed.push({ ...r, logId: (data as { id: string }).id });
      }
      if (claimed.length === 0) continue;

      // 2) 묶어서 보낸다 — 텔레그램은 한 통 길이 상한 때문에 나눈다
      const groups = channel === 'telegram' ? chunkForTelegram(claimed) : [claimed];
      for (const group of groups) {
        const ids = group.map((c) => c.logId);
        const msg = formatReminderMessage(group);
        try {
          if (channel === 'email') await sendNaejipEmail(email, msg.subject, msg.html);
          else await sendNaejipTelegram(member.telegram_chat_id!, msg.text);
        } catch (e) {
          // 3a) 실패 → 예약을 지워 다음 실행에서 다시 보낸다(지우기마저 실패해도 오래된 예약 정리가 회수)
          console.error(`[naejip] ${channel} 발송 실패`, e instanceof Error ? e.message : e);
          result.failed += group.length;
          await admin.from('naejip_reminder_log').delete().in('id', ids);
          continue;
        }
        // 3b) 성공 → 보낸 것만 확정
        const { error: doneError } = await admin
          .from('naejip_reminder_log').update({ sent_at: new Date().toISOString() }).in('id', ids);
        if (doneError) console.error('[naejip] 발송 완료 기록 실패 — 다음 실행에서 한 번 더 갈 수 있음', doneError.message);
        result.sent[channel] += group.length;
      }
    }
  }

  return NextResponse.json(result);
}

/** 계정의 현재 이메일. naejip_members.email 과 다르면 맞춰 둔다. 조회 실패면 null(이번 실행은 건너뜀) */
async function currentEmail(admin: Admin, member: NaejipMember): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(member.user_id);
  const email = data?.user?.email ?? null;
  if (error || !email) {
    console.error('[naejip] 계정 이메일 조회 실패', member.user_id, error?.message ?? 'no email');
    return null;
  }
  if (email !== member.email) {
    await admin.from('naejip_members')
      .update({ email, updated_at: new Date().toISOString() }).eq('user_id', member.user_id);
  }
  return email;
}
