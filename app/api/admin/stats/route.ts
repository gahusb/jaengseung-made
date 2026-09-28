import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyAdminTokenNode } from '@/lib/admin-auth';
import { cookies } from 'next/headers';

export const runtime = 'nodejs';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  if (!token || !verifyAdminTokenNode(token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createAdminClient();

  // 매출 단일 소스 = orders(status='paid'). 계좌이체 승인은 orders만 갱신하고 payments(레거시 PG)는
  // 더 이상 기록되지 않으므로 payments 합산은 실매출을 누락한다(2026-09-28 수정).
  // 월 귀속은 입금 확인 시점에 가까운 updated_at 기준.
  const [profilesRes, paidOrdersRes, contactsRes] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('orders').select('amount, updated_at, created_at').eq('status', 'paid'),
    supabase.from('contact_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);

  type PaidOrder = { amount: number | null; updated_at: string | null; created_at: string };
  const paidOrders = (paidOrdersRes.data ?? []) as PaidOrder[];

  const totalMembers = profilesRes.count ?? 0;
  const totalOrders = paidOrders.length;
  const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.amount ?? 0), 0);
  const pendingContacts = contactsRes.count ?? 0;

  // 최근 6개월 월별 수익 집계
  const monthly: Record<string, number> = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthly[key] = 0;
  }

  for (const o of paidOrders) {
    const d = new Date(o.updated_at ?? o.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (key in monthly) {
      monthly[key] += o.amount ?? 0;
    }
  }

  const monthlyChart = Object.entries(monthly).map(([month, revenue]) => ({ month, revenue }));

  return NextResponse.json({ totalMembers, totalOrders, totalRevenue, pendingContacts, monthlyChart });
}
