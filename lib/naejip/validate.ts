/**
 * 내집노트 입력 검증 — 순수 함수. API 가 DB 에 넣기 전에 반드시 거친다.
 * create: 필수 필드 확인 / patch: 들어온 필드만, 하나 이상.
 * 알 수 없는 필드는 무시한다(user_id·home_id 같은 소유 필드는 절대 받지 않는다).
 */
import {
  CHECKLIST_STAGES, DIRECTIONS, LEDGER_STAGES, LEDGER_STATUSES,
  type ChecklistStage, type Direction, type LedgerStage, type LedgerStatus,
} from './constants';
import { isIsoDate } from './dates';
import { parseWon } from './format';

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };
type Mode = 'create' | 'patch';
type Body = Record<string, unknown>;

const MAX_WON = 100_000_000_000_000;

class Invalid extends Error {}
const fail = (msg: string): never => { throw new Invalid(msg); };
const has = (b: Body, k: string) => Object.prototype.hasOwnProperty.call(b, k) && b[k] !== undefined;

function text(b: Body, k: string, name: string, max: number, required: boolean): string | null {
  const v = b[k];
  if (v === null || v === '') {
    if (required) fail(`${name}을(를) 입력해 주세요.`);
    return null;
  }
  if (typeof v !== 'string') return fail(`${name} 형식이 올바르지 않습니다.`);
  // 제어문자 제거 후 앞뒤 공백 정리
  const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!s) {
    if (required) fail(`${name}을(를) 입력해 주세요.`);
    return null;
  }
  if (s.length > max) fail(`${name}은(는) ${max}자 이내로 입력해 주세요.`);
  return s;
}

function money(b: Body, k: string, name: string): number | null {
  const n = parseWon(b[k]);
  if (n === null) return null;
  if (Number.isNaN(n) || n < 0 || n > MAX_WON) fail(`${name}은(는) 0 이상의 원 단위 숫자로 입력해 주세요.`);
  return n;
}

function date(b: Body, k: string, name: string): string | null {
  const v = b[k];
  if (v === null || v === '') return null;
  if (!isIsoDate(v)) fail(`${name}은(는) 2027-03-15 형식으로 입력해 주세요.`);
  return v as string;
}

function oneOf<T extends string>(b: Body, k: string, name: string, list: readonly T[]): T {
  const v = b[k];
  if (typeof v !== 'string' || !(list as readonly string[]).includes(v)) fail(`${name} 값이 올바르지 않습니다.`);
  return v as T;
}

function bool(b: Body, k: string, name: string): boolean {
  if (typeof b[k] !== 'boolean') fail(`${name} 값이 올바르지 않습니다.`);
  return b[k] as boolean;
}

function pct(b: Body, k: string, name: string): number | null {
  const v = b[k];
  if (v === null || v === '') return null;
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0 || n > 100) fail(`${name}은(는) 0~100 사이 숫자로 입력해 주세요.`);
  return Math.round((n as number) * 100) / 100;
}

function int(b: Body, k: string, name: string): number {
  const v = b[k];
  if (typeof v !== 'number' || !Number.isInteger(v) || Math.abs(v) > 1_000_000) fail(`${name} 값이 올바르지 않습니다.`);
  return v as number;
}

function run<T>(body: unknown, fn: (b: Body) => T): Parsed<T> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: '요청 형식이 올바르지 않습니다.' };
  try {
    return { ok: true, value: fn(body as Body) };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    throw e;
  }
}

function requireSome(out: Body) {
  if (Object.keys(out).length === 0) fail('바꿀 내용이 없습니다.');
}

// ── 집 ───────────────────────────────────────────────────────────────
export interface HomeFields {
  name?: string;
  purchase_price?: number | null;
  ltv_pct?: number | null;
  dsr_pct?: number | null;
  budget_source?: string | null;
  budget_as_of?: string | null;
  scenario_label?: string | null;
  scenario_on?: boolean;
}

export function parseHome(body: unknown, mode: Mode): Parsed<HomeFields> {
  return run(body, (b) => {
    const out: HomeFields = {};
    if (mode === 'create' || has(b, 'name')) out.name = text(b, 'name', '집 이름', 60, true)!;
    if (has(b, 'purchase_price')) out.purchase_price = money(b, 'purchase_price', '매매가');
    if (has(b, 'ltv_pct')) out.ltv_pct = pct(b, 'ltv_pct', 'LTV');
    if (has(b, 'dsr_pct')) out.dsr_pct = pct(b, 'dsr_pct', 'DSR');
    if (has(b, 'budget_source')) out.budget_source = text(b, 'budget_source', '출처', 200, false);
    if (has(b, 'budget_as_of')) out.budget_as_of = date(b, 'budget_as_of', '기준일');
    if (has(b, 'scenario_label')) out.scenario_label = text(b, 'scenario_label', '시나리오 이름', 40, false);
    if (has(b, 'scenario_on')) out.scenario_on = bool(b, 'scenario_on', '시나리오');
    if (mode === 'patch') requireSome(out as Body);
    return out;
  });
}

// ── 장부 항목 ─────────────────────────────────────────────────────────
export interface LedgerFields {
  stage?: LedgerStage;
  direction?: Direction;
  group_label?: string | null;
  label?: string;
  amount?: number | null;
  alt_amount?: number | null;
  status?: LedgerStatus;
  source_label?: string | null;
  as_of?: string;
  due_date?: string | null;
  settled?: boolean;
  sort_order?: number;
}

export function parseLedgerItem(body: unknown, mode: Mode): Parsed<LedgerFields> {
  return run(body, (b) => {
    const out: LedgerFields = {};
    if (mode === 'create' || has(b, 'stage')) out.stage = oneOf(b, 'stage', '장부 단계', LEDGER_STAGES);
    if (mode === 'create' || has(b, 'direction')) out.direction = oneOf(b, 'direction', '들어옴/나감', DIRECTIONS);
    if (mode === 'create' || has(b, 'label')) out.label = text(b, 'label', '항목 이름', 80, true)!;
    if (has(b, 'group_label')) out.group_label = text(b, 'group_label', '묶음', 40, false);
    if (has(b, 'amount')) out.amount = money(b, 'amount', '금액');
    if (has(b, 'alt_amount')) out.alt_amount = money(b, 'alt_amount', '대안 금액');
    if (has(b, 'status')) out.status = oneOf(b, 'status', '상태', LEDGER_STATUSES);
    if (has(b, 'source_label')) out.source_label = text(b, 'source_label', '출처', 200, false);
    if (has(b, 'as_of')) {
      const d = date(b, 'as_of', '기준일');
      if (d) out.as_of = d; // 비우면 DB 기본값(오늘)
    }
    if (has(b, 'due_date')) out.due_date = date(b, 'due_date', '날짜');
    if (has(b, 'settled')) out.settled = bool(b, 'settled', '완료 여부');
    if (has(b, 'sort_order')) out.sort_order = int(b, 'sort_order', '순서');
    if (mode === 'patch') requireSome(out as Body);
    return out;
  });
}

// ── 체크리스트 ────────────────────────────────────────────────────────
export interface ChecklistFields {
  stage?: ChecklistStage;
  label?: string;
  note?: string | null;
  due_date?: string | null;
  done?: boolean;
  sort_order?: number;
}

export function parseChecklistItem(body: unknown, mode: Mode): Parsed<ChecklistFields> {
  return run(body, (b) => {
    const out: ChecklistFields = {};
    if (mode === 'create' || has(b, 'stage')) out.stage = oneOf(b, 'stage', '단계', CHECKLIST_STAGES);
    if (mode === 'create' || has(b, 'label')) out.label = text(b, 'label', '할 일', 200, true)!;
    if (has(b, 'note')) out.note = text(b, 'note', '메모', 1000, false);
    if (has(b, 'due_date')) out.due_date = date(b, 'due_date', '날짜');
    if (has(b, 'done')) out.done = bool(b, 'done', '완료 여부');
    if (has(b, 'sort_order')) out.sort_order = int(b, 'sort_order', '순서');
    if (mode === 'patch') requireSome(out as Body);
    return out;
  });
}

// ── 일정 ─────────────────────────────────────────────────────────────
export interface EventFields {
  title?: string;
  event_date?: string;
  note?: string | null;
}

export function parseEvent(body: unknown, mode: Mode): Parsed<EventFields> {
  return run(body, (b) => {
    const out: EventFields = {};
    if (mode === 'create' || has(b, 'title')) out.title = text(b, 'title', '일정 이름', 80, true)!;
    if (mode === 'create' || has(b, 'event_date')) {
      const d = date(b, 'event_date', '날짜');
      if (!d) fail('날짜를 입력해 주세요.');
      out.event_date = d!;
    }
    if (has(b, 'note')) out.note = text(b, 'note', '메모', 1000, false);
    if (mode === 'patch') requireSome(out as Body);
    return out;
  });
}

// ── 알림 설정 ─────────────────────────────────────────────────────────
export interface SettingsFields { notify_email?: boolean; notify_telegram?: boolean }

export function parseSettings(body: unknown): Parsed<SettingsFields> {
  return run(body, (b) => {
    const out: SettingsFields = {};
    if (has(b, 'notify_email')) out.notify_email = bool(b, 'notify_email', '이메일 알림');
    if (has(b, 'notify_telegram')) out.notify_telegram = bool(b, 'notify_telegram', '텔레그램 알림');
    requireSome(out as Body);
    return out;
  });
}

/** uuid 형식 (경로 파라미터·homeId) */
export function isUuid(v: unknown): v is string {
  return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/** 허용 이메일 목록 (쉼표·공백 구분, 대소문자 무시). 목록이 비면 아무도 허용하지 않는다 */
export function isAllowedEmail(email: string | null | undefined, list: string | undefined): boolean {
  if (!email || !list) return false;
  const allowed = list.split(/[,\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

/** 체크리스트 입력 → DB 행. 완료 표시(done)는 done_at 시각으로 바꾼다 */
export function checklistRow(f: ChecklistFields, now: Date = new Date()): Record<string, unknown> {
  const { done, ...rest } = f;
  return done === undefined ? { ...rest } : { ...rest, done_at: done ? now.toISOString() : null };
}
