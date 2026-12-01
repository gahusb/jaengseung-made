/**
 * 장부·체크리스트·일정 항목의 PATCH /[id] · DELETE /[id] 공용 핸들러.
 * 본인 행만(세션 클라이언트 RLS + user_id 조건). 없거나 남의 것이면 404(존재 여부를 드러내지 않는다).
 */
import { NextResponse } from 'next/server';
import { isUuid, type Parsed } from './validate';
import { jsonError, readJson, requireMember } from './server';

type Ctx = { params: Promise<{ id: string }> };

export function itemRoutes<F>(opts: {
  table: 'naejip_ledger_items' | 'naejip_checklist_items' | 'naejip_events';
  columns: string;
  parse: (body: unknown) => Parsed<F>;
  toRow: (fields: F) => Record<string, unknown>;
}) {
  async function PATCH(req: Request, { params }: Ctx) {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    const { id } = await params;
    if (!isUuid(id)) return jsonError(404, '항목을 찾을 수 없습니다.');

    const parsed = opts.parse(await readJson(req));
    if (!parsed.ok) return jsonError(400, parsed.error);

    const { data, error } = await ctx.db
      .from(opts.table)
      .update({ ...opts.toRow(parsed.value), updated_at: new Date().toISOString() })
      .eq('id', id).eq('user_id', ctx.user.id)
      .select(opts.columns);
    if (error) return jsonError(500, '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    const row = (data as unknown[] | null)?.[0];
    if (!row) return jsonError(404, '항목을 찾을 수 없습니다.');
    return NextResponse.json({ item: row });
  }

  async function DELETE(_req: Request, { params }: Ctx) {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    const { id } = await params;
    if (!isUuid(id)) return jsonError(404, '항목을 찾을 수 없습니다.');

    const { data, error } = await ctx.db
      .from(opts.table).delete().eq('id', id).eq('user_id', ctx.user.id).select('id');
    if (error) return jsonError(500, '삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
    if (!(data as unknown[] | null)?.length) return jsonError(404, '항목을 찾을 수 없습니다.');
    return NextResponse.json({ ok: true });
  }

  return { PATCH, DELETE };
}

/** POST 공용 — homeId 가 본인 집인지 확인한 뒤 user_id·home_id 를 서버가 채워 넣는다 */
export async function insertForHome(opts: {
  req: Request;
  table: 'naejip_ledger_items' | 'naejip_checklist_items' | 'naejip_events';
  columns: string;
  build: (body: Record<string, unknown>) => Parsed<Record<string, unknown>[]>;
}) {
  const ctx = await requireMember();
  if (ctx instanceof NextResponse) return ctx;

  const body = await readJson(opts.req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return jsonError(400, '요청 형식이 올바르지 않습니다.');
  const homeId = (body as Record<string, unknown>).homeId;
  if (!isUuid(homeId)) return jsonError(400, '집을 먼저 만들어 주세요.');

  const { data: home, error: homeError } = await ctx.db
    .from('naejip_homes').select('id').eq('id', homeId).eq('user_id', ctx.user.id).maybeSingle();
  if (homeError) return jsonError(500, '집 정보를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  if (!home) return jsonError(404, '집을 찾을 수 없습니다.');

  const built = opts.build(body as Record<string, unknown>);
  if (!built.ok) return jsonError(400, built.error);

  const rows = built.value.map((r) => ({ ...r, user_id: ctx.user.id, home_id: homeId }));
  const { data, error } = await ctx.db.from(opts.table).insert(rows).select(opts.columns);
  if (error) return jsonError(500, '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  return NextResponse.json({ items: data ?? [] }, { status: 201 });
}
