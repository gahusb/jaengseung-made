import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { SUPPORT_LIMITS, isUuid } from '@/lib/support/core';
import { fetchPost, isAdminRequest } from '@/lib/support/server';
import { notifyAuthorAnswered } from '@/lib/support/emails';

export const runtime = 'nodejs';

interface Ctx {
  params: Promise<{ id: string }>;
}

// PATCH /api/admin/support/[id] {answer?, status?} — 답변 등록(→ answered + 작성자 메일) / 상태 변경
export async function PATCH(request: Request, { params }: Ctx) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const answer = typeof body?.answer === 'string' ? body.answer.trim().slice(0, SUPPORT_LIMITS.ANSWER) : undefined;
  const status = body?.status;
  if (status !== undefined && !['open', 'answered', 'closed'].includes(status)) {
    return NextResponse.json({ error: 'invalid status' }, { status: 400 });
  }
  if (answer === undefined && status === undefined) {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 });
  }

  const post = await fetchPost(id);
  if (!post) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };
  const isNewAnswer = answer !== undefined && answer !== '' && answer !== (post.answer ?? '');
  if (answer !== undefined) {
    patch.answer = answer || null;
    patch.answered_at = answer ? now : null;
    patch.status = answer ? 'answered' : 'open';
  }
  if (status !== undefined) patch.status = status;

  const { error } = await createAdminClient().from('support_posts').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // 답변 알림 — 비회원은 입력한 이메일, 회원은 가입 이메일
  let notified = false;
  if (isNewAnswer) {
    let to = post.guest_email;
    if (!to && post.user_id) {
      const { data } = await createAdminClient().auth.admin.getUserById(post.user_id);
      to = data.user?.email ?? null;
    }
    if (to) {
      try {
        await notifyAuthorAnswered({ to, id, title: post.title });
        notified = true;
      } catch (e) {
        console.error('[support] answer notify failed:', e);
      }
    }
  }

  return NextResponse.json({ ok: true, notified });
}

// DELETE /api/admin/support/[id] — 스팸·부적절 글 삭제
export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const { error } = await createAdminClient().from('support_posts').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
