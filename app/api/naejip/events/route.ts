import { insertForHome } from '@/lib/naejip/item-routes';
import { EVENT_COLUMNS } from '@/lib/naejip/server';
import { parseEvent } from '@/lib/naejip/validate';

/** POST /api/naejip/events — { homeId, title, event_date, note? } */
export async function POST(req: Request) {
  return insertForHome({
    req,
    table: 'naejip_events',
    columns: EVENT_COLUMNS,
    build: (body) => {
      const p = parseEvent(body, 'create');
      return p.ok ? { ok: true, value: [{ ...p.value }] } : p;
    },
  });
}
