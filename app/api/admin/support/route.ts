import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isAdminRequest } from '@/lib/support/server';

export const runtime = 'nodejs';

// GET /api/admin/support?status=open — 관리자 전체 목록(본문·연락처 포함, 비밀번호 해시 제외)
export async function GET(request: Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const status = new URL(request.url).searchParams.get('status');
  let q = createAdminClient()
    .from('support_posts')
    .select('id, category, title, body, is_secret, user_id, guest_name, guest_email, status, answer, answered_at, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (status && ['open', 'answered', 'closed'].includes(status)) q = q.eq('status', status);

  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ posts: data ?? [] });
}
