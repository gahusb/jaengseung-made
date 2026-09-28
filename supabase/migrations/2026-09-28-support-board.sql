-- 문의 게시판 (리뉴얼 v2 Phase B, 2026-09-28)
-- 비회원(이름+비밀번호) · 회원(로그인) 모두 작성. 기본 비밀글. 관리자 단일 답변 모델.
-- ⚠ 클라우드 Supabase + NAS self-host 양쪽 적용 필수. 멱등(IF NOT EXISTS) — 재실행 안전.

CREATE TABLE IF NOT EXISTS public.support_posts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category            text NOT NULL DEFAULT 'etc'
                        CHECK (category IN ('website', 'software', 'custom', 'etc')),
  title               text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  body                text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  is_secret           boolean NOT NULL DEFAULT true,
  -- 회원 탈퇴 시 글도 함께 파기(CASCADE). SET NULL 이면 author_chk 위반으로 탈퇴 자체가 실패한다.
  user_id             uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  guest_name          text CHECK (guest_name IS NULL OR char_length(guest_name) <= 20),
  guest_email         text CHECK (guest_email IS NULL OR char_length(guest_email) <= 200),
  guest_password_hash text,
  status              text NOT NULL DEFAULT 'open'
                        CHECK (status IN ('open', 'answered', 'closed')),
  answer              text CHECK (answer IS NULL OR char_length(answer) <= 5000),
  answered_at         timestamptz,
  ip_hash             text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  -- 회원 글 또는 비회원 글(이름+비밀번호) 중 하나여야 한다
  CONSTRAINT support_posts_author_chk CHECK (
    user_id IS NOT NULL OR (guest_name IS NOT NULL AND guest_password_hash IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS support_posts_created_idx ON public.support_posts (created_at DESC);
CREATE INDEX IF NOT EXISTS support_posts_status_idx  ON public.support_posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS support_posts_user_idx    ON public.support_posts (user_id) WHERE user_id IS NOT NULL;

-- RLS 켜고 정책은 두지 않는다 → anon/authenticated 직접 접근 차단.
-- 모든 읽기·쓰기는 API 라우트에서 service role로 수행하고 권한은 서버(lib/support/core.ts)가 판정한다.
ALTER TABLE public.support_posts ENABLE ROW LEVEL SECURITY;
