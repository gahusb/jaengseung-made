import { describe, expect, it } from 'vitest';
import { getClientIp, isPrivateAddress } from '../security';

function req(headers: Record<string, string>): Request {
  return new Request('https://app.jaengseung-made.com/api/contact', { headers });
}

describe('isPrivateAddress', () => {
  it.each(['10.0.0.5', '172.16.0.1', '172.31.255.254', '192.168.45.54', '127.0.0.1', '::1', '::ffff:172.18.0.2', 'fd12:3456::1', 'fe80::1'])(
    '%s 는 내부망',
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );

  it.each(['211.44.164.244', '172.15.0.1', '172.32.0.1', '8.8.8.8', '2001:db8::1', '::ffff:8.8.8.8', 'fd::1'])(
    '%s 는 공인',
    (ip) => expect(isPrivateAddress(ip)).toBe(false),
  );
});

describe('getClientIp', () => {
  it('Vercel·직접 연결: x-real-ip(공인)를 쓰고 꾸민 cf-connecting-ip 는 무시한다', () => {
    expect(getClientIp(req({ 'x-real-ip': '203.0.113.7', 'cf-connecting-ip': '1.1.1.1' }))).toBe('203.0.113.7');
  });

  it('Cloudflare 터널: x-real-ip 가 연결기(내부망)면 cf-connecting-ip 를 쓴다', () => {
    expect(getClientIp(req({ 'x-real-ip': '172.18.0.2', 'cf-connecting-ip': '203.0.113.7' }))).toBe('203.0.113.7');
  });

  it('터널 경유 방문자 둘은 서로 다른 IP 로 구분된다', () => {
    const a = getClientIp(req({ 'x-real-ip': '172.18.0.2', 'cf-connecting-ip': '203.0.113.7' }));
    const b = getClientIp(req({ 'x-real-ip': '172.18.0.2', 'cf-connecting-ip': '2001:db8::42' }));
    expect(a).not.toBe(b);
  });

  it('내부망 접속인데 cf-connecting-ip 가 없거나 형식이 틀리면 x-real-ip 를 쓴다', () => {
    expect(getClientIp(req({ 'x-real-ip': '192.168.45.10' }))).toBe('192.168.45.10');
    expect(getClientIp(req({ 'x-real-ip': '192.168.45.10', 'cf-connecting-ip': 'evil<script>' }))).toBe('192.168.45.10');
  });

  it('x-real-ip 가 없으면 x-forwarded-for 첫 값, 그것도 없으면 unknown', () => {
    expect(getClientIp(req({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }))).toBe('203.0.113.9');
    expect(getClientIp(req({}))).toBe('unknown');
  });
});
