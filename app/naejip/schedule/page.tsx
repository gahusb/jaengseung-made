import { kstToday } from '@/lib/naejip/dates';
import { buildSchedule } from '@/lib/naejip/schedule';
import ScheduleView from '../_components/ScheduleView';
import { NeedHome, NotInvited, PageTitle } from '../_components/parts';
import { loadChecklist, loadEvents, loadLedger, loadNaejip } from '../_shared/load';

export const dynamic = 'force-dynamic';
export const metadata = { title: '일정' };

export default async function SchedulePage() {
  const loaded = await loadNaejip('/naejip/schedule');
  if (loaded.kind === 'not_allowed') return <NotInvited email={loaded.email} />;
  if (!loaded.home) return <NeedHome />;

  const { ctx, home } = loaded;
  const [ledger, checklist, events] = await Promise.all([
    loadLedger(ctx, home.id), loadChecklist(ctx, home.id), loadEvents(ctx, home.id),
  ]);
  const today = kstToday();
  return (
    <>
      <PageTitle title="일정" lead="장부와 체크리스트의 날짜, 따로 넣은 일정을 날짜순으로 모았습니다." />
      <ScheduleView homeId={home.id} entries={buildSchedule(ledger, checklist, events, today)} today={today} />
    </>
  );
}
