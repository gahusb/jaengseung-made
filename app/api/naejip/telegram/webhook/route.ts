import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { naejipUrl, sendNaejipTelegram } from '@/lib/naejip/notify';
import type { TelegramUpdate } from '@/lib/telegram';

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function reply(chatId: number, text: string) {
  try {
    await sendNaejipTelegram(chatId, text);
  } catch (e) {
    console.error('[naejip] 텔레그램 답장 실패', e instanceof Error ? e.message : e);
  }
}

/**
 * POST /api/naejip/telegram/webhook — 내집노트 전용 봇의 웹훅.
 * 비밀 헤더(X-Telegram-Bot-Api-Secret-Token)가 반드시 있어야 한다. 설정이 없으면 닫힌다(503).
 *  - /start <연결코드>  계정 연결
 *  - /status            연결 상태
 */
export async function POST(req: Request) {
  const secret = process.env.NAEJIP_TELEGRAM_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: 'NOT_CONFIGURED' }, { status: 503 });
  if (!sameSecret(req.headers.get('x-telegram-bot-api-secret-token') ?? '', secret)) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  let update: TelegramUpdate;
  try {
    update = (await req.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true }); // 텔레그램 재전송을 막으려고 200
  }
  const msg = update.message;
  if (!msg?.text || msg.chat?.type !== 'private') return NextResponse.json({ ok: true });

  const chatId = msg.chat.id;
  const text = msg.text.trim();
  const admin = createAdminClient();

  if (text.startsWith('/start')) {
    const token = text.split(/\s+/)[1];
    if (!token || !/^[0-9a-f]{32}$/.test(token)) {
      await reply(chatId, `내집노트 알림 봇입니다.\n내집노트 설정 화면의 「텔레그램 연결」 버튼으로 들어와 주세요.\n${naejipUrl('/naejip/settings')}`);
      return NextResponse.json({ ok: true });
    }

    // 코드 소비는 조건부 UPDATE 한 번 — 같은 코드가 동시에 두 번 와도, 그사이 새 코드 발급·연결 해제가 있어도
    // 코드가 아직 그 값이고 만료 전인 행만 바뀐다. 실제로 바뀐 행이 있을 때만 「연결했습니다」라고 답한다.
    const now = new Date().toISOString();
    const { data: consumed, error } = await admin
      .from('naejip_members')
      .update({
        telegram_chat_id: String(chatId),
        telegram_connected_at: now,
        telegram_connect_token: null,
        telegram_token_expires_at: null,
        updated_at: now,
      })
      .eq('telegram_connect_token', token)
      .gt('telegram_token_expires_at', now)
      .select('user_id');

    if (error) {
      console.error('[naejip] 텔레그램 연결 저장 실패', error.message);
      await reply(chatId, '연결을 저장하지 못했습니다. 잠시 뒤 내집노트 설정에서 다시 시도해 주세요.');
      return NextResponse.json({ ok: true });
    }
    if (!consumed?.length) {
      await reply(chatId, '연결 코드가 없거나 15분이 지났습니다. 내집노트 설정에서 「텔레그램 연결」을 다시 눌러 주세요.');
      return NextResponse.json({ ok: true });
    }

    await reply(chatId, '내집노트와 연결했습니다. 일정 7일 전과 전날 이 채팅으로 알려 드립니다.');
    return NextResponse.json({ ok: true });
  }

  if (text === '/status') {
    const { data } = await admin
      .from('naejip_members').select('user_id').eq('telegram_chat_id', String(chatId)).limit(1);
    await reply(chatId, data?.length ? '연결 상태: 정상입니다.' : '연결된 계정이 없습니다. 내집노트 설정에서 연결해 주세요.');
    return NextResponse.json({ ok: true });
  }

  await reply(chatId, '이 봇은 내집노트 일정 알림만 보냅니다. 연결 상태는 /status 로 확인할 수 있습니다.');
  return NextResponse.json({ ok: true });
}
