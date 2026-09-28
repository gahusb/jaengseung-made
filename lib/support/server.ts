/** 문의 게시판 서버 전용 헬퍼 — 쿠키·세션에서 열람자(Viewer)를 판정하고 글을 조회한다. */
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyAdminTokenNode } from '@/lib/admin-auth';
import {
  SUPPORT_PAGE_SIZE,
  isCategory,
  toListItem,
  unlockCookieName,
  verifyUnlockToken,
  type SupportListItem,
  type SupportPostRow,
  type Viewer,
} from './core';

export const SUPPORT_COLUMNS =
  'id, category, title, body, is_secret, user_id, guest_name, guest_email, guest_password_hash, status, answer, answered_at, created_at';

export async function getCurrentUser(): Promise<{ id: string; email: string | null } | null> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    return data.user ? { id: data.user.id, email: data.user.email ?? null } : null;
  } catch {
    return null;
  }
}

export async function isAdminRequest(): Promise<boolean> {
  const token = (await cookies()).get('admin_token')?.value;
  return !!token && verifyAdminTokenNode(token);
}

/** postId를 주면 그 글에 대한 비회원 열람 토큰까지 확인한다 */
export async function getViewer(postId?: string): Promise<Viewer> {
  const [user, isAdmin, store] = await Promise.all([getCurrentUser(), isAdminRequest(), cookies()]);
  const unlocked = postId ? verifyUnlockToken(postId, store.get(unlockCookieName(postId))?.value) : false;
  return { userId: user?.id ?? null, isAdmin, unlocked };
}

export async function fetchPost(id: string): Promise<SupportPostRow | null> {
  const { data, error } = await createAdminClient()
    .from('support_posts')
    .select(SUPPORT_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) {
    console.error('[support] fetchPost failed:', error.message);
    return null;
  }
  return (data as SupportPostRow | null) ?? null;
}

/** 목록 조회 (마스킹 적용) — /api/support GET 과 /support 페이지가 공유 */
export async function listPosts(opts: {
  page: number;
  category: string | null;
  mine: boolean;
  viewer: Viewer;
}): Promise<{ items: SupportListItem[]; total: number; page: number; pageSize: number; error?: string }> {
  const page = Math.max(1, Math.floor(opts.page) || 1);
  const from = (page - 1) * SUPPORT_PAGE_SIZE;
  let q = createAdminClient()
    .from('support_posts')
    // 목록에는 본문·연락처·해시가 필요 없지만 권한 판정용 user_id·is_secret 은 필요
    .select('id, category, title, is_secret, user_id, guest_name, status, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + SUPPORT_PAGE_SIZE - 1);
  if (opts.category && isCategory(opts.category)) q = q.eq('category', opts.category);
  if (opts.mine) {
    if (!opts.viewer.userId) return { items: [], total: 0, page, pageSize: SUPPORT_PAGE_SIZE };
    q = q.eq('user_id', opts.viewer.userId);
  }
  const { data, error, count } = await q;
  if (error) {
    console.error('[support] listPosts failed:', error.message);
    return { items: [], total: 0, page, pageSize: SUPPORT_PAGE_SIZE, error: 'unavailable' };
  }
  const rows = (data ?? []) as SupportPostRow[];
  return {
    items: rows.map((r) => toListItem(r, { ...opts.viewer, unlocked: false })),
    total: count ?? 0,
    page,
    pageSize: SUPPORT_PAGE_SIZE,
  };
}
