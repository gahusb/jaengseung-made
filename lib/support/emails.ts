/** 문의 게시판 메일 — 새 글 관리자 알림 / 답변 등록 작성자 알림 (Resend).
 *  본문은 메일에 넣지 않는다(비밀글 보호). 링크로만 안내. */
import { Resend } from 'resend';
import { escapeHtml } from '@/lib/security';
import { categoryLabel } from './core';

const FROM = '쟁승메이드 <noreply@jaengseung-made.com>';
const ADMIN_EMAIL = 'bgg8988@gmail.com';
const SITE = 'https://jaengseung-made.com';

function resend() {
  return new Resend(process.env.RESEND_API_KEY);
}

export async function notifyAdminNewPost(opts: {
  id: string; title: string; category: string; author: string; isSecret: boolean;
}) {
  const { id, title, category, author, isSecret } = opts;
  await resend().emails.send({
    from: FROM,
    to: [ADMIN_EMAIL],
    subject: `[쟁승메이드] 게시판 새 문의: ${escapeHtml(title)}`,
    html: `
      <h2>문의 게시판에 새 글이 등록되었습니다</h2>
      <p><strong>분류:</strong> ${escapeHtml(categoryLabel(category))}${isSecret ? ' · 비밀글' : ''}</p>
      <p><strong>작성자:</strong> ${escapeHtml(author)}</p>
      <p><strong>제목:</strong> ${escapeHtml(title)}</p>
      <p><a href="${SITE}/admin/support?id=${id}">관리자 화면에서 답변하기</a></p>
    `,
  });
}

export async function notifyAuthorAnswered(opts: { to: string; id: string; title: string }) {
  const { to, id, title } = opts;
  await resend().emails.send({
    from: FROM,
    to: [to],
    subject: '[쟁승메이드] 문의하신 글에 답변이 등록되었습니다',
    html: `
      <h2>답변이 등록되었습니다</h2>
      <p>문의하신 글 <strong>${escapeHtml(title)}</strong>에 답변을 남겼습니다.</p>
      <p><a href="${SITE}/support/${id}">답변 확인하기</a></p>
      <p style="color:#666;font-size:12px;">비밀글은 작성 시 입력한 비밀번호(또는 로그인)로 확인할 수 있습니다.</p>
    `,
  });
}
