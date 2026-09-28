import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BTN_PRIMARY, KOR_BODY, KOR_TIGHT, PageHero } from '@/app/components/ui-kit';
import { SUPPORT_CATEGORIES, SUPPORT_STATUS_LABEL, categoryLabel, isCategory } from '@/lib/support/core';
import { getViewer, listPosts } from '@/lib/support/server';
import { StatusBadge, LockIcon } from './parts';

// 문의 게시판 목록 — 비밀글은 제목·작성자 마스킹. 회원은 "내 글" 필터.

export const metadata: Metadata = {
  title: '문의 게시판',
  description: '웹사이트 제작·소프트웨어·맞춤 개발 문의 게시판. 비회원도 비밀글로 편하게 문의할 수 있습니다.',
  alternates: { canonical: '/support' },
};

export const dynamic = 'force-dynamic';

interface Props {
  searchParams: Promise<{ page?: string; category?: string; mine?: string }>;
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export default async function SupportListPage({ searchParams }: Props) {
  const sp = await searchParams;
  const category = sp.category && isCategory(sp.category) ? sp.category : null;
  const mine = sp.mine === '1';
  const viewer = await getViewer();
  const { items, total, page, pageSize, error } = await listPosts({
    page: Number(sp.page ?? 1),
    category,
    mine,
    viewer,
  });
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const qs = (over: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const merged = { category, mine: mine ? '1' : null, page: null as string | null, ...over };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return s ? `/support?${s}` : '/support';
  };

  const tabs = [{ key: null as string | null, label: '전체' }, ...SUPPORT_CATEGORIES.map((c) => ({ key: c.key as string | null, label: c.label }))];

  return (
    <>
      <PageHero
        eyebrow="support"
        title={
          <>
            문의 게시판<span style={{ color: 'var(--jsm-accent)' }}>.</span>
          </>
        }
        desc="로그인하지 않아도 이름과 비밀번호만으로 비밀글을 남길 수 있습니다. 답변이 등록되면 메일로 알려 드립니다."
      >
        <div className="mt-9">
          <Link href="/support/new" className={BTN_PRIMARY} style={{ background: 'var(--jsm-accent)', ...KOR_BODY }}>
            문의 글쓰기
            <ArrowRight />
          </Link>
        </div>
      </PageHero>

      <section style={{ background: 'var(--jsm-surface-alt)' }}>
        <div className="mx-auto max-w-4xl px-6 py-12 lg:px-8 lg:py-16">
          {/* 필터 */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {tabs.map((t) => {
                const on = !mine && category === t.key;
                return (
                  <Link
                    key={t.label}
                    href={qs({ category: t.key, mine: null })}
                    className="rounded-full border px-4 py-2 text-sm font-medium"
                    style={{
                      background: on ? 'var(--jsm-ink)' : 'var(--jsm-surface)',
                      borderColor: on ? 'var(--jsm-ink)' : 'var(--jsm-line)',
                      color: on ? '#ffffff' : 'var(--jsm-ink-soft)',
                      ...KOR_BODY,
                    }}
                  >
                    {t.label}
                  </Link>
                );
              })}
            </div>
            {viewer.userId && (
              <Link
                href={qs({ category: null, mine: mine ? null : '1' })}
                className="rounded-full border px-4 py-2 text-sm font-medium"
                style={{
                  background: mine ? 'var(--jsm-accent)' : 'var(--jsm-surface)',
                  borderColor: mine ? 'var(--jsm-accent)' : 'var(--jsm-line)',
                  color: mine ? '#ffffff' : 'var(--jsm-ink-soft)',
                  ...KOR_BODY,
                }}
              >
                내 문의만
              </Link>
            )}
          </div>

          {/* 목록 */}
          <div className="overflow-hidden rounded-2xl border" style={{ background: 'var(--jsm-surface)', borderColor: 'var(--jsm-line)' }}>
            {error ? (
              <p className="px-6 py-16 text-center text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                게시판을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
              </p>
            ) : items.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="font-semibold" style={{ color: 'var(--jsm-ink)', ...KOR_TIGHT }}>
                  {mine ? '작성한 문의가 없습니다' : '아직 등록된 문의가 없습니다'}
                </p>
                <p className="mt-2 text-sm" style={{ color: 'var(--jsm-ink-soft)', ...KOR_BODY }}>
                  첫 번째 문의를 남겨 보세요.
                </p>
              </div>
            ) : (
              <ul>
                {items.map((it, i) => (
                  <li key={it.id} className={i > 0 ? 'border-t' : ''} style={{ borderColor: 'var(--jsm-line)' }}>
                    <Link href={`/support/${it.id}`} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-[var(--jsm-surface-alt)] sm:px-6">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate font-medium" style={{ color: it.title === '비밀글입니다' ? 'var(--jsm-ink-soft)' : 'var(--jsm-ink)', ...KOR_TIGHT }}>
                          {it.is_secret && <LockIcon />}
                          <span className="truncate">{it.title}</span>
                          {it.is_mine && (
                            <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: 'var(--jsm-accent-soft)', color: 'var(--jsm-accent)' }}>
                              내 글
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-xs" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
                          {categoryLabel(it.category)} · {it.author} · {fmtDate(it.created_at)}
                        </p>
                      </div>
                      <StatusBadge status={it.status} label={SUPPORT_STATUS_LABEL[it.status]} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 페이지네이션 */}
          {pages > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-1.5" aria-label="페이지">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link
                  key={n}
                  href={qs({ page: n === 1 ? null : String(n) })}
                  aria-current={n === page ? 'page' : undefined}
                  className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium"
                  style={{
                    background: n === page ? 'var(--jsm-ink)' : 'transparent',
                    color: n === page ? '#ffffff' : 'var(--jsm-ink-soft)',
                  }}
                >
                  {n}
                </Link>
              ))}
            </nav>
          )}

          <p className="mt-8 text-center text-xs break-keep" style={{ color: 'var(--jsm-ink-faint)', ...KOR_BODY }}>
            급한 문의는{' '}
            <Link href="/contact" className="underline" style={{ color: 'var(--jsm-ink-soft)' }}>
              카카오톡·견적 폼
            </Link>
            이 더 빠릅니다.
          </p>
        </div>
      </section>
    </>
  );
}
