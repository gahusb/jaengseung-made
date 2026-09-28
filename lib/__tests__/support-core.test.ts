import { describe, it, expect, beforeAll } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  createUnlockToken,
  verifyUnlockToken,
  canViewPost,
  isAuthor,
  maskName,
  toListItem,
  validateNewPost,
  UNLOCK_TTL_MS,
  type SupportPostRow,
  type Viewer,
} from '../support/core';

beforeAll(() => {
  process.env.ADMIN_JWT_SECRET = 'test-secret';
});

const ANON: Viewer = { userId: null, isAdmin: false, unlocked: false };

function post(over: Partial<SupportPostRow> = {}): SupportPostRow {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    category: 'website',
    title: '견적 문의',
    body: '브랜드 사이트 견적이 궁금합니다.',
    is_secret: true,
    user_id: null,
    guest_name: '홍길동',
    guest_email: null,
    guest_password_hash: 'x',
    status: 'open',
    answer: null,
    answered_at: null,
    created_at: '2026-09-28T00:00:00Z',
    ...over,
  };
}

describe('비밀번호 해시', () => {
  it('같은 비밀번호만 통과하고 매번 다른 salt를 쓴다', () => {
    const h1 = hashPassword('abcd1234');
    const h2 = hashPassword('abcd1234');
    expect(h1).not.toBe(h2);
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('abcd1234', h1)).toBe(true);
    expect(verifyPassword('abcd1235', h1)).toBe(false);
    expect(verifyPassword('abcd1234', null)).toBe(false);
    expect(verifyPassword('abcd1234', 'garbage')).toBe(false);
  });
});

describe('열람 토큰', () => {
  const id = post().id;
  it('같은 글에서만, 만료 전까지만 유효하다', () => {
    const now = 1_000_000;
    const t = createUnlockToken(id, now);
    expect(verifyUnlockToken(id, t, now + 1000)).toBe(true);
    expect(verifyUnlockToken('22222222-2222-2222-2222-222222222222', t, now + 1000)).toBe(false);
    expect(verifyUnlockToken(id, t, now + UNLOCK_TTL_MS + 1)).toBe(false);
  });
  it('서명이나 만료시각을 바꾸면 거부한다', () => {
    const now = 1_000_000;
    const [exp, sig] = createUnlockToken(id, now).split('.');
    expect(verifyUnlockToken(id, `${Number(exp) + 999999}.${sig}`, now)).toBe(false);
    expect(verifyUnlockToken(id, `${exp}.AAAA`, now)).toBe(false);
    expect(verifyUnlockToken(id, undefined, now)).toBe(false);
  });
});

describe('권한', () => {
  it('공개글은 누구나 본다', () => {
    expect(canViewPost(post({ is_secret: false }), ANON)).toBe(true);
  });
  it('비회원 비밀글은 관리자·비밀번호 확인자만 본다', () => {
    const p = post();
    expect(canViewPost(p, ANON)).toBe(false);
    expect(canViewPost(p, { ...ANON, unlocked: true })).toBe(true);
    expect(canViewPost(p, { ...ANON, isAdmin: true })).toBe(true);
    // 다른 회원은 못 본다
    expect(canViewPost(p, { ...ANON, userId: 'u1' })).toBe(false);
  });
  it('회원 비밀글은 본인·관리자만 보고, 열람 토큰으로는 못 연다', () => {
    const p = post({ user_id: 'u1', guest_name: null, guest_password_hash: null });
    expect(canViewPost(p, { ...ANON, userId: 'u1' })).toBe(true);
    expect(canViewPost(p, { ...ANON, userId: 'u2' })).toBe(false);
    expect(canViewPost(p, { ...ANON, unlocked: true })).toBe(false);
    expect(isAuthor(p, { ...ANON, unlocked: true })).toBe(false);
  });
});

describe('목록 마스킹', () => {
  it('비밀글 제목과 작성자 이름을 가린다', () => {
    const item = toListItem(post(), ANON);
    expect(item.title).toBe('비밀글입니다');
    expect(item.author).toBe('홍**');
    expect(item).not.toHaveProperty('body');
  });
  it('내 회원 글은 목록에서 제목이 보인다', () => {
    const item = toListItem(post({ user_id: 'u1' }), { ...ANON, userId: 'u1' });
    expect(item.title).toBe('견적 문의');
    expect(item.is_mine).toBe(true);
    expect(item.author).toBe('회원');
  });
  it('maskName', () => {
    expect(maskName('김')).toBe('김**');
    expect(maskName('Kim')).toBe('K**');
    expect(maskName('  ')).toBe('익명');
  });
});

describe('입력 검증', () => {
  const base = { category: 'website', title: '제목', body: '열 글자 이상의 본문입니다', guestName: '홍길동', guestPassword: '1234', privacyAgreed: true };
  it('비회원 정상 입력은 통과하고 비밀글이 기본이다', () => {
    const r = validateNewPost(base, false);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.isSecret).toBe(true);
  });
  it('비회원은 이름·비밀번호·동의가 필수다', () => {
    expect(validateNewPost({ ...base, guestName: '' }, false).ok).toBe(false);
    expect(validateNewPost({ ...base, guestPassword: '12' }, false).ok).toBe(false);
    expect(validateNewPost({ ...base, privacyAgreed: false }, false).ok).toBe(false);
    expect(validateNewPost({ ...base, guestEmail: 'not-mail' }, false).ok).toBe(false);
  });
  it('회원은 guest 필드를 무시한다', () => {
    const r = validateNewPost({ title: '제목', body: '열 글자 이상의 본문입니다', guestName: 'x' }, true);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.guestName).toBeNull();
  });
  it('짧은 본문·알 수 없는 카테고리 처리', () => {
    expect(validateNewPost({ ...base, body: '짧음' }, false).ok).toBe(false);
    const r = validateNewPost({ ...base, category: 'hack' }, false);
    expect(r.ok && r.value.category).toBe('etc');
  });
});
