# 내집노트 v1 — 설계 (2026-12-01)

> 인계본: `2026-11-30-naejip-note-v1-handoff.md` · 회신: `2026-11-30-naejip-note-v1-reply.md`
> 결정: 2026-12-01 박재오 「추천대로 진행」 — D1~D6 추천안 확정
> 목표: 2027-01-05 (첫 회원의 첫 납입일 전 — **그 D-7 알림이 목표일보다 먼저 돌아야 한다**)

## 확정 결정

| # | 결정 |
|---|---|
| D1 | 이 레포 안. 화면 `app/naejip/**` · API `app/api/naejip/**` · 로직 `lib/naejip/**` · 테이블 `naejip_*`. `home.` 호스트는 `proxy.ts`가 `/naejip`으로 rewrite |
| D2 | 운영 중 Supabase(지금은 클라우드). 마이그레이션은 양쪽 적용, 컷오버 동기 목록에 `naejip_*` 추가 |
| D3 | 알림 트리거 = NAS `jsm-watch`가 하루 1회 오전 8시(KST) 공개 주소 호출 |
| D4 | 가입 = 허용 이메일 목록 `NAEJIP_ALLOWED_EMAILS` (초대제) |
| D5 | 화면 시안 없이 디자인 시스템 부품으로 바로. v3 공개 전에 시안 |
| D6 | 클라우드 미적용 SQL이 남아 있으면 내집노트 SQL과 묶어 한 번에 실행 |

## 범위

v1 완료 조건 1~5 (인계본) 그대로. 빼는 것·금지 조건도 인계본 그대로.

## 데이터 모델 (`supabase/migrations/2026-12-01-naejip-v1.sql`)

모든 테이블 RLS on. 사용자 테이블 정책은 `user_id = auth.uid()` (select·insert·update·delete).
`naejip_reminder_log` 만 정책 없음(service role 전용).

| 테이블 | 핵심 컬럼 | 비고 |
|---|---|---|
| `naejip_members` | `user_id` PK · `email` · `notify_email` · `notify_telegram` · `telegram_chat_id` · `telegram_connect_token` · `telegram_token_expires_at` · `telegram_connected_at` | 첫 방문 때 생성. 로또 봇의 `profiles.telegram_*` 와 분리 |
| `naejip_homes` | `id` · `user_id` · `name` · `purchase_price` · `ltv_pct` · `dsr_pct` · `budget_source` · `budget_as_of` · `scenario_label` · `scenario_on` | v1 화면은 첫 집 하나만 쓴다(여러 채는 막지 않음) |
| `naejip_ledger_items` | `id` · `user_id` · `home_id` · `stage`(`pre_contract`·`contract_to_balance`) · `direction`(`in`·`out`) · `group_label` · `label` · `amount` · `alt_amount` · `status`(`fixed`·`calculated`·`to_confirm`·`awaiting_quote`) · `source_label` · `as_of` · `due_date` · `settled` · `sort_order` | 금액은 `bigint` 원 단위, 비어 있을 수 있음(미정) |
| `naejip_checklist_items` | `id` · `user_id` · `home_id` · `stage`(8단계) · `label` · `note` · `due_date` · `done_at` · `sort_order` | 집 만들 때 템플릿으로 채움 |
| `naejip_events` | `id` · `user_id` · `home_id` · `title` · `event_date` · `note` | 장부·체크리스트에 없는 일정 |
| `naejip_reminder_log` | `source`(`ledger`·`checklist`·`event`) · `source_id` · `due_date` · `kind`(`d7`·`d1`) · `channel`(`email`·`telegram`) · `user_id` · `sent_at` | 유니크 (source, source_id, due_date, kind, channel) — 중복 발송 방지 |

- 장부 단계 `after_move_in`(③)·`next_home`(④)은 v1 CHECK 에 넣지 않는다 — 나중에 CHECK 만 넓힌다
- 볼트 장부 표시(✅ 확정 · 🔢 계산 · 🟡 확인 필요 · 🔨 견적 대기 · ⏳ 금액 미정)가 그대로 `status` + `amount IS NULL` 이 된다
- 체크리스트 8단계 키: `pre_contract` 계약 전 · `agreement` 약정 · `permit` 토지거래허가 · `contract` 본계약 · `lease_end` 전세 해지 · `interim` 중도금 · `balance` 잔금 · `after` 잔금 뒤

## 계산 (`lib/naejip/ledger.ts`, 순수 함수)

- 금액 = 시나리오가 켜져 있고 `alt_amount` 가 있으면 `alt_amount`, 아니면 `amount`
- 합계: 단계별 · 방향별 · 묶음(`group_label`)별. 금액 미정 항목은 합에서 빼고 「금액 미정 N건」으로 따로 센다
- **부족/여유** = 남은 들어올 돈 − 남은 나갈 돈 (`settled = false` 항목만). 음수면 부족
- 볼트 대조: 묶음별 소계가 볼트 장부의 소계와 맞아야 한다 — 실데이터라 **레포 밖**(붙여넣기 표 + 수동 대조표)에서 확인한다. 단위 테스트는 지어낸 숫자로

## 출처·기준일 (완료 조건 5)

모든 수치 옆에 `출처 · 기준일`. `source_label` 이 비면 「직접 입력 · 기준일」. 기준일 기본값은 입력한 날(KST).
LTV·DSR 은 사용자가 넣은 값이며 화면에서 「직접 입력한 값 기준」이라고 표시한다. 정책 수치를 서비스가 단정하지 않는다.

## 일정·알림 (`lib/naejip/reminders.ts`, 순수 함수)

- 일정 = 장부 `due_date`(settled 아님) + 체크리스트 `due_date`(done 아님) + `naejip_events`
- 남은 날 `n = due_date − 오늘(KST)`
  - `d7`: `1 < n ≤ 7` 이고 아직 안 보냈으면 보냄
  - `d1`: `0 ≤ n ≤ 1` 이고 아직 안 보냈으면 보냄
  - 하루를 건너뛰거나 늦게 등록한 일정도 다음 실행에서 따라잡는다. 문구는 실제 남은 날(D-3 등)
- 날짜가 바뀌면 `due_date` 가 키에 들어 있어 새로 알린다
- 발송 순서(12-02 보강): 기록 insert = 예약(`claimed_at`, 유니크 충돌이면 건너뜀) → 발송 → 성공한 묶음만 `sent_at` 확정 / 실패하면 예약 삭제. 실행 시작 때 `sent_at` 이 비고 10분 넘은 예약을 지운다(중간에 끊긴 발송 회수) → 어느 경우에도 다음 실행에서 다시 보낸다
- 받는 주소는 계정의 **현재** 이메일(발송 직전 조회, 바뀌었으면 `naejip_members.email` 동기화) · 초대 여부도 그 주소로 판정
- 텔레그램은 한 통 4,096자 상한이 있어 3,800자 안으로 나눠 보낸다
- 채널: 이메일(Resend, `notify_email`) · 텔레그램(내집노트 전용 봇, `notify_telegram` + 연결됨)

## 라우트

| 경로 | 인증 | 내용 |
|---|---|---|
| `GET/POST/PATCH /api/naejip/home` | 회원+허용목록 | 집 조회·생성(체크리스트 템플릿 채움)·수정 |
| `POST /api/naejip/ledger` | 〃 | 항목 1건 또는 `items[]` 여러 건(표 붙여넣기 가져오기) |
| `PATCH/DELETE /api/naejip/ledger/[id]` | 〃 | |
| `POST /api/naejip/checklist` · `PATCH/DELETE /api/naejip/checklist/[id]` | 〃 | |
| `POST /api/naejip/events` · `PATCH/DELETE /api/naejip/events/[id]` | 〃 | |
| `PATCH /api/naejip/settings` | 〃 | 알림 채널 켜기/끄기 |
| `POST/DELETE /api/naejip/telegram/connect` | 〃 | 15분 연결 토큰 → 딥링크 / 연결 해제 |
| `POST /api/naejip/telegram/webhook` | 비밀 헤더 **필수**(없으면 503) | `/start <토큰>` 연결 · `/status` |
| `POST /api/naejip/notify/test` | 회원+허용목록 | 내 채널로 테스트 알림 |
| `POST /api/naejip/cron/reminders` | `Authorization: Bearer NAEJIP_CRON_SECRET` **필수** | 알림 발송. 결과 집계 JSON |

- 사용자 데이터 라우트는 **로그인 세션 클라이언트**로 읽고 쓴다(RLS 적용) + 쿼리마다 `user_id = 본인` 조건을 한 번 더 건다
- service role 은 cron·webhook, 그리고 `naejip_members` 쓰기(알림 설정·텔레그램 연결 — 사용자가 `telegram_chat_id` 를 직접 못 바꾸게)만
- 허용 목록 밖 계정 → 403. 목록이 비어 있으면 아무도 못 쓴다(안전한 기본값)

## 호스트·로그인

- `proxy.ts`: 호스트가 `NAEJIP_HOST`(기본 `home.jaengseung-made.com`)면 `/` → `/naejip`, `/ledger` → `/naejip/ledger` 로 **307 리다이렉트**. `/naejip` `/login` `/auth` `/_next` 는 그대로 통과. www·apex 에서 `/naejip/**` 은 home 호스트로 308
  - (12-02) 처음엔 rewrite 였으나, 주소창과 실제 경로가 달라 `usePathname` 기반 셸 선택·메뉴 강조가 어긋나고 hydration 불일치가 나서 리다이렉트로 바꿨다(Codex 리뷰)
  - 로그인 뒤 기본 목적지: home 이면 `/naejip`, 그 밖은 `/mypage`. 실패 뒤·이메일 가입 확인 뒤에도 `next` 를 유지한다. 실패 사유는 주소에 정해 둔 코드(`provider`·`exchange`·`no_code`)만
- `/login`·`/auth/callback`: 운영에서 `NEXT_PUBLIC_SITE_URL` 고정 대신 **허용 호스트 목록**(`lib/auth-hosts.ts`)에 있는 호스트면 그 호스트로 돌아간다
- 로그인 화면 문구는 `next` 가 `/naejip` 으로 시작하면 내집노트 문구
- 세션 쿠키는 호스트 단위(home·www 따로 로그인). v1 그대로

## 화면 (디자인 시스템 부품만, 셸 없음 — `DashboardShell` STANDALONE 에 `/naejip`)

| 경로 | 내용 |
|---|---|
| `/naejip` | 집이 없으면 「집 만들기」. 있으면 다가오는 일정 5개(D-n) · 장부 ② 부족/여유 · 체크리스트 진행 |
| `/naejip/ledger?stage=` | ①/② 탭 · 묶음별 표(금액·상태 배지·출처·기준일·날짜) · 합계·부족/여유 · 시나리오 스위치 · 항목 추가/수정/삭제 · 표 붙여넣기 |
| `/naejip/checklist` | 8단계별 항목 · 완료 표시 · 날짜 · 추가/삭제 |
| `/naejip/schedule` | 날짜순 목록(월별 묶음, D-n) · 일정 추가. **달력 격자는 v1 후순위**(회신 4절 빼는 순서 1번) |
| `/naejip/settings` | 이메일/텔레그램 켜기 · 텔레그램 연결 · 테스트 알림 |

noindex. 상단에 「내집노트」 작은 메뉴(홈·장부·체크리스트·일정·설정).

## 보안·개인정보

- 고유식별정보·서류 사진 저장 없음. 텍스트 칸 길이 제한(`sanitizeStr`)
- 메일·텔레그램 본문에 금액을 넣지 않는다(항목 이름·날짜·남은 날만) — 메일함·잠금화면 노출 최소화
- 공개 레포: 실데이터 시드 금지. 볼트 값은 화면의 표 붙여넣기로 옮긴다(붙여넣을 표는 레포 밖 scratch 에 만들어 박재오가 확인)
- 웹훅·cron 비밀값이 없으면 엔드포인트가 닫힌다(503)

## 검증 (DoD Stage 5)

| ID | 조건 | 방법 |
|---|---|---|
| S5-01 | 로그인 안 하면 401 · 허용 목록 밖 403 | flow |
| S5-02 | 집 만들기 → 체크리스트 8단계 템플릿 생성 | flow |
| S5-03 | 장부 항목 추가·여러 건 가져오기·수정·삭제, 잘못된 값 400 | flow |
| S5-04 | 다른 회원의 항목 수정·삭제 → 404 (세션 클라이언트 RLS 흉내 + user_id 조건) | flow |
| S5-05 | 소계·부족/여유·시나리오·금액 미정 계산 | unit |
| S5-06 | D-7·D-1 판정 · 따라잡기 · 날짜 변경 시 재알림 · KST 날짜 | unit |
| S5-07 | cron: 비밀값 없으면 503 · 틀리면 401 · 이메일+텔레그램 발송 · 두 번 실행해도 1번만 · 발송 실패 시 다음 실행 재시도 · 본문에 금액 없음 | flow |
| S5-08 | 텔레그램 연결: 토큰 발급 → 웹훅 `/start` → chat_id 저장 · 만료 토큰 거절 · 비밀 헤더 틀리면 401 | flow |
| S5-09 | 호스트 리다이렉트·로그인 돌아갈 호스트·기본 목적지·실패 코드 | unit |
| 수동 | 실 DB RLS(다른 계정 0건) · 알림 실도착(이메일·텔레그램) · 볼트 대조표 | `scripts/naejip-rls-check.mjs` + 체크리스트 |

## 운영 준비 (박재오)

1. Cloudflare DNS `home` → Vercel, Vercel 프로젝트에 도메인 추가
2. Supabase 리다이렉트 허용 URL: 클라우드 대시보드 + NAS `.env` `ADDITIONAL_REDIRECT_URLS` 에 `https://home.jaengseung-made.com/**`
3. 클라우드 SQL Editor 에서 `2026-12-01-naejip-v1.sql` 실행(미적용 3종이 남았으면 함께) · NAS 에도 적용
4. BotFather 로 내집노트 봇 생성 → 환경변수(Vercel·NAS `.env`): `NAEJIP_TELEGRAM_BOT_TOKEN` `NAEJIP_TELEGRAM_BOT_USERNAME` `NAEJIP_TELEGRAM_WEBHOOK_SECRET` `NAEJIP_CRON_SECRET` `NAEJIP_ALLOWED_EMAILS` → `node scripts/naejip-telegram-webhook.mjs` 로 웹훅 등록
5. NAS `jsm-watch` 에 하루 1회 08:00 KST 호출 추가(`jsm-nas-ops`)
6. 컷오버 동기 목록에 `naejip_*` 추가 (클라우드에 테이블 생긴 뒤)
