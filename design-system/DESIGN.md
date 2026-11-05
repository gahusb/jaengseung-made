---
version: alpha
name: 쟁승메이드 (Jaengseung Made)
description: 정돈된 쇼룸 — 남색 기운이 살짝 도는 맑은 흰 바탕에 짙은 남색 잉크, navy 면으로 리듬을 만들고 황동 한 색으로만 행동을 가리킨다.
colors:
  paper: "oklch(98.3% 0.003 255)"
  paper-2: "oklch(96% 0.006 255)"
  surface: "oklch(99.6% 0.001 255)"
  line: "oklch(90.5% 0.008 255)"
  line-strong: "oklch(62% 0.018 255)"
  ink: "oklch(22% 0.035 255)"
  ink-2: "oklch(40% 0.03 255)"
  ink-3: "oklch(50% 0.022 255)"
  navy: "oklch(27% 0.055 255)"
  navy-2: "oklch(32% 0.055 255)"
  on-navy: "oklch(97% 0.004 255)"
  on-navy-2: "oklch(83% 0.04 255)"
  line-on-navy: "oklch(40% 0.045 255)"
  primary: "oklch(74% 0.115 78)"
  primary-hover: "oklch(69% 0.12 76)"
  primary-soft: "oklch(89% 0.075 82)"
  primary-deep: "oklch(52% 0.1 72)"
  focus: "oklch(48% 0.14 255)"
  success: "oklch(46% 0.1 150)"
  success-soft: "oklch(94% 0.03 150)"
  warn: "oklch(50% 0.12 50)"
  warn-soft: "oklch(94% 0.03 60)"
  danger: "oklch(50% 0.17 27)"
  danger-soft: "oklch(94% 0.03 25)"
typography:
  display:
    fontFamily: "'Wanted Sans Variable', 'Wanted Sans', 'Pretendard Variable', Pretendard, system-ui, sans-serif"
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: -0.025em
  h1:
    fontFamily: "'Wanted Sans Variable', 'Wanted Sans', 'Pretendard Variable', Pretendard, system-ui, sans-serif"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.02em
  h2:
    fontFamily: "'Wanted Sans Variable', 'Wanted Sans', 'Pretendard Variable', Pretendard, system-ui, sans-serif"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.015em
  h3:
    fontFamily: "'Wanted Sans Variable', 'Wanted Sans', 'Pretendard Variable', Pretendard, system-ui, sans-serif"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: -0.01em
  title:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: -0.005em
  body-lg:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0em
  body:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0em
  body-sm:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  caption:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  label:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.005em
  code:
    fontFamily: "ui-monospace, 'SF Mono', 'Cascadia Mono', Consolas, monospace"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
rounded:
  none: 0px
  sm: 4px
  md: 6px
  lg: 10px
  full: 9999px
spacing:
  unit: 4px
  gutter: 16px
  gutter-lg: 32px
  section-sm: 64px
  section: 96px
  content: 1200px
elevation:
  overlay: "0 12px 32px -8px oklch(22% 0.035 255 / 0.18), 0 2px 6px oklch(22% 0.035 255 / 0.08)"
motion:
  ease-standard: "cubic-bezier(0.2, 0, 0, 1)"
  ease-out-expo: "cubic-bezier(0.16, 1, 0.3, 1)"
  duration-fast: 120ms
  duration-base: 200ms
  duration-slow: 700ms
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 44px
    padding: 20px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.ink}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 44px
    padding: 20px
  button-large:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.full}"
    height: 52px
    padding: 28px
  button-secondary-hover:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
  button-secondary-on-navy:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: 44px
    padding: 12px
  input-placeholder:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-3}"
  input-border:
    backgroundColor: "{colors.line-strong}"
    width: 1px
  field-error:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.danger}"
    typography: "{typography.caption}"
  focus-ring:
    backgroundColor: "{colors.focus}"
    width: 2px
  badge-neutral:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    height: 24px
  badge-success:
    backgroundColor: "{colors.success-soft}"
    textColor: "{colors.success}"
    rounded: "{rounded.sm}"
  badge-warn:
    backgroundColor: "{colors.warn-soft}"
    textColor: "{colors.warn}"
    rounded: "{rounded.sm}"
  badge-danger:
    backgroundColor: "{colors.danger-soft}"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 24px
  divider:
    backgroundColor: "{colors.line}"
    height: 1px
  meta-text:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-3}"
    typography: "{typography.caption}"
  section-sunk:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
  section-navy:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy}"
  section-navy-meta:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.on-navy-2}"
  section-navy-accent:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.primary}"
  panel-on-navy:
    backgroundColor: "{colors.navy-2}"
    textColor: "{colors.on-navy}"
  divider-on-navy:
    backgroundColor: "{colors.line-on-navy}"
    height: 1px
  highlight:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.ink}"
  step-number:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.primary-deep}"
    typography: "{typography.title}"
---

> **이 파일이 정본이다.** 색·서체·간격·모서리·그림자는 여기 적힌 값만 쓴다. 없으면 **이 파일에 먼저 추가**하고 `npm run build`로 `dist/`를 다시 만든다. `dist/`는 생성물이라 손으로 고치지 않는다.

## Overview

**정돈된 쇼룸.** 쟁승메이드는 웹사이트와 소프트웨어를 만들어 파는 1인 제품 스튜디오다. 화면의 주인공은 장식이 아니라 **실제로 만든 결과물**(데모 스크린샷·동작하는 화면)이다. 시스템은 그 결과물이 돋보이도록 물러서 있는다.

- **바탕은 남색 기운이 살짝 도는 맑은 흰색, 글자는 짙은 남색 잉크.** 순백(`#fff`)과 순흑(`#000`)을 쓰지 않는다. 바탕·잉크 모두 남색 쪽(hue 255)으로 기운다. 2026-11-06 따뜻한 종이색(hue 85)에서 바꿨다 — 아이보리·크림 바탕은 AI가 습관처럼 고르는 "무난한" 바탕이라 오히려 템플릿 티가 났다.
- **navy 면이 리듬을 만든다.** 섹션 사이의 변화는 `paper → paper-2 → navy` 면 전환과 1px 선으로 만든다. 히어로처럼 큰 면에 한해 같은 계열 두 토큰 사이의 은은한 세로 그라데이션(`.section-fade`, `.section-navy-fade`)을 쓴다.
- **행동은 황동 한 색.** `primary`(황동)는 "여기를 누르세요"에만 쓴다. 한 화면에서 황동이 차지하는 면적은 5%를 넘지 않는다.
- **깊이는 선과 면으로.** 그림자는 화면 위에 떠 있는 것(모달·드롭다운·팝오버)에만 쓴다. 카드는 그림자 대신 1px 테두리를 쓴다.
- **지어낸 숫자를 쓰지 않는다.** 수치는 출처가 있는 것만 쓴다.

내 생각: 사이트가 "AI가 만든 것 같다"는 인상은 화려함보다 **기본값을 그대로 둔 흔적**에서 온다. Tailwind 기본 slate·blue, 모든 카드에 둥근 모서리와 그림자, 가운데 정렬 히어로, 3열 카드 반복이 그 흔적이다. 이 시스템은 그 기본값을 **쓸 수 없게** 지워 두는 데서 출발한다.

## Colors

모든 색은 OKLCH로 적는다. 사람 눈에 보이는 밝기가 균일해서 대비를 예측하기 쉽다. 빌드가 아래 대비 기준을 매번 재검사하고, **기준에 못 미치면 빌드가 실패한다**(`scripts/build.mjs`의 `PAIRS`).

| 묶음 | 토큰 | 용도 | 쓰지 않는 곳 |
|---|---|---|---|
| 바탕 | `paper` | 페이지 바탕 | — |
| | `paper-2` | 가라앉은 구역, 표 행 hover, 비활성 입력칸 | 글자 색 |
| | `surface` | 패널·입력칸 바탕. 순백 대신 쓴다 | 페이지 전체 바탕 |
| | `line` | 1px 구분선, 패널 테두리 | 입력칸 테두리(대비 부족) |
| | `line-strong` | 입력칸 테두리, 표 머리 밑줄 (UI 경계 3:1) | 장식 선 |
| 글자 | `ink` | 본문·제목 | — |
| | `ink-2` | 보조 본문, 표 머리 | 버튼 글자 |
| | `ink-3` | 메타 정보, 도움말, placeholder | 본문 단락 |
| navy | `navy` | 강조 섹션 면, 최종 CTA 띠 | 글자 색 |
| | `navy-2` | navy 위에 올라간 패널 | — |
| | `on-navy` / `on-navy-2` | navy 위 본문 / 보조 글자. 보조 글자는 회색이 아니라 남색 계열로 물들인다(회색은 색 바탕 위에서 바래 보인다) | 밝은 바탕 위 |
| | `line-on-navy` | navy 위 선·테두리 | — |
| 황동 | `primary` | 주 버튼 채움, navy 위 강조 글자 | **밝은 바탕 위 글자**(2.2:1이라 읽히지 않는다) |
| | `primary-hover` | 주 버튼 hover·눌림 | — |
| | `primary-soft` | 형광펜, 텍스트 선택 영역 | 넓은 면 채우기 |
| | `primary-deep` | 밝은 바탕 위의 황동 글자(단계 번호 등) | 버튼 채움 |
| 포커스 | `focus` | 키보드 포커스 링. navy 구역 안에서는 `primary`로 바뀐다 | 장식 |
| 상태 | `success` · `warn` · `danger` (+ `-soft`) | 상태 배지·안내·폼 오류 **전용** | 브랜드 장식, 버튼 채움 |

**대비 기준 (빌드가 강제)**
- 글자: 4.5:1 이상. 대상은 `ink·ink-2·ink-3`를 `paper·paper-2·surface` 위에, `on-navy·on-navy-2`를 `navy·navy-2` 위에, 상태색을 각 `-soft`와 `surface` 위에 놓은 조합이다.
- UI 경계·포커스 링: 3:1 이상. 대상은 `line-strong`과 `focus`를 밝은 바탕 위에, `primary`를 navy 위에 놓은 조합이다.

**상태 → 색 매핑 (모든 화면에서 같다)**

| 의미 | 배지 | 예 |
|---|---|---|
| 끝남·확정 | `badge-success` | 입금 완료, 답변 완료, 견적 수락 |
| **내가 처리해야 하는** 대기 | `badge-warn` | 입금 대기, 미답변, 검토 필요 |
| 실패·취소 | `badge-danger` | 결제 실패, 취소, 거절 |
| 그 밖의 진행 상태 | `badge-neutral` | 접수, 제작 중, 초안 |

> 같은 상태를 화면마다 다른 색으로 칠하지 않는다. 새 상태가 생기면 이 표에 먼저 넣는다.

## Typography

서체는 **두 가지**뿐이다. 둘 다 SIL OFL 1.1이라 상업적으로 쓸 수 있다.

| 역할 | 서체 | 배포 |
|---|---|---|
| 제목 (`font-display`) | **Wanted Sans Variable** | npm `wanted-sans@1.0.3` |
| 본문·UI (`font-body`) | **Pretendard Variable** | npm `pretendard@1.3.9` |
| 코드 (`font-mono`) | 시스템 고정폭 (웹폰트 아님) | — |

> Pretendard의 라틴 글자는 Inter 기반이다. 제목까지 Pretendard로 쓰면 "Inter 제목"이라는 대표적인 AI 기본값이 되므로 제목은 Wanted Sans로 분리했다.

| 토큰 | 크기 / 행간 / 굵기 | 쓰는 곳 |
|---|---|---|
| `display` | 52 / 1.12 / 700 | 홈·상품 소개 페이지의 히어로 헤드라인 **하나만** (모바일은 `text-h1`) |
| `h1` | 40 / 1.18 / 700 | 페이지 제목 |
| `h2` | 30 / 1.25 / 700 | 섹션 제목 |
| `h3` | 22 / 1.35 / 600 | 하위 제목 |
| `title` | 18 / 1.45 / 600 | 패널·목록 항목 제목 (본문 서체) |
| `body-lg` | 18 / 1.7 / 400 | 히어로 리드 문장 |
| `body` | 16 / 1.7 / 400 | 본문 |
| `body-sm` | 14 / 1.6 / 400 | 조밀한 UI, 관리자 화면 |
| `caption` | 13 / 1.5 / 400 | 메타, 도움말, 배지 |
| `label` | 15 / 1.2 / 600 | 버튼, 입력칸 레이블 |

**규칙**
- 제목은 `font-display text-h2`처럼 서체와 크기를 함께 지정한다. `h1~h3` 요소는 기본값으로 제목 서체를 쓴다.
- **제목에 이탤릭을 쓰지 않는다.** 강조는 굵기나 형광펜(`.hl`)으로 한다.
- **영문 대문자 라벨을 쓰지 않는다**(`OUR SERVICES` 같은 eyebrow). 한국어 화면에 영문 대문자 라벨은 템플릿 티가 난다.
- 한국어는 어절 단위로 줄을 바꾼다(`word-break: keep-all`, base.css에 적용됨).
- 가격·수량·날짜처럼 세로로 비교하는 숫자는 `tabular-nums`로 자릿수를 맞춘다.
- 본문 한 줄은 65자 안팎(`max-w-prose`)을 넘기지 않는다.

## Layout

- **4px 격자.** 간격은 Tailwind 단계(`p-1`=4px, `p-4`=16px, `p-6`=24px…)만 쓴다. `p-[17px]` 같은 임의값은 검사기가 막는다.
- **본문 폭** `max-w-content`(1200px), 좌우 여백 `px-gutter`(16px) → `lg:px-gutter-lg`(32px). `.page` 클래스가 이 둘을 묶는다.
- **섹션 간격** `py-section-sm`(64px) → `lg:py-section`(96px). `.section` 클래스가 묶는다.
- **섹션 구분은 면이나 선으로 한다.** 여백만으로 나누지 않는다. `paper` → `paper-2`(`.section-sunk`) → `navy`(`.section-navy`) 중 하나로 바꾸거나 1px `line`을 둔다.
- **히어로를 전부 가운데 정렬하지 않는다.** 제목·리드·버튼을 왼쪽 정렬하고, 오른쪽에 실제 결과물이나 바로 써 보는 기능(가격 계산 등)을 둔다. 첫 화면(1280×800)에 제목·리드·주 버튼이 스크롤 없이 보여야 한다.
- **같은 크기 카드 3열 반복을 기본값으로 쓰지 않는다.** 목록은 표, 번호 목록, 크기가 다른 2열, 가로 스크롤 중에서 내용에 맞게 고른다.
- 브레이크포인트는 Tailwind 기본값(`sm` 640 · `md` 768 · `lg` 1024 · `xl` 1280)을 쓴다. 320~1920px 어디에서도 가로 스크롤이 생기면 안 된다(`html, body { overflow-x: clip }`).

## Elevation & Depth

| 단계 | 표현 | 쓰는 곳 |
|---|---|---|
| 0 | 없음 | 페이지 바탕 |
| 1 | `surface` 면 + 1px `line` 테두리 | 패널, 입력칸, 표 |
| 2 | `navy` 면 전환 | 강조 섹션 |
| 떠 있음 | `shadow-overlay` | 모달, 드롭다운, 팝오버, 토스트 **에만** |

- 카드에 그림자를 주지 않는다. hover 때 카드가 떠오르는 효과(그림자 커짐·`translate-y`·`scale`)를 쓰지 않는다. hover는 테두리 색 변화(`line` → `ink-3`)로 표시한다.
- 블러는 상단 메뉴(`.nav-glass`)에만 쓴다 — 스크롤하면 뒤 내용이 살짝 비치는 반투명 면이다. 그 밖의 유리 효과는 쓰지 않는다. Tailwind `backdrop-blur-*` 클래스는 테마에서 지워 두었다.
- 움직임은 한 화면에 **한두 번의 연출**만 둔다. 첫 화면 등장과 실제 결과물이 나타나는 순간 정도다. 모든 섹션에 같은 등장 효과를 붙이지 않는다. 곡선은 `ease-out-expo`(빠르게 출발해 부드럽게 멈춤), 길이는 `duration-slow`(700ms), 튀는 곡선은 쓰지 않는다.

## Shapes

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `rounded-none` | 0 | 표, 전폭 띠 |
| `rounded-sm` | 4px | 배지, 태그, 링크 포커스 |
| `rounded-md` | 6px | 버튼, 입력칸, 안내 박스 |
| `rounded-lg` | 10px | 패널, 이미지·스크린샷, 모달 |
| `rounded-full` | 9999px | 버튼(알약), 상태 점, 아바타 |

- `rounded-xl` 이상은 테마에 없다. 버튼은 알약 모양이다(2026-11-06). 입력칸·패널·이미지는 알약으로 만들지 않는다.
- 한 화면 안에서 같은 종류의 요소는 같은 모서리를 쓴다(카드 8px과 16px이 섞이지 않게).

## Components

컴포넌트 클래스는 `src/components.css`에 있다. 모든 상호작용 요소는 **기본·hover·focus-visible·active·disabled** 다섯 상태를 갖는다. 포커스 링은 페이드 없이 바로 나타난다.

| 클래스 | 설명 |
|---|---|
| `.btn .btn-primary` | 황동 채움 + 잉크 글자, 알약 모양. **한 화면 구역에 하나.** 높이 44px. 누르는 순간 0.98배로 줄었다 돌아온다(hover 확대는 쓰지 않는다) |
| `.btn .btn-secondary` | surface + `line-strong` 테두리. navy 구역 안에서는 투명 + `line-on-navy` |
| `.btn-sm` | 높이 36px. 관리자·표 안 버튼 |
| `.btn-lg` | 높이 52px, 본문 크기 글자. 히어로와 마지막 행동 띠의 주 버튼 |
| `.link` | 본문 링크. 황동 밑줄 2px, hover 시 밑줄이 글자색으로 바뀐다 |
| `.link-more` | "더 알아보기 ›" 텍스트 링크. hover 때 화살표만 오른쪽으로 2px 움직인다 |
| `.nav-glass` | 상단 메뉴의 반투명 면 + 블러. **블러를 쓰는 유일한 곳** |
| `.section-fade` · `.section-navy-fade` | 큰 면의 은은한 세로 그라데이션(paper→paper-2, navy-2→navy). 같은 계열 두 토큰 사이만 |
| `.reveal` | 등장 연출. 기본은 보이는 상태이고, 스크립트가 준비되면(`.reveal-ready`) 아래에서 떠오른다. 움직임 줄이기 설정이면 움직이지 않는다 |
| `.field` `.field-label` `.input` `.field-help` `.field-error` | 입력 묶음. 도움말 자리는 비어 있어도 한 줄을 차지한다(오류가 나타나도 화면이 밀리지 않게) |
| `.badge` + `-success` `-warn` `-danger` | 상태 배지. 매핑은 「Colors」 표를 따른다 |
| `.panel` | surface + 1px `line` + `rounded-lg`. 링크 패널은 hover 시 테두리만 바뀐다 |
| `.table` (+ `.table-scroll`) | 숫자는 tabular-nums, `.num` 칸은 오른쪽 정렬. 좁은 화면에서는 `.table-scroll`로 감싼다 |
| `.notice` + `-warn` `-danger` | 안내 박스. **두꺼운 왼쪽 색띠를 쓰지 않는다** |
| `.hl` / `mark` | 형광펜. 장식 그라데이션은 이것과 `.section-fade` 계열뿐이다 |
| `.page` `.section` `.section-sunk` `.section-navy` | 페이지 틀과 섹션 면 |

**버튼 문구**
- 버튼은 **동작**을 말한다: "확인" 대신 "견적 요청 보내기", "제출" 대신 "문의 남기기".
- 완료 알림은 **같은 동사의 과거형**으로 쓴다: "견적 요청을 보냈습니다".
- 버튼·메뉴 글자는 어떤 화면 폭에서도 두 줄로 꺾이지 않는다(`white-space: nowrap`, 길면 문구를 줄인다).

## Do's and Don'ts

오른쪽 열의 `[규칙 id]`는 `scripts/check.mjs`가 기계적으로 잡는 항목이다. 나머지는 `rules/ai-tells.md`의 사람 검수 목록으로 확인한다.

| Do | Don't |
|---|---|
| 토큰 클래스를 쓴다: `bg-paper` `text-ink` `border-line` | 값을 직접 쓴다: `#1d4ed8`, `rgb()`, `bg-[#…]` `[hex-color]` `[color-function]` `[arbitrary-value]` |
| 면 전환과 1px 선으로 구역을 나눈다. 큰 면은 `.section-fade` | 직접 쓴 그라데이션 배경·글자 `[gradient]` `[text-clip]` |
| 깊이는 테두리, 떠 있는 것만 `shadow-overlay`. 블러는 `.nav-glass` 만 | 카드 그림자 `shadow-lg`, 그 밖의 블러 `[off-scale-shadow]` `[blur]` |
| 바뀌는 속성만 전환한다: `transition-colors`. 누를 때 줄어드는 것(`.btn:active`)은 허용 | `transition-all`, hover 확대 `[transition-all]` `[hover-scale]` |
| 상태를 글자와 배지로 보여 준다 | 이모지 아이콘 ✨🚀, 튀는 애니메이션 `[emoji]` `[bouncy-animation]` |
| 이 시스템의 색 이름만 쓴다 | Tailwind 기본 팔레트 `text-slate-600` `bg-white` `[default-palette]` |
| 모서리는 `sm·md·lg`, 버튼만 `full` | `rounded-2xl`, 알약 입력칸·패널 `[off-scale-radius]` |
| 제목은 로마체 | 제목 이탤릭, 영문 대문자 라벨 `[italic-heading]` `[uppercase-label]` |
| 이관이 끝난 토큰 이름을 쓴다 | 옛 토큰 `var(--jsm-…)` `var(--kx-…)` `[legacy-token]` |
| 출처 있는 수치만 쓴다 | 지어낸 "1,000+ 고객", "만족도 99%" (사람 검수) |
| 실제 스크린샷을 `<figure>`에 넣는다 | 손으로 그린 가짜 브라우저 바·폰 프레임 (사람 검수) |

## Voice & Copy

- 존댓말 **합니다체**로 쓴다. 한 화면 안에서 해요체와 섞지 않는다.
- 기술 용어 대신 결과를 말한다: "Next.js" 대신 "모바일에서도 빠른".
- 빈 형용사를 쓰지 않는다: 혁신적인, 원활한, 차세대, 최고의, 압도적인.
- 실패 메시지는 **이유 + 다음 행동**을 말한다: "입금 확인이 아직 안 됐습니다. 입금자명을 확인해 주세요."
- 경력 카피("대기업 N년차") 대신 운영 실증을 쓴다. 실증 수치는 **사실을 확인한 것만** 쓴다.

## Known Gaps

- **다크 모드 없음.** v1은 라이트 전용이다(현재 사이트도 다크 모드가 없다). 추가할 때는 hue를 유지하고 명도·채도만 옮긴다.
- **대비 검사는 토큰 쌍 기준이다.** 이미지 위 글자처럼 실제 배치에서 생기는 대비는 사람이 확인한다.
- **시각 QA가 자동화되지 않았다.** 스크린샷 비교, 가로 스크롤, 두 줄 버튼 검사는 리디자인 단계에서 Playwright로 붙인다.
- **React 컴포넌트 패키지가 없다.** v1은 CSS 클래스 수준이다. 리디자인 때 소비 프로젝트에서 `Button` 등으로 감쌀지 결정한다.
- **9/28 확정안과 충돌하는 것 2건** — 리디자인 착수 때 결정한다.
  1. 홈 히어로의 "라이브 브라우저 프레임"은 손으로 그린 브라우저 크롬이다(hallmark 47번). 대안은 실제 스크린샷을 `<figure>`에 넣는 것이다.
  2. 쟁승메이드 `CLAUDE.md`의 "서비스 페이지 공통 구조: Hero → Features → Pricing → FAQ → CTA"는 AI 기본 템플릿과 같은 순서다(hallmark 8번).
- **스펙 밖 토큰.** `elevation`·`motion`은 DESIGN.md 스펙(alpha)에 없는 키다. 빌드는 읽지만 공식 DTCG 내보내기(`dist/tokens.json`)에는 빠진다.
- **데모 사이트와 API는 적용 대상이 아니다.** `/demo/*`는 고객 브랜드 견본이라 각자 색과 서체를 갖는다. `/api/*`는 봇 메시지·메일처럼 화면 밖이다. 검사할 때 `--ignore app/demo --ignore app/api`로 뺀다. 메일 HTML처럼 CSS 변수를 쓸 수 없는 곳은 `ds-allow` 주석으로 예외를 둔다.

## Provenance

- **구조**를 참고한 것:
  - Google Labs DESIGN.md 스펙(alpha, Apache-2.0)의 토큰 형식과 섹션 순서
  - hallmark(MIT)의 slop-test 게이트
  - newvibot 「AI 프론트엔드 디자인 시스템」의 원칙 *"새 화면은 디자인 시스템에 있는 것만 쓴다. 없으면 디자인 시스템에 먼저 추가한다"*와 "권하지 않고 **쓸 수 없게** 막는다"는 방식
- **값**은 전부 자체로 정했다. 어떤 브랜드의 DESIGN.md도 복사하지 않았다.
- **결정**: 2026-10-20 박재오가 정했다. 색은 네이비 + 황동(9/28 "정돈된 쇼룸·navy 면" 계승, 파란 액센트 폐기), 서체는 제목 Wanted Sans + 본문 Pretendard.
- **결정**: 2026-11-06 박재오가 바꿨다. 바탕을 따뜻한 아이보리에서 남색 기운의 중립 흰색으로, 그리고 고급스러운 동작을 위해 알약 버튼·반투명 상단 메뉴·누를 때 줄어드는 버튼·은은한 그라데이션 면을 허용했다. 계기는 Impeccable(pbakaus/impeccable, Apache-2.0) 검출기의 `cream-palette` 지적과 "글자와 아이보리 배경뿐이라 한눈에 안 들어온다"는 피드백이다.
