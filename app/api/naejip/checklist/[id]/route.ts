import { itemRoutes } from '@/lib/naejip/item-routes';
import { CHECKLIST_COLUMNS } from '@/lib/naejip/server';
import { checklistRow, parseChecklistItem } from '@/lib/naejip/validate';

/** PATCH · DELETE /api/naejip/checklist/[id] — 완료 표시는 { done: true|false } */
export const { PATCH, DELETE } = itemRoutes({
  table: 'naejip_checklist_items',
  columns: CHECKLIST_COLUMNS,
  parse: (body) => parseChecklistItem(body, 'patch'),
  toRow: checklistRow,
});
