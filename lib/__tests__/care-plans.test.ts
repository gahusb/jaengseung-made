import { describe, expect, it } from 'vitest';
import { CARE_CHAT_PLANS, CARE_CONTENT_PLANS, carePlanParam, formatWon, parseCarePlanParam, recommendCare } from '../care-plans';

describe('운영 대행 구성 찾기', () => {
  it('아무것도 고르지 않으면 빈 구성', () => {
    const r = recommendCare({});
    expect(r.plans).toEqual([]);
    expect(r.monthly).toBe(0);
  });

  it('답장이 밀리면 운영형, 예약·주문 문의가 있으면 연동형이 이긴다', () => {
    expect(recommendCare({ replyLate: true }).plans.map((p) => p.key)).toEqual(['operate']);
    expect(recommendCare({ replyLate: true, bookings: true }).plans.map((p) => p.key)).toEqual(['connect']);
  });

  it('쇼츠를 원하면 스탠다드, 게시물만이면 라이트', () => {
    expect(recommendCare({ noPosts: true }).plans.map((p) => p.key)).toEqual(['light']);
    expect(recommendCare({ noPosts: true, wantShorts: true }).plans.map((p) => p.key)).toEqual(['standard']);
  });

  it('상담과 콘텐츠를 함께 맡기면 월 이용료 10% 할인', () => {
    const r = recommendCare({ replyLate: true, wantShorts: true });
    expect(r.bundle).toBe(true);
    expect(r.monthlySum).toBe(99_000 + 399_000);
    expect(r.monthly).toBe(448_200);
    expect(r.once).toBe(390_000 + 99_000);
    expect(r.perDay).toBe(14_940);
  });

  it('연동형은 처음 한 번 금액이 "부터"', () => {
    const r = recommendCare({ bookings: true, noPosts: true });
    expect(r.onceFrom).toBe(true);
    expect(r.monthly).toBe(Math.round((199_000 + 199_000) * 0.9));
  });

  it('월 이용료가 없는 입문은 묶음 할인 대상이 아니다', () => {
    const r = parseCarePlanParam('starter,light');
    expect(r.bundle).toBe(false);
    expect(r.monthly).toBe(199_000);
  });
});

describe('문의 페이지 프리필 파라미터', () => {
  it('왕복한다', () => {
    const r = recommendCare({ replyLate: true, noPosts: true });
    expect(carePlanParam(r)).toBe('operate,light');
    expect(parseCarePlanParam('operate,light').plans.map((p) => p.key)).toEqual(['operate', 'light']);
  });

  it('모르는 키는 버리고 줄마다 하나만 받는다', () => {
    expect(parseCarePlanParam('operate,hack,connect,pro').plans.map((p) => p.key)).toEqual(['operate', 'pro']);
    expect(parseCarePlanParam(undefined).plans).toEqual([]);
  });
});

describe('가격 표기', () => {
  it('원 단위 쉼표', () => {
    expect(formatWon(99_000)).toBe('99,000원');
  });

  it('상품 키가 겹치지 않는다', () => {
    const keys = [...CARE_CHAT_PLANS, ...CARE_CONTENT_PLANS].map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
