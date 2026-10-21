import { Resend } from 'resend';
import { escapeHtml } from '@/lib/security';
import { BANK_INFO } from '@/lib/bank';
import { PRICE_TAX_NOTE } from '@/lib/website-packages';

const FROM = '쟁승메이드 <noreply@jaengseung-made.com>';
const ADMIN_EMAIL = 'bgg8988@gmail.com';
const SITE = 'https://jaengseung-made.com';

function resend() {
  return new Resend(process.env.RESEND_API_KEY);
}

/** 의뢰 접수 확인 — 고객에게 추적 링크 발송 */
export async function sendRequestReceivedEmail(opts: {
  name: string; email: string; service: string; publicToken: string;
}) {
  const { name, email, service, publicToken } = opts;
  await resend().emails.send({
    from: FROM,
    to: [email],
    subject: '[쟁승메이드] 의뢰가 접수되었습니다',
    html: `
      <h2>의뢰가 접수되었습니다</h2>
      <p>${escapeHtml(name)}님, <strong>${escapeHtml(service)}</strong> 의뢰가 정상 접수되었습니다.</p>
      <p>영업일 2일 내에 회신드리며, 아래 링크에서 진행 상태를 언제든 확인하실 수 있습니다.</p>
      <p><a href="${SITE}/track/${publicToken}">의뢰 진행 상태 확인하기</a></p>
      <hr />
      <p style="color:#666;font-size:12px;">이 링크는 본인 확인용입니다. 타인과 공유하지 마세요.</p>
    `,
  });
}

/** 견적 발송 — 고객에게 견적 링크 */
export async function sendQuoteSentEmail(opts: {
  clientName: string; clientEmail: string; quoteTitle: string; quoteToken: string; validUntil: string | null;
}) {
  const { clientName, clientEmail, quoteTitle, quoteToken, validUntil } = opts;
  await resend().emails.send({
    from: FROM,
    to: [clientEmail],
    subject: `[쟁승메이드] 견적서가 도착했습니다 — ${quoteTitle}`,
    html: `
      <h2>견적서를 보내드립니다</h2>
      <p>${escapeHtml(clientName)}님, 요청하신 건의 견적서가 준비되었습니다.</p>
      <p><a href="${SITE}/quote/${quoteToken}">견적서 확인하기</a></p>
      ${validUntil ? `<p style="color:#666;font-size:13px;">유효기간: ${escapeHtml(validUntil.slice(0, 10))}</p>` : ''}
      <p>견적서 페이지에서 바로 수락하시거나, 회신으로 문의 주세요.</p>
    `,
  });
}

/** 견적 수락/거절 — 관리자 알림 */
export async function sendQuoteDecisionEmail(opts: {
  decision: 'accepted' | 'rejected'; quoteTitle: string; clientName: string; total?: number;
}) {
  const { decision, quoteTitle, clientName, total } = opts;
  const label = decision === 'accepted' ? '수락' : '거절';
  await resend().emails.send({
    from: FROM,
    to: [ADMIN_EMAIL],
    subject: `[쟁승메이드] 견적 ${label} — ${quoteTitle}`,
    html: `
      <h2>고객이 견적을 ${label}했습니다</h2>
      <p>견적: ${escapeHtml(quoteTitle)} / 고객: ${escapeHtml(clientName)}</p>
      ${typeof total === 'number' ? `<p>수락 금액: ₩${total.toLocaleString('ko-KR')}</p>` : ''}
      <p><a href="${SITE}/admin/quotes">견적 관리로 이동</a></p>
    `,
  });
}

// ── 외주 진행 (계약 → 착수 → 납품 → 검수 → 잔금 → 완료) ─────────────────
// 단계 전환은 모두 관리자 처리 뒤 발송 (lib/project-phase.ts). 금액 표기 = VAT 포함 (2026-10-13 CEO 결정)

const won = (n: number | null) => `₩${(n ?? 0).toLocaleString('ko-KR')} (${PRICE_TAX_NOTE})`;
const kstDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' }) : '';

export type ProjectMailEvent =
  | 'contract' | 'deposit_confirmed' | 'delivered' | 'revision_confirmed' | 'balance_requested' | 'completed';

export interface ProjectMailContext {
  clientName: string;
  clientEmail: string;
  quoteTitle: string;
  quoteToken: string;
  depositAmount: number | null;
  balanceAmount: number | null;
  reviewDueAt?: string | null;
  deliveryNote?: string | null;
  freeRevisions?: number;
  revisionsUsed?: number;
}

const revisionsLeft = (c: ProjectMailContext) => Math.max(0, (c.freeRevisions ?? 0) - (c.revisionsUsed ?? 0));

const PROJECT_MAIL: Record<ProjectMailEvent, (c: ProjectMailContext) => { subject: string; body: string }> = {
  contract: (c) => ({
    subject: '계약이 체결되었습니다 — 착수금 입금 안내',
    body: `
      <p>착수금 <strong>${won(c.depositAmount)}</strong>을 아래 계좌로 입금해 주시면, 확인 후 제작을 시작합니다.</p>
      <p style="font-size:16px;"><strong>${BANK_INFO}</strong></p>
      <p>잔금 ${won(c.balanceAmount)}은 납품·검수 완료 후 안내드립니다.</p>`,
  }),
  deposit_confirmed: () => ({
    subject: '착수금 입금이 확인되었습니다 — 제작을 시작합니다',
    body: '<p>진행 단계는 아래 링크와 마이페이지 "발주·진행"에서 확인하실 수 있습니다.</p>',
  }),
  delivered: (c) => ({
    subject: '결과물이 납품되었습니다 — 검수를 부탁드립니다',
    body: `
      ${c.deliveryNote ? `<p style="white-space:pre-wrap;">${escapeHtml(c.deliveryNote)}</p>` : ''}
      <p>아래 링크에서 결과물을 확인하시고 <strong>${kstDate(c.reviewDueAt)}까지</strong> 검수 완료 또는 수정 요청을 남겨 주세요.</p>
      <p>남은 무상 수정 ${revisionsLeft(c)}회 · 이후 추가 수정은 유지보수 계약으로 진행됩니다.</p>
      <p style="color:#666;font-size:12px;">검수 기한이 지나면 검수 요청은 무효 처리되며, 담당자가 확인 후 안내드립니다.</p>`,
  }),
  revision_confirmed: (c) => ({
    subject: '수정 요청을 접수했습니다 — 반영 후 다시 납품드립니다',
    body: `<p>남은 무상 수정 ${revisionsLeft(c)}회 · 이후 추가 수정은 유지보수 계약으로 진행됩니다.</p>`,
  }),
  balance_requested: (c) => ({
    subject: '검수가 완료되었습니다 — 잔금 입금 안내',
    body: `
      <p>잔금 <strong>${won(c.balanceAmount)}</strong>을 아래 계좌로 입금해 주시면, 확인 후 프로젝트를 완료 처리합니다.</p>
      <p style="font-size:16px;"><strong>${BANK_INFO}</strong></p>`,
  }),
  completed: () => ({
    subject: '잔금 입금이 확인되었습니다 — 프로젝트 완료',
    body: '<p>함께해 주셔서 감사합니다. 이후 유지보수·추가 개발이 필요하시면 언제든 회신 주세요.</p>',
  }),
};

/** 외주 진행 안내 — 고객에게 */
export async function sendProjectEmail(event: ProjectMailEvent, c: ProjectMailContext) {
  const { subject, body } = PROJECT_MAIL[event](c);
  await resend().emails.send({
    from: FROM,
    to: [c.clientEmail],
    subject: `[쟁승메이드] ${subject} — ${c.quoteTitle}`,
    html: `
      <h2>${subject}</h2>
      <p>${escapeHtml(c.clientName)}님, <strong>${escapeHtml(c.quoteTitle)}</strong> 진행 안내드립니다.</p>
      ${body}
      <p><a href="${SITE}/quote/${c.quoteToken}">진행 현황 보기</a></p>
    `,
  });
}

/** 고객 검수 의견 접수 — 관리자 알림 (처리는 관리자가 확인 후) */
export async function sendReviewSubmittedEmail(opts: {
  decision: 'approve' | 'revision'; quoteTitle: string; clientName: string; comment: string | null;
}) {
  const { decision, quoteTitle, clientName, comment } = opts;
  const label = decision === 'approve' ? '검수 완료' : '수정 요청';
  await resend().emails.send({
    from: FROM,
    to: [ADMIN_EMAIL],
    subject: `[쟁승메이드] 고객 ${label} — ${quoteTitle}`,
    html: `
      <h2>고객이 ${label} 의견을 보냈습니다</h2>
      <p>견적: ${escapeHtml(quoteTitle)} / 고객: ${escapeHtml(clientName)}</p>
      ${comment ? `<p style="white-space:pre-wrap;">${escapeHtml(comment)}</p>` : ''}
      <p><a href="${SITE}/admin/quotes">견적 관리에서 확인 후 처리</a></p>
    `,
  });
}
