import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { computeQuoteAcceptance } from '@/lib/quote-total';

export const runtime = 'nodejs';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();

  const { data: quotes, error: qErr } = await admin
    .from('quotes')
    .select('id, title, status, items, accepted_total, phase, created_at')
    .eq('user_id', user.id)
    .in('status', ['sent', 'accepted', 'in_progress', 'completed', 'delivered'])
    .order('created_at', { ascending: false });

  if (qErr) {
    console.error('[Projects] DB query error:', qErr.message);
    return NextResponse.json({ error: '프로젝트 정보를 불러올 수 없습니다.' }, { status: 500 });
  }
  if (!quotes?.length) return NextResponse.json({ projects: [] });

  const quoteIds = quotes.map((q) => q.id);

  const { data: milestones } = await admin
    .from('project_milestones')
    .select('*')
    .in('quote_id', quoteIds)
    .order('step_number', { ascending: true });

  const projects = quotes.map((q) => ({
    id: q.id,
    title: q.title,
    status: q.status,
    phase: q.phase ?? null, // 계약 이후 진행 단계 (lib/project-phase.ts)
    // 수락된 견적은 계약 금액, 수락 전은 선택 항목을 뺀 기본 금액
    total: typeof q.accepted_total === 'number'
      ? q.accepted_total
      : computeQuoteAcceptance(Array.isArray(q.items) ? q.items : [], null, [], null).total,
    created_at: q.created_at,
    milestones: (milestones ?? [])
      .filter((m) => m.quote_id === q.id)
      .sort((a, b) => a.step_number - b.step_number),
  }));

  return NextResponse.json({ projects });
}
