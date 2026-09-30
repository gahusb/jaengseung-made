import { describe, it, expect } from 'vitest';
import { cleanPath, cleanVisitorId, deviceOf, isBot, parseBeacon, referrerHost } from '../analytics/core';

describe('cleanPath', () => {
  it('쿼리·해시·끝 슬래시를 제거한다', () => {
    expect(cleanPath('/websites/brand/?utm_source=x#top')).toBe('/websites/brand');
    expect(cleanPath('/')).toBe('/');
  });
  it('관리자·API 경로는 수집하지 않는다', () => {
    expect(cleanPath('/admin/dashboard')).toBeNull();
    expect(cleanPath('/api/t')).toBeNull();
    expect(cleanPath('https://evil.com/x')).toBeNull();
    expect(cleanPath(123)).toBeNull();
  });
  it('개인 토큰 경로는 패턴으로 뭉친다', () => {
    expect(cleanPath('/track/abcd-1234')).toBe('/track/:token');
    expect(cleanPath('/quote/zz9')).toBe('/quote/:token');
    expect(cleanPath('/support/11111111-1111-1111-1111-111111111111')).toBe('/support/:id');
    expect(cleanPath('/support/new')).toBe('/support/new');
  });
});

describe('referrerHost', () => {
  it('외부 도메인만 남기고 www 를 뗀다', () => {
    expect(referrerHost('https://www.google.com/search?q=x')).toBe('google.com');
    expect(referrerHost('https://m.search.naver.com/')).toBe('m.search.naver.com');
  });
  it('자기 사이트·잘못된 값은 버린다', () => {
    expect(referrerHost('https://jaengseung-made.com/websites')).toBeNull();
    expect(referrerHost('https://www.jaengseung-made.com/')).toBeNull();
    expect(referrerHost('not a url')).toBeNull();
    expect(referrerHost(null)).toBeNull();
  });
});

describe('봇·기기 판별', () => {
  it('크롤러와 UA 없는 요청은 봇이다', () => {
    expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(isBot('Mozilla/5.0 (Windows NT 10.0) HeadlessChrome/120')).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1')).toBe(false);
  });
  it('모바일/데스크톱', () => {
    expect(deviceOf('Mozilla/5.0 (Linux; Android 14) Mobile Safari')).toBe('mobile');
    expect(deviceOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe('desktop');
  });
});

describe('parseBeacon', () => {
  it('정상 비콘을 정제한다', () => {
    const r = parseBeacon({ path: '/websites?x=1', vid: 'abcDEF12345678', ref: 'https://instagram.com/p/1', utm_source: ' insta ', utm_campaign: '' });
    expect(r).toEqual({ path: '/websites', visitorId: 'abcDEF12345678', referrerHost: 'instagram.com', utmSource: 'insta', utmCampaign: null });
  });
  it('형식이 이상한 방문자 ID 는 버리고, 수집 제외 경로는 null', () => {
    expect(cleanVisitorId('<script>')).toBeNull();
    expect(parseBeacon({ path: '/admin' })).toBeNull();
    expect(parseBeacon('x')).toBeNull();
  });
});
