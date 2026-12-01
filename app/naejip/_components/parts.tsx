/** 내집노트 표시 부품 — 서버·클라이언트 양쪽에서 쓴다 (상태 → 배지 색은 DESIGN.md 「상태 → 색 매핑」) */
import Link from 'next/link';
import { LEDGER_STATUS_LABEL, sourceText, type LedgerStatus } from '@/lib/naejip/constants';
import { dDayLabel } from '@/lib/naejip/dates';
import { formatKoreanUnits, formatWon } from '@/lib/naejip/format';

const STATUS_BADGE: Record<LedgerStatus, string> = {
  fixed: 'badge badge-success',
  calculated: 'badge',
  to_confirm: 'badge badge-warn',
  awaiting_quote: 'badge badge-warn',
};

export function StatusBadge({ status }: { status: LedgerStatus }) {
  return <span className={STATUS_BADGE[status]}>{LEDGER_STATUS_LABEL[status]}</span>;
}

/** 금액 — 비어 있으면 「금액 미정」 */
export function Money({ value, units = false }: { value: number | null; units?: boolean }) {
  if (value === null) return <span className="badge badge-warn">금액 미정</span>;
  return (
    <span className="tabular-nums whitespace-nowrap">
      {formatWon(value)}
      {units && Math.abs(value) >= 10_000 && <span className="ml-2 text-caption text-ink-3">{formatKoreanUnits(value)}</span>}
    </span>
  );
}

/** 출처 · 기준일 (완료 조건 5) */
export function Source({ source, asOf }: { source: string | null; asOf: string | null }) {
  return <span className="text-caption text-ink-3">{sourceText(source, asOf)}</span>;
}

/** 남은 날 배지 — 7일 안이면 처리할 일(warn) */
export function DDay({ daysLeft, done = false }: { daysLeft: number; done?: boolean }) {
  if (done) return <span className="badge badge-success">완료</span>;
  const cls = daysLeft < 0 ? 'badge' : daysLeft <= 7 ? 'badge badge-warn' : 'badge';
  return <span className={`${cls} tabular-nums`}>{dDayLabel(daysLeft)}</span>;
}

export function PageTitle({ title, lead }: { title: string; lead?: string }) {
  return (
    <div className="mb-8">
      <h1 className="font-display text-h2 text-ink">{title}</h1>
      {lead && <p className="mt-2 max-w-prose text-body-sm text-ink-2">{lead}</p>}
    </div>
  );
}

export function NotInvited({ email }: { email: string }) {
  return (
    <div className="max-w-prose">
      <PageTitle title="초대받은 계정만 쓸 수 있습니다" />
      <div className="notice">
        <p className="text-body-sm">
          내집노트는 지금 시험 운영 중이라 초대받은 계정만 쓸 수 있습니다. 지금 로그인한 계정은 {email} 입니다.
        </p>
      </div>
    </div>
  );
}

export function NeedHome() {
  return (
    <div className="notice max-w-prose">
      <p className="text-body-sm">
        먼저 홈에서 집을 만들어 주세요. <Link className="link" href="/naejip">홈으로 가기</Link>
      </p>
    </div>
  );
}
