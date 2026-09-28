import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/security';
import { UNLOCK_TTL_MS, createUnlockToken, isUuid, unlockCookieName, verifyPassword } from '@/lib/support/core';
import { fetchPost } from '@/lib/support/server';

export const runtime = 'nodejs';

// POST /api/support/[id]/unlock {password} — 비회원 비밀번호 확인 → 10분 열람 쿠키 발급
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });

  // 무차별 대입 방지: IP+글 기준 10분 10회
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support-unlock:${ip}:${id}`, 10 * 60_000, 10);
  if (!rl.allowed) {
    return NextResponse.json({ error: '시도 횟수를 초과했습니다. 10분 뒤 다시 시도해 주세요.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body?.password === 'string' ? body.password : '';

  const post = await fetchPost(id);
  // 회원 글은 비밀번호로 열 수 없다(로그인 필요) — 존재 여부를 흘리지 않도록 같은 메시지
  if (!post || post.user_id || !verifyPassword(password, post.guest_password_hash)) {
    return NextResponse.json({ error: '비밀번호가 일치하지 않습니다.' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(unlockCookieName(id), createUnlockToken(id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(UNLOCK_TTL_MS / 1000),
  });
  return res;
}
