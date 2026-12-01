'use client';

import { usePathname } from 'next/navigation';
import PublicShell from './PublicShell';

// /demo: 예시 사이트는 자체 네비를 가진 독립 사이트처럼 보여야 하므로 셸 없이 렌더
// /naejip: 내집노트(home.jaengseung-made.com)는 자체 메뉴를 가진 별도 서비스
const STANDALONE_PATHS = ['/login', '/signup', '/admin', '/gyeol', '/demo', '/naejip'];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isStandalone = STANDALONE_PATHS.some((p) => pathname.startsWith(p));

  if (isStandalone) {
    return <>{children}</>;
  }

  return <PublicShell>{children}</PublicShell>;
}
