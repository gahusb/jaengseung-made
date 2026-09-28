'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KOR_BODY, KOR_TIGHT } from '@/app/components/ui-kit';
import { SUPPORT_CATEGORIES, SUPPORT_LIMITS, type SupportCategory } from '@/lib/support/constants';
import { trackEvent } from '@/lib/gtag';

// 문의 글쓰기 폼 — 회원: 분류·제목·내용·비밀글 / 비회원: + 이름·비밀번호·이메일(선택)·개인정보 동의
// honeypot(website) 필드는 화면 밖으로 숨긴다.

const INPUT = 'w-full rounded-lg px-4 py-3 text-sm outline-none transition-colors focus:border-[var(--jsm-accent)]';
const INPUT_STYLE = { background: 'var(--jsm-surface-alt)', border: '1px solid var(--jsm-line)', color: 'var(--jsm-ink)', ...KOR_BODY } as const;

function Label({ htmlFor, children, optional }: { htmlFor: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
      {children}
      {optional && <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--jsm-ink-faint)' }}>선택</span>}
    </label>
  );
}

export default function SupportWriteForm({ isMember, initialCategory }: { isMember: boolean; initialCategory: SupportCategory }) {
  const router = useRouter();
  const [category, setCategory] = useState<SupportCategory>(initialCategory);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isSecret, setIsSecret] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [guestPassword, setGuestPassword] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, title, body, isSecret, guestName, guestPassword, guestEmail, privacyAgreed, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? '등록 중 오류가 발생했습니다.');
        setSubmitting(false);
        return;
      }
      trackEvent('generate_lead', { event_category: 'support', event_label: category });
      if (!data?.id) {
        router.push('/support');
        return;
      }
      // 비회원 비밀글은 방금 쓴 비밀번호로 바로 열어 준다
      if (!isMember && isSecret) {
        await fetch(`/api/support/${data.id}/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: guestPassword }),
        }).catch(() => undefined);
      }
      router.push(`/support/${data.id}`);
      router.refresh();
    } catch {
      setError('네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      {/* 분류 */}
      <fieldset>
        <legend className="mb-2 block text-sm font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>분류</legend>
        <div className="flex flex-wrap gap-2">
          {SUPPORT_CATEGORIES.map((c) => {
            const on = category === c.key;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={on}
                onClick={() => setCategory(c.key)}
                className="rounded-full border px-4 py-2 text-sm font-medium"
                style={{
                  background: on ? 'var(--jsm-accent-soft)' : 'var(--jsm-surface)',
                  borderColor: on ? 'var(--jsm-accent)' : 'var(--jsm-line)',
                  color: on ? 'var(--jsm-accent)' : 'var(--jsm-ink-soft)',
                  ...KOR_BODY,
                }}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {!isMember && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sp-name">이름</Label>
            <input id="sp-name" className={INPUT} style={INPUT_STYLE} value={guestName} maxLength={SUPPORT_LIMITS.NAME} onChange={(e) => setGuestName(e.target.value)} autoComplete="name" required />
          </div>
          <div>
            <Label htmlFor="sp-pw">비밀번호</Label>
            <input id="sp-pw" type="password" className={INPUT} style={INPUT_STYLE} value={guestPassword} minLength={SUPPORT_LIMITS.PASSWORD_MIN} maxLength={SUPPORT_LIMITS.PASSWORD_MAX} onChange={(e) => setGuestPassword(e.target.value)} autoComplete="new-password" placeholder={`${SUPPORT_LIMITS.PASSWORD_MIN}자 이상`} required />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="sp-email" optional>답변 알림 이메일</Label>
            <input id="sp-email" type="email" className={INPUT} style={INPUT_STYLE} value={guestEmail} maxLength={SUPPORT_LIMITS.EMAIL} onChange={(e) => setGuestEmail(e.target.value)} autoComplete="email" placeholder="입력하면 답변 등록 시 알려 드립니다" />
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="sp-title">제목</Label>
        <input id="sp-title" className={INPUT} style={INPUT_STYLE} value={title} maxLength={SUPPORT_LIMITS.TITLE} onChange={(e) => setTitle(e.target.value)} required />
      </div>

      <div>
        <Label htmlFor="sp-body">내용</Label>
        <textarea
          id="sp-body"
          className={`${INPUT} min-h-[200px] resize-y leading-relaxed`}
          style={INPUT_STYLE}
          value={body}
          maxLength={SUPPORT_LIMITS.BODY}
          onChange={(e) => setBody(e.target.value)}
          placeholder="원하시는 사이트·기능, 참고 사이트, 희망 일정 등을 적어 주시면 더 정확히 답변드릴 수 있습니다."
          required
        />
        <p className="mt-1.5 text-right text-xs" style={{ color: 'var(--jsm-ink-faint)' }}>
          {body.length.toLocaleString()} / {SUPPORT_LIMITS.BODY.toLocaleString()}
        </p>
      </div>

      {/* honeypot — 사람에게 보이지 않음 */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="sp-website">website</label>
        <input id="sp-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>

      <div className="space-y-3 border-t pt-6" style={{ borderColor: 'var(--jsm-line)' }}>
        <label className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--jsm-accent)]" checked={isSecret} onChange={(e) => setIsSecret(e.target.checked)} />
          <span>
            비밀글로 작성
            <span className="block text-xs" style={{ color: 'var(--jsm-ink-faint)' }}>
              {isMember ? '본인과 관리자만 볼 수 있습니다.' : '비밀번호를 아는 사람과 관리자만 볼 수 있습니다.'}
            </span>
          </span>
        </label>
        {!isMember && (
          <label className="flex items-start gap-2.5 text-sm" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--jsm-accent)]" checked={privacyAgreed} onChange={(e) => setPrivacyAgreed(e.target.checked)} />
            <span>
              개인정보 수집·이용 동의 (필수)
              <span className="block text-xs break-keep" style={{ color: 'var(--jsm-ink-faint)' }}>
                수집 항목: 이름, 이메일(선택) · 목적: 문의 답변 · 보유 기간: 글 삭제 시까지.{' '}
                <Link href="/legal/privacy" className="underline">개인정보처리방침</Link>
              </span>
            </span>
          </label>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg px-4 py-3 text-sm" style={{ background: 'var(--jsm-warn-soft)', color: 'var(--jsm-warn)', ...KOR_BODY }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg py-3.5 font-semibold text-white transition-colors hover:bg-[var(--jsm-accent-hover)] disabled:opacity-60"
        style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}
      >
        {submitting ? '등록 중…' : '문의 등록'}
      </button>
    </form>
  );
}
