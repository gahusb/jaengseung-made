import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { authorLabel, canViewPost, isAuthor, isUuid, unlockCookieName } from '@/lib/support/core';
import { fetchPost, getViewer } from '@/lib/support/server';

export const runtime = 'nodejs';

interface Ctx {
  params: Promise<{ id: string }>;
}

// GET /api/support/[id] — 권한이 있으면 본문·답변, 없으면 403(locked)
export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const post = await fetchPost(id);
  if (!post) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const viewer = await getViewer(id);
  if (!canViewPost(post, viewer)) {
    return NextResponse.json({ locked: true, needsLogin: post.user_id !== null }, { status: 403 });
  }
  return NextResponse.json({
    post: {
      id: post.id,
      category: post.category,
      title: post.title,
      body: post.body,
      is_secret: post.is_secret,
      author: authorLabel(post),
      status: post.status,
      answer: post.answer,
      answered_at: post.answered_at,
      created_at: post.created_at,
      can_delete: isAuthor(post, viewer),
    },
  });
}

// DELETE /api/support/[id] — 작성자 본인(회원 로그인 또는 비회원 비밀번호 확인 후)만
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const post = await fetchPost(id);
  if (!post) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const viewer = await getViewer(id);
  if (!isAuthor(post, viewer)) return NextResponse.json({ error: '삭제 권한이 없습니다.' }, { status: 403 });

  const { error } = await createAdminClient().from('support_posts').delete().eq('id', id);
  if (error) return NextResponse.json({ error: '삭제 중 오류가 발생했습니다.' }, { status: 500 });

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(unlockCookieName(id));
  return res;
}
