import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SHOWCASE_SAMPLES, DEMO_INDUSTRIES, demoHref } from '../showcase-samples';
import { WEBSITE_PACKAGES, getPackage, formatPackagePrice } from '../website-packages';

const EXPECTED_SLUGS = [
  'bakery', 'corporate', 'dashboard', 'game',
  'interior', 'portfolio', 'reading', 'shopping',
];

describe('SHOWCASE_SAMPLES', () => {
  it('데모 8종의 slug가 정확히 존재한다', () => {
    expect(SHOWCASE_SAMPLES.map((s) => s.slug).sort()).toEqual([...EXPECTED_SLUGS].sort());
  });

  it('모든 항목에 title/description/tags/fakeDomain이 채워져 있다', () => {
    for (const s of SHOWCASE_SAMPLES) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(0);
      expect(s.tags.length).toBeGreaterThan(0);
      expect(s.fakeDomain).toMatch(/\./);
    }
  });

  it('데모 페이지 실체가 app/demo/[slug]에 존재한다', () => {
    for (const s of SHOWCASE_SAMPLES) {
      expect(demoHref(s.slug)).toBe(`/demo/${s.slug}`);
      expect(existsSync(join(process.cwd(), 'app', 'demo', s.slug, 'page.tsx'))).toBe(true);
    }
  });

  it('industry와 packageSlug는 정의된 값만 쓴다', () => {
    const industries = DEMO_INDUSTRIES.map((i) => i.key);
    for (const s of SHOWCASE_SAMPLES) {
      expect(industries).toContain(s.industry);
      expect(getPackage(s.packageSlug)).toBeDefined();
    }
  });
});

describe('WEBSITE_PACKAGES', () => {
  it('5개 패키지가 가격 오름차순이고 익스프레스는 99,000원 고정가다', () => {
    const prices = WEBSITE_PACKAGES.map((p) => p.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const express = getPackage('express')!;
    expect(express.price).toBe(99_000);
    expect(express.priceFrom).toBe(false);
    expect(WEBSITE_PACKAGES).toHaveLength(5);
  });

  it('대표 데모는 모두 실제 데모 slug다', () => {
    for (const p of WEBSITE_PACKAGES) {
      expect(p.demoSlugs.length).toBeGreaterThan(0);
      for (const d of p.demoSlugs) expect(EXPECTED_SLUGS).toContain(d);
    }
  });

  it('가격 표기 포맷', () => {
    expect(formatPackagePrice({ price: 99_000, priceFrom: false })).toBe('99,000원');
    expect(formatPackagePrice({ price: 1_100_000, priceFrom: true })).toBe('110만 원~');
    expect(formatPackagePrice({ price: 3_300_000, priceFrom: true })).toBe('330만 원~');
  });
});
