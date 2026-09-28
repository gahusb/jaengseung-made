import type { Metadata } from 'next';
import Link from 'next/link';
import { KOR_BODY, KOR_TIGHT } from '@/app/components/ui-kit';
import { getCurrentUser } from '@/lib/support/server';
import { isCategory } from '@/lib/support/core';
import SupportWriteForm from './SupportWriteForm';

export const metadata: Metadata = {
  title: '문의 글쓰기',
  robots: { index: false, follow: true },
};

export const dynamic = 'force-dynamic';

export default async function SupportNewPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [user, sp] = await Promise.all([getCurrentUser(), searchParams]);
  const initialCategory = sp.category && isCategory(sp.category) ? sp.category : 'website';

  return (
    <section style={{ background: 'var(--jsm-surface-alt)' }}>
      <div className="mx-auto max-w-2xl px-6 py-12 lg:px-8 lg:py-16">
        <nav className="mb-8" aria-label="breadcrumb">
          <Link href="/support" className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-[var(--jsm-accent)]" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="m15 18-6-6 6-6" />
            </svg>
            문의 게시판
          </Link>
        </nav>
        <h1 className="text-3xl font-bold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
          문의 글쓰기
        </h1>
        <p className="mt-3 break-keep text-sm leading-relaxed" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
          {user
            ? '로그인한 계정으로 작성됩니다. 답변이 등록되면 가입 이메일로 알려 드립니다.'
            : '비회원은 이름과 비밀번호로 작성합니다. 비밀번호는 글을 다시 볼 때 필요하니 꼭 기억해 주세요.'}
          {!user && (
            <>
              {' '}
              <Link href="/login?next=/support/new" className="underline" style={{ color: 'var(--jsm-accent)' }}>
                로그인하고 쓰기
              </Link>
            </>
          )}
        </p>
        <div className="mt-8 rounded-2xl border p-6 lg:p-8" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
          <SupportWriteForm isMember={!!user} initialCategory={initialCategory} />
        </div>
      </div>
    </section>
  );
}
