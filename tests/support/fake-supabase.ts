/**
 * 인메모리 Supabase 대역 — 플로우 테스트 전용.
 *
 * 라우트가 실제로 쓰는 PostgREST 체인(select/insert/update + eq/neq/in/is/not/order/limit + single/maybeSingle)만 구현한다.
 * 구현되지 않은 체인을 쓰면 TypeError 로 즉시 실패한다 — 대역이 모르는 쿼리를 조용히 통과시키지 않기 위함.
 * 스키마 기본값은 supabase/migrations 기준(DEFAULTS). 실 DB 의 RLS·FK·CHECK 는 흉내 내지 않는다(서비스 롤 경로만 검증).
 */
import { randomUUID } from 'crypto';

export type Row = Record<string, unknown>;
type Filter = (row: Row) => boolean;
interface DbError { code: string; message: string }
interface Result { data: unknown; error: DbError | null }

const nowIso = () => new Date().toISOString();

/** 테이블별 컬럼 기본값 (마이그레이션의 DEFAULT 와 일치시킬 것) */
const DEFAULTS: Record<string, () => Row> = {
  products: () => ({
    description: null, description_long: null, features: null,
    is_active: true, is_listed: false, sort_order: 0, pay_method: 'bank_transfer', created_at: nowIso(),
  }),
  orders: () => ({ id: randomUUID(), status: 'pending', metadata: null, created_at: nowIso(), updated_at: nowIso() }),
  pack_files: () => ({
    id: randomUUID(), product_id: null, min_tier: 'starter', sort_order: 0, uploaded_at: nowIso(), deleted_at: null,
  }),
  music_tracks: () => ({ id: randomUUID(), title: null, audio_url: null, video_status: 'none', video_url: null, video_order_id: null }),
  profiles: () => ({}),
  site_events: () => ({ id: randomUUID(), created_at: nowIso() }),
  contact_requests: () => ({
    id: randomUUID(), user_id: null, phone: null, status: 'pending', public_token: randomUUID(),
    project_type: null, budget: null, timeline: null, created_at: nowIso(), updated_at: nowIso(),
  }),
  quotes: () => ({
    id: randomUUID(), status: 'draft', public_token: randomUUID(), user_id: null, contact_request_id: null,
    client_name: '', client_email: '', client_phone: null, valid_until: null, wbs: [], items: [], maintenance: [],
    notes: '', discount: null, accepted_items: null, accepted_maintenance: null, accepted_total: null,
    // 2026-10-13-outsourcing-contract.sql
    deposit_rate: 30, free_revisions: 2, review_days: 7, phase: null, contract_agreed_at: null,
    deposit_amount: null, balance_amount: null, deposit_paid_at: null, delivered_at: null, delivery_url: null,
    delivery_note: null, review_due_at: null, revisions_used: 0, review_request: null, review_comment: null,
    review_submitted_at: null, review_approved_at: null, balance_paid_at: null,
    created_at: nowIso(), updated_at: nowIso(),
  }),
  project_milestones: () => ({
    id: randomUUID(), description: '', status: 'pending', note: '', completed_at: null, created_at: nowIso(), updated_at: nowIso(),
  }),
};

/** `metadata->>music_track_id` 같은 JSON 경로도 읽는다 (->> 는 text 로 비교) */
function readCol(row: Row, col: string): unknown {
  const m = col.match(/^(\w+)->>(\w+)$/);
  if (m) {
    const json = row[m[1]];
    const v = json && typeof json === 'object' ? (json as Row)[m[2]] : undefined;
    return v === undefined || v === null ? null : String(v);
  }
  if (!/^\w+$/.test(col)) throw new TypeError(`fake-supabase: 지원하지 않는 컬럼 표현식 "${col}"`);
  const v = row[col];
  return v === undefined ? null : v;
}

function project(row: Row, columns: string): Row {
  if (columns.trim() === '*') return structuredClone(row);
  const out: Row = {};
  for (const raw of columns.split(',')) {
    const col = raw.trim();
    if (!/^\w+$/.test(col)) throw new TypeError(`fake-supabase: 지원하지 않는 select 표현식 "${col}"`);
    out[col] = row[col] === undefined ? null : structuredClone(row[col]);
  }
  return out;
}

class Query implements PromiseLike<Result> {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: Row | Row[] | null = null;
  private columns: string | null = null;
  private filters: Filter[] = [];
  private sorts: { col: string; asc: boolean }[] = [];
  private max: number | null = null;
  private mode: 'many' | 'single' | 'maybeSingle' = 'many';

  constructor(private db: FakeDb, private table: string) {}

  select(columns = '*') { this.columns = columns; return this; }
  insert(rows: Row | Row[]) { this.op = 'insert'; this.payload = rows; return this; }
  update(patch: Row) { this.op = 'update'; this.payload = patch; return this; }
  delete() { this.op = 'delete'; return this; }

  eq(col: string, v: unknown) { this.filters.push((r) => readCol(r, col) === v); return this; }
  neq(col: string, v: unknown) { this.filters.push((r) => readCol(r, col) !== v); return this; }
  in(col: string, vs: unknown[]) { this.filters.push((r) => vs.includes(readCol(r, col))); return this; }
  is(col: string, v: null | boolean) { this.filters.push((r) => readCol(r, col) === v); return this; }
  not(col: string, op: string, v: unknown) {
    if (op !== 'is') throw new TypeError(`fake-supabase: not(${op}) 미지원`);
    this.filters.push((r) => readCol(r, col) !== v);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) { this.sorts.push({ col, asc: opts?.ascending !== false }); return this; }
  limit(n: number) { this.max = n; return this; }
  single() { this.mode = 'single'; return this; }
  maybeSingle() { this.mode = 'maybeSingle'; return this; }

  then<A = Result, B = never>(
    onFulfilled?: ((v: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.execute()).then(onFulfilled, onRejected);
  }

  private matched(): Row[] {
    return this.db.rows(this.table).filter((r) => this.filters.every((f) => f(r)));
  }

  private execute(): Result {
    let rows: Row[];
    if (this.op === 'insert') {
      const inputs = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      rows = [];
      for (const input of inputs) {
        const row = { ...(DEFAULTS[this.table]?.() ?? { id: randomUUID() }), ...structuredClone(input) };
        if (this.db.rows(this.table).some((r) => r.id === row.id)) {
          return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint "${this.table}_pkey"` } };
        }
        this.db.rows(this.table).push(row);
        rows.push(row);
      }
      if (this.columns === null) return { data: null, error: null }; // PostgREST: select 없이 insert → data null
    } else if (this.op === 'update') {
      rows = this.matched();
      for (const r of rows) Object.assign(r, structuredClone(this.payload as Row));
      if (this.columns === null) return { data: null, error: null };
    } else if (this.op === 'delete') {
      rows = this.matched();
      const table = this.db.rows(this.table);
      for (const r of rows) table.splice(table.indexOf(r), 1);
      if (this.columns === null) return { data: null, error: null };
    } else {
      rows = this.matched();
      for (const s of [...this.sorts].reverse()) {
        rows = [...rows].sort((a, b) => {
          const x = readCol(a, s.col) as string | number;
          const y = readCol(b, s.col) as string | number;
          if (x === y) return 0;
          return (x < y ? -1 : 1) * (s.asc ? 1 : -1);
        });
      }
      if (this.max !== null) rows = rows.slice(0, this.max);
    }

    const out = rows.map((r) => project(r, this.columns ?? '*'));
    if (this.mode === 'many') return { data: out, error: null };
    if (out.length > 1) return { data: null, error: { code: 'PGRST116', message: 'multiple rows returned' } };
    if (out.length === 0) {
      return this.mode === 'single'
        ? { data: null, error: { code: 'PGRST116', message: 'no rows returned' } }
        : { data: null, error: null };
    }
    return { data: out[0], error: null };
  }
}

export class FakeDb {
  private tables = new Map<string, Row[]>();

  rows(table: string): Row[] {
    if (!this.tables.has(table)) this.tables.set(table, []);
    return this.tables.get(table)!;
  }

  /** createAdminClient() 대역 (서비스 롤 — RLS 없음) */
  client() {
    return { from: (table: string) => new Query(this, table) } as unknown as import('@supabase/supabase-js').SupabaseClient;
  }

  /** 테스트 시드용 직접 삽입 (기본값 적용) */
  seed(table: string, input: Row): Row {
    const row = { ...(DEFAULTS[table]?.() ?? { id: randomUUID() }), ...input };
    this.rows(table).push(row);
    return row;
  }

  find(table: string, id: unknown): Row | undefined {
    return this.rows(table).find((r) => r.id === id);
  }

  reset() { this.tables.clear(); }
}
