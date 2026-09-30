# 쟁승메이드 사이트 리뉴얼 v2 — "웹사이트 제작" 메인 재정립 + 문의 게시판 + 관리자 대시보드

- **작성일**: 2026-09-28
- **상태**: CEO 승인 완료 (2026-09-28) — **Phase A~D 구현 완료** (브랜치 `feat/renewal-v2-a`), Phase E(판매 소프트웨어)는 CEO 제품 지정 대기
- **선행 문서**: 2026-06-11 site-renewal-outsourcing-products-design, 2026-06-30 jsm-light-redesign-design
- **목표**: 처음 온 방문자가 5초 안에 "여기는 웹사이트를 만들어 주고, 바로 쓰는 소프트웨어도 파는 곳"임을 알게 한다.
  예시(데모)로 상품을 보여주고, 문의 경로(게시판·메일·카카오)를 하나로 모으고, 관리자가 매출·견적·방문·다운로드를 한 화면에서 본다.

---

## 0. 확정된 결정 (CEO, 2026-09-28)

| 항목 | 결정 |
|------|------|
| 메인 상품 | **웹사이트 제작 패키지**. 완성 소프트웨어(다운로드)는 2순위 축 |
| 사주·타로·음악 | 상단 메뉴에서 빼고 **Labs** 한 메뉴로 묶는다. "직접 만들어 운영 중"이라는 실증 사례 역할도 겸한다 |
| 문의 게시판 | **비회원과 회원 모두** 작성 가능. 비회원은 이름과 비밀번호로 비밀글을 쓴다 |
| 통계 | **자체 이벤트 로그 테이블 + GA4 병행**. 대시보드는 자체 로그로 집계한다 |
| 패키지 가격 | 제안가 확정 + **익스프레스(99,000원) 패키지 추가** |
| 라우트 이전 | 승인 — `/products`→`/software`, `/outsourcing`→`/custom` (308) |
| 상태 색상 | `--jsm-success` · `--jsm-warn` 토큰 추가 승인 |
| 판매 소프트웨어 | CEO가 별도로 추려서 지정 (Phase E 대기) |

## 1. 현 상태 진단 (2026-09-28 코드 기준)

| # | 문제 | 근거 |
|---|------|------|
| P1 | 정체성이 분산돼 있다. 상단 메뉴 6개(외주·소프트웨어·제작 사례·사주·타로·음악)가 같은 비중이다 | `app/components/TopNav.tsx` |
| P2 | 히어로 문구 "생각을 동작하는 소프트웨어로"가 추상적이라 무엇을 사는지 알 수 없다 | `app/page.tsx` |
| P3 | **소프트웨어 카탈로그가 비어 있다.** `is_listed=true`인 제품이 0개다 | 시드 SQL, 커밋 ab79d2e |
| P4 | 쇼케이스 데이터 소스가 둘이다. 실제로 동작하는 데모 8종은 `/showcase`에만 있고, 홈과 외주 페이지에는 클릭이 안 되는 목업 8슬롯(`lib/showcase.ts`)이 노출된다 | `lib/showcase-samples.ts` vs `lib/showcase.ts` |
| P5 | 웹사이트 제작의 가격·패키지 정보가 공개 페이지에 없다. 방문자가 "얼마인지"를 모른 채 문의해야 한다 | `/outsourcing` |
| P6 | 게시판이나 Q&A가 없다. 문의는 여러 단계짜리 외주 폼과 카카오 플로팅 버튼뿐이다 | — |
| P7 | **대시보드 매출이 잘못 집계될 수 있다.** 매출을 `payments`(레거시 PG) 합계로 내는데, 실제 계좌이체 매출은 `orders.status='paid'`로 기록된다 | `app/api/admin/stats/route.ts` |
| P8 | 방문·다운로드 로그가 없다. sign-link를 발급해도 기록이 남지 않는다 | `app/api/packs/sign-link` |

## 2. 포지셔닝과 메시지

- **한 줄 정의**: "목적에 맞는 웹사이트를 만들어 드립니다. 바로 쓰는 소프트웨어도 있습니다."
- **히어로 헤드라인(안)**: `우리 가게·회사·서비스에 맞는 웹사이트, 보고 고르세요`
  - 서브: `랜딩부터 쇼핑몰·예약·대시보드까지. 실제 동작하는 예시를 먼저 보고, 정찰 가격으로 시작합니다.`
  - CTA 1순위: `예시 사이트 보기` (→ `/websites`), 2순위: `무료 견적 문의` (→ `/contact`)
- **신뢰 표현**: "대기업 N년차" 같은 경력 카피는 쓰지 않는다(feedback 메모리). 대신 운영 실증을 쓴다: "실서비스 15+ 직접 운영", "데모 8종 실제 동작", "평균 응답 시간".
- **카피 원칙**: 기술 용어 대신 결과를 말한다("Next.js" 대신 "모바일에서도 빠른").

## 3. 정보 구조(IA)

```
/                        홈 — 히어로 · 패키지 요약 · 라이브 데모 · 소프트웨어 · 진행 방식 · 실증 · 후기/FAQ · CTA
/websites                [신규·메인] 웹사이트 제작 — 패키지 비교표 + 업종별 예시 갤러리
/websites/[slug]         [신규] 패키지 상세 — 무엇을 받는지, 포함 페이지, 기간, 가격, 데모 미리보기, FAQ, 문의 CTA
/software                [/products 이전] 완성 소프트웨어 카탈로그 (무료·유료)
/software/[id]           [/products/[id] 이전] 제품 상세 — 스크린샷, 기능, 요구 환경, 원클릭 다운로드/구매
/custom                  [/outsourcing 이전] 맞춤 개발 — 자동화·봇·API 등 패키지 밖 의뢰
/labs                    [신규] Labs 허브 — 사주·타로·음악 카드 (기존 경로 그대로 링크)
/support                 [신규] 문의 게시판 — 목록(비밀글 잠금 표시)
/support/new             [신규] 글쓰기
/support/[id]            [신규] 글 보기 (비밀글이면 비밀번호나 본인 로그인 필요) + 관리자 답변
/contact                 [신규] 문의 허브 — 게시판 · 이메일 폼 · 카카오 오픈채팅 3채널 + 외주 의뢰 폼
/demo/[slug]             [/work/website/samples/[slug] 이전] 라이브 데모 (noindex 유지)
기존 유지: /track, /quote, /mypage, /login, /legal/*, /work/saju, /tarot, /music
```

- **리다이렉트(308)**: `/products*` → `/software*`, `/outsourcing` → `/custom`(해시 `#contact`는 `/contact`로 안내), `/showcase` → `/websites#examples`, `/work/website/samples/*` → `/demo/*`.
  - 결제 API(`/api/orders`)의 `productId` 체계는 바꾸지 않는다. 경로만 옮긴다.
- **상단 메뉴(TopNav)**: `웹사이트 제작` · `소프트웨어` · `맞춤 개발` · `Labs` · `문의 게시판` + 우측 CTA `무료 견적`
- **푸터**: 서비스(웹사이트·소프트웨어·맞춤 개발·Labs) / 고객지원(문의 게시판·이메일·카카오·진행 조회 `/track`) / Legal / 사업자 정보

## 4. 페이지 설계

### 4-1. 홈 `/`
1. **Hero** — 좌측에 헤드라인·서브·CTA 2개, 우측에 **"라이브 브라우저 프레임"**.
   - 브라우저 크롬 안에서 실제 데모 8종의 스크린샷을 4초 간격으로 교체하고, 주소창에 `bakery.example` 같은 가상 도메인을 표시한다. 클릭하면 해당 `/demo/[slug]`가 열린다.
   - 이 프레임이 이 페이지의 기억 포인트다. "여기서 만든 사이트가 이렇게 생겼다"를 첫 화면에서 보여준다.
   - 가드레일: gradient·blur 대신 선·그림자·navy 면 대비로 깊이를 낸다.
2. **패키지 요약 스트립** — 5개 카드(익스프레스를 '가장 빠른 시작'으로 첫 카드에)(아래 4-2 패키지), 각 카드에 "₩ 부터", 기간, `예시 보기`.
3. **업종별 예시 갤러리** — 데모 8종 썸네일 그리드, 탭 필터(가게·기업·쇼핑·서비스). 통합 SSOT는 5장 참고.
4. **바로 쓰는 소프트웨어** — `/software`에서 노출 중인 제품 3개(무료 뱃지 포함). 0개면 섹션을 숨긴다(빈 "준비 중" 카드는 쓰지 않는다).
5. **진행 방식 4단계** — 문의 → 견적(24시간 내) → 제작·중간 확인 → 오픈·유지보수. `/track`으로 진행 상황을 볼 수 있다고 명시한다.
6. **운영 실증** — Labs 3종 + 주식·청약 운영 사례를 숫자로 보여준다.
7. **FAQ 6개**(가격·기간·수정 횟수·도메인/호스팅·유지보수·환불) + navy 최종 CTA 밴드(`무료 견적` / `카카오 1:1`).

### 4-2. 웹사이트 제작 `/websites` (메인 상품)
- **패키지 비교표**(2026-09-28 CEO 확정):

| slug | 패키지 | 가격(확정) | 기간 | 포함 | 대표 데모 |
|------|--------|--------|------|------|-----------|
| `express` | 익스프레스 | 99,000원 | 3영업일 | 정적 데모 4종(bakery·corporate·interior·portfolio) 중 1종 선택 → 로고·문구·사진 교체, 1페이지, 문의 링크(카카오/전화), 수정 1회. 맞춤 디자인·기능 추가 없음 | bakery, corporate, interior, portfolio |
| `landing` | 원페이지 랜딩 | 55만 원~ | 1주 | 1페이지·문의폼·SEO 기본 | game, reading |
| `brand` | 브랜드·기업 사이트 | 110만 원~ | 2~3주 | 5페이지 내외·관리자 게시판 | corporate, bakery, interior, portfolio |
| `commerce` | 쇼핑몰·예약 | 220만 원~ | 3~5주 | 상품/예약·결제 연동·주문 관리 | shopping |
| `webapp` | 대시보드·웹앱 | 330만 원~ (협의) | 4주~ | 로그인·DB·관리자·차트 | dashboard |

- 공통 옵션: 도메인 연결, 유지보수 월 구독(추후), 추가 페이지 단가.
- 하단: 업종별 예시 갤러리(`#examples`), "패키지에 없나요? → 맞춤 개발" 링크.

### 4-3. 패키지 상세 `/websites/[slug]`
Hero(패키지명·가격·기간) → **데모 미리보기**(iframe 대신 스크린샷 + `라이브로 보기`) → 포함 항목 체크리스트 → 진행 일정 타임라인 → 추가 옵션 가격 → FAQ → CTA `이 패키지로 견적 받기` (`/contact?package=brand`로 폼 프리필).

### 4-4. 소프트웨어 `/software`, `/software/[id]`
- **원클릭 다운로드**를 위해 제품을 두 종류로 나눈다.
  - `free` — 로그인 후 버튼 한 번으로 DSM 서명 링크를 받아 즉시 다운로드. 리드 수집 역할도 한다.
  - `paid` — 기존 계좌이체 → 입금 확인 → **상세 페이지에서도** 구매자면 `다운로드` 버튼이 활성화된다(마이페이지까지 가지 않아도 됨).
- 상세 구성: 스크린샷 갤러리 → "이런 분께" → 기능 → 요구 환경(OS·필요 계정) → 설치 3단계 → 버전·변경 이력 → 가격/다운로드 → FAQ.
- **선결 과제**: 실제로 노출할 제품 최소 2~3개(무료 1 포함)를 CEO가 선정해야 한다. 이게 없으면 이 축은 빈 페이지다(P3).

### 4-5. Labs `/labs`
카드 3개(사주·타로·음악): 1줄 설명, "무료 체험", 기존 경로로 링크. 하단 문구: "이 서비스들도 쟁승메이드가 직접 만들어 운영합니다 → 웹사이트 제작 보기".

### 4-6. 문의 허브 `/contact`
3채널을 한 화면에 나란히 둔다: **① 문의 게시판**(공개 Q&A·비밀글) **② 견적 요청 폼**(기존 `OutsourcingRequestForm` 재사용, `?package=` 프리필, Resend 메일 흐름 유지) **③ 카카오 1:1**(`lib/contact.ts` SSOT). 각 채널에 "이럴 때 좋아요"와 예상 응답 시간을 적는다.

## 5. 쇼케이스 단일 소스 통합 (P4)
- `lib/showcase-samples.ts`를 SSOT로 삼아 필드를 확장한다: `packageSlug`, `industry`, `thumbnail`(정적 스크린샷 `/public/demos/{slug}.webp`), `fakeDomain`.
- `lib/showcase.ts`의 목업 슬롯과 `mock/screens.tsx`는 홈 히어로 교체 후 제거한다(미사용 컴포넌트 `ContactModal`·`PurchaseAgreementModal`·`LiquidGlass`·`components/ui/*`도 같이 정리).
- 썸네일은 Playwright 스크립트로 데모를 캡처해 생성한다(`scripts/capture-demos.ts`, 수동 실행).

## 6. 문의 게시판 설계

### 6-1. 테이블 `support_posts`
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id | uuid PK | |
| category | text | `website` · `software` · `custom` · `etc` |
| title | text | 비밀글이면 목록에서 "비밀글입니다"로 마스킹한다 |
| body | text | |
| is_secret | bool default true | 기본은 비밀글 |
| user_id | uuid null | 회원 작성 시 |
| guest_name | text null | 비회원 작성 시 |
| guest_email | text null | 답변 알림용(선택, 공개하지 않음) |
| guest_password_hash | text null | scrypt 해시(Node `crypto.scrypt` + salt) |
| status | text | `open` · `answered` · `closed` |
| answer | text null | 관리자 답변(단일 답변 모델) |
| answered_at | timestamptz null | |
| ip_hash | text | 스팸 대응용(원문 IP는 저장하지 않음) |
| created_at / updated_at | timestamptz | |

- **RLS 켜고 정책은 두지 않는다.** 모든 접근은 API 라우트에서 service role로 처리하고, 권한 판정은 서버가 한다(pack_files와 같은 패턴).

### 6-2. API
- `GET /api/support` — 목록. 비밀글은 title과 body를 마스킹하고 작성자명도 가린다(`김**`).
- `POST /api/support` — 작성. honeypot 필드 + IP당 분당 3회 제한(`/api/contact`와 같은 방식). 저장 후 관리자에게 Resend 알림 메일을 보낸다.
- `POST /api/support/[id]/unlock` — 비회원이 비밀번호를 검증하면 10분짜리 HMAC 토큰 쿠키(`support_view_{id}`)를 발급한다.
- `GET /api/support/[id]` — 공개글이거나, 본인(`user_id`)이거나, unlock 쿠키가 있거나, admin_token이 있으면 본문을 반환한다.
- `PATCH /api/admin/support/[id]` — 답변 등록·상태 변경. `guest_email`이나 회원 이메일이 있으면 "답변이 등록됐습니다" 메일을 보낸다(본문은 넣지 않고 링크만).
- 수정·삭제: v1에서는 작성자 삭제만 지원한다(비밀번호나 본인 확인 필요).

### 6-3. 화면
목록(카테고리 탭, 잠금 아이콘, `답변완료` 뱃지, 페이지네이션 20개) → 글쓰기(비로그인이면 이름·비밀번호·선택 이메일 입력, 비밀글 체크 기본 ON, 개인정보 수집 동의) → 상세(비밀번호 입력 게이트 → 본문 + 답변 카드).
마이페이지에 "내 문의" 섹션을 추가한다(회원 글만).

## 7. 통계 수집 설계

### 7-1. 테이블 `site_events`
| 컬럼 | 설명 |
|------|------|
| id bigserial | |
| type | `page_view` · `download` · `cta_click` · `contact_submit` · `support_post` · `order_create` |
| path | 경로 (쿼리스트링 제거) |
| ref_id | 제품 id·패키지 slug 등 |
| visitor_id | 1st-party 쿠키 `jsm_vid`(랜덤 UUID, 1년). 개인 식별 정보는 저장하지 않는다 |
| user_id | 로그인 사용자면 기록 |
| referrer_host / utm_source / utm_campaign | 유입 경로 |
| device | `mobile` · `desktop` (UA에서 파생, UA 원문은 저장하지 않음) |
| created_at | |

- 인덱스: `(type, created_at)`, `(path, created_at)`.
- **수집 방식**:
  - page_view: 클라이언트 `<SiteTracker/>`(PublicShell 안)가 경로가 바뀔 때마다 `navigator.sendBeacon('/api/t')`로 보낸다. `/admin`·`/demo`는 제외하고, 봇 UA는 서버에서 거른다.
  - download: `/api/packs/sign-link`에서 서명 링크를 발급하는 순간 서버가 직접 기록한다(신뢰할 수 있는 소스).
  - contact_submit·support_post·order_create: 각 API에서 서버가 기록한다.
- **보존**: 원시 이벤트는 180일 보관하고, 일별 집계 `site_daily_stats`(date, type, path, count, uniq)는 영구 보관한다. 집계는 pg_cron 또는 대시보드 조회 시 lazy upsert(NAS self-host 양쪽 호환을 위해 lazy upsert 우선).
- 개인정보처리방침에 "방문 통계용 쿠키" 문구를 추가한다.

## 8. 관리자 대시보드 강화 `/admin/dashboard`

### 8-1. 레이아웃 (한 화면)
```
[기간 선택: 7일 / 30일 / 90일 / 이번 달]
┌ KPI 타일 6개 ─────────────────────────────────────────────┐
│ 매출(입금확인) │ 입금 대기 │ 진행 중 견적 │ 방문자(UV) │ 다운로드 │ 미답변 문의 │
│  + 전기간 대비 증감                                           │
└───────────────────────────────────────────────────────────┘
┌ 매출 추이 (일/월 막대, orders.paid 기준) ┐ ┌ 견적 파이프라인 퍼널 ─────────┐
│                                          │ │ pending→reviewing→quoted→    │
│                                          │ │ accepted→in_progress→done    │
└──────────────────────────────────────────┘ │ 단계별 건수 + 견적 총액        │
┌ 방문·다운로드 추이 (라인 2개) ────────────┐ └──────────────────────────────┘
└──────────────────────────────────────────┘ ┌ 전환 퍼널 ────────────────────┐
┌ 인기 페이지 Top 10 │ 유입 경로 Top 5 ┐     │ 방문→패키지 상세→문의→견적→수주 │
└──────────────────────────────────────┘     └──────────────────────────────┘
┌ 할 일 인박스: 미답변 게시글 · 신규 의뢰 · 입금 대기 주문 · 수락된 견적 (각 바로가기) ┐
└──────────────────────────────────────────────────────────────────────┘
```

### 8-2. 데이터 소스
- **매출은 `orders.status='paid'`의 `amount` 합계로 바꾼다(P7 수정).** `payments`는 레거시로 합산만 하고, 중복 여부를 확인한 뒤 제거를 결정한다.
- 견적: `contact_requests.status` 단계별 건수 + `quotes`(발송·수락 금액).
- 방문·다운로드: `site_events` / `site_daily_stats`.
- API: `GET /api/admin/stats?range=30d` 하나로 통합한다(병렬 쿼리). 기존 `/admin/analytics`(GA4)는 "GA 상세" 탭으로 유지한다.
- 차트는 기존 스택에 맞춘다(구현 전에 dataviz 스킬 로드, `--jsm` 토큰 팔레트).

### 8-3. 사이드바 재편
`대시보드` · `문의함`(게시판 + 의뢰 통합 탭) · `견적` · `주문·매출` · `제품·파일` · `회원` · `통계(GA)` · `서비스 설정` · `마케팅` · `숨김/기타`

## 9. 디자인 방향
- 가드레일 유지: `--jsm-*` 토큰만 쓰고, gradient·blur·보라 계열·UI 이모지는 금지, Pretendard.
- 톤: **"정돈된 쇼룸"**. 흰 면 위에 실제 결과물(데모 스크린샷)이 주인공이 되고, navy 면으로 섹션 리듬을 만든다. 장식은 1px 선, 브라우저 프레임, 모노톤 숫자 표기로 한다.
- 추가 토큰(가드레일상 추가가 필요하면 CEO 승인): `--jsm-success`(입금 완료·답변 완료 뱃지), `--jsm-warn`(대기 뱃지). 관리자 뱃지 가독성에 필요하다.
- 반복되는 `Eyebrow` / `ArrowRight` / `KOR_TIGHT`를 `app/components/ui-kit/`로 추출해 공용화한다.
- 모션: 섹션 진입 시 `ScrollReveal`(기존)과 히어로 프레임 크로스페이드만 쓰고, `prefers-reduced-motion`을 존중한다.

## 10. DB 마이그레이션 (클라우드 + NAS self-host 양쪽 적용)
1. `2026-09-xx-support-board.sql` — `support_posts`
2. `2026-09-xx-site-events.sql` — `site_events`, `site_daily_stats`, 인덱스
3. `2026-09-xx-products-free.sql` — `products.price_type text default 'paid'`(`free`|`paid`), `products.screenshots jsonb`, `products.requirements text`, `products.version text`
4. 백필 없음. 모두 `IF NOT EXISTS`로 멱등하게 작성한다.

## 11. 단계(Phase)별 실행 계획

| Phase | 범위 | 예상 | 임팩트 |
|-------|------|------|--------|
| **A. 메시지·IA** | TopNav·푸터 재편, 홈 재구성(히어로 라이브 프레임), `/websites` + `[slug]` 4개, `/labs`, 라우트 이전·308, 쇼케이스 SSOT 통합, 데모 썸네일 캡처 | 4~5일 | 최상 — 정체성 문제(P1·P2·P4·P5) 해결 |
| **B. 문의 채널** | `support_posts` + API + 게시판 3화면, `/contact` 허브, 관리자 답변 화면, 메일 알림, 마이페이지 "내 문의" | 3일 | 상 — 문의 전환 장벽 완화 |
| **C. 통계 수집** | `site_events`, `/api/t` + `SiteTracker`, sign-link·contact·order 서버 로깅, 개인정보방침 문구 | 1.5일 | 중 — D의 전제조건 |
| **D. 관리자 대시보드** | 통합 stats API, KPI 6개·차트 4개·퍼널·인박스, 매출 소스 수정(P7), 사이드바 재편 | 3일 | 상 — 운영 가시성 |
| **E. 소프트웨어 축** | `price_type` free/paid, 상세 페이지 개편, 상세 페이지 원클릭 다운로드, **제품 2~3개 실제 등록(CEO 콘텐츠)** | 2일 + 콘텐츠 | 중 — 제품이 있어야 의미가 있다 |

- 권장 순서는 **A → B → C → D → E**. C는 A가 끝나기 전에 먼저 배포해도 된다(데이터가 일찍 쌓일수록 D가 유용해진다). **P7(매출 집계 버그)은 D를 기다리지 말고 A와 함께 핫픽스한다.**
- 각 Phase는 별도 plan 문서(`docs/superpowers/plans/`)와 별도 브랜치로 진행한다.

## 12. 리스크와 주의사항
- **브랜치**: 현재 `feat/nas-supabase-slim`(NAS 컷오버 대기)이다. 리뉴얼은 `main`에서 새 브랜치(`feat/renewal-v2-*`)로 분기해 섞이지 않게 한다.
- **이중 DB**: 마이그레이션 3종은 클라우드와 NAS self-host 모두에 적용해야 한다. 컷오버 시점과 겹치면 적용 순서를 CEO와 맞춘다.
- **SEO**: 라우트 이전은 반드시 308로 처리하고, sitemap·canonical을 갱신하고, 데모는 계속 noindex로 둔다.
- **스팸**: 비회원 게시판이 스팸 표적이 될 수 있다. honeypot과 rate limit으로 시작하고, 필요하면 Cloudflare Turnstile을 추가한다(무료).
- **개인정보**: 비회원 이메일은 선택 입력으로 하고 비밀번호는 해시로만 저장한다. 방침에 게시판 수집 항목과 통계 쿠키를 반영한다.
- **콘텐츠 의존**: 패키지 가격 확정, 판매할 소프트웨어 선정·스크린샷, FAQ 문구는 CEO가 입력해야 한다. 코드만으로는 P3을 해결할 수 없다.

## 13. CEO 확인 필요 항목
1. ~~패키지 가격~~ — 확정(익스프레스 99,000원 추가)
2. `/software`에 올릴 제품 — CEO 별도 지정 대기
3. ~~라우트 이전~~ — 승인
4. ~~상태 색상 토큰~~ — 승인

## 14. Phase A 구현 메모 (2026-09-28)
- `/contact` 는 Phase A에서 최소 버전(견적 폼 + 카카오 + 이메일)으로 먼저 신설 — 패키지 CTA 목적지가 필요해서. 게시판 채널은 Phase B에서 추가.
- `/custom` 은 의뢰 폼(`#contact`)을 유지한다(구 `/outsourcing#contact` 링크 호환).
- 예시 사이트는 `/demo/*` 로 이동하고 셸 없이 렌더(자체 네비 보유). 상단 배너는 레이아웃이 배너 높이에 의존하는 데모가 있어 삭제 대신 navy 로 재색 + `/websites` 링크로 교체.
- 익스프레스 대상 디자인은 정적 데모 4종으로 한정(쇼핑몰·대시보드는 기능 없이는 의미가 없어 제외).
- 썸네일: `node scripts/capture-demos.mjs <baseUrl>` (프로덕션 서버에서 실행 — dev 표시 버튼이 찍힘).
- P7 수정: `/api/admin/stats` · `/api/admin/members` 매출을 `orders.status='paid'` 기준으로 전환.
- CEO 확정(2026-09-28): 일반과세자, 표시가 = VAT 포함("VAT 포함" 병기), 익스프레스 착수 시 전액·그 외 착수금+잔금 문구 승인. 모바일 확인은 CEO 대기.

## 15. Phase B 구현 메모 (2026-09-28)
- 마이그레이션 `supabase/migrations/2026-09-28-support-board.sql` — **클라우드 + NAS 양쪽 수동 적용 필요**(미적용 시 목록은 "불러오지 못했습니다" 안내로 폴백, 작성은 500).
- `user_id` FK 는 `auth.users` ON DELETE CASCADE — 회원 탈퇴 시 글도 파기(개인정보방침 "탈퇴 후 즉시 파기"와 일치). SET NULL 은 author_chk 위반으로 탈퇴를 막으므로 사용하지 않는다.
- 비회원 열람: `/api/support/[id]/unlock` 비밀번호 검증 → HMAC 쿠키 `sv_<id>` 10분. 회원 글은 비밀번호로 열 수 없음(로그인만).
- 스팸: honeypot(`website`) + IP당 분당 3회 작성 제한 + 비밀번호 시도 IP·글당 10분 10회. 필요 시 Turnstile 추가.
- 스펙과 차이: 마이페이지 "내 문의" 섹션 대신 퀵링크 → `/support?mine=1`(회원 필터)로 대체.

## 16. Phase C 구현 메모 (2026-09-30)
- 마이그레이션 `2026-09-30-site-events.sql` — **NAS 컷오버 때 NAS 에만 적용**(A안 결정: 곧 버릴 클라우드엔 미적용). 미적용 환경에선 기록만 조용히 생략(첫 실패 1회 경고 로그).
- 스펙 대비 변경: `site_daily_stats` 일별 집계 테이블은 **보류** — 트래픽 규모상 원시 이벤트 직접 집계로 충분. Phase D 통계 API 가 180일 초과분 정리를 겸한다.
- 방문자 ID 는 서버 Set-Cookie 대신 **클라이언트가 만드는 1st-party 쿠키**(sendBeacon 응답 쿠키는 브라우저마다 불안정). 서버 이벤트는 같은 쿠키를 읽어 퍼널을 잇는다.
- 제외: 봇 UA(HeadlessChrome 포함)·관리자 세션·DNT/GPC·/admin·/api. 토큰형 경로(/track·/quote·/portfolio·/support/[id])는 패턴으로 뭉쳐 개인 링크를 남기지 않는다.
- 예시 사이트(/demo/*)도 수집(셸 밖이라 레이아웃에 별도 마운트) — "예시 조회 → 문의" 퍼널용.
- 전환 이벤트: download(sign-link 발급 시점, ref=product_id) · order_create(ref=product_id) · contact_submit(ref=서비스 라벨, 패키지명 포함) · support_post(ref=분류).

## 17. Phase D 구현 메모 (2026-09-30)
- `/api/admin/stats?range=` 통합: KPI 6(매출·입금 대기·진행 중 의뢰·순방문자·다운로드·미답변) + 이번 달 목표, 일별 매출/순방문자/다운로드, 의뢰 파이프라인, 전환 퍼널(방문→패키지·예시 조회→문의→수주), 인기 페이지·유입·다운로드 제품, 할 일(미답변 글·신규 의뢰·입금 대기·수락 견적).
- 비교 구간 = 선택 기간 바로 앞 같은 일수("직전 N일 대비"). 날짜 버킷 KST.
- site_events·support_posts 미적용 DB 에서는 해당 카드만 "수집 전" — 매출·파이프라인·할 일은 즉시 동작(클라우드 실데이터로 확인).
- 180일 초과 site_events 정리는 이 API 가 응답 뒤(after) 수행.
- 차트: 라이브러리 없이 SVG. 단일 시리즈 #3987e5(다크 표면 #0f172a 검증 통과), 막대 ≤24px·끝 4px 라운드, 선 2px, 격자 1px 실선, 호버 툴팁·"표로 보기", 전부 0이면 "기간 내 데이터 없음".
- 운영 데이터 관찰: 입금 대기 11건 중 다수가 로또 플랜 시절(175~204일 전) 주문 → 정리 필요(CEO 판단).
