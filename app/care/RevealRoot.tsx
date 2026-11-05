'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// 등장 연출 — design-system 의 .reveal 을 켠다. 기본은 보이는 상태(스크립트가 없으면 그대로 보인다).
// 지금 화면 안에 있는 것은 숨기지 않고 바로 보이게 둬서 첫 화면이 깜빡이지 않는다. 화면 밖에 있던 것만 스크롤로 떠오른다.
export default function RevealRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.reveal'));
    const vh = window.innerHeight;
    for (const el of items) {
      if (el.getBoundingClientRect().top < vh) el.classList.add('is-visible');
    }
    root.classList.add('reveal-ready');
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
    );
    for (const el of items) if (!el.classList.contains('is-visible')) io.observe(el);
    return () => io.disconnect();
  }, []);

  return <div ref={ref}>{children}</div>;
}
