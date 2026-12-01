import { NextResponse } from 'next/server';
import { checkRateLimit } from '@/lib/security';
import { ensureMember, jsonError, requireMember } from '@/lib/naejip/server';
import { formatTestMessage, sendNaejipEmail, sendNaejipTelegram } from '@/lib/naejip/notify';

type Outcome = 'sent' | 'off' | 'not_connected' | 'failed';

/** POST /api/naejip/notify/test — 켜 둔 채널로 테스트 알림 (10분에 3번) */
export async function POST() {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  if (!checkRateLimit(`naejip-test:${ctx.user.id}`, 10 * 60 * 1000, 3).allowed) {
    return jsonError(429, '테스트 알림은 10분에 3번까지 보낼 수 있습니다. 잠시 뒤 다시 눌러 주세요.');
  }

  const member = await ensureMember(ctx.user);
  const msg = formatTestMessage();
  const result: { email: Outcome; telegram: Outcome } = { email: 'off', telegram: 'off' };

  if (member.notify_email) {
    try {
      await sendNaejipEmail(member.email, msg.subject, msg.html);
      result.email = 'sent';
    } catch (e) {
      console.error('[naejip] 테스트 메일 실패', e instanceof Error ? e.message : e);
      result.email = 'failed';
    }
  }

  if (member.notify_telegram) {
    if (!member.telegram_chat_id) result.telegram = 'not_connected';
    else {
      try {
        await sendNaejipTelegram(member.telegram_chat_id, msg.text);
        result.telegram = 'sent';
      } catch (e) {
        console.error('[naejip] 테스트 텔레그램 실패', e instanceof Error ? e.message : e);
        result.telegram = 'failed';
      }
    }
  }

  return NextResponse.json(result);
}
