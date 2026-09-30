import TopNav from './TopNav';
import Link from 'next/link';
import KakaoFloatButton from './KakaoFloatButton';
import SiteTracker from './SiteTracker';
import { KAKAO_OPENCHAT_URL } from '@/lib/contact';

type FooterLink = { href: string; label: string; external?: boolean };

const FOOTER_GROUPS: { title: string; links: FooterLink[] }[] = [
  {
    title: '서비스',
    links: [
      { href: '/websites', label: '웹사이트 제작' },
      { href: '/software', label: '소프트웨어' },
      { href: '/custom', label: '맞춤 개발' },
      { href: '/labs', label: 'Labs' },
    ],
  },
  {
    title: '고객지원',
    links: [
      { href: '/contact', label: '문의하기' },
      { href: '/support', label: '문의 게시판' },
      { href: KAKAO_OPENCHAT_URL, label: '카카오톡 1:1', external: true },
      { href: 'mailto:bgg8988@gmail.com', label: '이메일', external: true },
      { href: '/custom#process', label: '진행 프로세스' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/legal/terms', label: '이용약관' },
      { href: '/legal/privacy', label: '개인정보처리방침' },
      { href: '/legal/refund', label: '환불 정책' },
    ],
  },
];

export default function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TopNav />
      <main
        className="min-h-screen pt-16"
        style={{
          background: 'var(--jsm-bg)',
          color: 'var(--jsm-ink)',
        }}
      >
        {children}
        <footer
          className="text-white/70 px-6 lg:px-12 py-14 text-sm"
          style={{ background: 'var(--jsm-navy)' }}
        >
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-12 md:gap-8">
              {/* 좌 — JSM + 연락처 */}
              <div>
                <div className="flex items-baseline gap-2 mb-4">
                  <span
                    className="font-black text-2xl text-white"
                    style={{ letterSpacing: '-0.02em' }}
                  >
                    JSM
                  </span>
                  <span className="text-sm text-white/50" style={{ letterSpacing: '-0.01em' }}>
                    쟁승메이드
                  </span>
                </div>
                <a
                  href="mailto:bgg8988@gmail.com"
                  className="flex items-center gap-2 text-white/50 hover:text-white transition-colors duration-150 text-sm"
                  style={{ letterSpacing: '-0.01em' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                  bgg8988@gmail.com
                </a>
              </div>

              {/* 우 — Link groups */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-10">
                {FOOTER_GROUPS.map((g) => (
                  <div key={g.title}>
                    <p
                      className="text-[11px] tracking-widest uppercase text-white/40 mb-4 font-medium"
                      style={{ fontFamily: 'monospace' }}
                    >
                      {g.title}
                    </p>
                    <ul className="space-y-2.5">
                      {g.links.map((l) => (
                        <li key={l.href}>
                          {l.external ? (
                            <a
                              href={l.href}
                              target={l.href.startsWith('http') ? '_blank' : undefined}
                              rel={l.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                              className="hover:text-white transition-colors duration-150"
                              style={{ letterSpacing: '-0.01em' }}
                            >
                              {l.label}
                            </a>
                          ) : (
                            <Link
                              href={l.href}
                              className="hover:text-white transition-colors duration-150"
                              style={{ letterSpacing: '-0.01em' }}
                            >
                              {l.label}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="mt-12 pt-6 border-t flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/40 leading-relaxed"
              style={{ borderColor: 'rgba(255,255,255,0.08)' }}
            >
              <span>대표자: 박재오</span>
              <span>사업자등록번호: 267-53-00822</span>
              <span>서울시 동작구 여의대방로22아길 22, 1동 109호</span>
              <span>010-3907-1392</span>
              <span>bgg8988@gmail.com</span>
            </div>
            <p className="mt-3 text-xs text-white/40">© 2026 쟁승메이드. All rights reserved.</p>
          </div>
        </footer>
      </main>

      <KakaoFloatButton />
      <SiteTracker />
    </>
  );
}
