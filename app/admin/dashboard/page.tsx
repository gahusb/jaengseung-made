'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ColumnChart, HBarList, LineChart, Meter, type Point } from './charts';
import { compactWon, deltaPct, type RangeKey } from '@/lib/admin-stats/aggregate';

// 관리자 대시보드 — 매출·견적·방문·다운로드·할 일을 한 화면에.
// 데이터: GET /api/admin/stats?range= (lib/admin-stats/aggregate.ts 로 집계)
// 통계 테이블이 아직 없는 DB(컷오버 전)에서는 해당 카드만 "수집 전" 상태로 표시한다.

const MONTHLY_GOAL = 1_000_000; // 월 100만원 목표

const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7d', label: '7일' },
  { key: '30d', label: '30일' },
  { key: 'month', label: '이번 달' },
  { key: '90d', label: '90일' },
];

interface Stats {
  range: { key: RangeKey; days: string[] };
  ready: { analytics: boolean; support: boolean };
  kpi: {
    revenue: { value: number; prev: number; count: number };
    pendingOrders: { count: number; amount: number };
    activeQuotes: { count: number };
    visitors: { value: number; prev: number } | null;
    downloads: { value: number; prev: number } | null;
    unanswered: { support: number | null; contacts: number };
    members: number;
    monthRevenue: number;
  };
  series: { revenue: Point[]; visitors: Point[] | null; downloads: Point[] | null };
  pipeline: { status: string; label: string; count: number }[];
  quoteAmounts: { sentCount: number; sentAmount: number; acceptedCount: number; acceptedAmount: number };
  funnel: { label: string; value: number }[] | null;
  topPages: { path: string; views: number; visitors: number }[] | null;
  referrers: { host: string; views: number }[] | null;
  topDownloads: { product: string; count: number }[] | null;
  inbox: {
    support: { id: string; title: string; category: string; created_at: string }[];
    contacts: { id: string; name: string | null; service: string | null; created_at: string }[];
    orders: { id: string; product: string | null; amount: number; created_at: string }[];
    acceptedQuotes: { id: string; title: string; client: string | null; amount: number }[];
  };
}

const won = (n: number) => `₩${n.toLocaleString('ko-KR')}`;
const count = (n: number) => n.toLocaleString('ko-KR');
const axisWon = (n: number) => (n === 0 ? '0' : compactWon(n));

function Delta({ cur, prev, suffix }: { cur: number; prev: number; suffix: string }) {
  const d = deltaPct(cur, prev);
  if (d === null) return <span className="text-xs text-slate-500">{suffix} 비교 불가</span>;
  const up = d > 0;
  const flat = d === 0;
  return (
    <span className={`text-xs font-medium ${flat ? 'text-slate-400' : up ? 'text-green-400' : 'text-red-400'}`}>
      {flat ? '변동 없음' : `${up ? '▲' : '▼'} ${Math.abs(d)}%`} <span className="font-normal text-slate-500">{suffix}</span>
    </span>
  );
}

function Tile({ label, value, children, href }: { label: string; value: string; children?: React.ReactNode; href?: string }) {
  const body = (
    <div className="h-full rounded-2xl border border-slate-800 bg-slate-900 p-4 transition-colors hover:border-slate-700">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold text-white">{value}</p>
      <div className="mt-1.5 min-h-4">{children}</div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function Card({ title, sub, children, action }: { title: string; sub?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-white">{title}</h2>
          {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function NotReady({ what }: { what: string }) {
  return (
    <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 text-center">
      <p className="text-sm text-slate-300">{what} 수집 전</p>
      <p className="mt-1 max-w-xs text-xs text-slate-500">NAS 전환 시 통계 테이블(site_events)을 적용하면 이 자리에 표시됩니다.</p>
    </div>
  );
}

function InboxList<T>({ title, href, items, empty, render, total }: { title: string; href: string; items: T[]; empty: string; render: (it: T) => React.ReactNode; total?: number }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium text-slate-300">
          {title}
          <span className="ml-1.5 text-xs text-slate-500">{total ?? items.length}</span>
        </p>
        <Link href={href} className="text-xs text-slate-500 hover:text-white">전체 →</Link>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg bg-slate-950/50 px-3 py-2.5 text-xs text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-800 rounded-lg bg-slate-950/50">{items.map(render)}</ul>
      )}
    </div>
  );
}

function ago(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 1)}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.floor(h / 24)}일 전`;
}

export default function AdminDashboard() {
  const [range, setRange] = useState<RangeKey>('30d');
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async (r: RangeKey) => {
    setError('');
    const res = await fetch(`/api/admin/stats?range=${r}`).catch(() => null);
    if (!res?.ok) {
      setError('통계를 불러오지 못했습니다.');
      return;
    }
    setStats(await res.json());
  }, []);

  useEffect(() => {
    // 기간이 바뀔 때마다 외부(API)와 동기화
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(range);
  }, [range, load]);

  const rangeLabel = RANGES.find((r) => r.key === range)?.label ?? '';
  // 비교 구간 = 선택 기간 바로 앞의 같은 일수 (periodOf)
  const prevLabel = range === 'month' ? '직전 같은 일수 대비' : `직전 ${rangeLabel} 대비`;

  return (
    <div className="mx-auto max-w-7xl p-6">
      {/* 헤더 + 기간 필터 (필터는 차트 위 한 줄) */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">대시보드</h1>
          <p className="mt-0.5 text-sm text-slate-400">매출·견적·방문·다운로드·할 일을 한눈에</p>
        </div>
        <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-1" role="tablist" aria-label="기간">
          {RANGES.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={range === r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${range === r.key ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-900/30 px-4 py-3 text-sm text-red-300">{error}</p>}

      {!stats ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />
        </div>
      ) : (
        <div className="space-y-4">
          {/* ── KPI 6 ── */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Tile label={`매출 · ${rangeLabel}`} value={won(stats.kpi.revenue.value)} href="/admin/orders">
              <Delta cur={stats.kpi.revenue.value} prev={stats.kpi.revenue.prev} suffix={prevLabel} />
            </Tile>
            <Tile label="입금 대기" value={`${stats.kpi.pendingOrders.count}건`} href="/admin/orders">
              <span className="text-xs text-slate-500">{won(stats.kpi.pendingOrders.amount)}</span>
            </Tile>
            <Tile label="진행 중 의뢰" value={`${stats.kpi.activeQuotes.count}건`} href="/admin/contacts">
              <span className="text-xs text-slate-500">검토·견적·수주·진행</span>
            </Tile>
            <Tile label={`방문자 · ${rangeLabel}`} value={stats.kpi.visitors ? count(stats.kpi.visitors.value) : '—'}>
              {stats.kpi.visitors ? <Delta cur={stats.kpi.visitors.value} prev={stats.kpi.visitors.prev} suffix={prevLabel} /> : <span className="text-xs text-slate-500">수집 전</span>}
            </Tile>
            <Tile label={`다운로드 · ${rangeLabel}`} value={stats.kpi.downloads ? count(stats.kpi.downloads.value) : '—'}>
              {stats.kpi.downloads ? <Delta cur={stats.kpi.downloads.value} prev={stats.kpi.downloads.prev} suffix={prevLabel} /> : <span className="text-xs text-slate-500">수집 전</span>}
            </Tile>
            <Tile
              label="미답변 문의"
              value={`${(stats.kpi.unanswered.support ?? 0) + stats.kpi.unanswered.contacts}건`}
              href={stats.kpi.unanswered.support ? '/admin/support' : '/admin/contacts'}
            >
              <span className="text-xs text-slate-500">
                게시판 {stats.kpi.unanswered.support ?? '—'} · 의뢰 {stats.kpi.unanswered.contacts}
              </span>
            </Tile>
          </div>

          {/* ── 매출 추이 + 월 목표 ── */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card title="일별 매출" sub={`입금 확인 기준 · ${rangeLabel} · ${stats.kpi.revenue.count}건`}>
                <ColumnChart data={stats.series.revenue} format={axisWon} valueLabel="매출(원)" />
              </Card>
            </div>
            <Card title="이번 달 목표" sub={`월 ${won(MONTHLY_GOAL)}`}>
              <p className="text-3xl font-semibold text-white">{won(stats.kpi.monthRevenue)}</p>
              <p className="mt-1 text-sm text-slate-400">
                {stats.kpi.monthRevenue >= MONTHLY_GOAL
                  ? '목표 달성'
                  : `남은 금액 ${won(MONTHLY_GOAL - stats.kpi.monthRevenue)}`}
              </p>
              <div className="mt-5">
                <Meter value={stats.kpi.monthRevenue} goal={MONTHLY_GOAL} />
                <p className="mt-2 text-right text-xs text-slate-500">{Math.min(Math.round((stats.kpi.monthRevenue / MONTHLY_GOAL) * 100), 100)}%</p>
              </div>
              <div className="mt-6 border-t border-slate-800 pt-4 text-sm">
                <div className="flex justify-between text-slate-400">
                  <span>기간 내 발송 견적</span>
                  <span className="text-slate-100">{stats.quoteAmounts.sentCount}건 · {compactWon(stats.quoteAmounts.sentAmount)}원</span>
                </div>
                <div className="mt-2 flex justify-between text-slate-400">
                  <span>그중 수락</span>
                  <span className="text-slate-100">{stats.quoteAmounts.acceptedCount}건 · {compactWon(stats.quoteAmounts.acceptedAmount)}원</span>
                </div>
              </div>
            </Card>
          </div>

          {/* ── 방문 · 다운로드 (서로 다른 척도 → 차트 분리, 이중 축 금지) ── */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="일별 순방문자" sub="같은 날 같은 방문자는 1명">
              {stats.series.visitors ? <LineChart data={stats.series.visitors} format={(n) => count(Math.round(n))} valueLabel="순방문자" /> : <NotReady what="방문 통계" />}
            </Card>
            <Card title="일별 다운로드" sub="구매 제품 다운로드 링크 발급 기준">
              {stats.series.downloads ? <ColumnChart data={stats.series.downloads} format={(n) => count(Math.round(n))} valueLabel="다운로드" /> : <NotReady what="다운로드 통계" />}
            </Card>
          </div>

          {/* ── 견적 파이프라인 · 전환 퍼널 ── */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="의뢰 파이프라인" sub="현재 상태별 건수 (전체 기간)" action={<Link href="/admin/contacts" className="text-xs text-slate-500 hover:text-white">문의 내역 →</Link>}>
              <HBarList rows={stats.pipeline.map((p) => ({ label: p.label, value: p.count }))} />
            </Card>
            <Card title="전환 퍼널" sub={`${rangeLabel} · 방문 → 관심 → 문의 → 수주`}>
              {stats.funnel ? <HBarList rows={stats.funnel} /> : <NotReady what="전환 통계" />}
            </Card>
          </div>

          {/* ── 인기 페이지 · 유입 · 다운로드 제품 ── */}
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card title="인기 페이지" sub={`${rangeLabel} · 조회수 상위 10`}>
                {stats.topPages ? (
                  stats.topPages.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">아직 기록이 없습니다</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="text-xs text-slate-500">
                        <tr><th className="pb-2 text-left font-medium">페이지</th><th className="pb-2 text-right font-medium">조회</th><th className="pb-2 text-right font-medium">방문자</th></tr>
                      </thead>
                      <tbody style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {stats.topPages.map((r) => (
                          <tr key={r.path} className="border-t border-slate-800">
                            <td className="max-w-0 truncate py-2 pr-3 font-mono text-xs text-slate-300">{r.path}</td>
                            <td className="py-2 text-right text-slate-100">{count(r.views)}</td>
                            <td className="py-2 text-right text-slate-400">{count(r.visitors)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                ) : <NotReady what="페이지 통계" />}
              </Card>
            </div>
            <div className="space-y-4">
              <Card title="유입 경로" sub="상위 5">
                {stats.referrers ? (
                  stats.referrers.length ? <HBarList rows={stats.referrers.map((r) => ({ label: r.host, value: r.views }))} /> : <p className="text-sm text-slate-500">기록 없음</p>
                ) : <p className="text-sm text-slate-500">수집 전</p>}
              </Card>
              <Card title="많이 받은 제품" sub="다운로드 상위 5">
                {stats.topDownloads ? (
                  stats.topDownloads.length ? <HBarList rows={stats.topDownloads.map((r) => ({ label: r.product, value: r.count }))} /> : <p className="text-sm text-slate-500">기록 없음</p>
                ) : <p className="text-sm text-slate-500">수집 전</p>}
              </Card>
            </div>
          </div>

          {/* ── 할 일 ── */}
          <Card title="할 일" sub="처리가 필요한 항목">
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <InboxList
                title="미답변 게시글"
                href="/admin/support"
                items={stats.inbox.support}
                total={stats.kpi.unanswered.support ?? 0}
                empty={stats.ready.support ? '없음' : '게시판 테이블 적용 전'}
                render={(s) => (
                  <li key={s.id}>
                    <Link href={`/admin/support?id=${s.id}`} className="block px-3 py-2 hover:bg-slate-800/60">
                      <p className="truncate text-sm text-slate-200">{s.title}</p>
                      <p className="text-[11px] text-slate-500">{ago(s.created_at)}</p>
                    </Link>
                  </li>
                )}
              />
              <InboxList
                title="신규 의뢰"
                href="/admin/contacts"
                items={stats.inbox.contacts}
                total={stats.kpi.unanswered.contacts}
                empty="없음"
                render={(c) => (
                  <li key={c.id} className="px-3 py-2">
                    <p className="truncate text-sm text-slate-200">{c.name ?? '이름 없음'}</p>
                    <p className="truncate text-[11px] text-slate-500">{c.service ?? ''} · {ago(c.created_at)}</p>
                  </li>
                )}
              />
              <InboxList
                title="입금 대기 주문"
                href="/admin/orders"
                items={stats.inbox.orders}
                total={stats.kpi.pendingOrders.count}
                empty="없음"
                render={(o) => (
                  <li key={o.id} className="px-3 py-2">
                    <p className="truncate text-sm text-slate-200">{o.product ?? '제품'}</p>
                    <p className="text-[11px] text-slate-500">{won(o.amount)} · {ago(o.created_at)}</p>
                  </li>
                )}
              />
              <InboxList
                title="수락된 견적"
                href="/admin/quotes"
                items={stats.inbox.acceptedQuotes}
                empty="없음"
                render={(q) => (
                  <li key={q.id}>
                    <Link href={`/admin/quotes/${q.id}`} className="block px-3 py-2 hover:bg-slate-800/60">
                      <p className="truncate text-sm text-slate-200">{q.title}</p>
                      <p className="text-[11px] text-slate-500">{q.client ?? ''} · {won(q.amount)}</p>
                    </Link>
                  </li>
                )}
              />
            </div>
          </Card>

          <p className="text-right text-xs text-slate-500">회원 {count(stats.kpi.members)}명 · GA 상세는 <Link href="/admin/analytics" className="underline hover:text-slate-300">방문자 분석</Link></p>
        </div>
      )}
    </div>
  );
}
