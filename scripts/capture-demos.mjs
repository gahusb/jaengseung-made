// 예시 사이트 썸네일 캡처 — public/demos/{slug}.webp (1200x750, 16:10)
// 사용법: dev 서버 실행 후  node scripts/capture-demos.mjs [baseUrl]
//   기본 baseUrl = http://localhost:3000 · Chrome 설치 필요(CHROME_PATH로 경로 지정 가능)
//   dev 서버는 좌하단 개발 표시가 찍히므로 `next build && next start` 상태에서 캡처 권장
// 데모 상단 "쟁승메이드 웹사이트 제작 보기" 배너(44px)는 잘라내고, ?shot=1 로 플로팅 CTA를 숨긴다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:3000';
const chrome = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const src = readFileSync(join(process.cwd(), 'lib/showcase-samples.ts'), 'utf8');
const slugs = [...src.matchAll(/\{ slug: '([a-z]+)'/g)].map((m) => m[1]);
const BANNER = 44;
const W = 1440;
const H = 900;

const profile = join(tmpdir(), 'jsm-capture-chrome').split('\\').join('/');
mkdirSync('public/demos', { recursive: true });

async function waitForFile(path, timeoutMs = 30000) {
  const start = Date.now();
  let last = -1;
  while (Date.now() - start < timeoutMs) {
    if (existsSync(path)) {
      const size = statSync(path).size;
      if (size > 0 && size === last) return;
      last = size;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`screenshot not written: ${path}`);
}
for (const slug of slugs) {
  // Windows Chrome은 역슬래시 경로·기본 프로필에서 스크린샷을 조용히 실패하므로 슬래시 경로 + 전용 프로필 사용
  const tmp = join(tmpdir(), `demo-${slug}.png`).split('\\').join('/');
  execFileSync(chrome, [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run',
    `--user-data-dir=${profile}-${slug}`, // 슬러그별 프로필 — 직전 인스턴스 종료 전 프로필 잠금(exit 21) 회피
    `--window-size=${W},${H + BANNER}`,
    '--virtual-time-budget=6000', // 진입 페이드 애니메이션이 끝난 뒤 캡처
    `--screenshot=${tmp}`, `${base}/demo/${slug}?shot=1`,
  ], { stdio: 'ignore' });
  // Windows에서는 chrome.exe 런처가 스크린샷 기록 전에 반환될 수 있어 파일 크기가 안정될 때까지 대기
  await waitForFile(tmp);
  // 헤드리스 창 크기와 실제 캡처 크기가 몇 px 다를 수 있어 메타데이터 기준으로 자른다
  const meta = await sharp(tmp).metadata();
  await sharp(tmp)
    .extract({ left: 0, top: BANNER, width: meta.width, height: meta.height - BANNER })
    .resize(1200, 750, { fit: 'cover', position: 'top' })
    .webp({ quality: 74 })
    .toFile(`public/demos/${slug}.webp`);
  rmSync(tmp, { force: true });
  console.log('captured', slug);
}
