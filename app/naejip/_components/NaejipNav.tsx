'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/naejip', label: '홈' },
  { href: '/naejip/ledger', label: '자금 장부' },
  { href: '/naejip/checklist', label: '체크리스트' },
  { href: '/naejip/schedule', label: '일정' },
  { href: '/naejip/floorplan', label: '3D 배치도' },
  { href: '/naejip/settings', label: '알림 설정' },
];

export default function NaejipNav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-line bg-surface">
      <div className="page flex flex-wrap items-center gap-x-8 gap-y-2 py-3">
        <Link href="/naejip" className="font-display text-title text-ink whitespace-nowrap">
          내집노트
        </Link>
        <nav aria-label="내집노트 메뉴" className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {LINKS.map((l) => {
            const active = l.href === '/naejip' ? pathname === '/naejip' : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-body-sm transition-colors ${
                  active ? 'bg-paper-2 font-semibold text-ink' : 'text-ink-2 hover:bg-paper-2 hover:text-ink'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
