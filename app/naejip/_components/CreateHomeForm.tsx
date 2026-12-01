'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './api';

export default function CreateHomeForm() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await api('POST', '/api/naejip/home', { name, purchase_price: price });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="panel flex max-w-xl flex-col gap-4">
      <div>
        <h2 className="font-display text-h3">집 만들기</h2>
        <p className="mt-1 text-body-sm text-ink-2">
          이름과 매매가만 넣으면 됩니다. 계약 전부터 잔금 뒤까지 8단계 체크리스트가 함께 만들어집니다.
        </p>
      </div>
      <label className="field">
        <span className="field-label">집 이름</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 우리 집" maxLength={60} required />
      </label>
      <label className="field">
        <span className="field-label">매매가 (원, 선택)</span>
        <input className="input tabular-nums" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="500,000,000" />
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div>
        <button className="btn btn-primary" disabled={busy}>{busy ? '만드는 중…' : '집 만들기'}</button>
      </div>
    </form>
  );
}
