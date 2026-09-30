# 쟁승메이드 (JaengseungMade)

> 보고 고르는 웹사이트 제작 · 바로 쓰는 완성 소프트웨어 · 맞춤 개발
> 실서비스 15+를 직접 만들고 운영하는 1인 개발 스튜디오

https://jaengseung-made.com

---

## 1. 서비스 구성

| 메뉴 | 경로 | 내용 |
|------|------|------|
| **웹사이트 제작** (메인) | `/websites`, `/websites/[slug]` | 패키지 5종 — 익스프레스 99,000원 · 원페이지 랜딩 55만 원~ · 브랜드·기업 110만 원~ · 쇼핑몰·예약 220만 원~ · 대시보드·웹앱 330만 원~ (모두 VAT 포함) |
| 예시 사이트 | `/demo/[slug]` | 실제로 동작하는 데모 8종 (베이커리·기업·쇼핑몰·인테리어·대시보드·포트폴리오·게임·독서) |
| 소프트웨어 | `/software` | 완성 소프트웨어 — 계좌이체 구매 후 다운로드 |
| 맞춤 개발 | `/custom` | 자동화·봇·API 등 패키지 밖의 개발 의뢰 |
| Labs | `/labs` | 직접 운영하는 AI 서비스 — 사주 · 타로 · 음악 |
| 문의 | `/contact`, `/support` | 견적 폼 · 비밀글 문의 게시판 · 카카오톡 1:1 · 이메일 |
| 고객 포털 | `/track/[token]`, `/quote/[token]`, `/mypage` | 의뢰 진행 조회 · 견적 수락 · 구매 제품 다운로드 |
| 관리자 | `/admin` | 대시보드 · 주문 · 견적 · 문의 · 게시판 답변 · 제품 관리 |

---

## 2. 인프라 구성

### 한눈에 보기 (전환 완료 후 목표 구성)

모든 구성요소가 **집에 있는 NAS 한 대**에서 돌아갑니다. 외부 클라우드 의존은 메일(Resend)·AI(Gemini)·통계(GA)뿐입니다.

```mermaid
flowchart LR
    U[방문자 브라우저] -->|HTTPS| RP[NAS 역방향 프록시<br/>+ Let's Encrypt]

    subgraph NAS[NAS · Docker]
        RP -->|jaengseung-made.com| WEB[jsm-web<br/>Next.js 사이트]
        RP -->|supa.jaengseung-made.com| KONG[kong<br/>API 관문]
        WEB -->|supabase-js| KONG
        KONG -->|/auth/v1| AUTH[auth<br/>로그인·구글]
        KONG -->|/rest/v1| REST[rest<br/>DB 조회 API]
        AUTH --> DB[(db<br/>PostgreSQL 17)]
        REST --> DB
        WEB -->|서명 링크| PACKS[packs-lab<br/>파일 다운로드]
        BK[backup.sh<br/>매일 04:10] -.덤프.-> DB
        HC[healthcheck.sh<br/>5분 간격] -.감시.-> KONG
    end

    WEB -->|메일| RESEND[Resend]
    WEB -->|AI 해석| GEMINI[Gemini]
    HC -.장애 알림.-> TG[텔레그램]
```

### 구성요소

Supabase 전체 스택(11개 컨테이너) 중 **이 사이트가 실제로 쓰는 4개만** 남겼습니다. 코드는 `supabase-js`를 그대로 쓰고, 접속 주소와 키만 NAS를 가리킵니다.

| 컨테이너 | 역할 | 없으면? | 메모리 (실측) |
|----------|------|---------|---------------|
| `jsm-web` | Next.js 사이트 (standalone) | 사이트 전체 | 약 90MB |
| `supabase-db` | PostgreSQL 17 — 회원·주문·견적·게시판 등 전 데이터 | 전부 | 약 40MB (유휴) |
| `supabase-auth` | 로그인 — 이메일·구글 OAuth, 세션 토큰 발급 | 로그인·마이페이지 | 약 15MB |
| `supabase-rest` | DB 조회 API (PostgREST) — 코드의 `.from('...')` 호출을 받음 | 모든 데이터 조회 | 약 20MB |
| `supabase-kong` | API 관문 — `/auth`·`/rest` 요청을 나누고 API 키 확인 | 위 둘에 도달 불가 | 약 190MB |

- **Supabase 합계 약 265MB · CPU 약 0.6%**. NAS 메모리 17.8GB 중 여유 13GB 이상 (2026-09-28 측정)
- **걷어낸 기능**: 관리 웹 화면(Studio) · 실시간 구독 · 파일 저장소 · 이미지 변환 · 서버리스 함수 · 로그 수집 · 커넥션 풀러 · 메타 API — 이 사이트가 쓰지 않음 (슬림화로 메모리 약 877MB 회수)
- **NAS 병목은 CPU가 아니라 디스크 IO**. 그래서 백업은 새벽에, 빌드는 NAS가 아닌 로컬 PC에서 한다

### 데이터가 흐르는 길

| 상황 | 경로 |
|------|------|
| 페이지 조회 | 브라우저 → 역방향 프록시 → `jsm-web` (서버 컴포넌트) → kong → rest → db |
| 로그인 | 브라우저 → `supa.jaengseung-made.com` → kong → auth → db (세션은 쿠키) |
| 관리자 기능·게시판 | `jsm-web` API 라우트 → service role 키로 rest 직접 호출 (권한 판정은 서버 코드) |
| 구매 파일 다운로드 | `jsm-web` → packs-lab → NAS 파일에 4시간짜리 서명 링크 발급 |
| 메일 | `jsm-web` → Resend (문의 접수·견적·주문·게시판 답변 알림) |

### 배포

```
로컬 PC ── docker build ──> 이미지 (latest + 날짜 태그)
   │                              │
   └── push ──> 개인 Gitea 레지스트리 ──pull──> NAS jsm-web 재기동
```

- NAS(Celeron 2코어)에서는 빌드하지 않는다. 날짜 태그로 이전 버전 롤백이 가능하다.
- 코드 저장소: 개인 Gitea(주) · GitHub(공개 미러 — 인프라 상세 문서는 올리지 않음)

### 백업과 감시

| 항목 | 방식 | 상태 |
|------|------|------|
| DB 백업 | `backup.sh` — 매일 04:10 `pg_dump` + 무결성 검증, 최근 14개 보관 | **가동 중** (2026-09-28 확인, 덤프 약 360KB) |
| 헬스체크 | `healthcheck.sh` — auth·rest·앱·백업 신선도 확인 → 텔레그램(기존 봇 재사용) | 알림 연결 완료(2026-09-30), **5분 주기 자동 실행 필요** |
| NAS 밖 백업 | Hyper Backup → Google Drive — NAS 주요 폴더, 버전 보관(스마트 재활용) | **가동 중**, 단 DB 덤프 폴더 미포함 · 암호화 미사용 → 보완 예정 |
| 외부 가동 감시 | UptimeRobot 무료 — 사이트가 멈추면 알림 | **추가 예정** |

---

## 3. 전환 현황 (A안: NAS 자체 호스팅)

**지금 운영 중인 것은 Vercel + 클라우드 Supabase**이고, 위 NAS 구성은 구축을 마치고 전환만 남은 대기 상태입니다.
클라우드 무료 요금제의 제약(비활성 시 일시 정지·용량 한도)을 벗어나고, 기존 NAS 서비스들과 한곳에서 운영하기 위해 전환합니다.

| 단계 | 내용 | 상태 |
|------|------|------|
| 1 | NAS에 Supabase 구축 · 키 교체 · 도메인·인증서 · 구글 로그인 | 완료 (2026-06) |
| 2 | 스택 슬림화 (11 → 4 컨테이너) · 백업/복원/헬스체크 스크립트 · 운영 런북 | 완료 (2026-08) |
| 3 | 사이트 이미지 재빌드·배포 (`jsm-web`) | 완료 (2026-08) |
| 4 | **NAS 보안 조치** — 외부 포트 점검 완료(DB·Redis 등 차단 확인) · 남은 것: SSH 키 전용 · DSM 2단계 인증·국가 제한 · UPnP 차단 | **진행 중** |
| 5 | 백업·감시 자동화 — 텔레그램 알림 · 헬스체크 스케줄 · NAS 밖 백업(Google Drive) · 외부 가동 감시 | 진행 중 (일일 백업은 가동 중) |
| 6 | 컷오버 — 클라우드 → NAS 데이터 최종 동기 · DNS 전환 · 전 기능 검증 | 준비 완료(동기 스크립트·당일 절차서·NAS 신규 테이블) — 이미지 빌드·리허설 후 일정 확정 |
| 7 | 정리 — 2주 관찰 후 Vercel·클라우드 Supabase 정리, 마이그레이션은 NAS 한 곳에만 적용 | 대기 |

> **전환 전까지 DB 마이그레이션 규칙**: 새 마이그레이션은 컷오버 때 NAS에 적용한다. 클라우드에는 운영에 당장 필요한 것만 적용한다.
> (예: `2026-09-28-support-board.sql` 문의 게시판 — NAS 전환과 함께 적용 예정)

**감수하는 위험**: NAS 한 대가 단일 장애점이다(정전·인터넷·디스크). 트래픽이 작은 부업 규모에서는 비용 대비 합리적이라 판단했고, 외부 백업·외부 가동 감시로 복구 시간을 줄인다.

---

## 4. 기술 스택

- **Framework**: Next.js 16 (App Router, TypeScript) · Tailwind CSS v4 · Pretendard
- **Auth / DB**: Supabase — GoTrue · PostgREST · PostgreSQL 17 (NAS self-host)
- **결제**: 계좌이체 (주문 → 입금 확인 → 다운로드 활성화)
- **메일**: Resend · **AI**: Google Gemini · **통계**: Google Analytics
- **테스트**: vitest (`lib/` 단위 테스트)

---

## 5. 로컬 개발

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # vitest
npm run build    # standalone 빌드 (.next/standalone)
```

- 환경변수는 `.env.local` (`.env.local.example` 참고). `.env*`는 절대 커밋하지 않는다.
- 예시 사이트 썸네일 재생성: `next build && next start` 후 `node scripts/capture-demos.mjs http://localhost:3000`

---

## 6. 프로젝트 구조

```
app/
  page.tsx               홈 — 웹사이트 제작 쇼룸
  websites/              웹사이트 제작 패키지 (메인 상품) + 상세
  demo/[slug]/           예시 사이트 8종
  software/              완성 소프트웨어 목록·상세·구매
  custom/                맞춤 개발
  labs/                  Labs 허브 (사주 work/saju · 타로 tarot · 음악 music)
  contact/  support/     문의 허브 · 문의 게시판
  track/ quote/ mypage/  고객 포털
  admin/                 관리자
  api/                   API 라우트 (서버에서 service role로 DB 접근)
lib/
  website-packages.ts    패키지 5종 가격·구성 단일 소스
  showcase-samples.ts    예시 사이트 8종 단일 소스
  support/               문의 게시판 (해시·열람 토큰·권한·메일)
supabase/
  schema.sql             기본 스키마
  migrations/            날짜별 마이그레이션 (멱등)
docs/superpowers/        설계(specs) · 실행 계획(plans)
```

---

## 7. 관련 문서

| 문서 | 내용 |
|------|------|
| `CLAUDE.md` | 개발 규칙 · 디자인 가드레일 · 상태 머신 · 결제 흐름 |
| `docs/superpowers/specs/2026-09-28-site-renewal-v2-design.md` | 사이트 리뉴얼 v2 설계 (패키지 · 게시판 · 통계 · 대시보드) |
| `docs/superpowers/specs/2026-08-10-nas-supabase-slim-cutover-design.md` | NAS 슬림화 · 컷오버 설계 |
| NAS 운영 런북 | 접속 · 기동/정지 · 백업/복원 · 장애 대응 — **비공개 저장소(Gitea)에만 보관** |
