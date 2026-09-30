-- 방문·전환 이벤트 로그 (리뉴얼 v2 Phase C, 2026-09-30)
-- 관리자 대시보드(Phase D)의 방문자·다운로드·전환 퍼널 집계 소스. GA4 는 보조로 병행.
-- 개인 식별 정보 최소화: 무작위 방문자 ID(jsm_vid 쿠키)만 저장, IP·UA 원문 저장 안 함.
-- ⚠ NAS 컷오버 때 NAS DB 에 적용(클라우드는 적용 불필요 — 미적용 시 기록만 조용히 생략된다). 멱등.

CREATE TABLE IF NOT EXISTS public.site_events (
  id            bigserial PRIMARY KEY,
  type          text NOT NULL CHECK (type IN (
                  'page_view', 'download', 'contact_submit', 'support_post', 'order_create', 'cta_click'
                )),
  path          text CHECK (path IS NULL OR char_length(path) <= 300),
  ref_id        text CHECK (ref_id IS NULL OR char_length(ref_id) <= 120),
  visitor_id    text CHECK (visitor_id IS NULL OR char_length(visitor_id) <= 64),
  user_id       uuid,
  referrer_host text CHECK (referrer_host IS NULL OR char_length(referrer_host) <= 120),
  utm_source    text CHECK (utm_source IS NULL OR char_length(utm_source) <= 80),
  utm_campaign  text CHECK (utm_campaign IS NULL OR char_length(utm_campaign) <= 80),
  device        text CHECK (device IS NULL OR device IN ('mobile', 'desktop')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS site_events_type_created_idx ON public.site_events (type, created_at DESC);
CREATE INDEX IF NOT EXISTS site_events_path_created_idx ON public.site_events (path, created_at DESC);
CREATE INDEX IF NOT EXISTS site_events_created_idx      ON public.site_events (created_at DESC);

-- RLS on + 정책 없음 → service role(API 라우트) 전용
ALTER TABLE public.site_events ENABLE ROW LEVEL SECURITY;

-- 보존: 원시 이벤트 180일. 정리는 관리자 통계 API(Phase D)가 주기적으로 수행한다.
--   DELETE FROM public.site_events WHERE created_at < now() - interval '180 days';
