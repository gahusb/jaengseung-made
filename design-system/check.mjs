#!/usr/bin/env node
// AI 티 검사기 — 디자인 시스템 밖의 값과 패턴을 소스에서 찾아 실패시킨다.
// 의존성이 없어서 소비 프로젝트에 그대로 복사해 쓴다 (scripts/sync.mjs).
//
//   node check.mjs [경로…] [--ignore <경로 접두사>]… [--report]
//   node check.mjs --self-test
//
//   exit 0  위반 없음 (--report 는 위반이 있어도 0)
//   exit 1  위반 있음
//   exit 2  자체 검증 실패 — 검사기가 고장났다. 원문이 아니라 검사기를 고쳐라.
//
// 예외는 같은 줄이나 바로 윗줄의 `ds-allow <규칙id>: 이유` 주석으로만 둔다 (grep 으로 전수 확인할 수 있게).

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Tailwind 클래스 토큰의 앞뒤 경계: 공백·따옴표·백틱·중괄호·변형 접두(:)·!
const S = String.raw`(?<=^|[\s"'\x60{:(!])`;
const E = String.raw`(?=$|[\s"'\x60})])`;
const V = String.raw`(?:[\w-]+:)*`; // hover: md: group-hover: …
const COLOR_UTIL = String.raw`(?:bg|text|border(?:-[xytrbl])?|ring|outline|fill|stroke|decoration|divide|placeholder|caret|accent|from|via|to|shadow)`;
const TW_HUES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

export const RULES = [
  {
    id: 'hex-color',
    why: '색을 직접 쓴다 — 토큰 클래스(bg-paper, text-ink)나 var(--color-*)로 바꾼다',
    re: /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w-])/g,
    skip: (before) => /(?:href|to|id|htmlFor|for)=\s*\{?["'\x60]$/.test(before) || /url\($/.test(before),
  },
  {
    id: 'color-function',
    why: 'rgb()·hsl()·oklch() 로 색을 직접 쓴다 — 토큰으로 바꾼다',
    re: /\b(?:rgba?|hsla?|oklch|oklab|lch|lab|hwb)\(/g,
  },
  {
    id: 'arbitrary-value',
    why: 'Tailwind 임의값으로 토큰을 우회한다 (bg-[…], text-[17px], rounded-[…]) — 토큰을 쓰거나 DESIGN.md 에 추가한다',
    re: new RegExp(String.raw`${S}${V}-?(?:bg|text|border(?:-[xytrbl])?|ring|outline|fill|stroke|decoration|from|via|to|shadow|inset-shadow|drop-shadow|rounded(?:-[setrblxy]{1,2})?|p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|space-[xy]|leading|tracking|font)-\[(?!url\()`, 'g'),
  },
  {
    id: 'gradient',
    why: '장식 그라데이션 — 면 전환(paper-2·navy)이나 1px 선으로 바꾼다',
    re: /\bbg-gradient-to-|\bbg-(?:linear|radial|conic)\b|(?:repeating-)?(?:linear|radial|conic)-gradient\(/g,
  },
  {
    id: 'text-clip',
    why: '글자에 배경을 오려 넣는다(그라데이션 글자) — 단색 글자로 바꾼다',
    re: /\bbg-clip-text\b|background-clip\s*:\s*text|[bB]ackgroundClip\s*:\s*['"]text/g,
  },
  {
    id: 'blur',
    why: '블러·유리 효과 — 테마에서 지웠다. 불투명 면을 쓴다',
    re: new RegExp(String.raw`${S}${V}(?:backdrop-)?blur(?:-[\w.\[\]()%-]+)?${E}|backdrop-filter\s*:|backdropFilter\s*:|(?<![\w-])filter\s*:\s*blur\(`, 'g'),
  },
  {
    id: 'transition-all',
    why: '모든 속성을 전환한다 — 바뀌는 속성만 지정한다 (transition-colors 등)',
    re: /\btransition-all\b|transition\s*:\s*all\b|transitionProperty\s*:\s*['"]all['"]/g,
  },
  {
    id: 'hover-scale',
    why: 'hover 확대 — hover 는 테두리·배경 색 변화로 표시한다',
    re: /\bhover:-?scale-/g,
  },
  {
    id: 'bouncy-animation',
    why: '튀는 애니메이션(bounce·pulse·ping) — 테마에서 지웠다',
    re: /\banimate-(?:bounce|pulse|ping)\b/g,
  },
  {
    id: 'emoji',
    why: '이모지를 아이콘이나 장식으로 쓴다 — 글자나 SVG 아이콘 한 벌로 바꾼다',
    re: /\p{Extended_Pictographic}/gu,
    skip: (_before, match) => '©®™↔↕↖↗↘↙↩↪'.includes(match),
  },
  {
    id: 'default-palette',
    why: 'Tailwind 기본 팔레트 — 테마에서 지워서 아무 효과가 없다. 시스템 색 이름을 쓴다',
    re: new RegExp(String.raw`${S}${V}${COLOR_UTIL}-(?:(?:${TW_HUES})-(?:50|[1-9]00|950)|white|black)(?:\/\d+)?${E}`, 'g'),
  },
  {
    id: 'off-scale-radius',
    why: '시스템에 없는 모서리 — rounded-sm·md·lg·full 만 쓴다',
    re: new RegExp(String.raw`${S}${V}rounded(?:-[setrblxy]{1,2})?(?:-(?:xs|xl|2xl|3xl|4xl))?${E}`, 'g'),
  },
  {
    id: 'off-scale-shadow',
    why: '시스템에 없는 그림자 — 떠 있는 것에만 shadow-overlay',
    re: new RegExp(String.raw`${S}${V}(?:drop-|inset-)?shadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)${E}`, 'g'),
  },
  {
    id: 'italic-heading',
    why: '제목 이탤릭 — 강조는 굵기나 형광펜(.hl)으로 한다',
    re: /<h[1-6]\b[^>]*\bitalic\b/g,
  },
  {
    id: 'uppercase-label',
    why: '영문 대문자 라벨 — 한국어 화면에서 템플릿 티가 난다',
    re: new RegExp(String.raw`${S}${V}uppercase${E}|text-transform\s*:\s*uppercase|textTransform\s*:\s*['"]uppercase`, 'g'),
  },
  {
    id: 'legacy-token',
    why: '이관 전 토큰(--jsm-*, --kx-*) — 시스템 토큰으로 바꾼다',
    re: /var\(--(?:jsm|kx)-|--(?:jsm|kx)-[\w-]+\s*:/g,
  },
];

const SCAN_EXT = new Set(['.tsx', '.jsx', '.ts', '.js', '.mjs', '.cjs', '.css', '.html']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'out', 'coverage', '.vercel', '.turbo', '.worktrees', 'design-system']);
const ALLOW = /ds-allow\s+([\w-]+)/g;

// 주석을 같은 길이의 공백으로 지운다 — 줄 번호를 유지하면서 주석 속 예시·이모지를 검사에서 뺀다
function stripComments(text, ext) {
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  let out = text.replace(/\/\*[\s\S]*?\*\//g, blank);
  if (ext === '.html') out = out.replace(/<!--[\s\S]*?-->/g, blank);
  // 줄 맨 앞이나 ; , { } ( ) [ ] 뒤의 // 만 주석으로 본다 — 'https://…'·문장 속 // 는 그대로 검사한다
  if (ext !== '.css' && ext !== '.html') out = out.replace(/(^\s*|[;,{}()[\]]\s*)(\/\/.*)$/gm, (_, pre, c) => pre + blank(c));
  return out;
}

export function scanText(text, ext) {
  const raw = text.split(/\r?\n/);
  const code = stripComments(text, ext).split(/\r?\n/);
  const findings = [];
  let allowed = 0;
  for (let i = 0; i < code.length; i++) {
    const allowIds = new Set([...`${raw[i - 1] ?? ''}\n${raw[i]}`.matchAll(ALLOW)].map((m) => m[1]));
    for (const rule of RULES) {
      for (const m of code[i].matchAll(rule.re)) {
        if (rule.skip?.(code[i].slice(0, m.index), m[0])) continue;
        if (allowIds.has(rule.id)) {
          allowed++;
          continue;
        }
        findings.push({ line: i + 1, rule: rule.id, match: m[0].trim() });
      }
    }
  }
  return { findings, allowed };
}

// 경로는 실행 위치(cwd) 기준으로 비교한다 — `check.mjs app --ignore app/demo`
const relToCwd = (full) => path.relative(process.cwd(), full).split(path.sep).join('/');

function* walk(dir, ignores) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = relToCwd(full);
    if (ignores.some((p) => rel === p || rel.startsWith(p + '/'))) continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) yield* walk(full, ignores);
    } else if (SCAN_EXT.has(path.extname(name)) && !name.includes('.min.')) {
      yield full;
    }
  }
}

function scanPaths(paths, ignores) {
  const results = [];
  let allowed = 0;
  let files = 0;
  for (const p of paths) {
    const abs = path.resolve(p);
    if (!existsSync(abs)) {
      console.error(`✗ 경로가 없습니다: ${p}`);
      process.exit(1);
    }
    const entries = statSync(abs).isDirectory() ? walk(abs, ignores) : [abs];
    for (const full of entries) {
      files++;
      const r = scanText(readFileSync(full, 'utf8'), path.extname(full));
      allowed += r.allowed;
      for (const f of r.findings) results.push({ file: relToCwd(full), ...f });
    }
  }
  return { results, allowed, files };
}

function printReport({ results, allowed, files }, reportMode) {
  if (!results.length) {
    console.log(`✓ AI 티 검사 통과 — 파일 ${files}개, 위반 0건${allowed ? ` (ds-allow 예외 ${allowed}건)` : ''}`);
    return;
  }
  for (const rule of RULES) {
    const hits = results.filter((r) => r.rule === rule.id);
    if (!hits.length) continue;
    console.log(`\n✗ ${rule.id} (${hits.length}) — ${rule.why}`);
    for (const h of reportMode ? hits.slice(0, 5) : hits) console.log(`   ${h.file}:${h.line}  ${h.match}`);
    if (reportMode && hits.length > 5) console.log(`   … 외 ${hits.length - 5}건`);
  }
  const byFile = new Map();
  for (const r of results) byFile.set(r.file, (byFile.get(r.file) ?? 0) + 1);
  console.log(`\n요약: 위반 ${results.length}건 · 파일 ${byFile.size}/${files}개${allowed ? ` · ds-allow 예외 ${allowed}건` : ''}`);
  if (reportMode) {
    console.log('위반이 많은 파일:');
    for (const [f, n] of [...byFile].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`   ${String(n).padStart(4)}  ${f}`);
  }
}

// ── 자체 검증 — fixtures/bad.* 의 `expect:` 줄은 정확히 그 규칙으로 걸리고, fixtures/good.* 는 0건이어야 한다
function selfTest() {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
  if (!existsSync(dir)) {
    console.error('✗ fixtures/ 가 없습니다 — 자체 검증은 디자인 시스템 레포에서만 실행합니다.');
    process.exit(2);
  }
  const problems = [];
  const covered = new Set();
  let badLines = 0;
  let goodFiles = 0;
  let allowedInGood = 0;
  for (const name of readdirSync(dir).sort()) {
    const text = readFileSync(path.join(dir, name), 'utf8');
    const { findings, allowed } = scanText(text, path.extname(name));
    const found = new Map();
    for (const f of findings) found.set(f.line, new Set([...(found.get(f.line) ?? []), f.rule]));
    if (name.startsWith('bad.')) {
      text.split(/\r?\n/).forEach((line, i) => {
        const m = /expect:\s*([\w-]+(?:\s*,\s*[\w-]+)*)/.exec(line);
        const want = new Set(m ? m[1].split(/\s*,\s*/) : []);
        const got = found.get(i + 1) ?? new Set();
        if (m) badLines++;
        want.forEach((id) => covered.add(id));
        const missing = [...want].filter((id) => !got.has(id));
        const extra = [...got].filter((id) => !want.has(id));
        if (missing.length) problems.push(`${name}:${i + 1} 못 잡음 → ${missing.join(', ')}`);
        if (extra.length) problems.push(`${name}:${i + 1} 엉뚱하게 잡음 → ${extra.join(', ')}`);
      });
    } else if (name.startsWith('good.')) {
      goodFiles++;
      allowedInGood += allowed;
      for (const f of findings) problems.push(`${name}:${f.line} 오탐 → ${f.rule} (${f.match})`);
    }
  }
  for (const rule of RULES) if (!covered.has(rule.id)) problems.push(`규칙 ${rule.id} 의 위반 예시가 fixtures/bad.* 에 없습니다`);
  if (!allowedInGood) problems.push('fixtures/good.* 에 ds-allow 예외 예시가 없습니다 — 예외 처리를 검증할 수 없습니다');
  if (problems.length) {
    console.error(`✗ 자체 검증 실패 ${problems.length}건 — 검사기를 고쳐라 (원문이 아니라).`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(2);
  }
  console.log(`✓ 자체 검증 통과 — 규칙 ${RULES.length}개 모두 위반 예시 ${badLines}줄을 정확히 잡고, 정상 예시 ${goodFiles}개 파일 오탐 0 (ds-allow ${allowedInGood}건 인정)`);
}

// ── CLI ──────────────────────────────────────────────────────
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    selfTest();
  } else {
    const ignores = [];
    const paths = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--ignore') ignores.push(args[++i].replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, ''));
      else if (args[i] !== '--report') paths.push(args[i]);
    }
    const report = args.includes('--report');
    const result = scanPaths(paths.length ? paths : ['.'], ignores);
    printReport(result, report);
    process.exit(result.results.length && !report ? 1 : 0);
  }
}
