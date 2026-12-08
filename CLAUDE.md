# 쟁승메이드 (JaengseungMade) — 프리미엄 개발 서비스 사이트

## 프로젝트 개요
7년차 대기업 백엔드 개발자 **박재오**가 운영하는 개발 부업 사이트.
고객 맞춤형 서비스를 외주 개발하거나, 이미 완성된 솔루션을 계좌이체 구매 형태로 제공한다.

## 운영자 정보
- 이름: 박재오
- 경력: 7년차 대기업 백엔드 개발자
- 이메일: bgg8988@gmail.com
- NAS 개인 서버: 로또 랩, 주식 자동매매 프로그램 등 실제 서비스 운영 중

## 핵심 IA (공개 라우트)
| 경로 | 설명 |
|------|------|
| `/` | 메인 — "보고 고르는 웹사이트 제작" 쇼룸 (히어로 브라우저 프레임 · 패키지 5종 · 예시 · 실증/Labs · FAQ) |
| `/websites` | **메인 상품** — 웹사이트 제작 패키지 5종 · 비교표 · 업종별 예시 갤러리 |
| `/websites/[slug]` | 패키지 상세 (express·landing·brand·commerce·webapp) — 포함/미포함 · 예시 · 일정 · FAQ |
| `/demo/[slug]` | 예시 사이트 8종 (셸 없음·noindex·하단 "이 디자인으로 견적" CTA) |
| `/care` | **운영 대행** — 상담 대행(카톡·홈페이지 AI 상담) + 콘텐츠 대행(카드뉴스·쇼츠). 첫 화면 구성 찾기 → `/contact?package=care&plan=…` 프리필. 가격 단일 소스 `lib/care-plans.ts` (2026-11-06, 금액은 HR 가안). 상담 서버는 별도 레포 `../care-bot` |
| `/software` | 완성 소프트웨어 목록 — 계좌이체 구매 (구 `/products`, 308). 상단 메뉴에서는 빠지고 푸터에만 |
| `/software/[id]` | 제품 상세 — 구매 신청·결제 안내 (구 `/products/[id]`, 308) |
| `/custom` | 맞춤 개발 — 자동화·봇·API 의뢰 · 프로세스 · FAQ (구 `/outsourcing`, 308) |
| `/contact` | 문의 허브 — 견적 폼(`?package=&demo=` 프리필) · 카카오 · 이메일 |
| `/labs` | Labs 허브 — 사주·타로·음악 (상단 메뉴는 Labs 하나로 통합) |
| `/support` | 문의 게시판 — 비회원(이름+비밀번호)·회원 비밀글, 관리자 답변 + 메일 알림 (`/support/new`, `/support/[id]`) |
| `/work/saju` | 사주 분석 — 공개 AI 사주 (로그인 시 무료 해석 1회/일) |
| `/tarot` | 타로 — 3카드 셔플·해석 (비로그인 카드 리딩, 로그인 AI 인사이트) |
| `/music` | 공개 음악 — 스토리→음악 AI 스튜디오 (studio·samples, 로그인 시 생성·저장) |
| `/track/[token]` | 비회원 의뢰 진행 추적 |
| `/quote/[token]` | 공개 견적 — 고객 수락/거절 |
| `/login` | 로그인 (`?next=` 리다이렉트 지원) |
| `/mypage` | 5탭: 프로필 / 발주·진행(발주서·마일스톤·견적코드 연결) / 내 제품(다운로드) / 주문 내역 / AI 기록(사주·타로·음악 병합) |
| `/legal/*` | 이용약관 · 개인정보처리방침 · 환불정책 |
| `/naejip` (`home.jaengseung-made.com`) | **내집노트** — 집 한 채의 자금 장부 · 체크리스트 · 일정 · D-7/D-1 알림(이메일·전용 텔레그램 봇) · 3D 배치도(`/naejip/floorplan`, 브라우저 저장 전용 · 서버·DB 없음, 설계 `docs/superpowers/specs/2026-12-02-naejip-floorplan-3d-design.md`). 초대제(`NAEJIP_ALLOWED_EMAILS`), 셸 없음·noindex. `home.` 호스트의 `/`·`/ledger`는 `proxy.ts`가 `/naejip…`으로 307 리다이렉트(rewrite 금지 — 셸·메뉴가 주소창 기준), www 의 `/naejip`은 home 으로 308. 설계 `docs/superpowers/specs/2026-12-01-naejip-note-v1-design.md` (2026-12-01, v1 목표 2027-01-05) |

## 숨김 서비스 (admin_token 세션 전용)
`service_settings` 테이블 토글 + `lib/service-visibility.ts` 가드로 접근 제한.
admin/services 패널에서 ON/OFF 전환 가능.

| 경로 | 서비스 |
|------|--------|
| `/gyeol` | CONTOUR PMF 설문 |

## 기술 스택
- **Framework**: Next.js 16 (App Router, TypeScript)
- **Styling**: Tailwind CSS v4
- **DB**: Supabase (클라우드 + NAS self-host 이중 운영)
- **Email**: Resend (`RESEND_API_KEY`) — 문의 접수·주문 확인·견적 발송 메일
- **Analytics**: Google Analytics G-WG77RNHXRK
- **Test**: vitest (`npm test`) — `unit`(lib 순수 함수) + `flow`(라우트 핸들러 실호출 서비스 플로우, `tests/flows/`)
- **커밋 하네스**: `.githooks/pre-commit` → `npm run verify`(typecheck + unit + flow). 완성 조건은 `docs/DEFINITION-OF-DONE.md`
- **Deployment**: Vercel (NAS self-host 전환 진행 중, 컷오버 전 Vercel 운영)

## 디자인 시스템 — 이관 중 (2026-10-22~, 브랜치 `feat/design-system`)

**정본은 `design-system/DESIGN.md`** (원본 레포 `../jsm-design-system`, Gitea `design_system.git`). 네이비 + 황동, 제목 Wanted Sans · 본문 Pretendard (2026-10-20 CEO 결정). 2026-11-06 CEO: 바탕을 아이보리 → 남색 기운 중립 흰색으로, 알약 버튼·누름 반응·반투명 상단 메뉴(`.nav-glass`)·은은한 그라데이션 면(`.section-fade`)·등장 연출(`.reveal`) 허용. 상단 메뉴(TopNav)·푸터(PublicShell)는 이관 완료.

- `design-system/` 은 **복사본 — 직접 수정 금지.** 값을 바꾸려면 원본 레포의 `DESIGN.md` 수정 → `npm run build && npm run verify` → `npm run sync -- ../jaengseung-made` → 이 레포에서 커밋
- 이관 중이라 `app/globals.css`가 `migrate.css`(Tailwind 기본값을 지우지 않는 판)를 import 한다. 옛 화면은 그대로 보이고, 화면 단위로 옮긴다
- **새로 만들거나 고치는 화면은 디자인 시스템만 쓴다**: 토큰 클래스 `bg-paper` `text-ink` `border-line` `bg-navy` `text-h2` `font-display` …, 컴포넌트 `.btn .btn-primary` `.badge-warn` `.panel` `.field` `.notice` `.table` `.section-navy` (목록·용도는 `design-system/DESIGN.md`)
- **래칫**: `npm run design:check`(커밋 하네스에 포함)가 파일별 위반 수가 기준선(`scripts/design-baseline.json`)보다 늘면 커밋을 막는다. 화면을 옮겨 위반이 줄면 `npm run design:baseline`으로 기준선을 낮춰 함께 커밋. 진척은 `npm run design:report`
- 검사 범위 `app` (루트 `components/` 는 2026-12-02 미사용 파일 정리로 비어 없어짐 — 다시 생기면 자동 포함) (제외: `app/demo` 고객 브랜드 견본, `app/api` 화면 밖). 메일 HTML처럼 변수를 못 쓰는 곳은 `ds-allow <규칙id>: 이유` 주석
- 다 만든 화면은 `design-system/ai-tells.md`로 사람 검수 (가운데 정렬 히어로, 3열 카드 반복, 지어낸 수치 …)
- **UI 변경 순서**: claude.ai 디자인 시스템(https://claude.ai/artifact/VwigATW2L2bB9SYnTGN2pF, 비공개 — 토큰·컴포넌트 견본·브랜드 북)을 불러 시안을 먼저 그림 → CEO 확정 → 코드 이관(화면 단위) → `design:baseline` 갱신 커밋. 새 값·새 컴포넌트가 필요하면 원본 `DESIGN.md`부터 고치고 sync 후 claude.ai 디자인 시스템도 맞춘다
- **위반 0 → `migrate.css`를 `index.css`로 바꿔 Tailwind 기본값 차단** + 아래 옛 `--jsm-*` 변수·`@theme inline` 제거 → 래칫 대신 `check.mjs` 직접 실행

### 옛 토큰 (`--jsm-*`, 이관 대상 — 새 코드에 쓰지 않음)
| 토큰 | 값 | 역할 |
|------|----|------|
| `--jsm-bg` | `#f8fafc` | 페이지 배경 |
| `--jsm-surface` | `#ffffff` | 카드·패널 배경 |
| `--jsm-ink` | `#0f172a` | 본문 텍스트 |
| `--jsm-line` | `#e2e8f0` | 구분선·테두리 |
| `--jsm-navy` | `#0b1f3a` | 헤더·강조 배경 |
| `--jsm-accent` | `#1d4ed8` | 단일 포인트 컬러 (버튼·링크) |
| `--jsm-success` / `-soft` | `#15803d` / `#dcfce7` | 상태 뱃지 전용 — 입금 완료·답변 완료 (2026-09-28 승인) |
| `--jsm-warn` / `-soft` | `#b45309` / `#fef3c7` | 상태 뱃지 전용 — 입금 대기·미답변 |

### 레이아웃
- 상단 네비(`TopNav`) + 푸터 포함 `PublicShell` 기업형 레이아웃
- 제목 Wanted Sans Variable(`wanted-sans`), 본문 Pretendard Variable — `app/layout.tsx`에서 import

### 금지 가이드레일
- gradient / blur / 보라(violet/purple) 계열 색상 사용 금지
- 이모지 사용 금지 (UI 내)
- 디자인 시스템 밖의 값 금지 — hex·`rgb()`·`bg-[#…]` 임의값·Tailwind 기본 팔레트(`slate-*` `blue-*`)·`rounded-2xl`·카드 그림자·`transition-all`. 필요한 값은 원본 `DESIGN.md`에 먼저 추가

## 파일 구조
```
app/
  layout.tsx                  — 루트 레이아웃 (메타데이터·폰트·GA·PublicShell)
  page.tsx                    — 메인 (웹사이트 제작 쇼룸)
  globals.css                 — 전역 스타일 (design-system/migrate.css import + 이관 전 --jsm-* 변수)
  components/                 — 공용 UI (TopNav, PublicShell, OutsourcingRequestForm 등)
    ui-kit/                   — Eyebrow·ArrowRight·SectionHeading·PageHero·BrowserFrame·KOR_* 공용 프리미티브
    showroom/                 — HeroDemoRotator·DemoGallery·PackageCards
  websites/                   — 웹사이트 제작 패키지 (메인 상품) + [slug] 상세
  demo/[slug]/                — 예시 사이트 8종 + DemoCta(하단 견적 CTA)
  care/                       — 운영 대행 (page · CareFinder 구성 찾기 · RevealRoot 등장 연출). 이미지 public/care/
  contact/page.tsx            — 문의 허브 (견적 폼 프리필 — 웹사이트 패키지 · 운영 대행 plan)
  labs/page.tsx               — Labs 허브 (사주·타로·음악)
  support/                    — 문의 게시판 (목록·글쓰기·상세 + 비밀번호 확인/삭제)
  custom/page.tsx             — 맞춤 개발 (구 outsourcing)
  software/
    page.tsx                  — 완성 소프트웨어 목록 (구 products)
    [id]/page.tsx             — 제품 상세 + 구매 신청
  track/[token]/page.tsx      — 비회원 의뢰 추적
  quote/[token]/page.tsx      — 공개 견적 수락/거절
  login/page.tsx              — 로그인 (?next= 지원)
  mypage/page.tsx             — 마이페이지 4탭
  legal/                      — privacy / terms / refund
  admin/                      — 관리자 전용 (dashboard·members·services·orders·products·contacts·quotes·marketing(광고 관리: 채널 CRUD + 에셋)·...)
  api/
    contact/route.ts          — POST: 의뢰 접수 (public_token 발급 + 고객 메일)
    orders/route.ts           — POST: 주문 생성(pending)
    quote/[token]/route.ts    — GET/POST: 견적 조회·수락(계약 동의 필수)/거절
    quote/[token]/review/route.ts — POST: 고객 검수 의견 (완료/수정 요청, 단계 전환은 관리자)
    admin/quotes/[id]/send/route.ts  — 견적 발송 (메일 + 'quoted' 상태 동기화)
    admin/quotes/[id]/project/route.ts — POST: 외주 진행 처리 (착수금·납품·수정 확인·검수 확인·잔금)
    admin/ad-channels/        — 광고 채널 CRUD (ad_channels 테이블)
    support/                  — 게시판 GET 목록(마스킹)·POST 작성 / [id] GET·DELETE / [id]/unlock 비회원 비밀번호 → 10분 열람 쿠키
    admin/support/            — 게시판 관리 GET / [id] PATCH(답변→answered+메일)·DELETE
    t/route.ts                — POST 페이지뷰 비콘(SiteTracker). 봇·관리자·DNT 제외, 항상 204
    saju/analyze/route.ts     — 사주 AI 분석 (Gemini)
    tarot/interpret/route.ts  — 타로 AI 인사이트 (로그인·일 3회 제한)
    tarot/readings/route.ts   — 타로 리딩 저장·조회 (tarot_readings)
    studio/story/route.ts     — POST: 스토리→가사 생성 (Gemini, 로그인 필요)
    studio/tracks/route.ts    — GET/POST: 음악 트랙 저장·조회 (music_tracks, 본인 것만·video 상태 포함)
    studio/callback/route.ts  — POST: Suno webhook 수신용 최소 엔드포인트
    studio/video-product/route.ts — GET: 음악 영상화(music_video) 제품 조회 (로그인, 모달 가격 표시용)
  work/saju/                  — 공개: 사주 서비스 (로그인 시 AI 해석 무료 1회/일)
  tarot/                      — 공개: 타로 3카드 (셔플·reference·AI 해석)
  music/                      — 공개: 스토리→음악 AI 스튜디오 (studio·samples, packs는 /software로 308)
  gyeol/                      — 숨김: CONTOUR PMF 설문
  naejip/                     — 내집노트 (홈·ledger·checklist·schedule·settings·floorplan(3D 배치도 — SVG 편집기·three.js 3D·IndexedDB), _components·_shared/load.ts)
  api/naejip/                 — home · ledger[/id] · checklist[/id] · events[/id] · settings · telegram/{connect,webhook} · notify/test · cron/reminders

lib/
  website-packages.ts         — 웹사이트 패키지 5종 단일 소스 (가격 변경은 여기만, 표시가 = VAT 포함)
  care-plans.ts               — 운영 대행 상품·계약 조건·구성 추천 단일 소스 (가격 변경은 여기만)
  support/                    — 문의 게시판: constants(클라이언트 안전) · core(scrypt 해시·HMAC 열람토큰·권한·마스킹·검증) · server(열람자 판정·조회) · emails
  analytics/                  — 자체 통계: core(경로 정제·봇 판별·비콘 검증) · events(recordEvent — site_events 기록, 실패해도 무시)
  admin-stats/aggregate.ts    — 관리자 대시보드 집계(KST 일별 버킷·순방문자·기간/비교구간·견적 금액) 순수 함수
  showcase-samples.ts         — 예시 사이트 8종 단일 소스 (썸네일 public/demos/*.webp — scripts/capture-demos.mjs)
  service-visibility.ts       — 숨김 서비스 접근 가드
  product-access.ts           — orders→제품 접근 확장 (music tier 하위 호환)
  request-status.ts           — 의뢰 상태 머신 단일 소스
  quote-total.ts              — 견적 수락 금액·항목 계산 단일 소스 (수락 API·진행 현황 공용)
  project-phase.ts            — 외주 계약 이후 진행 단계 상태 머신·착수금 분할·계약 조건 검증 단일 소스
  bank.ts                     — 입금 계좌 단일 소스 (주문·외주 메일·화면 공용)
  order-emails.ts             — 주문 관련 Resend 메일
  request-emails.ts           — 의뢰 관련 Resend 메일
  supabase/
    product-files.ts          — 제품·파일 조회
  saju-calculator.ts          — 사주팔자 계산 (검증 완료)
  solar-terms.ts              — 절기 계산
  ai-interpretation.ts        — 사주 AI 해석·용신 추정
  ai-usage.ts                 — AI 기능 일일 사용량 제한 (ai_usage_log 테이블)
  tarot/
    cards.ts                  — 타로 78장 카드 데이터
    shuffle.ts                — 셔플·3카드 드로우 로직
    reference.ts              — 카드 의미 레퍼런스
    prompt.ts                 — AI 해석 프롬프트
  music/
    story-prompt.ts           — 스토리→가사 AI 프롬프트 (시스템 프롬프트·JSON 파싱·검증)
  naejip/                     — 내집노트: constants · dates(KST) · ledger(소계·부족/여유) · reminders(D-7/D-1) · validate · import(표 붙여넣기) · checklist-template · schedule · host(home. 리다이렉트·기본 목적지) · server(세션·허용 목록) · notify(메일·전용 봇) · item-routes · floorplan/(3D 배치도: model · geometry 축척·끌어붙이기·3D 배치 · format 저장 형식 검사)
  auth-hosts.ts               — 로그인 뒤 돌아갈 호스트 판정 (www·home·app 만 믿음)

design-system/                — 디자인 시스템 복사본 (jsm-design-system 에서 sync, 직접 수정 금지)
scripts/
  design-check.mjs            — 디자인 이관 래칫 (파일별 위반 수 ≤ design-baseline.json)
```

---

## 외주 플로우 (의뢰 상태 머신)

```
고객 의뢰 (/api/contact)
  → public_token 발급 + 고객 접수 메일
  → admin/contacts 수신
       ↓
  pending → reviewing → quoted ──→ accepted ──→ in_progress → completed
                           ↓            ↓
                        on_hold      on_hold
                           ↓
                        cancelled (어느 단계에서도 가능)
```

| 전환 | 트리거 |
|------|--------|
| `pending → reviewing` | 관리자 확인 |
| `reviewing → quoted` | 관리자 견적 작성 + `/api/admin/quotes/[id]/send` 발송 (메일 + 상태 동기화) |
| `quoted → accepted` | 고객 `/quote/[token]` 수락 (관리자 메일 알림) |
| `quoted → on_hold` | 고객 `/quote/[token]` 거절 |
| `accepted → in_progress` | 관리자 착수 처리 |
| `in_progress → completed` | 관리자 완료 처리 |

- 견적 수락 금액·항목은 서버가 견적서로 계산 (`lib/quote-total.ts`, 클라이언트 금액 무시). 초안 400 · 만료 410 · 이미 처리 409
- **견적 수락 = 계약 체결** (계약 조건 동의 필수). 이후 진행 단계 `quotes.phase` — 상태 머신 단일 소스 `lib/project-phase.ts`

```
수락(계약 동의) → awaiting_deposit ─착수금 확인→ in_progress ─납품 등록→ delivered
   delivered ─고객 검수 의견→ review_submitted ─수정 확인(무상 1회 차감)→ in_progress → 재납품
   delivered | review_submitted ─검수 완료 확인→ awaiting_balance ─잔금 확인→ completed
```

| 규칙 (2026-10-13 CEO) | 내용 |
|------|------|
| 착수금 | 견적서마다 관리자가 비율 지정 (기본 30%, 잔금 = 나머지). 수락 시 금액 확정 |
| 무상 수정 | 견적서마다 횟수 지정 (기본 2회). 소진 시 수정 요청 불가 → 유지보수 재계약 |
| 검수 기한 | 납품일 + N일 (기본 7일). 경과 시 고객 검수 요청 무효(410) |
| 처리 주체 | **모든 단계 전환은 관리자 확인 후** (`POST /api/admin/quotes/[id]/project`). 고객은 검수 의견만 (`POST /api/quote/[token]/review`) |
| 표기 | 금액 전부 VAT 포함 |

- 착수금 확인 → 의뢰 `in_progress`, 잔금 확인 → 의뢰 `completed` 자동 동기화. 단계마다 고객 메일(`sendProjectEmail`)
- 마이그레이션 `2026-10-13-outsourcing-contract.sql`을 **배포 전에** 적용 (공개 견적 조회가 새 컬럼 select). 리뉴얼 v2와 함께 컷오버로 나가므로 **NAS에만** 적용 (컷오버 동기는 data-only라 컬럼 유지)

---

## 결제 플로우 (계좌이체 단일 소스)

```
고객 구매 신청 (/software/[id])
  → POST /api/orders  → orders 레코드 생성 (status: pending)
  → 입금 안내 메일 발송 (케이뱅크 100-116-337157 박재오)

관리자 입금 확인 (/admin/orders)
  → orders.status: pending → paid
  → 다운로드 링크 메일 발송

고객 다운로드 (/mypage → 내 제품 탭)
  → POST /api/packs/sign-link  → DSM 서명 링크 (4시간 TTL)
```

- `lib/product-access.ts`: orders 기반 접근 + music tier 하위 호환
- 재구매 방지: 이미 받을 수 있는 제품(paid, 상위 tier 포함)은 `/api/orders` 409. 환불(cancelled) 후엔 재주문 가능. music_video는 트랙 단위

### 음악 영상화 발주 (music_video, 유료 계좌이체) — Phase 3b

```
회원이 저장한 음악 트랙 (마이페이지 → AI 기록 탭 음악 카드)
  → "영상화 신청" → GET /api/studio/video-product (고정가 ₩30,000)
  → BankTransferModal (musicTrackId 전달) → POST /api/orders {productId:'music_video', musicTrackId}
     → orders 생성 (metadata.music_track_id) + music_tracks.video_status='requested'
  → 입금 안내 메일 (기존 계좌이체 흐름 재사용)

관리자 납품 (/admin/orders)
  → music_video 주문에 연결 트랙(title·audio) 표시 — 일반 "입금 확인" 버튼 없음 (입금 확인 = 납품)
  → 영상 URL 입력 + "납품 완료" → PATCH {id, status:'paid', videoUrl}  (URL 없는 paid 는 서버가 400)
     → music_tracks.video_url 세팅 + video_status='delivered'
  → (선택) "제작 중" → PATCH {id, videoStatus:'in_progress'}

고객 확인 (마이페이지 음악 카드)
  → video_status 뱃지(requested/in_progress) → delivered 시 <video> 재생 + 다운로드
```

- `music_tracks` video 컬럼: `video_status`(none|requested|in_progress|delivered) · `video_url` · `video_order_id`
- 기존 orders/계좌이체/admin/메일 인프라 재사용 — 일반 상품 발주 경로 무변경

---

## 개발 규칙
- 서비스 페이지 공통 구조: Hero → Features → Pricing → FAQ → CTA
- 문의 CTA는 `/contact`(패키지 문의는 `/contact?package=<slug>`), 구매는 `/software/[id]` 구매 버튼으로 연결
- 관리자 매출 집계 단일 소스 = `orders.status='paid'` (`payments`는 레거시 PG, 더 이상 기록되지 않음)
- 관리자 대시보드(`/admin/dashboard`)는 `GET /api/admin/stats?range=7d|30d|90d|month` 하나로 그린다. 차트는 의존성 없는 SVG(`app/admin/dashboard/charts.tsx`, 단일 시리즈 #3987e5 — dataviz 검증). 이중 축 금지(방문·다운로드는 차트 분리)
- 가격 표기: 일반과세자 · **표시가 = VAT 포함 최종 금액** (`PRICE_TAX_NOTE`, 2026-09-28). 가격 노출 시 "VAT 포함" 병기
- 자체 통계: 페이지뷰는 `SiteTracker`(PublicShell·demo 레이아웃) → `/api/t`, 전환(다운로드·주문·문의·게시글)은 각 API가 `after(() => recordEvent(...))`로 응답 뒤 기록. 통계 실패가 본 기능을 깨면 안 된다
- 문의 게시판 권한 판정은 서버(`lib/support/core.ts`)에서만. `support_posts`는 RLS on + 정책 없음 → service role 전용
- 사업장 주소·전화번호는 화면·구조화 데이터·다운로드 파일·레포 문서에 적지 않는다 (`docs/pdr/0001-hide-business-contact.md`, 2026-12-08 CEO)
- 결정 기록: 기술 결정은 `docs/adr/`, 제품·정책 결정은 `docs/pdr/` (`NNNN-슬러그.md` — 상태·날짜·결정한 사람 / 맥락·결정·결과)
- 가드레일 준수: gradient·blur·보라·이모지 금지, 디자인 시스템(`design-system/DESIGN.md`) 토큰·컴포넌트만 사용 — 래칫이 새 위반을 막는다
- 숨김 서비스 접근: `lib/service-visibility.ts` 가드 → admin_token 세션 없으면 404 반환
- 새 라우트 추가 시 공개/숨김 여부를 `service_settings`에 명시
- DB 마이그레이션은 클라우드 Supabase + NAS self-host **양쪽** 적용 필수
- 내집노트(`/api/naejip/*`, `lib/naejip/*`)를 바꾸면 DoD Stage 5와 `tests/flows/naejip.flow.test.ts`를 함께 갱신. 사용자 데이터는 **세션 클라이언트**(RLS)로 읽고 쓰고 쿼리마다 `user_id` 조건을 한 번 더 건다 — service role 은 cron·텔레그램 웹훅·`naejip_members` 쓰기만. 알림 본문에 금액을 넣지 않는다. 실데이터(박재오 장부 값)는 레포에 넣지 않는다(공개 GitHub). 환경변수: `NAEJIP_ALLOWED_EMAILS` `NAEJIP_TELEGRAM_BOT_TOKEN` `NAEJIP_TELEGRAM_BOT_USERNAME` `NAEJIP_TELEGRAM_WEBHOOK_SECRET` `NAEJIP_CRON_SECRET` (`NAEJIP_HOST` 선택). 로또 봇(`TELEGRAM_*`·`profiles.telegram_*`)과 섞지 않는다
- 판매·결제 경로(`/api/orders`, `/api/admin/orders`, `/api/admin/products`, `/api/admin/packs`, `/api/packs/*`)를 바꾸면 `docs/DEFINITION-OF-DONE.md` Stage 1 조건과 `tests/flows/sales.flow.test.ts`를 함께 갱신. 외주 경로(`/api/contact`, `/api/admin/contacts`, `/api/admin/quotes*`, `/api/quote/*`, `/api/admin/milestones*`, `/api/projects*`)는 Stage 2와 `tests/flows/outsourcing.flow.test.ts`. 새 쿼리 체인을 쓰면 `tests/support/fake-supabase.ts`에도 추가

---

## 쟁승메이드 Co. — AI 에이전트 팀 (`.claude/commands/`)

쟁승메이드는 **회사 단위 AI 팀**으로 운영됩니다.
각 에이전트는 고유 역할과 협업 프로토콜을 보유하며, 워크플로우 커맨드로 팀 단위 파이프라인을 실행합니다.

### 조직도
```
박재오 (대표/CEO)
    ├── /pm          프로젝트 매니저    — 일정·우선순위·리소스 조율
    ├── /hr          영업·CS 전문가     — 고객 문의·견적·계약·클레임
    ├── /developer   풀스택 개발자      — 개발·버그·API 설계
    ├── /designer    UI/UX 디자이너     — 화면·에셋·브랜딩
    ├── /marketing   마케팅 전문가      — 성장·홍보·카피·키워드
    ├── /evaluator   품질 보증 전문가   — 코드리뷰·UX·SEO·보안
    └── /saju        사주·명리학 전문가 — 사주 기능 설계·검증
```

### 워크플로우 파이프라인 (팀 자동 조율)
상황별로 여러 에이전트가 순서대로 실행되는 자동화 파이프라인.

| 커맨드 | 실행 파이프라인 | 사용 시점 |
|--------|----------------|-----------|
| `/intake [문의내용]` | HR → PM → Developer → HR | 신규 고객 문의 접수 시 |
| `/followup [컨택내용]` | HR → PM → Developer → HR | 지원서에 클라이언트가 컨택 시 |
| `/kickoff [프로젝트정보]` | PM → Developer → Designer → HR | 계약 확정 후 프로젝트 시작 시 |
| `/weekly [이번주현황]` | PM → Evaluator → Marketing → PM | 매주 금요일 주간 리뷰 |
| `/campaign [목적/아이디어]` | Marketing → Marketing(카피) → Designer → Marketing(실행) | 마케팅 캠페인 기획·실행 시 |

### 개별 에이전트 호출
```
/marketing 크몽 홈페이지 제작 서비스 소개글 작성해줘
/pm 이번 주 할 일 우선순위 잡아줘
/evaluator 현재 랜딩 페이지 전환율 이슈 점검해줘
/developer automation 페이지에 엑셀 다운로드 기능 추가해줘
/designer hero 섹션 리디자인해줘
/hr 고객이 홈페이지 제작 문의를 남겼어, 견적서 써줘
/saju 대운 계산 기능을 추가하고 싶어, 로직 설계해줘
```

### 에스컬레이션 체계
- 기술 판단 → `/developer`
- 가격/계약 판단 → `/hr`
- 일정/우선순위 → `/pm`
- 품질/보안 → `/evaluator`
- 최종 의사결정 → CEO(박재오) 직접 판단

---

## 사주 시스템 (`/app/work/saju`, `/lib/saju-*.ts`)

> **공개 서비스 — 로그인 시 AI 해석 무료(1회/일)**
> 전 화면(랜딩·입력·결과) `--jsm` 라이트 재스킨 완료(2026-07-03) — 디자인 가드레일 준수

### AI 연동 (`app/api/saju/analyze/route.ts`)
- **AI**: Google Gemini (`@google/generative-ai`)
- **모델 폴백 순서**: `gemini-2.5-pro` → `gemini-2.5-flash` → `gemini-2.0-flash`
- **핵심 패턴**: `systemInstruction`(프롬프트)과 `userMessage`(트리거) 분리 필수
  - 전체 프롬프트를 user 메시지로 보내면 응답 품질 저하
- **Windows 환경**: `dotenv`로 `.env.local`을 명시적 로드 (`override: true`)
- **Vercel 타임아웃**: `export const maxDuration = 60` (Pro 플랜 기준)
- **Mock 감지**: `isMockInterpretation()` 함수로 DB에 캐시된 예시 데이터 판별
  - `SajuAISection.tsx`에서 mock이면 `validSaved = null`로 처리 → API 재호출
  - 재생성 버튼으로 수동 재생성 가능

### 사주팔자 계산 원칙 (검증 완료)

#### `lib/saju-calculator.ts`
| 항목 | 올바른 값 | 주의사항 |
|------|-----------|----------|
| **일주 기준일** | 1900-01-01 = 甲戌 (stem=0, branch=10) | 丙寅(2,2)은 오답 |
| **날짜 계산** | `Date.UTC()` 사용 필수 | `new Date()`는 DST/타임존 오차로 1일 오류 발생 |
| **월 천간** | 오호둔월법(五虎遁月法) 공식 사용 | `yearStemIndex * 2 + branchIndex`는 子月/丑月 오답 |
| **입춘 기준** | `getSolarTermDate(year, 0)`으로 입춘일 획득 후 비교 | 입춘 이전 출생 → 전년도 년주 사용 |

**오호둔월법 공식** (`getMonthGanzi` 내):
```typescript
const startStem = ((yearStemIndex % 5) * 2 + 2) % 10; // 寅月 시작 천간
const stemIndex = (startStem + (branchIndex - 2 + 12) % 12) % 10;
```

#### `lib/solar-terms.ts` — `getCurrentSolarTerm()`
- 반드시 입춘(0) 기준으로 두 구간 분리 처리
  - **입춘 이후(2~12월)**: 입춘(0)~동지(21) 역순 검색
  - **입춘 이전(1월)**: 이 해의 소한(22)/대한(23) → 전년도 동지(21)~입춘(0) 역순 검색
- 기존 단순 역순(i=23→0) 방식은 12월 날짜에서 丑月 오판하는 치명적 버그
- 날짜 비교는 `Date.UTC()` 사용

#### `lib/ai-interpretation.ts` — `estimateYongShin()`
- **신약 사주 용신**: 인성/비겁 중 **점수가 높은(강하게 존재하는)** 것이 용신
  - 내림차순 정렬: `candidates.sort((a, b) => b.score - a.score)`
  - 낮은 점수를 용신으로 고르면 실질적 도움을 못 줌

### 검증 케이스 (1992-12-23 16:30 남성)
```
년주: 壬申  월주: 壬子  일주: 癸酉  시주: 庚申
```
이 결과가 나오면 계산 로직 정상. 다른 값이면 위 원칙 재확인.

---

## 운영 주의사항
- **`.env` 파일 절대 커밋 금지**
- **DB 마이그레이션**: 클라우드 Supabase + NAS self-host **양쪽** 적용 필수
- **`2026-06-12-products-extend.sql`의 pack_files 백필 UPDATE는 재실행 금지** (중복 데이터 발생)
- **NAS self-host 전환 진행 중**: 컷오버 전까지 Vercel 운영 유지
- **music/packs 고아 경로**: `/music/packs` → `/software` 308 리다이렉트 (next.config.ts 처리)
