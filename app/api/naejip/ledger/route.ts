import { insertForHome } from '@/lib/naejip/item-routes';
import { IMPORT_MAX_ROWS } from '@/lib/naejip/import';
import { LEDGER_COLUMNS } from '@/lib/naejip/server';
import { parseLedgerItem, type Parsed } from '@/lib/naejip/validate';

/**
 * POST /api/naejip/ledger
 *  - { homeId, ...항목 }            1건
 *  - { homeId, items: [항목, …] }    여러 건(표 붙여넣기). 한 건이라도 틀리면 전부 거절
 */
export async function POST(req: Request) {
  return insertForHome({
    req,
    table: 'naejip_ledger_items',
    columns: LEDGER_COLUMNS,
    build: (body): Parsed<Record<string, unknown>[]> => {
      const list = Array.isArray(body.items) ? body.items : [body];
      if (list.length === 0) return { ok: false, error: '가져올 항목이 없습니다.' };
      if (list.length > IMPORT_MAX_ROWS) return { ok: false, error: `한 번에 ${IMPORT_MAX_ROWS}건까지 저장할 수 있습니다.` };
      const rows: Record<string, unknown>[] = [];
      for (const [i, raw] of list.entries()) {
        const p = parseLedgerItem(raw, 'create');
        if (!p.ok) return { ok: false, error: list.length > 1 ? `${i + 1}번째 항목: ${p.error}` : p.error };
        rows.push({ ...p.value });
      }
      return { ok: true, value: rows };
    },
  });
}
