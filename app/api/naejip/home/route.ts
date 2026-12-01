import { NextResponse } from 'next/server';
import { templateRows } from '@/lib/naejip/checklist-template';
import { isUuid, parseHome } from '@/lib/naejip/validate';
import {
  ensureMember, getFirstHome, HOME_COLUMNS, jsonError, readJson, requireMember,
} from '@/lib/naejip/server';

/** GET /api/naejip/home — 내 첫 집 (없으면 null) */
export async function GET() {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;
  await ensureMember(ctx.user);
  return NextResponse.json({ home: await getFirstHome(ctx) });
}

/** POST /api/naejip/home — 집 만들기 + 체크리스트 8단계 템플릿. v1 은 한 채만 */
export async function POST(req: Request) {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const parsed = parseHome(await readJson(req), 'create');
  if (!parsed.ok) return jsonError(400, parsed.error);

  await ensureMember(ctx.user);
  if (await getFirstHome(ctx)) return jsonError(409, '이미 만든 집이 있습니다.');

  const { data: home, error } = await ctx.db
    .from('naejip_homes').insert({ ...parsed.value, user_id: ctx.user.id }).select(HOME_COLUMNS).single();
  // 동시에 두 번 눌러 앞의 확인을 둘 다 통과해도 DB 유니크(naejip_homes_one_per_user)가 막는다
  if (error?.code === '23505') return jsonError(409, '이미 만든 집이 있습니다.');
  if (error || !home) return jsonError(500, '집을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.');

  const homeId = (home as { id: string }).id;
  const { error: tplError } = await ctx.db
    .from('naejip_checklist_items')
    .insert(templateRows().map((r) => ({ ...r, user_id: ctx.user.id, home_id: homeId })));
  if (tplError) {
    // 템플릿 없는 집이 남으면 다시 만들 수도(409) 템플릿을 채울 수도 없다 → 집을 되돌린다
    console.error('[naejip] 체크리스트 템플릿 생성 실패 — 집 되돌림', tplError.message);
    await ctx.db.from('naejip_homes').delete().eq('id', homeId).eq('user_id', ctx.user.id);
    return jsonError(500, '집을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  }

  return NextResponse.json({ home }, { status: 201 });
}

/** PATCH /api/naejip/home — { id, ...바꿀 필드 } */
export async function PATCH(req: Request) {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const body = await readJson(req);
  const id = (body as Record<string, unknown> | null)?.id;
  if (!isUuid(id)) return jsonError(404, '집을 찾을 수 없습니다.');
  const parsed = parseHome(body, 'patch');
  if (!parsed.ok) return jsonError(400, parsed.error);

  const { data, error } = await ctx.db
    .from('naejip_homes')
    .update({ ...parsed.value, updated_at: new Date().toISOString() })
    .eq('id', id).eq('user_id', ctx.user.id)
    .select(HOME_COLUMNS);
  if (error) return jsonError(500, '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  const home = (data as unknown[] | null)?.[0];
  if (!home) return jsonError(404, '집을 찾을 수 없습니다.');
  return NextResponse.json({ home });
}
