// 디자인 시스템 이관 래칫 — 파일별 위반 수가 기준선보다 늘면 실패한다.
//
//   node scripts/design-check.mjs            검사 (늘어난 파일이 있으면 exit 1 → 커밋 하네스가 막는다)
//   node scripts/design-check.mjs --update   기준선을 지금 상태로 다시 쓴다 (화면을 옮긴 뒤 위반이 줄었을 때)
//
// 규칙 자체는 design-system/check.mjs(jsm-design-system 에서 sync 한 복사본)가 정한다.
// 이 스크립트는 "이관 전부터 있던 위반은 봐주고, 새 위반은 막는다"만 맡는다.
// 위반이 0이 되면 app/globals.css 의 migrate.css 를 index.css 로 바꾸고 이 래칫 대신 check.mjs 를 직접 건다.

import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { scanText } from '../design-system/check.mjs';

const ROOTS = ['app', 'components'];
const IGNORES = ['app/demo', 'app/api']; // 고객 브랜드 견본 · 화면 밖 (design-system/README.md)
const SCAN_EXT = new Set(['.tsx', '.jsx', '.ts', '.js', '.mjs', '.cjs', '.css', '.html']);
const BASELINE = path.join('scripts', 'design-baseline.json');

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const rel = path.join(dir, name).split(path.sep).join('/');
    if (IGNORES.some((p) => rel === p || rel.startsWith(p + '/'))) continue;
    if (statSync(rel).isDirectory()) yield* walk(rel);
    else if (SCAN_EXT.has(path.extname(name))) yield rel;
  }
}

const counts = {};
let total = 0;
// 없는 폴더는 건너뛴다 — 루트 components/ 는 2026-12-02 마지막 미사용 파일을 지우며 비었다(git 은 빈 폴더를 남기지 않는다)
for (const root of ROOTS.filter((r) => existsSync(r))) {
  for (const file of walk(root)) {
    const n = scanText(readFileSync(file, 'utf8'), path.extname(file)).findings.length;
    if (n) counts[file] = n;
    total += n;
  }
}

if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(BASELINE, JSON.stringify({ total, files: sorted }, null, 2) + '\n');
  console.log(`✓ 디자인 기준선 갱신 — 위반 ${total}건 · 파일 ${Object.keys(sorted).length}개 (${BASELINE})`);
  process.exit(0);
}

if (!existsSync(BASELINE)) {
  console.error(`✗ 기준선(${BASELINE})이 없습니다 — npm run design:baseline 으로 만드세요.`);
  process.exit(1);
}
const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
const worse = Object.entries(counts)
  .map(([file, n]) => [file, n, base.files[file] ?? 0])
  .filter(([, n, was]) => n > was);

if (worse.length) {
  console.error('✗ 디자인 시스템 밖의 값이 늘었습니다 — 토큰 클래스(bg-paper, text-ink …)나 컴포넌트 클래스(.btn …)로 바꾸세요.');
  for (const [file, n, was] of worse) console.error(`   ${file}  ${was} → ${n}`);
  console.error(`   자세히: node design-system/check.mjs ${worse.map(([f]) => f).join(' ')}`);
  console.error('   규칙: design-system/DESIGN.md (값이 없으면 jsm-design-system 의 DESIGN.md 에 먼저 추가 → sync)');
  console.error('   파일을 옮기거나 이름만 바꾼 경우라면 npm run design:baseline 으로 기준선을 다시 쓰세요.');
  process.exit(1);
}

const done = Object.keys(base.files).filter((f) => !counts[f]).length;
console.log(`✓ 디자인 래칫 통과 — 위반 ${total}건 (기준선 ${base.total}) · 다 옮긴 파일 ${done}개`);
if (total < base.total) console.log('  위반이 줄었습니다. npm run design:baseline 으로 기준선을 낮춰 함께 커밋하세요.');
