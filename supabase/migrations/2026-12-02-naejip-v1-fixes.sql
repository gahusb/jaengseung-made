-- 내집노트 v1 보강 (2026-12-02, Codex 코드 리뷰 반영)
-- ⚠ 클라우드 Supabase + NAS self-host 양쪽 적용. 2026-12-01-naejip-v1.sql 뒤에 실행. 멱등 — 재실행 안전.
--
-- ① 알림 기록: 「발송 예약(claimed_at)」과 「발송 완료(sent_at)」를 나눈다.
--    예전에는 발송 전에 기록을 넣어 두고 실패하면 지웠는데, 그 사이 처리가 끊기면(시간 제한·프로세스 종료)
--    보내지 않은 알림이 「이미 보냄」으로 남아 다시는 나가지 않았다.
--    이제 sent_at 이 비어 있고 claimed_at 이 오래된 행은 다음 실행이 지우고 다시 보낸다.
ALTER TABLE public.naejip_reminder_log
  ADD COLUMN IF NOT EXISTS claimed_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.naejip_reminder_log ALTER COLUMN sent_at DROP NOT NULL;
ALTER TABLE public.naejip_reminder_log ALTER COLUMN sent_at DROP DEFAULT;
CREATE INDEX IF NOT EXISTS naejip_reminder_log_pending_idx
  ON public.naejip_reminder_log (claimed_at) WHERE sent_at IS NULL;

-- ② v1 은 회원당 집 한 채. 「집 만들기」를 동시에 두 번 눌러도 두 채가 생기지 않게 DB 가 막는다(API 는 409).
--    여러 채를 허용할 때 이 인덱스만 지운다.
CREATE UNIQUE INDEX IF NOT EXISTS naejip_homes_one_per_user ON public.naejip_homes (user_id);
