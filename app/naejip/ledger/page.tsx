import { LEDGER_STAGES, type LedgerStage } from '@/lib/naejip/constants';
import { kstToday } from '@/lib/naejip/dates';
import LedgerView from '../_components/LedgerView';
import { NeedHome, NotInvited, PageTitle } from '../_components/parts';
import { loadLedger, loadNaejip } from '../_shared/load';

export const dynamic = 'force-dynamic';
export const metadata = { title: '자금 장부' };

export default async function LedgerPage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const sp = await searchParams;
  const stage: LedgerStage = (LEDGER_STAGES as readonly string[]).includes(sp.stage ?? '')
    ? (sp.stage as LedgerStage)
    : 'contract_to_balance';

  const loaded = await loadNaejip(`/naejip/ledger?stage=${stage}`);
  if (loaded.kind === 'not_allowed') return <NotInvited email={loaded.email} />;
  if (!loaded.home) return <NeedHome />;

  const items = await loadLedger(loaded.ctx, loaded.home.id);
  return (
    <>
      <PageTitle
        title="자금 장부"
        lead="들어오는 돈과 나가는 돈을 적으면 묶음별 소계와 부족/여유를 계산합니다. 모든 금액 옆에 어디서 나온 숫자인지와 기준일이 붙습니다."
      />
      <LedgerView home={loaded.home} items={items} stage={stage} today={kstToday()} />
    </>
  );
}
