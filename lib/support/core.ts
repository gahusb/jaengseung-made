/** 문의 게시판 핵심 로직 — 순수 함수(해시·토큰·권한·마스킹·검증). API·서버 컴포넌트가 공유한다.
 *  DB 접근은 하지 않는다(테스트 가능). 테이블: support_posts (supabase/migrations/2026-09-28-support-board.sql) */
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import {
  SUPPORT_LIMITS,
  UNLOCK_TTL_MS,
  isCategory,
  type SupportCategory,
  type SupportStatus,
} from './constants';

export * from './constants';

export interface SupportPostRow {
  id: string;
  category: SupportCategory;
  title: string;
  body: string;
  is_secret: boolean;
  user_id: string | null;
  guest_name: string | null;
  guest_email: string | null;
  guest_password_hash: string | null;
  status: SupportStatus;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
}

/** 목록 응답 — 본문·연락처·해시는 절대 포함하지 않는다 */
export interface SupportListItem {
  id: string;
  category: SupportCategory;
  title: string;
  author: string;
  is_secret: boolean;
  status: SupportStatus;
  created_at: string;
  is_mine: boolean;
}

/* ─── 비밀번호 (scrypt + salt) ─────────────────────────────── */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('base64url');
  const hash = scryptSync(password, salt, 32).toString('base64url');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [algo, salt, hash] = stored.split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

/* ─── 비회원 열람 토큰 (HMAC, 쿠키 저장) ───────────────────── */

function secret(): string {
  const s = process.env.ADMIN_JWT_SECRET;
  if (!s) throw new Error('ADMIN_JWT_SECRET is not set');
  return s;
}

export function unlockCookieName(postId: string): string {
  return `sv_${postId.replace(/-/g, '')}`;
}

export function createUnlockToken(postId: string, now = Date.now()): string {
  const exp = now + UNLOCK_TTL_MS;
  const sig = createHmac('sha256', secret()).update(`support:${postId}:${exp}`).digest('base64url');
  return `${exp}.${sig}`;
}

export function verifyUnlockToken(postId: string, token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [expStr, sig] = token.split('.');
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || !sig || now >= exp) return false;
  try {
    const expected = createHmac('sha256', secret()).update(`support:${postId}:${exp}`).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/* ─── 권한 판정 ───────────────────────────────────────────── */

export interface Viewer {
  userId: string | null;
  isAdmin: boolean;
  /** 비회원 비밀번호 확인으로 받은 열람 토큰이 유효한지 */
  unlocked: boolean;
}

/** 작성자 본인 여부 (회원: user_id 일치 / 비회원: 비밀번호 확인 완료) */
export function isAuthor(post: Pick<SupportPostRow, 'user_id'>, viewer: Viewer): boolean {
  if (post.user_id) return viewer.userId === post.user_id;
  return viewer.unlocked;
}

export function canViewPost(post: Pick<SupportPostRow, 'is_secret' | 'user_id'>, viewer: Viewer): boolean {
  if (!post.is_secret) return true;
  return viewer.isAdmin || isAuthor(post, viewer);
}

/* ─── 마스킹 ─────────────────────────────────────────────── */

/** "홍길동" → "홍**", "Kim" → "K**" */
export function maskName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length === 0) return '익명';
  return chars[0] + '*'.repeat(Math.max(2, chars.length - 1));
}

export function authorLabel(post: Pick<SupportPostRow, 'user_id' | 'guest_name'>): string {
  if (post.user_id) return '회원';
  return maskName(post.guest_name ?? '');
}

export function toListItem(post: SupportPostRow, viewer: Viewer): SupportListItem {
  const mine = viewer.userId !== null && post.user_id === viewer.userId;
  const visible = canViewPost(post, viewer) || mine;
  return {
    id: post.id,
    category: post.category,
    title: visible ? post.title : '비밀글입니다',
    author: authorLabel(post),
    is_secret: post.is_secret,
    status: post.status,
    created_at: post.created_at,
    is_mine: mine,
  };
}

/* ─── 입력 검증 ──────────────────────────────────────────── */

export interface NewPostInput {
  category: SupportCategory;
  title: string;
  body: string;
  isSecret: boolean;
  guestName: string | null;
  guestEmail: string | null;
  guestPassword: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // 제어문자 제거(개행·탭은 유지) 후 길이 제한
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}

/** 작성 입력 검증. 로그인 회원이면 guest 필드는 무시한다. */
export function validateNewPost(
  raw: Record<string, unknown>,
  isMember: boolean,
): { ok: true; value: NewPostInput } | { ok: false; error: string } {
  const category = isCategory(raw.category) ? raw.category : 'etc';
  const title = clean(raw.title, SUPPORT_LIMITS.TITLE);
  const body = clean(raw.body, SUPPORT_LIMITS.BODY);
  const isSecret = raw.isSecret !== false;

  if (!title) return { ok: false, error: '제목을 입력해 주세요.' };
  if (body.length < SUPPORT_LIMITS.BODY_MIN) return { ok: false, error: `내용을 ${SUPPORT_LIMITS.BODY_MIN}자 이상 입력해 주세요.` };

  if (isMember) {
    return { ok: true, value: { category, title, body, isSecret, guestName: null, guestEmail: null, guestPassword: null } };
  }

  const guestName = clean(raw.guestName, SUPPORT_LIMITS.NAME);
  const guestEmail = clean(raw.guestEmail, SUPPORT_LIMITS.EMAIL);
  const guestPassword = typeof raw.guestPassword === 'string' ? raw.guestPassword : '';

  if (!guestName) return { ok: false, error: '이름을 입력해 주세요.' };
  if (guestPassword.length < SUPPORT_LIMITS.PASSWORD_MIN || guestPassword.length > SUPPORT_LIMITS.PASSWORD_MAX) {
    return { ok: false, error: `비밀번호는 ${SUPPORT_LIMITS.PASSWORD_MIN}~${SUPPORT_LIMITS.PASSWORD_MAX}자로 입력해 주세요.` };
  }
  if (guestEmail && !EMAIL_RE.test(guestEmail)) return { ok: false, error: '이메일 형식을 확인해 주세요.' };
  if (raw.privacyAgreed !== true) return { ok: false, error: '개인정보 수집·이용에 동의해 주세요.' };

  return {
    ok: true,
    value: { category, title, body, isSecret, guestName, guestEmail: guestEmail || null, guestPassword },
  };
}

/** 스팸 대응용 IP 해시 — 원문 IP는 저장하지 않는다 */
export function hashIp(ip: string): string {
  return createHash('sha256').update(`${ip}:${process.env.ADMIN_JWT_SECRET ?? ''}`).digest('hex').slice(0, 32);
}

export function isUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
