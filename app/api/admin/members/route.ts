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

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // 각 회원의 주문 수 + 결제 금액 집계
  const enriched = await Promise.all(
    (profiles ?? []).map(async (p: { id: string; email: string; full_name: string; created_at: string }) => {
      // 결제 금액 단일 소스 = orders(status='paid') — payments는 레거시 PG로 더 이상 기록되지 않음
      const { data: paid } = await supabase.from('orders').select('amount').eq('user_id', p.id).eq('status', 'paid');
      const rows = (paid ?? []) as { amount: number | null }[];
      const totalPaid = rows.reduce((s, x) => s + (x.amount ?? 0), 0);
      return { ...p, orderCount: rows.length, totalPaid };
    })
  );

  return NextResponse.json({ members: enriched });
}
