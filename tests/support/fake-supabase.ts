/**
 * 인메모리 Supabase 대역 — 플로우 테스트 전용.
 *
 * 라우트가 실제로 쓰는 PostgREST 체인(select/insert/update + eq/neq/in/is/not/order/limit + single/maybeSingle)만 구현한다.
 * 구현되지 않은 체인을 쓰면 TypeError 로 즉시 실패한다 — 대역이 모르는 쿼리를 조용히 통과시키지 않기 위함.
 * 스키마 기본값은 supabase/migrations 기준(DEFAULTS). 실 DB 의 RLS·FK·CHECK 는 흉내 내지 않는다(서비스 롤 경로만 검증).
 * 예외 — 내집노트(naejip_*): 세션 클라이언트(sessionClient)의 RLS(user_id = auth.uid())와
 *   유니크 키(UNIQUES) · (home_id, user_id) 복합 FK 를 흉내 낸다. 실 DB 확인은 scripts/naejip-rls-check.mjs.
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
  // 2026-12-01-naejip-v1.sql
  naejip_members: () => ({
    notify_email: true, notify_telegram: true, telegram_chat_id: null, telegram_connect_token: null,
    telegram_token_expires_at: null, telegram_connected_at: null, created_at: nowIso(), updated_at: nowIso(),
  }),
  naejip_homes: () => ({
    id: randomUUID(), purchase_price: null, ltv_pct: null, dsr_pct: null, budget_source: null, budget_as_of: null,
    scenario_label: null, scenario_on: false, created_at: nowIso(), updated_at: nowIso(),
  }),
  naejip_ledger_items: () => ({
    id: randomUUID(), group_label: null, amount: null, alt_amount: null, status: 'fixed', source_label: null,
    as_of: nowIso().slice(0, 10), due_date: null, settled: false, sort_order: 0, created_at: nowIso(), updated_at: nowIso(),
  }),
  naejip_checklist_items: () => ({
    id: randomUUID(), note: null, due_date: null, done_at: null, sort_order: 0, created_at: nowIso(), updated_at: nowIso(),
  }),
  naejip_events: () => ({ id: randomUUID(), note: null, created_at: nowIso(), updated_at: nowIso() }),
  // 2026-12-02-naejip-v1-fixes.sql: claimed_at(예약) · sent_at(완료, 비어 있으면 아직 안 보냄)
  naejip_reminder_log: () => ({ id: randomUUID(), claimed_at: nowIso(), sent_at: null }),
};

/** 기본키 외 유니크 키 (마이그레이션의 UNIQUE 와 일치시킬 것) */
const UNIQUES: Record<string, string[][]> = {
  naejip_members: [['user_id']],
  naejip_homes: [['user_id']], // 2026-12-02-naejip-v1-fixes.sql — 회원당 한 채
  naejip_reminder_log: [['source', 'source_id', 'due_date', 'kind', 'channel']],
};

/** (home_id, user_id) → naejip_homes(id, user_id) 복합 FK */
const NAEJIP_HOME_CHILDREN = new Set(['naejip_ledger_items', 'naejip_checklist_items', 'naejip_events']);

/** 세션 클라이언트 RLS — 정책 user_id = auth.uid() (전부) / 본인 행 읽기만 / 그 밖은 정책 없음 */
const RLS_OWN = new Set(['naejip_homes', 'naejip_ledger_items', 'naejip_checklist_items', 'naejip_events']);
const RLS_SELECT_ONLY = new Set(['naejip_members']);

/** 세션 클라이언트 문맥. userId null = 비로그인 */
interface Rls { userId: string | null }
const rlsDenied = (table: string): Result => ({
  data: null, error: { code: '42501', message: `new row violates row-level security policy for table "${table}"` },
});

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

  constructor(private db: FakeDb, private table: string, private rls?: Rls) {}

  select(columns = '*') { this.columns = columns; return this; }
  insert(rows: Row | Row[]) { this.op = 'insert'; this.payload = rows; return this; }
  update(patch: Row) { this.op = 'update'; this.payload = patch; return this; }
  delete() { this.op = 'delete'; return this; }

  eq(col: string, v: unknown) { this.filters.push((r) => readCol(r, col) === v); return this; }
  neq(col: string, v: unknown) { this.filters.push((r) => readCol(r, col) !== v); return this; }
  in(col: string, vs: unknown[]) { this.filters.push((r) => vs.includes(readCol(r, col))); return this; }
  gte(col: string, v: string | number) {
    this.filters.push((r) => { const x = readCol(r, col) as string | number | null; return x !== null && x >= v; });
    return this;
  }
  gt(col: string, v: string | number) {
    this.filters.push((r) => { const x = readCol(r, col) as string | number | null; return x !== null && x > v; });
    return this;
  }
  lt(col: string, v: string | number) {
    this.filters.push((r) => { const x = readCol(r, col) as string | number | null; return x !== null && x < v; });
    return this;
  }
  lte(col: string, v: string | number) {
    this.filters.push((r) => { const x = readCol(r, col) as string | number | null; return x !== null && x <= v; });
    return this;
  }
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

  /** RLS: 세션 클라이언트가 볼 수 있는 행만 */
  private visible(r: Row): boolean {
    if (!this.rls) return true;
    if (this.rls.userId === null) return false;
    if (RLS_OWN.has(this.table) || RLS_SELECT_ONLY.has(this.table)) return r.user_id === this.rls.userId;
    return false; // 정책 없음
  }

  private matched(): Row[] {
    return this.db.rows(this.table).filter((r) => this.visible(r) && this.filters.every((f) => f(r)));
  }

  private violates(row: Row, self?: Row): DbError | null {
    for (const cols of UNIQUES[this.table] ?? []) {
      const clash = this.db.rows(this.table).some((r) => r !== self && cols.every((c) => r[c] === row[c]));
      if (clash) return { code: '23505', message: `duplicate key value violates unique constraint on ${this.table} (${cols.join(', ')})` };
    }
    if (NAEJIP_HOME_CHILDREN.has(this.table)) {
      const ok = this.db.rows('naejip_homes').some((h) => h.id === row.home_id && h.user_id === row.user_id);
      if (!ok) return { code: '23503', message: `insert or update on table "${this.table}" violates foreign key constraint` };
    }
    return null;
  }

  private execute(): Result {
    let rows: Row[];
    if (this.rls && this.op !== 'select' && !RLS_OWN.has(this.table)) {
      // 읽기 전용·정책 없는 테이블: insert 는 거절, update/delete 는 0행
      if (this.op === 'insert') return rlsDenied(this.table);
      return { data: this.columns === null ? null : [], error: null };
    }
    if (this.op === 'insert') {
      const inputs = Array.isArray(this.payload) ? this.payload : [this.payload as Row];
      const prepared = inputs.map((input) => ({ ...(DEFAULTS[this.table]?.() ?? { id: randomUUID() }), ...structuredClone(input) }));
      // 여러 행 insert 는 한 문장 — 하나라도 실패하면 아무것도 들어가지 않는다
      for (const row of prepared) {
        if (this.rls && row.user_id !== this.rls.userId) return rlsDenied(this.table);
        if (row.id !== undefined && this.db.rows(this.table).some((r) => r.id === row.id)) {
          return { data: null, error: { code: '23505', message: `duplicate key value violates unique constraint "${this.table}_pkey"` } };
        }
        const bad = this.violates(row);
        if (bad) return { data: null, error: bad };
      }
      rows = [];
      for (const row of prepared) {
        this.db.rows(this.table).push(row);
        rows.push(row);
      }
      if (this.columns === null) return { data: null, error: null }; // PostgREST: select 없이 insert → data null
    } else if (this.op === 'update') {
      rows = this.matched();
      const patch = this.payload as Row;
      if (this.rls && 'user_id' in patch && patch.user_id !== this.rls.userId) return rlsDenied(this.table);
      for (const r of rows) {
        const bad = this.violates({ ...r, ...patch }, r);
        if (bad) return { data: null, error: bad };
      }
      for (const r of rows) Object.assign(r, structuredClone(patch));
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
    // auth.admin.getUserById — 계정의 현재 이메일 (harness.newUser 가 profiles 에 넣은 값, 테스트에서 바꿀 수 있다)
    const getUserById = async (id: string) => {
      const p = this.rows('profiles').find((r) => r.id === id);
      return p
        ? { data: { user: { id, email: p.email as string } }, error: null }
        : { data: { user: null }, error: { message: 'User not found', status: 404 } };
    };
    return {
      from: (table: string) => new Query(this, table),
      auth: { admin: { getUserById } },
    } as unknown as import('@supabase/supabase-js').SupabaseClient;
  }

  /**
   * createClient()(로그인 세션) 대역 — 내집노트 테이블만 RLS 를 흉내 낸다.
   * 다른 테이블을 세션 클라이언트로 쓰면 즉시 실패한다(기존 라우트는 service role 경로만 검증).
   */
  sessionClient(userId: string | null) {
    return {
      from: (table: string) => {
        if (!table.startsWith('naejip_')) throw new TypeError(`fake-supabase: 세션 클라이언트 from("${table}") 미지원`);
        return new Query(this, table, { userId });
      },
    };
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
