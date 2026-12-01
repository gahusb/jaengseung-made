import { itemRoutes } from '@/lib/naejip/item-routes';
import { EVENT_COLUMNS } from '@/lib/naejip/server';
import { parseEvent } from '@/lib/naejip/validate';

/** PATCH · DELETE /api/naejip/events/[id] */
export const { PATCH, DELETE } = itemRoutes({
  table: 'naejip_events',
  columns: EVENT_COLUMNS,
  parse: (body) => parseEvent(body, 'patch'),
  toRow: (f) => ({ ...f }),
});
