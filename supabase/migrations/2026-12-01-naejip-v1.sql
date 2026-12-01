-- 내집노트 v1 (2026-12-01) — 집 한 채의 자금 장부 · 체크리스트 · 일정 · D-7/D-1 알림
-- 설계: docs/superpowers/specs/2026-12-01-naejip-note-v1-design.md
-- ⚠ 클라우드 Supabase + NAS self-host 양쪽 적용 필수. 멱등(IF NOT EXISTS / DROP POLICY IF EXISTS) — 재실행 안전.
-- ⚠ 컷오버 동기(jsm-nas-ops ops/nas/cutover-sync.sh)의 -t 목록·TRUNCATE 목록에 naejip_* 6개를 추가할 것
--    (클라우드에 이 테이블이 생긴 뒤에만 — 없는 테이블을 넣으면 pg_dump 가 실패한다).
--
-- 권한 모델
--  - 사용자 데이터(homes · ledger_items · checklist_items · events): RLS 정책 user_id = auth.uid().
--    API 는 로그인 세션 클라이언트로 읽고 쓴다(+ 쿼리마다 user_id 조건을 한 번 더 건다).
--  - naejip_members: 본인 행 읽기만 허용. 쓰기는 API 가 service role 로 한다
--    (telegram_chat_id 를 사용자가 직접 바꾸지 못하게).
--  - naejip_reminder_log: 정책 없음 → service role(알림 cron) 전용.

-- ── 회원 설정 · 텔레그램 연결 ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.naejip_members (
  user_id                   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email                     text NOT NULL CHECK (char_length(email) <= 200),
  notify_email              boolean NOT NULL DEFAULT true,
  notify_telegram           boolean NOT NULL DEFAULT true,
  telegram_chat_id          text,
  telegram_connect_token    text,
  telegram_token_expires_at timestamptz,
  telegram_connected_at     timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS naejip_members_tg_token_idx
  ON public.naejip_members (telegram_connect_token) WHERE telegram_connect_token IS NOT NULL;

-- ── 집 ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.naejip_homes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  purchase_price  bigint CHECK (purchase_price IS NULL OR purchase_price BETWEEN 0 AND 100000000000000),
  ltv_pct         numeric(5,2) CHECK (ltv_pct IS NULL OR ltv_pct BETWEEN 0 AND 100),
  dsr_pct         numeric(5,2) CHECK (dsr_pct IS NULL OR dsr_pct BETWEEN 0 AND 100),
  budget_source   text CHECK (budget_source IS NULL OR char_length(budget_source) <= 200),
  budget_as_of    date,
  scenario_label  text CHECK (scenario_label IS NULL OR char_length(scenario_label) <= 40),
  scenario_on     boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  -- 하위 테이블이 (home_id, user_id) 를 함께 참조 → 남의 집에 항목을 달 수 없다
  CONSTRAINT naejip_homes_id_user_key UNIQUE (id, user_id)
);
CREATE INDEX IF NOT EXISTS naejip_homes_user_idx ON public.naejip_homes (user_id, created_at);

-- ── 자금 장부 ───────────────────────────────────────────────────────
-- stage: pre_contract(① 계약 전 예산) · contract_to_balance(② 계약~잔금). ③ 입주 후 · ④ 다음 집은 v1 밖 → CHECK 만 넓힌다
-- status: fixed(확정) · calculated(계산) · to_confirm(확인 필요) · awaiting_quote(견적 대기). amount NULL = 금액 미정
CREATE TABLE IF NOT EXISTS public.naejip_ledger_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL,
  home_id       uuid NOT NULL,
  stage         text NOT NULL CHECK (stage IN ('pre_contract', 'contract_to_balance')),
  direction     text NOT NULL CHECK (direction IN ('in', 'out')),
  group_label   text CHECK (group_label IS NULL OR char_length(group_label) <= 40),
  label         text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 80),
  amount        bigint CHECK (amount IS NULL OR amount BETWEEN 0 AND 100000000000000),
  alt_amount    bigint CHECK (alt_amount IS NULL OR alt_amount BETWEEN 0 AND 100000000000000),
  status        text NOT NULL DEFAULT 'fixed'
                  CHECK (status IN ('fixed', 'calculated', 'to_confirm', 'awaiting_quote')),
  source_label  text CHECK (source_label IS NULL OR char_length(source_label) <= 200),
  as_of         date NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Seoul')::date),
  due_date      date,
  settled       boolean NOT NULL DEFAULT false,
  sort_order    integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (home_id, user_id) REFERENCES public.naejip_homes (id, user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS naejip_ledger_home_idx ON public.naejip_ledger_items (home_id, stage, sort_order);
CREATE INDEX IF NOT EXISTS naejip_ledger_due_idx  ON public.naejip_ledger_items (due_date) WHERE due_date IS NOT NULL AND settled = false;

-- ── 체크리스트 ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.naejip_checklist_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL,
  home_id     uuid NOT NULL,
  stage       text NOT NULL CHECK (stage IN
                ('pre_contract', 'agreement', 'permit', 'contract', 'lease_end', 'interim', 'balance', 'after')),
  label       text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 200),
  note        text CHECK (note IS NULL OR char_length(note) <= 1000),
  due_date    date,
  done_at     timestamptz,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (home_id, user_id) REFERENCES public.naejip_homes (id, user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS naejip_checklist_home_idx ON public.naejip_checklist_items (home_id, stage, sort_order);
CREATE INDEX IF NOT EXISTS naejip_checklist_due_idx  ON public.naejip_checklist_items (due_date) WHERE due_date IS NOT NULL AND done_at IS NULL;

-- ── 일정 (장부·체크리스트에 없는 날짜) ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.naejip_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL,
  home_id     uuid NOT NULL,
  title       text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  event_date  date NOT NULL,
  note        text CHECK (note IS NULL OR char_length(note) <= 1000),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (home_id, user_id) REFERENCES public.naejip_homes (id, user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS naejip_events_date_idx ON public.naejip_events (event_date);

-- ── 알림 발송 기록 (중복 방지) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.naejip_reminder_log (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source     text NOT NULL CHECK (source IN ('ledger', 'checklist', 'event')),
  source_id  uuid NOT NULL,
  due_date   date NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('d7', 'd1')),
  channel    text NOT NULL CHECK (channel IN ('email', 'telegram')),
  sent_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT naejip_reminder_log_once UNIQUE (source, source_id, due_date, kind, channel)
);

-- ── RLS ─────────────────────────────────────────────────────────────
ALTER TABLE public.naejip_members         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.naejip_homes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.naejip_ledger_items    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.naejip_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.naejip_events          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.naejip_reminder_log    ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS naejip_members_select_own ON public.naejip_members;
CREATE POLICY naejip_members_select_own ON public.naejip_members
  FOR SELECT TO authenticated USING (user_id = auth.uid());

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['naejip_homes', 'naejip_ledger_items', 'naejip_checklist_items', 'naejip_events'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_own', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
      t || '_own', t);
  END LOOP;
END $$;
