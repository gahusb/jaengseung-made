/** 예시 사이트(데모) 단일 소스. 데모 실체는 app/demo/[slug], 썸네일은 public/demos/[slug].webp
 *  (scripts/capture-demos.mjs 로 생성). 홈 히어로 · /websites 갤러리 · 패키지 상세가 모두 이 파일을 참조한다. */
import type { PackageSlug } from './website-packages';

export type DemoIndustry = 'local' | 'company' | 'commerce' | 'content';

export const DEMO_INDUSTRIES: { key: DemoIndustry; label: string }[] = [
  { key: 'local', label: '가게·브랜드' },
  { key: 'company', label: '기업·개인' },
  { key: 'commerce', label: '쇼핑·서비스' },
  { key: 'content', label: '콘텐츠·홍보' },
];

export type ShowcaseSample = {
  slug: string;
  title: string;
  description: string;
  tags: string[];
  industry: DemoIndustry;
  /** 이 디자인에 대응하는 패키지 */
  packageSlug: PackageSlug;
  /** 히어로 브라우저 프레임 주소창 표시용 가상 도메인 */
  fakeDomain: string;
};

export const SHOWCASE_SAMPLES: ShowcaseSample[] = [
  { slug: 'bakery', title: '베이커리 브랜드', description: '메뉴·매장·브랜드 스토리를 담은 동네 가게 사이트.', tags: ['브랜드', '로컬'], industry: 'local', packageSlug: 'brand', fakeDomain: 'bakery-maison.kr' },
  { slug: 'corporate', title: '기업 홈페이지', description: 'IT 기업 소개·서비스·문의까지 담은 공식 홈페이지.', tags: ['기업', 'SEO'], industry: 'company', packageSlug: 'brand', fakeDomain: 'techsolution.co.kr' },
  { slug: 'shopping', title: '쇼핑몰', description: '상품 목록·상세·장바구니 흐름을 갖춘 자사몰.', tags: ['커머스', '결제 흐름'], industry: 'commerce', packageSlug: 'commerce', fakeDomain: 'my-atelier.shop' },
  { slug: 'interior', title: '인테리어 업체', description: '시공 사례 중심의 갤러리형 업체 사이트.', tags: ['갤러리', '사례'], industry: 'local', packageSlug: 'brand', fakeDomain: 'studio-interior.kr' },
  { slug: 'dashboard', title: '관리자 대시보드', description: '지표 카드·차트·표로 구성한 업무용 대시보드.', tags: ['대시보드', '차트'], industry: 'commerce', packageSlug: 'webapp', fakeDomain: 'admin.mybiz.app' },
  { slug: 'portfolio', title: '개인 포트폴리오', description: '작업물·경력·연락처를 담은 개인 포트폴리오.', tags: ['개인', '포트폴리오'], industry: 'company', packageSlug: 'brand', fakeDomain: 'kim-designer.me' },
  { slug: 'game', title: '게임 프로모션', description: '출시 게임을 소개하는 인터랙티브 홍보 페이지.', tags: ['프로모션', '랜딩'], industry: 'content', packageSlug: 'landing', fakeDomain: 'nexus-arena.gg' },
  { slug: 'reading', title: '독서 기록 노트', description: '책 소개·기록 중심의 콘텐츠 페이지.', tags: ['콘텐츠', '블로그'], industry: 'content', packageSlug: 'landing', fakeDomain: 'reading-note.blog' },
];

export function demoHref(slug: string): string {
  return `/demo/${slug}`;
}

export function demoThumb(slug: string): string {
  return `/demos/${slug}.webp`;
}

export function getSample(slug: string): ShowcaseSample | undefined {
  return SHOWCASE_SAMPLES.find((s) => s.slug === slug);
}
