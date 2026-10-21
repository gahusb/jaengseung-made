-- 2026-10-13 Stage 2 외주 계약·착수금·납품·검수·잔금 (docs/DEFINITION-OF-DONE.md S2-11 ~ S2-16)
-- 상태 머신 단일 소스: lib/project-phase.ts
-- 적용: NAS self-host (컷오버 때) — 이 코드를 배포하기 전에 반드시 먼저 적용할 것 (견적 조회가 새 컬럼을 select 함)
-- 멱등: 재실행 안전 (IF NOT EXISTS / DROP CONSTRAINT IF EXISTS)

-- (1) 견적서 계약 조건 — 관리자가 견적서마다 입력
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS deposit_rate   integer NOT NULL DEFAULT 30; -- 착수금 비율(%), 잔금은 나머지
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS free_revisions integer NOT NULL DEFAULT 2;  -- 무상 수정 횟수 (초과 시 유지보수 재계약)
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_days    integer NOT NULL DEFAULT 7;  -- 검수 기한(일, 납품일 기준)

ALTER TABLE quotes DROP CONSTRAINT IF EXISTS quotes_contract_terms_check;
ALTER TABLE quotes ADD CONSTRAINT quotes_contract_terms_check
  CHECK (deposit_rate BETWEEN 0 AND 100 AND free_revisions >= 0 AND review_days >= 1);

-- (2) 진행 단계 + 금액 (수락 시 확정)
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS phase              text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS contract_agreed_at timestamptz;  -- 고객 계약 조건 동의 시각 (= 견적 수락)
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS deposit_amount     integer;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS balance_amount     integer;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS deposit_paid_at    timestamptz;

ALTER TABLE quotes DROP CONSTRAINT IF EXISTS quotes_phase_check;
ALTER TABLE quotes ADD CONSTRAINT quotes_phase_check
  CHECK (phase IS NULL OR phase IN ('awaiting_deposit','in_progress','delivered','review_submitted','awaiting_balance','completed'));

-- (3) 납품·검수
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS delivered_at        timestamptz;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS delivery_url        text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS delivery_note       text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_due_at       timestamptz;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS revisions_used      integer NOT NULL DEFAULT 0;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_request      text;          -- 고객 검수 의견: approve | revision
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_comment      text;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_submitted_at timestamptz;
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS review_approved_at  timestamptz;  -- 관리자 검수 완료 확인

ALTER TABLE quotes DROP CONSTRAINT IF EXISTS quotes_review_request_check;
ALTER TABLE quotes ADD CONSTRAINT quotes_review_request_check
  CHECK (review_request IS NULL OR review_request IN ('approve','revision'));

-- (4) 잔금
ALTER TABLE quotes ADD COLUMN IF NOT EXISTS balance_paid_at timestamptz;

-- 이 기능 이전에 수락된 견적은 phase 가 NULL 로 남는다 (백필하지 않음 — 실제 진행 상황을 알 수 없으므로 관리자가 개별 판단)
