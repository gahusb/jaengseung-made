import { insertForHome } from '@/lib/naejip/item-routes';
import { CHECKLIST_COLUMNS } from '@/lib/naejip/server';
import { checklistRow, parseChecklistItem } from '@/lib/naejip/validate';

/** POST /api/naejip/checklist — { homeId, stage, label, note?, due_date? } */
export async function POST(req: Request) {
  return insertForHome({
    req,
    table: 'naejip_checklist_items',
    columns: CHECKLIST_COLUMNS,
    build: (body) => {
      const p = parseChecklistItem(body, 'create');
      return p.ok ? { ok: true, value: [checklistRow(p.value)] } : p;
    },
  });
}
