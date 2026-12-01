'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { NaejipMember } from '@/lib/naejip/constants';
import { api } from './api';

type Outcome = 'sent' | 'off' | 'not_connected' | 'failed';
const OUTCOME: Record<Outcome, string> = {
  sent: '보냈습니다',
  off: '꺼져 있어 보내지 않았습니다',
  not_connected: '연결되지 않아 보내지 않았습니다',
  failed: '보내지 못했습니다',
};

export default function SettingsView({ member, telegramReady }: { member: NaejipMember; telegramReady: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const [test, setTest] = useState<{ email: Outcome; telegram: Outcome } | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle(body: Record<string, boolean>) {
    setError('');
    const r = await api('PATCH', '/api/naejip/settings', body);
    if (!r.ok) setError(r.error);
    else router.refresh();
  }
  async function connect() {
    setError('');
    const r = await api<{ deepLink: string }>('POST', '/api/naejip/telegram/connect');
    if (!r.ok) return setError(r.error);
    setLink(r.data.deepLink);
    window.open(r.data.deepLink, '_blank', 'noopener');
  }
  async function disconnect() {
    if (!window.confirm('텔레그램 연결을 끊을까요?')) return;
    const r = await api('DELETE', '/api/naejip/telegram/connect');
    if (!r.ok) setError(r.error);
    else { setLink(null); router.refresh(); }
  }
  async function sendTest() {
    setBusy(true);
    setError('');
    setTest(null);
    const r = await api<{ email: Outcome; telegram: Outcome }>('POST', '/api/naejip/notify/test');
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setTest(r.data);
  }

  const connected = !!member.telegram_chat_id;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      {error && <div className="notice notice-danger" role="alert"><p className="text-body-sm">{error}</p></div>}

      <section className="panel" aria-labelledby="nj-email">
        <h2 id="nj-email" className="text-title">이메일 알림</h2>
        <p className="mt-1 text-body-sm text-ink-2">{member.email} 로 보냅니다. 금액은 메일에 넣지 않습니다.</p>
        <label className="mt-4 flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 cursor-pointer accent-primary" checked={member.notify_email}
            onChange={(e) => toggle({ notify_email: e.target.checked })} />
          <span>일정 7일 전 · 전날 이메일 받기</span>
        </label>
      </section>

      <section className="panel" aria-labelledby="nj-tg">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="nj-tg" className="text-title">텔레그램 알림</h2>
          <span className={connected ? 'badge badge-success' : 'badge'}>{connected ? '연결됨' : '연결 안 됨'}</span>
        </div>
        {!telegramReady ? (
          <p className="mt-2 text-body-sm text-ink-2">텔레그램 봇을 준비하고 있습니다. 준비되면 여기서 연결할 수 있습니다.</p>
        ) : connected ? (
          <>
            <label className="mt-4 flex cursor-pointer items-center gap-3">
              <input type="checkbox" className="size-5 cursor-pointer accent-primary" checked={member.notify_telegram}
                onChange={(e) => toggle({ notify_telegram: e.target.checked })} />
              <span>일정 7일 전 · 전날 텔레그램 받기</span>
            </label>
            <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={disconnect}>연결 끊기</button>
          </>
        ) : (
          <>
            <ol className="mt-3 list-decimal pl-5 text-body-sm text-ink-2">
              <li>아래 버튼을 누르면 텔레그램에서 내집노트 봇이 열립니다.</li>
              <li>봇 화면의 「시작」(Start)을 누르면 연결됩니다. 연결 코드는 15분 동안 쓸 수 있습니다.</li>
              <li>연결한 뒤 이 화면을 새로고침하면 「연결됨」으로 바뀝니다.</li>
            </ol>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-primary" onClick={connect}>텔레그램 연결하기</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => router.refresh()}>연결 상태 새로고침</button>
            </div>
            {link && (
              <p className="mt-3 break-all text-caption text-ink-3">
                텔레그램이 열리지 않으면 이 주소를 휴대폰에서 여세요: <a className="link" href={link} target="_blank" rel="noopener noreferrer">{link}</a>
              </p>
            )}
          </>
        )}
      </section>

      <section className="panel" aria-labelledby="nj-test">
        <h2 id="nj-test" className="text-title">테스트 알림</h2>
        <p className="mt-1 text-body-sm text-ink-2">켜 둔 채널로 지금 테스트 알림을 보냅니다. 10분에 3번까지 보낼 수 있습니다.</p>
        <button type="button" className="btn btn-secondary mt-4" disabled={busy} onClick={sendTest}>
          {busy ? '보내는 중…' : '테스트 알림 보내기'}
        </button>
        {test && (
          <ul className="mt-3 text-body-sm" role="status">
            <li>이메일: {OUTCOME[test.email]}</li>
            <li>텔레그램: {OUTCOME[test.telegram]}</li>
          </ul>
        )}
      </section>
    </div>
  );
}
