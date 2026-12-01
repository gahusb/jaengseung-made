import SettingsView from '../_components/SettingsView';
import { NotInvited, PageTitle } from '../_components/parts';
import { loadNaejip } from '../_shared/load';

export const dynamic = 'force-dynamic';
export const metadata = { title: '알림 설정' };

export default async function SettingsPage() {
  const loaded = await loadNaejip('/naejip/settings');
  if (loaded.kind === 'not_allowed') return <NotInvited email={loaded.email} />;

  const telegramReady = !!process.env.NAEJIP_TELEGRAM_BOT_USERNAME && !!process.env.NAEJIP_TELEGRAM_BOT_TOKEN;
  return (
    <>
      <PageTitle title="알림 설정" lead="장부·체크리스트·일정의 날짜 7일 전과 전날, 매일 아침 8시에 알려 드립니다." />
      <SettingsView member={loaded.member} telegramReady={telegramReady} />
    </>
  );
}
