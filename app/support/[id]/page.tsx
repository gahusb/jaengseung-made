import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { KOR_BODY, KOR_TIGHT } from '@/app/components/ui-kit';
import { SUPPORT_STATUS_LABEL, authorLabel, canViewPost, categoryLabel, isAuthor, isUuid } from '@/lib/support/core';
import { fetchPost, getViewer } from '@/lib/support/server';
import { LockIcon, StatusBadge } from '../parts';
import { DeleteButton, UnlockForm } from './client';

// 문의 글 상세 — 권한 판정은 서버에서. 비밀글이면 비회원 비밀번호 확인 / 회원 로그인 안내.

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '문의 게시판',
  robots: { index: false, follow: false },
};

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default async function SupportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const post = await fetchPost(id);
  if (!post) notFound();

  const viewer = await getViewer(id);
  const visible = canViewPost(post, viewer);

  return (
    <section style={{ background: 'var(--jsm-surface-alt)' }}>
      <div className="mx-auto max-w-3xl px-6 py-12 lg:px-8 lg:py-16">
        <nav className="mb-8" aria-label="breadcrumb">
          <Link href="/support" className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-[var(--jsm-accent)]" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
            문의 게시판
          </Link>
        </nav>

        {!visible ? (
          <div className="rounded-2xl border px-6 py-12 text-center lg:px-10" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full" style={{ background: 'var(--jsm-surface-alt)' }}>
              <LockIcon size={20} />
            </span>
            <h1 className="mt-5 text-xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
              비밀글입니다
            </h1>
            {post.user_id ? (
              <>
                <p className="mt-2 text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  회원이 작성한 글입니다. 작성한 계정으로 로그인하면 볼 수 있습니다.
                </p>
                <Link
                  href={`/login?next=/support/${id}`}
                  className="mt-6 inline-flex rounded-lg px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--jsm-accent-hover)]"
                  style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}
                >
                  로그인
                </Link>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  작성할 때 입력한 비밀번호를 입력해 주세요.
                </p>
                <div className="mx-auto mt-6 max-w-xs">
                  <UnlockForm id={id} />
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <article className="rounded-2xl border" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
              <header className="border-b px-6 py-6 lg:px-8" style={{ borderColor: 'var(--jsm-line)' }}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium" style={{ color: 'var(--jsm-accent)' }}>
                    {categoryLabel(post.category)}
                  </span>
                  <StatusBadge status={post.status} label={SUPPORT_STATUS_LABEL[post.status]} />
                </div>
                <h1 className="mt-3 flex items-center gap-2 break-keep text-2xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {post.is_secret && <LockIcon size={16} />}
                  {post.title}
                </h1>
                <p className="mt-2 text-xs" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
                  {authorLabel(post)} · {fmt(post.created_at)}
                </p>
              </header>
              <div className="whitespace-pre-wrap break-keep px-6 py-7 leading-relaxed lg:px-8" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
                {post.body}
              </div>
            </article>

            {/* 답변 */}
            {post.answer ? (
              <div className="mt-4 rounded-2xl border p-6 lg:p-8" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-accent)' }}>
                <p className="flex items-center justify-between text-sm font-bold" style={{ color: 'var(--jsm-accent)', ...KOR_TIGHT }}>
                  쟁승메이드 답변
                  {post.answered_at && (
                    <span className="text-xs font-normal" style={{ color: 'var(--jsm-ink-faint)' }}>
                      {fmt(post.answered_at)}
                    </span>
                  )}
                </p>
                <div className="mt-4 whitespace-pre-wrap break-keep leading-relaxed" style={{ color: 'var(--jsm-ink)', ...KOR_BODY }}>
                  {post.answer}
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed px-6 py-5 text-sm" style={{ borderColor: 'var(--jsm-line)', color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                답변을 준비하고 있습니다. 영업일 기준 2일 안에 답변드립니다.
              </p>
            )}

            <div className="mt-6 flex items-center justify-between">
              <Link href="/support" className="text-sm font-medium hover:text-[var(--jsm-ink)]" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                목록으로
              </Link>
              {isAuthor(post, viewer) && <DeleteButton id={id} />}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
