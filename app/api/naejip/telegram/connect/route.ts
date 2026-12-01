import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureMember, jsonError, requireMember } from '@/lib/naejip/server';

const TOKEN_TTL_MS = 15 * 60 * 1000;

/**
 * POST /api/naejip/telegram/connect — 15분짜리 연결 코드 → 내집노트 봇 딥링크.
 * 로또 봇(profiles.telegram_*)과 별개. 회원이 봇에서 /start 를 누르면 웹훅이 chat_id 를 저장한다.
 */
export async function POST() {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const bot = process.env.NAEJIP_TELEGRAM_BOT_USERNAME;
  if (!bot) return jsonError(503, '텔레그램 봇이 아직 준비되지 않았습니다.');

  await ensureMember(ctx.user);
  const token = randomBytes(16).toString('hex');
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();

  const { error } = await createAdminClient()
    .from('naejip_members')
    .update({ telegram_connect_token: token, telegram_token_expires_at: expiresAt, updated_at: new Date().toISOString() })
    .eq('user_id', ctx.user.id);
  if (error) return jsonError(500, '연결 코드를 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.');

  return NextResponse.json({ deepLink: `https://t.me/${bot}?start=${token}`, expiresAt });
}

/** DELETE /api/naejip/telegram/connect — 연결 해제 */
export async function DELETE() {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const { error } = await createAdminClient()
    .from('naejip_members')
    .update({
      telegram_chat_id: null, telegram_connected_at: null,
      telegram_connect_token: null, telegram_token_expires_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', ctx.user.id);
  if (error) return jsonError(500, '연결을 해제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return NextResponse.json({ ok: true });
}
