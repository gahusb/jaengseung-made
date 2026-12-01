# 내집노트 v1 — 구현 계획 (2026-12-01)

설계: `docs/superpowers/specs/2026-12-01-naejip-note-v1-design.md`

알림을 먼저 실가동시키는 순서다(첫 회원의 첫 납입일 D-7 알림이 목표일보다 먼저 와야 한다).

| # | 작업 | 산출물 | 검증 |
|---|---|---|---|
| 1 | 마이그레이션 | `supabase/migrations/2026-12-01-naejip-v1.sql` | SQL 리뷰 · 양쪽 적용은 박재오 |
| 2 | 순수 로직 | `lib/naejip/{constants,dates,ledger,reminders,validate,checklist-template,import}.ts` · `lib/auth-hosts.ts` | unit S5-05·06·09 |
| 3 | 서버 공통 | `lib/naejip/server.ts`(회원 확인·허용 목록·members 보장) · `lib/naejip/notify.ts`(메일·텔레그램) | flow |
| 4 | API | `app/api/naejip/**` (home·ledger·checklist·events·settings·telegram·notify·cron) | flow S5-01~04·07·08 |
| 5 | 테스트 대역 | `tests/support/fake-supabase.ts`(gte/lte · 유니크 · 세션 클라이언트 RLS 흉내) · `setup-flow.ts` | 기존 flow 그대로 통과 |
| 6 | 호스트·로그인 | `proxy.ts` rewrite · `app/login` · `app/auth/callback` 호스트 판정 · `DashboardShell` | unit S5-09 |
| 7 | 화면 | `app/naejip/{page,ledger,checklist,schedule,settings}` + 공용 부품 | `npm run design:check` 새 위반 0 · 브라우저 확인 |
| 8 | 운영 스크립트 | `scripts/naejip-telegram-webhook.mjs` · `scripts/naejip-rls-check.mjs` | 박재오 실행 |
| 9 | 문서 | DoD Stage 5 · CLAUDE.md 라우트·파일 구조 | — |
| 10 | 하네스 | `npm run verify` | 통과 |

## 박재오 일정 (회신 4절)

| 기한 | 할 일 |
|---|---|
| 12/6 | DNS·Vercel 도메인 · Supabase 리다이렉트 URL · 클라우드 SQL 실행 |
| 12/13 | 볼트 장부 붙여넣기 표 확인 → 입력 · 대조표 확인 |
| 12/20 | BotFather 봇 생성 · 환경변수 · 웹훅 등록 · NAS 08:00 트리거 · 테스트 알림 수신 |
| 12/27 | 체크리스트 개인 항목 정리 · 일정 날짜 입력(중도금 · 잔금 등) |
| 1/5 | 검증 4종 완료 |
