import Link from 'next/link';
import { CHECKLIST_STAGES, CHECKLIST_STAGE_LABEL } from '@/lib/naejip/constants';
import { formatKoreanDate, kstToday } from '@/lib/naejip/dates';
import { summarizeLedger } from '@/lib/naejip/ledger';
import { buildSchedule, upcoming } from '@/lib/naejip/schedule';
import CreateHomeForm from './_components/CreateHomeForm';
import { DDay, Money, NotInvited, PageTitle } from './_components/parts';
import { loadChecklist, loadEvents, loadLedger, loadNaejip } from './_shared/load';

export const dynamic = 'force-dynamic';

export default async function NaejipHomePage() {
  const loaded = await loadNaejip('/naejip');
  if (loaded.kind === 'not_allowed') return <NotInvited email={loaded.email} />;
  const { ctx, home } = loaded;

  if (!home) {
    return (
      <>
        <PageTitle title="내집노트" lead="집 한 채를 사는 동안 들어오고 나가는 돈, 해야 할 일, 날짜를 한곳에 적고 날짜가 다가오면 알려 드립니다." />
        <CreateHomeForm />
      </>
    );
  }

  const [ledger, checklist, events] = await Promise.all([
    loadLedger(ctx, home.id), loadChecklist(ctx, home.id), loadEvents(ctx, home.id),
  ]);
  const today = kstToday();
  const next = upcoming(buildSchedule(ledger, checklist, events, today)).slice(0, 5);
  const summary = summarizeLedger(ledger.filter((i) => i.stage === 'contract_to_balance'), home.scenario_on);
  const done = checklist.filter((c) => c.done_at).length;
  const currentStage = CHECKLIST_STAGES.find((s) => checklist.some((c) => c.stage === s && !c.done_at));

  return (
    <>
      <PageTitle title={home.name} lead={`오늘 ${formatKoreanDate(today)}`} />

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="panel lg:col-span-3" aria-labelledby="nj-next">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="nj-next" className="text-title">다가오는 일정</h2>
            <Link href="/naejip/schedule" className="link-more text-body-sm">전체 일정</Link>
          </div>
          {next.length === 0 ? (
            <p className="mt-4 text-body-sm text-ink-3">
              날짜가 들어간 항목이 없습니다. 장부나 체크리스트 항목에 날짜를 넣으면 여기에 모이고, 7일 전과 전날 알림이 갑니다.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {next.map((e) => (
                <li key={e.key} className="flex items-center gap-3 py-3">
                  <DDay daysLeft={e.daysLeft} />
                  <span className="min-w-0 flex-1 truncate">{e.title}</span>
                  <span className="text-caption text-ink-3 tabular-nums whitespace-nowrap">{formatKoreanDate(e.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel lg:col-span-2" aria-labelledby="nj-money">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="nj-money" className="text-title">계약 ~ 잔금 돈</h2>
            <Link href="/naejip/ledger" className="link-more text-body-sm">장부</Link>
          </div>
          <p className="mt-4 text-caption text-ink-3">아직 안 끝난 항목 기준</p>
          <p className="mt-1 flex flex-wrap items-center gap-3">
            <span className={summary.gap < 0 ? 'badge badge-danger' : 'badge badge-success'}>{summary.gap < 0 ? '부족' : '여유'}</span>
            <span className="font-display text-h3 tabular-nums"><Money value={Math.abs(summary.gap)} /></span>
          </p>
          {summary.unknownCount > 0 && (
            <p className="mt-2 text-caption text-ink-2">금액 미정 {summary.unknownCount}건은 빠져 있습니다.</p>
          )}
          {home.scenario_on && home.scenario_label && (
            <p className="mt-1 text-caption text-ink-2">「{home.scenario_label}」 기준으로 계산했습니다.</p>
          )}
        </section>

        <section className="panel lg:col-span-5" aria-labelledby="nj-check">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="nj-check" className="text-title">체크리스트</h2>
            <Link href="/naejip/checklist" className="link-more text-body-sm">열기</Link>
          </div>
          <p className="mt-3 text-body-sm text-ink-2 tabular-nums">
            {checklist.length}개 중 {done}개 끝 · 지금 단계: {currentStage ? CHECKLIST_STAGE_LABEL[currentStage] : '모두 끝'}
          </p>
        </section>
      </div>
    </>
  );
}
