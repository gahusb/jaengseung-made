import { kstToday } from '@/lib/naejip/dates';
import ChecklistView from '../_components/ChecklistView';
import { NeedHome, NotInvited, PageTitle } from '../_components/parts';
import { loadChecklist, loadNaejip } from '../_shared/load';

export const dynamic = 'force-dynamic';
export const metadata = { title: '체크리스트' };

export default async function ChecklistPage() {
  const loaded = await loadNaejip('/naejip/checklist');
  if (loaded.kind === 'not_allowed') return <NotInvited email={loaded.email} />;
  if (!loaded.home) return <NeedHome />;

  const items = await loadChecklist(loaded.ctx, loaded.home.id);
  return (
    <>
      <PageTitle
        title="체크리스트"
        lead="계약 전부터 잔금 뒤까지 8단계입니다. 내 상황에 맞게 더하고 지우세요. 날짜를 넣은 할 일은 7일 전과 전날 알림이 갑니다."
      />
      <ChecklistView homeId={loaded.home.id} items={items} today={kstToday()} />
    </>
  );
}
