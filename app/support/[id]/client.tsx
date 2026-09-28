'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { KOR_BODY } from '@/app/components/ui-kit';

// 상세 페이지 클라이언트 조각 — 비회원 비밀번호 확인 폼 / 작성자 삭제 버튼

export function UnlockForm({ id }: { id: string }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError('');
    const res = await fetch(`/api/support/${id}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (res?.ok) {
      router.refresh();
      return;
    }
    const data = await res?.json().catch(() => ({}));
    setError(data?.error ?? '확인 중 오류가 발생했습니다.');
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label htmlFor="unlock-pw" className="sr-only">비밀번호</label>
      <input
        id="unlock-pw"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        placeholder="비밀번호"
        className="w-full rounded-lg px-4 py-3 text-center text-sm outline-none focus:border-[var(--jsm-accent)]"
        style={{ background: 'var(--jsm-surface-alt)', border: '1px solid var(--jsm-line)', color: 'var(--jsm-ink)' }}
      />
      {error && (
        <p role="alert" className="text-xs" style={{ color: 'var(--jsm-warn)', ...KOR_BODY }}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !password}
        className="w-full rounded-lg py-3 text-sm font-semibold text-white hover:bg-[var(--jsm-accent-hover)] disabled:opacity-60"
        style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}
      >
        {busy ? '확인 중…' : '확인'}
      </button>
    </form>
  );
}

export function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (busy || !window.confirm('이 문의를 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    setBusy(true);
    const res = await fetch(`/api/support/${id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) {
      router.push('/support');
      router.refresh();
      return;
    }
    const data = await res?.json().catch(() => ({}));
    window.alert(data?.error ?? '삭제 중 오류가 발생했습니다.');
    setBusy(false);
  }

  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={busy}
      className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-[var(--jsm-surface)] disabled:opacity-60"
      style={{ borderColor: 'var(--jsm-line)', color: 'var(--jsm-ink-soft)', ...KOR_BODY }}
    >
      {busy ? '삭제 중…' : '삭제'}
    </button>
  );
}
