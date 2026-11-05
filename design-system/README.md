# design-system/ — 복사본, 직접 수정 금지

이 폴더는 `jsm-design-system` 레포에서 `npm run sync`로 복사됐다. 값을 바꾸려면 **원본 레포의 DESIGN.md**를 고치고 다시 복사한다.

- 원본 커밋: `e959b12` · 복사일: 2026-11-06
- 정본 규칙: [DESIGN.md](./DESIGN.md) · 다 만든 뒤 검수: [ai-tells.md](./ai-tells.md)

## 쓰는 법

```css
/* app/globals.css */
@import "tailwindcss";
@import "../design-system/index.css";   /* 이관 중에는 migrate.css — Tailwind 기본값을 지우지 않는다 */
```

```bash
node design-system/check.mjs app components --ignore app/demo --ignore app/api            # AI 티 검사 (위반 = exit 1)
node design-system/check.mjs app components --ignore app/demo --ignore app/api --report   # 이관 진척 (항상 exit 0)
```
