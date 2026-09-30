import { NextResponse, after } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp } from '@/lib/security';
import { authorLabel, hashIp, hashPassword, validateNewPost } from '@/lib/support/core';
import { getViewer, listPosts } from '@/lib/support/server';
import { notifyAdminNewPost } from '@/lib/support/emails';
import { recordEvent, requestContext } from '@/lib/analytics/events';

export const runtime = 'nodejs';

// GET /api/support?page=1&category=website&mine=1 — 마스킹된 목록
export async function GET(request: Request) {
  const url = new URL(request.url);
  const viewer = await getViewer();
  const result = await listPosts({
    page: Number(url.searchParams.get('page') ?? 1),
    category: url.searchParams.get('category'),
    mine: url.searchParams.get('mine') === '1',
    viewer,
  });
  if (result.error) return NextResponse.json({ error: '게시판을 불러오지 못했습니다.' }, { status: 503 });
  return NextResponse.json(result);
}

// POST /api/support — 글 작성 (회원 또는 비회원 이름+비밀번호)
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:${ip}`, 60_000, 3);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '잠시 후 다시 시도해 주세요.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.retryAfterMs / 1000)) } },
    );
  }

  let raw: Record<string, unknown>;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: '잘못된 요청입니다.' }, { status: 400 });
  }

  // honeypot — 사람에게는 보이지 않는 필드. 채워져 있으면 봇으로 보고 성공처럼 응답만 한다.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') {
    return NextResponse.json({ ok: true, id: null });
  }

  const viewer = await getViewer();
  const parsed = validateNewPost(raw, viewer.userId !== null);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const v = parsed.value;

  const row = {
    category: v.category,
    title: v.title,
    body: v.body,
    is_secret: v.isSecret,
    user_id: viewer.userId,
    guest_name: v.guestName,
    guest_email: v.guestEmail,
    guest_password_hash: v.guestPassword ? hashPassword(v.guestPassword) : null,
    ip_hash: hashIp(ip),
  };

  const { data, error } = await createAdminClient().from('support_posts').insert(row).select('id').single();
  if (error || !data) {
    console.error('[support] insert failed:', error?.message);
    return NextResponse.json({ error: '등록 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' }, { status: 500 });
  }

  try {
    await notifyAdminNewPost({
      id: data.id,
      title: v.title,
      category: v.category,
      author: viewer.userId ? '회원' : authorLabel({ user_id: null, guest_name: v.guestName }),
      isSecret: v.isSecret,
    });
  } catch (e) {
    console.error('[support] admin notify failed:', e);
  }

  const ctx = await requestContext(request);
  after(() => recordEvent('support_post', { refId: v.category, userId: viewer.userId, ...ctx }));

  return NextResponse.json({ ok: true, id: data.id });
}
