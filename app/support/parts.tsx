import type { SupportStatus } from '@/lib/support/constants';

// 게시판 공용 소품 — 상태 뱃지(--jsm-success/warn 토큰), 잠금 아이콘

export function StatusBadge({ status, label }: { status: SupportStatus; label: string }) {
  const style =
    status === 'answered'
      ? { background: 'var(--jsm-success-soft)', color: 'var(--jsm-success)' }
      : status === 'open'
        ? { background: 'var(--jsm-warn-soft)', color: 'var(--jsm-warn)' }
        : { background: 'var(--jsm-surface-alt)', color: 'var(--jsm-ink-soft)' };
  return (
    <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={style}>
      {label}
    </span>
  );
}

export function LockIcon({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-label="비밀글" className="shrink-0" style={{ color: 'var(--jsm-ink-faint)' }}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
