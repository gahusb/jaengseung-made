'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SUPPORT_STATUS_LABEL, categoryLabel, type SupportStatus } from '@/lib/support/constants';

// 관리자 — 문의 게시판 답변 관리. 목록(상태 필터) + 선택 글 상세·답변·상태·삭제.
// 답변 저장 시 상태 answered 전환 + 작성자 메일 알림(이메일이 있을 때).

interface AdminPost {
  id: string;
  category: string;
  title: string;
  body: string;
  is_secret: boolean;
  user_id: string | null;
  guest_name: string | null;
  guest_email: string | null;
  status: SupportStatus;
  answer: string | null;
  answered_at: string | null;
  created_at: string;
}

const TABS: { val: SupportStatus | 'all'; label: string }[] = [
  { val: 'open', label: '답변 대기' },
  { val: 'answered', label: '답변 완료' },
  { val: 'closed', label: '종료' },
  { val: 'all', label: '전체' },
];

const STATUS_COLORS: Record<SupportStatus, string> = {
  open: 'bg-yellow-900/40 text-yellow-400',
  answered: 'bg-green-900/40 text-green-400',
  closed: 'bg-slate-700/60 text-slate-400',
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
}

function AdminSupportInner() {
  const params = useSearchParams();
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<SupportStatus | 'all'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('id'));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/support').catch(() => null);
    const d = res?.ok ? await res.json() : { posts: [] };
    setPosts(d.posts ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // 최초 로드 — 외부(API) 동기화
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const selected = posts.find((p) => p.id === selectedId) ?? null;
  const filtered = tab === 'all' ? posts : posts.filter((p) => p.status === tab);
  const openCount = posts.filter((p) => p.status === 'open').length;

  function select(p: AdminPost) {
    setSelectedId(p.id);
    setNotice('');
  }

  async function patch(body: Record<string, unknown>, okMsg: string) {
    if (!selected) return;
    setSaving(true);
    setNotice('');
    const res = await fetch(`/api/admin/support/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      setNotice(d.notified ? `${okMsg} · 작성자에게 메일을 보냈습니다` : okMsg);
      await load();
    } else {
      setNotice(d.error ?? '저장에 실패했습니다');
    }
    setSaving(false);
  }

  async function remove() {
    if (!selected || !window.confirm('이 글을 삭제할까요? 되돌릴 수 없습니다.')) return;
    const res = await fetch(`/api/admin/support/${selected.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.ok) {
      setSelectedId(null);
      await load();
    }
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-white text-2xl font-bold">문의 게시판</h1>
          <p className="text-slate-400 text-sm mt-0.5">공개 게시판 글 답변·관리</p>
        </div>
        {openCount > 0 && (
          <span className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-3 py-1 rounded-full text-sm font-medium">
            답변 대기 {openCount}건
          </span>
        )}
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        {TABS.map(({ val, label }) => (
          <button
            key={val}
            onClick={() => setTab(val)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              tab === val ? 'bg-red-600/30 text-red-300 border border-red-500/30' : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {label}
            <span className="ml-1.5 text-xs opacity-70">{val === 'all' ? posts.length : posts.filter((p) => p.status === val).length}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
          {/* 목록 */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            {filtered.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-16">해당하는 글이 없습니다</p>
            ) : (
              <ul className="divide-y divide-slate-800 max-h-[70vh] overflow-y-auto">
                {filtered.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => select(p)}
                      className={`w-full text-left px-4 py-3 transition ${selectedId === p.id ? 'bg-slate-800' : 'hover:bg-slate-800/50'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-white text-sm font-medium truncate">
                          {p.is_secret && <span className="text-slate-500 mr-1">[비밀]</span>}
                          {p.title}
                        </span>
                        <span className={`shrink-0 px-2 py-0.5 rounded text-[11px] font-medium ${STATUS_COLORS[p.status]}`}>
                          {SUPPORT_STATUS_LABEL[p.status]}
                        </span>
                      </div>
                      <p className="text-slate-500 text-xs mt-1">
                        {categoryLabel(p.category)} · {p.user_id ? '회원' : p.guest_name} · {fmt(p.created_at)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 상세 */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            {!selected ? (
              <p className="text-slate-500 text-sm text-center py-16">왼쪽에서 글을 선택하세요</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-slate-500 text-xs">
                    {categoryLabel(selected.category)} · {selected.is_secret ? '비밀글' : '공개글'} · {fmt(selected.created_at)}
                  </p>
                  <h2 className="text-white text-lg font-bold mt-1">{selected.title}</h2>
                  <p className="text-slate-400 text-xs mt-1">
                    작성자: {selected.user_id ? `회원 (${selected.user_id.slice(0, 8)}…)` : selected.guest_name}
                    {selected.guest_email && <> · <a className="text-sky-400" href={`mailto:${selected.guest_email}`}>{selected.guest_email}</a></>}
                    {!selected.user_id && !selected.guest_email && ' · 알림 이메일 없음'}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-slate-200 text-sm whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                  {selected.body}
                </div>
                {/* key: 글이 바뀌거나 저장된 답변이 바뀌면 입력칸을 초기화 */}
                <AnswerEditor
                  key={`${selected.id}:${selected.answer ?? ''}`}
                  initial={selected.answer ?? ''}
                  saving={saving}
                  onSave={(answer) => patch({ answer }, '답변을 저장했습니다')}
                />
                {notice && <p className="text-sm text-sky-300">{notice}</p>}
                <div className="flex flex-wrap gap-2">
                  {selected.status !== 'closed' ? (
                    <button onClick={() => patch({ status: 'closed' }, '종료 처리했습니다')} disabled={saving} className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm">
                      종료
                    </button>
                  ) : (
                    <button onClick={() => patch({ status: selected.answer ? 'answered' : 'open' }, '다시 열었습니다')} disabled={saving} className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm">
                      다시 열기
                    </button>
                  )}
                  <a href={`/support/${selected.id}`} target="_blank" rel="noopener noreferrer" className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm">
                    공개 화면
                  </a>
                  <button onClick={remove} className="ml-auto px-4 py-2 rounded-lg text-red-400 hover:bg-red-900/30 text-sm">
                    삭제
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AnswerEditor({ initial, saving, onSave }: { initial: string; saving: boolean; onSave: (answer: string) => void }) {
  const [answer, setAnswer] = useState(initial);
  return (
    <div>
      <label htmlFor="admin-answer" className="text-slate-300 text-sm font-medium">답변</label>
      <textarea
        id="admin-answer"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={8}
        maxLength={5000}
        className="mt-2 w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-slate-100 text-sm focus:border-red-500 outline-none"
        placeholder="답변을 입력하면 상태가 '답변 완료'로 바뀌고 작성자에게 알림 메일이 갑니다."
      />
      <button
        onClick={() => onSave(answer)}
        disabled={saving}
        className="mt-3 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-medium disabled:opacity-50"
      >
        {saving ? '저장 중…' : '답변 저장'}
      </button>
    </div>
  );
}

export default function AdminSupportPage() {
  return (
    <Suspense fallback={null}>
      <AdminSupportInner />
    </Suspense>
  );
}
