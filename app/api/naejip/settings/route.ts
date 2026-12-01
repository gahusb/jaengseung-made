import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ensureMember, jsonError, MEMBER_COLUMNS, readJson, requireMember } from '@/lib/naejip/server';
import { parseSettings } from '@/lib/naejip/validate';

/** PATCH /api/naejip/settings — { notify_email?, notify_telegram? } */
export async function PATCH(req: Request) {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const parsed = parseSettings(await readJson(req));
  if (!parsed.ok) return jsonError(400, parsed.error);

  await ensureMember(ctx.user);
  const { data, error } = await createAdminClient()
    .from('naejip_members')
    .update({ ...parsed.value, updated_at: new Date().toISOString() })
    .eq('user_id', ctx.user.id)
    .select(MEMBER_COLUMNS);
  if (error || !data?.length) return jsonError(500, '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return NextResponse.json({ member: data[0] });
}
