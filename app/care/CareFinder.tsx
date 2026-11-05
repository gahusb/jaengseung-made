'use client';

import Link from 'next/link';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useState } from 'react';
import { CARE_QUESTIONS, carePlanParam, formatWon, recommendCare, type CarePicks, type CareQuestionId } from '@/lib/care-plans';

// 첫 화면 오른쪽 — 고민을 고르면 맞는 구성과 한 달 금액이 바로 나온다. 계산은 lib/care-plans.ts 하나가 한다.

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const; // design-system motion.ease-out-expo 와 같은 곡선

export default function CareFinder() {
  const [picks, setPicks] = useState<CarePicks>({});
  const rec = recommendCare(picks);
  const picked = rec.plans.length > 0;
  const toggle = (id: CareQuestionId) => setPicks((p) => ({ ...p, [id]: !p[id] }));

  const total = picked ? `월 ${formatWon(rec.monthly)}` : '월 99,000원부터';
  const sub = !picked
    ? '상담 대행 운영형 기준입니다.'
    : rec.bundle
      ? `함께 맡겨 10% 할인 · 원래 월 ${formatWon(rec.monthlySum)} · 하루 약 ${formatWon(rec.perDay)}`
      : `하루 약 ${formatWon(rec.perDay)}`;
  const href = picked ? `/contact?package=care&plan=${carePlanParam(rec)}#form` : '/contact?package=care#form';

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-w-0 flex-col gap-5 rounded-lg border border-line-on-navy bg-navy-2 p-6 sm:p-7">
        <div>
          <h2 className="font-display text-h3 text-on-navy">우리 가게에 맞는 구성 찾기</h2>
          <p className="mt-1 text-body-sm text-on-navy">해당하는 것을 누르면 금액이 바로 나옵니다.</p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">해당하는 고민</legend>
          {CARE_QUESTIONS.map((q) => {
            const on = Boolean(picks[q.id]);
            return (
              <label
                key={q.id}
                className={`flex cursor-pointer items-start gap-3 rounded-md border bg-navy px-4 py-3 text-body text-on-navy transition-colors duration-150 ease-standard ${
                  on ? 'border-primary' : 'border-line-on-navy hover:border-on-navy-2'
                }`}
              >
                <input type="checkbox" checked={on} onChange={() => toggle(q.id)} className="mt-1 size-5 flex-none cursor-pointer accent-primary" />
                <span>{q.text}</span>
              </label>
            );
          })}
        </fieldset>

        <div className="border-t border-line-on-navy pt-4" aria-live="polite">
          {picked && (
            <ul className="mb-3 flex flex-col gap-1 text-body-sm text-on-navy">
              {rec.plans.map((p) => (
                <li key={p.key} className="flex justify-between gap-3 tabular-nums">
                  <span>
                    {p.line} {p.name}
                  </span>
                  <span className="whitespace-nowrap">{p.monthly ? `월 ${formatWon(p.monthly)}` : `한 번 ${formatWon(p.once)}`}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="relative h-16 overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                key={total}
                className="font-display text-h1 tabular-nums text-primary sm:text-display"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -24 }}
                transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
              >
                {total}
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="mt-2 text-body-sm text-on-navy">{sub}</p>
          {picked && (
            <p className="mt-1 text-body-sm text-on-navy">
              처음 한 번 {formatWon(rec.once)}
              {rec.onceFrom ? '부터' : ''} · VAT 포함
            </p>
          )}
        </div>

        <Link href={href} className="btn btn-primary btn-lg w-full">
          {picked ? '이 구성으로 상담 신청' : '상담 신청하기'}
        </Link>
      </div>
    </MotionConfig>
  );
}
