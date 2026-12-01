import { itemRoutes } from '@/lib/naejip/item-routes';
import { LEDGER_COLUMNS } from '@/lib/naejip/server';
import { parseLedgerItem } from '@/lib/naejip/validate';

/** PATCH · DELETE /api/naejip/ledger/[id] */
export const { PATCH, DELETE } = itemRoutes({
  table: 'naejip_ledger_items',
  columns: LEDGER_COLUMNS,
  parse: (body) => parseLedgerItem(body, 'patch'),
  toRow: (f) => ({ ...f }),
});
