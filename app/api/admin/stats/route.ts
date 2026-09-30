import { NextResponse, after } from 'next/server';
import { cookies } from 'next/headers';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyAdminTokenNode } from '@/lib/admin-auth';
import { REQUEST_STATUS, type RequestStatus } from '@/lib/request-status';
import {
  bucketByDay,
  inRange,
  isRangeKey,
  periodOf,
  quoteTotal,
  topN,
  uniqueCount,
  uniqueVisitorsByDay,
} from '@/lib/admin-stats/aggregate';

export const runtime = 'nodejs';

// GET /api/admin/stats?range=7d|30d|90d|month — 관리자 대시보드 통합 지표
// 매출 단일 소스 = orders(status='paid'), 입금 확인 시점 ≈ updated_at (payments 는 레거시, 미사용)
// site_events·support_posts 가 아직 없는 DB(컷오버 전)에서는 해당 블록만 null + ready 플래그 false.

const PIPELINE: RequestStatus[] = ['pending', 'reviewing', 'quoted', 'accepted', 'in_progress', 'completed', 'on_hold'];
const WON_STATUSES = new Set(['accepted', 'in_progress', 'completed']);

type OrderRow = { id: string; product_id: string | null; amount: number | null; status: string; created_at: string; updated_at: string | null };
type EventRow = { type: string; path: string | null; ref_id: string | null; visitor_id: string | null; referrer_host: string | null; created_at: string };

export async function GET(request: Request) {
  const token = (await cookies()).get('admin_token')?.value;
  if (!token || !verifyAdminTokenNode(token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rangeParam = new URL(request.url).searchParams.get('range');
  const p = periodOf(isRangeKey(rangeParam) ? rangeParam : '30d');
  const prevFromIso = new Date(p.prevFrom).toISOString();
  const db = createAdminClient();

  const [ordersRes, contactsRes, quotesRes, eventsRes, supportRes, membersRes, productsRes] = await Promise.all([
    db.from('orders').select('id, product_id, amount, status, created_at, updated_at').in('status', ['paid', 'pending']).order('created_at', { ascending: false }).limit(5000),
    db.from('contact_requests').select('id, name, service, status, created_at').order('created_at', { ascending: false }).limit(5000),
    db.from('quotes').select('id, title, client_name, status, items, created_at, updated_at').order('created_at', { ascending: false }).limit(2000),
    db.from('site_events').select('type, path, ref_id, visitor_id, referrer_host, created_at').gte('created_at', prevFromIso).limit(100_000),
    db.from('support_posts').select('id, title, category, status, created_at').eq('status', 'open').order('created_at', { ascending: false }).limit(200),
    db.from('profiles').select('id', { count: 'exact', head: true }),
    db.from('products').select('id, name'),
  ]);

  const productName = new Map(((productsRes.data ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]));

  // ── 매출 ────────────────────────────────────────────────────
  const orders = (ordersRes.data ?? []) as OrderRow[];
  const paid = orders.filter((o) => o.status === 'paid');
  const paidAt = (o: OrderRow) => o.updated_at ?? o.created_at;
  const sumPaid = (from: number, to: number) =>
    paid.filter((o) => inRange(paidAt(o), from, to)).reduce((s, o) => s + (o.amount ?? 0), 0);
  const pending = orders.filter((o) => o.status === 'pending');

  // ── 의뢰·견적 파이프라인 (현재 상태 기준) ───────────────────
  const contacts = (contactsRes.data ?? []) as { id: string; name: string | null; service: string | null; status: string; created_at: string }[];
  const pipeline = PIPELINE.map((s) => ({ status: s, label: REQUEST_STATUS[s].label, count: contacts.filter((c) => c.status === s).length }));
  const activeQuotes = contacts.filter((c) => ['reviewing', 'quoted', 'accepted', 'in_progress'].includes(c.status)).length;

  const quotes = (quotesRes.data ?? []) as { id: string; title: string; client_name: string | null; status: string; items: unknown; created_at: string; updated_at: string | null }[];
  const quotesSent = quotes.filter((q) => ['sent', 'accepted', 'rejected'].includes(q.status) && inRange(q.created_at, p.from, p.to));
  const quoteAmounts = {
    sentCount: quotesSent.length,
    sentAmount: quotesSent.reduce((s, q) => s + quoteTotal(q.items), 0),
    acceptedCount: quotesSent.filter((q) => q.status === 'accepted').length,
    acceptedAmount: quotesSent.filter((q) => q.status === 'accepted').reduce((s, q) => s + quoteTotal(q.items), 0),
  };

  // ── 방문·다운로드 (site_events) ─────────────────────────────
  const analyticsReady = !eventsRes.error;
  const events = (eventsRes.data ?? []) as EventRow[];
  const cur = events.filter((e) => inRange(e.created_at, p.from, p.to));
  const prev = events.filter((e) => inRange(e.created_at, p.prevFrom, p.prevTo));
  const views = cur.filter((e) => e.type === 'page_view');
  const prevViews = prev.filter((e) => e.type === 'page_view');
  const downloads = cur.filter((e) => e.type === 'download');

  const visitors = uniqueCount(views, (e) => e.visitor_id);
  const packageVisitors = uniqueCount(views.filter((e) => e.path?.startsWith('/websites/') || e.path?.startsWith('/demo/')), (e) => e.visitor_id);
  const inquiries = cur.filter((e) => e.type === 'contact_submit' || e.type === 'support_post').length;
  const won = contacts.filter((c) => WON_STATUSES.has(c.status) && inRange(c.created_at, p.from, p.to)).length;

  // ── 문의함 ──────────────────────────────────────────────────
  const supportReady = !supportRes.error;
  const openSupport = (supportRes.data ?? []) as { id: string; title: string; category: string; created_at: string }[];
  const pendingContacts = contacts.filter((c) => c.status === 'pending');

  // 원시 이벤트 180일 보존 — 응답 뒤 정리(실패 무시)
  if (analyticsReady) {
    after(async () => {
      await db.from('site_events').delete().lt('created_at', new Date(Date.now() - 180 * 86_400_000).toISOString());
    });
  }

  return NextResponse.json({
    range: { key: p.key, from: p.from, to: p.to, days: p.days },
    ready: { analytics: analyticsReady, support: supportReady },
    kpi: {
      revenue: { value: sumPaid(p.from, p.to), prev: sumPaid(p.prevFrom, p.prevTo), count: paid.filter((o) => inRange(paidAt(o), p.from, p.to)).length },
      pendingOrders: { count: pending.length, amount: pending.reduce((s, o) => s + (o.amount ?? 0), 0) },
      activeQuotes: { count: activeQuotes },
      visitors: analyticsReady ? { value: visitors, prev: uniqueCount(prevViews, (e) => e.visitor_id) } : null,
      downloads: analyticsReady ? { value: downloads.length, prev: prev.filter((e) => e.type === 'download').length } : null,
      unanswered: { support: supportReady ? openSupport.length : null, contacts: pendingContacts.length },
      members: membersRes.count ?? 0,
      // 월 목표 진행률용 — 선택 기간과 무관하게 이번 달 1일~오늘
      monthRevenue: (() => { const m = periodOf('month'); return sumPaid(m.from, m.to); })(),
    },
    series: {
      revenue: bucketByDay(paid, p.days, paidAt, (o) => o.amount ?? 0),
      visitors: analyticsReady ? uniqueVisitorsByDay(views, p.days) : null,
      downloads: analyticsReady ? bucketByDay(downloads, p.days, (e) => e.created_at) : null,
    },
    pipeline,
    quoteAmounts,
    funnel: analyticsReady
      ? [
          { label: '방문자', value: visitors },
          { label: '패키지·예시 조회', value: packageVisitors },
          { label: '문의(견적 폼·게시판)', value: inquiries },
          { label: '수주 (기간 내 접수분)', value: won },
        ]
      : null,
    topPages: analyticsReady
      ? topN(views, (e) => e.path, 10).map(({ key, count }) => ({
          path: key,
          views: count,
          visitors: uniqueCount(views.filter((e) => e.path === key), (e) => e.visitor_id),
        }))
      : null,
    referrers: analyticsReady ? topN(views, (e) => e.referrer_host ?? '(직접 방문)', 5).map(({ key, count }) => ({ host: key, views: count })) : null,
    topDownloads: analyticsReady ? topN(downloads, (e) => e.ref_id, 5).map(({ key, count }) => ({ product: productName.get(key) ?? key, count })) : null,
    inbox: {
      support: openSupport.slice(0, 5).map((s) => ({ id: s.id, title: s.title, category: s.category, created_at: s.created_at })),
      contacts: pendingContacts.slice(0, 5).map((c) => ({ id: c.id, name: c.name, service: c.service, created_at: c.created_at })),
      orders: pending.slice(0, 5).map((o) => ({ id: o.id, product: productName.get(o.product_id ?? '') ?? o.product_id, amount: o.amount ?? 0, created_at: o.created_at })),
      acceptedQuotes: quotes
        .filter((q) => q.status === 'accepted')
        .slice(0, 5)
        .map((q) => ({ id: q.id, title: q.title, client: q.client_name, amount: quoteTotal(q.items) })),
    },
  });
}
