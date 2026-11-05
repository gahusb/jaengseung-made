'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMemo, useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

// 2026-09-28 리뉴얼 v2: 웹사이트 제작이 메인. 사주·타로·음악은 Labs 하나로 묶는다.
// 2026-11-06: 「소프트웨어」 자리에 「운영 대행」(/care). 메뉴는 디자인 시스템 .nav-glass(반투명 + 블러) — 블러를 쓰는 유일한 곳.
const LINKS = [
  { href: '/websites', label: '웹사이트 제작' },
  { href: '/care', label: '운영 대행' },
  { href: '/custom', label: '맞춤 개발' },
  { href: '/labs', label: 'Labs', also: ['/work/saju', '/tarot', '/music'] },
  { href: '/contact', label: '문의하기', also: ['/support'] },
];

const LINK_BASE = 'rounded-full px-4 py-2 text-body-sm font-semibold no-underline transition-colors duration-150 ease-standard';

export default function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Supabase auth state subscription (Sidebar.tsx:93-103 패턴)
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUser(data.session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setUser(session?.user ?? null);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setOpen(false);
    router.replace('/');
    router.refresh();
  };

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => { document.body.style.overflow = prev; };
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    const also = LINKS.find((l) => l.href === href)?.also ?? [];
    return [href, ...also].some((h) => pathname === h || pathname.startsWith(h + '/'));
  };

  return (
    <>
      <header className="nav-glass fixed inset-x-0 top-0 z-50 w-full">
        <nav aria-label="주 메뉴" className="mx-auto flex h-16 w-full max-w-content items-center justify-between px-gutter lg:px-gutter-lg">
          {/* 로고 */}
          <Link href="/" className="flex items-baseline gap-2 no-underline">
            <span className="font-display text-h3 text-ink">JSM</span>
            <span className="hidden text-body-sm font-semibold text-ink-2 sm:inline">쟁승메이드</span>
          </Link>

          {/* 데스크탑 링크 */}
          <div className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? 'page' : undefined}
                className={`${LINK_BASE} ${isActive(l.href) ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-paper-2 hover:text-ink'}`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* 데스크탑 CTA + auth */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link href="/mypage" className={`hidden sm:inline-block ${LINK_BASE} text-ink-2 hover:bg-paper-2 hover:text-ink`}>
                  마이페이지
                </Link>
                <button type="button" onClick={handleLogout} className={`hidden sm:inline-flex ${LINK_BASE} text-ink-2 hover:bg-paper-2 hover:text-ink`}>
                  로그아웃
                </button>
              </>
            ) : (
              <Link href="/login" className={`hidden sm:inline-block ${LINK_BASE} text-ink-2 hover:bg-paper-2 hover:text-ink`}>
                로그인
              </Link>
            )}
            <Link href="/contact" className="btn btn-primary btn-sm hidden sm:inline-flex">
              무료 견적
            </Link>

            {/* 모바일 햄버거 */}
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="메뉴 열기"
              aria-expanded={open}
              className="inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors duration-150 ease-standard hover:bg-paper-2 md:hidden"
            >
              <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </nav>
      </header>

      {/* 모바일 드로어 */}
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/40 md:hidden" onClick={() => setOpen(false)}>
          <div
            className="absolute right-0 top-0 flex h-full w-72 flex-col bg-surface shadow-overlay"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="메뉴"
          >
            <div className="flex h-16 items-center justify-between border-b border-line px-6">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-h3 text-ink">JSM</span>
                <span className="text-caption font-semibold text-ink-2">쟁승메이드</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="메뉴 닫기"
                className="inline-flex size-11 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 ease-standard hover:bg-paper-2"
              >
                <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-1 px-4 pt-4">
              {LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={isActive(l.href) ? 'page' : undefined}
                  className={`rounded-md px-3 py-3 text-title no-underline transition-colors duration-150 ease-standard ${
                    isActive(l.href) ? 'bg-paper-2 text-ink' : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
                  }`}
                >
                  {l.label}
                </Link>
              ))}

              <div className="my-4 border-t border-line" />

              {user ? (
                <>
                  <Link href="/mypage" className="rounded-md px-3 py-3 text-body-sm font-semibold text-ink-2 no-underline hover:bg-paper-2">
                    마이페이지
                  </Link>
                  <button type="button" onClick={handleLogout} className="rounded-md px-3 py-3 text-left text-body-sm font-semibold text-ink-2 hover:bg-paper-2">
                    로그아웃
                  </button>
                </>
              ) : (
                <Link href="/login" className="rounded-md px-3 py-3 text-body-sm font-semibold text-ink-2 no-underline hover:bg-paper-2">
                  로그인
                </Link>
              )}
            </div>

            <div className="px-4 pb-6">
              <Link href="/contact" className="btn btn-primary w-full">
                무료 견적 받기
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
