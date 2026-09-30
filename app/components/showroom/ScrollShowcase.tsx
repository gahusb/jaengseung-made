'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BrowserFrame, ExternalMark } from '@/app/components/ui-kit';
import { SHOWCASE_SAMPLES, demoHref, demoThumb } from '@/lib/showcase-samples';

const STORIES = [
  { slug: 'bakery', number: '01', category: '브랜드 사이트', title: '첫인상부터 방문까지', body: '메뉴와 매장 정보, 브랜드의 이야기를 한 흐름에 담았습니다. 방문자가 궁금해할 내용을 먼저 보여 줍니다.', detail: '매장 소개 · 메뉴 · 문의' },
  { slug: 'shopping', number: '02', category: '쇼핑몰', title: '둘러보기에서 구매까지', body: '상품을 고르고 상세 정보를 확인한 뒤 장바구니로 이어집니다. 예쁜 화면에 그치지 않는 구매 동선입니다.', detail: '상품 목록 · 상세 · 장바구니' },
  { slug: 'dashboard', number: '03', category: '업무용 웹앱', title: '운영 화면까지 한 번에', body: '지표, 차트, 목록을 한 화면에서 읽을 수 있도록 정리했습니다. 서비스가 열린 뒤의 운영 경험도 함께 설계합니다.', detail: '지표 · 차트 · 데이터 목록' },
] as const;

const samples = STORIES.map((story) => {
  const sample = SHOWCASE_SAMPLES.find((item) => item.slug === story.slug);
  if (!sample) throw new Error(`Missing showcase sample: ${story.slug}`);
  return { ...story, sample };
});

export default function ScrollShowcase() {
  const [active, setActive] = useState(0);
  const stepsRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = window.innerHeight * 0.48;
        let closest = 0;
        let distance = Infinity;
        stepsRef.current.forEach((el, index) => {
          if (!el) return;
          const rect = el.getBoundingClientRect();
          const current = Math.abs(rect.top + rect.height / 2 - target);
          if (current < distance) {
            distance = current;
            closest = index;
          }
        });
        setActive((previous) => previous === closest ? previous : closest);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div className="showcase-story grid gap-10 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)] lg:gap-20">
      <div className="showcase-story__visual hidden lg:block">
        <div className="showcase-story__sticky">
          <div className="showcase-story__caption">
            <span>SELECTED WORK / {samples[active].number}</span>
            <span>{samples[active].sample.title}</span>
          </div>
          <BrowserFrame domain={samples[active].sample.fakeDomain}>
            <a href={demoHref(samples[active].slug)} target="_blank" rel="noopener noreferrer" aria-label={`${samples[active].sample.title} 예시 새 탭으로 열기`} className="showcase-story__screen group block">
              {samples.map((item, index) => (
                <Image key={item.slug} src={demoThumb(item.slug)} alt="" fill sizes="(min-width: 1024px) 600px, 100vw" className={`object-cover object-top transition-opacity duration-500 ${active === index ? 'opacity-100' : 'opacity-0'}`} aria-hidden={active !== index} />
              ))}
              <span className="showcase-story__open">데모 열어보기 <ExternalMark /></span>
            </a>
          </BrowserFrame>
          <div className="showcase-story__progress" aria-label={`예시 ${active + 1} / ${samples.length}`}>
            {samples.map((item, index) => <span key={item.slug} className={index === active ? 'is-active' : ''} />)}
          </div>
        </div>
      </div>

      <div className="showcase-story__steps">
        {samples.map((item, index) => (
          <div key={item.slug} ref={(el) => { stepsRef.current[index] = el; }} className={`showcase-story__step ${active === index ? 'is-active' : ''}`}>
            <div className="showcase-story__step-head"><span>{item.number}</span><span>{item.category}</span></div>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            <p className="showcase-story__detail">{item.detail}</p>
            <div className="showcase-story__mobile-visual lg:hidden">
              <BrowserFrame domain={item.sample.fakeDomain} size="sm">
                <a href={demoHref(item.slug)} target="_blank" rel="noopener noreferrer" aria-label={`${item.sample.title} 예시 새 탭으로 열기`} className="relative block aspect-[16/10] overflow-hidden">
                  <Image src={demoThumb(item.slug)} alt="" fill sizes="(min-width: 640px) 560px, 100vw" className="object-cover object-top" />
                </a>
              </BrowserFrame>
            </div>
            <div className="showcase-story__links">
              <a href={demoHref(item.slug)} target="_blank" rel="noopener noreferrer">실제 화면 보기 <ExternalMark /></a>
              <Link href={`/contact?package=${item.sample.packageSlug}&demo=${item.slug}`}>이 구성으로 문의 <ArrowRight /></Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
