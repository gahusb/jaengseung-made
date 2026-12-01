// 내집노트 실 DB RLS 확인 — 완료 조건 「다른 계정으로 로그인 시 박재오 데이터 0건」 (DoD S5-수동)
//
//   node scripts/naejip-rls-check.mjs
//
// 실제 회원 데이터는 쓰지 않는다(2026-12-02 Codex 리뷰 반영 — 예전 판은 실제 소유자 행으로 고치기·지우기를 시험했다).
//  1) 일회용 계정 A(주인)·B(방문자)를 만든다
//  2) A 가 자기 세션으로 집·장부 항목을 만든다 (RLS 가 본인 쓰기를 허용하는지)
//  3) B 가 자기 세션으로 naejip_* 6개 테이블을 읽는다 → 전부 0행이어야 한다.
//     테이블 전체 행 수(관리자 count)와 함께 보여 줘 「실제 회원 데이터가 있는데도 0행」임을 확인한다
//  4) B 가 A 의 행을 고치기·지우기·A 의 집에 넣기·A 이름으로 넣기 → 전부 막혀야 하고, 관리자 조회로 A 의 행이 그대로인지 본다
//  5) B 가 naejip_members 에 직접 쓰기 → 막혀야 한다(telegram_chat_id 보호)
//  6) A·B 를 지운다 (CASCADE 로 그들의 행도 지워진다). 실패해도 지운다
//
// 읽는 값: NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY · SUPABASE_SERVICE_ROLE_KEY
// 기본은 .env.local. NAS 를 확인할 때는 셸 환경변수로 넘긴다(셸 값이 우선). 데이터 내용은 출력하지 않는다(행 수만).
import { randomBytes } from 'node:crypto';
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local', override: false, quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) {
  console.error('필요한 값: NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY · SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const TABLES = ['naejip_members', 'naejip_homes', 'naejip_ledger_items', 'naejip_checklist_items', 'naejip_events', 'naejip_reminder_log'];
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, service, opts);
const results = [];
const check = (name, ok, detail = '') => { results.push({ 확인: name, 결과: ok ? '통과' : '실패', 비고: detail }); };

async function makeUser(tag) {
  const email = `naejip-rls-${tag}-${randomBytes(4).toString('hex')}@example.com`;
  const password = randomBytes(18).toString('base64url');
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`테스트 계정 ${tag} 생성 실패: ${error.message}`);
  const client = createClient(url, anon, opts);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`테스트 계정 ${tag} 로그인 실패: ${signInError.message}`);
  return { id: data.user.id, email, client };
}

const created = [];
try {
  const A = await makeUser('owner'); created.push(A);
  const B = await makeUser('visitor'); created.push(B);

  // 2) A 의 본인 쓰기
  const { data: home, error: homeErr } = await A.client.from('naejip_homes')
    .insert({ user_id: A.id, name: 'rls-check' }).select('id').single();
  check('A: 자기 집 만들기', !homeErr && !!home, homeErr?.code ?? '');
  if (!home) throw new Error('A 의 집을 만들지 못해 나머지 확인을 할 수 없습니다');
  const { data: item, error: itemErr } = await A.client.from('naejip_ledger_items')
    .insert({ user_id: A.id, home_id: home.id, stage: 'contract_to_balance', direction: 'out', label: 'rls-check', amount: 1 })
    .select('id').single();
  check('A: 자기 장부 항목 넣기', !itemErr && !!item, itemErr?.code ?? '');
  const { error: memSeedErr } = await admin.from('naejip_members').insert({ user_id: B.id, email: B.email });
  if (memSeedErr) throw new Error(`B 의 members 행 준비 실패: ${memSeedErr.message}`);

  // 3) B 의 읽기 — 실제 회원 행이 있어도 0행
  for (const t of TABLES) {
    const { count: total } = await admin.from(t).select('*', { count: 'exact', head: true });
    const { data, error } = await B.client.from(t).select('*').neq('user_id', B.id);
    check(`B: ${t} 남의 행 읽기`, !error && Array.isArray(data) && data.length === 0,
      error ? `오류 ${error.code}` : `전체 ${total ?? '?'}행 중 ${data.length}행 보임`);
  }

  // 4) B 의 쓰기 시도 → 막히고, A 의 행은 그대로
  if (item) {
    const { data: upd, error: updErr } = await B.client.from('naejip_ledger_items')
      .update({ label: 'hacked' }).eq('id', item.id).select('id');
    const { data: del, error: delErr } = await B.client.from('naejip_ledger_items')
      .delete().eq('id', item.id).select('id');
    const { data: after } = await admin.from('naejip_ledger_items').select('label').eq('id', item.id).maybeSingle();
    check('B: A 의 항목 고치기', !updErr && (upd ?? []).length === 0, updErr ? `오류 ${updErr.code}` : `${(upd ?? []).length}행`);
    check('B: A 의 항목 지우기', !delErr && (del ?? []).length === 0, delErr ? `오류 ${delErr.code}` : `${(del ?? []).length}행`);
    check('관리자 확인: A 의 항목 그대로', after?.label === 'rls-check', after ? `label=${after.label === 'rls-check' ? '원래 값' : '바뀜!'}` : '사라짐!');
  }
  const { error: e1 } = await B.client.from('naejip_ledger_items')
    .insert({ user_id: B.id, home_id: home.id, stage: 'contract_to_balance', direction: 'out', label: 'rls-check' });
  check('B: A 의 집에 내 항목 넣기', !!e1, e1?.code ?? '들어감!');
  const { error: e2 } = await B.client.from('naejip_ledger_items')
    .insert({ user_id: A.id, home_id: home.id, stage: 'contract_to_balance', direction: 'out', label: 'rls-check' });
  check('B: A 이름으로 항목 넣기', !!e2, e2?.code ?? '들어감!');

  // 5) members 직접 쓰기
  const { error: memInsErr } = await B.client.from('naejip_members').insert({ user_id: B.id, email: 'x@example.com' });
  check('B: members 직접 넣기', !!memInsErr, memInsErr?.code ?? '들어감!');
  const { data: memUpd, error: memUpdErr } = await B.client.from('naejip_members')
    .update({ telegram_chat_id: '1' }).eq('user_id', B.id).select('user_id');
  const { data: memAfter } = await admin.from('naejip_members').select('telegram_chat_id').eq('user_id', B.id).maybeSingle();
  check('B: 자기 members 의 telegram_chat_id 바꾸기', (!!memUpdErr || (memUpd ?? []).length === 0) && memAfter?.telegram_chat_id == null,
    memUpdErr ? `오류 ${memUpdErr.code}` : `${(memUpd ?? []).length}행`);
} catch (e) {
  check('실행', false, e instanceof Error ? e.message : String(e));
} finally {
  // 6) 정리 — 계정을 지우면 CASCADE 로 naejip_* 행도 지워진다
  for (const u of created) {
    const { error } = await admin.auth.admin.deleteUser(u.id);
    if (error) console.error('테스트 계정 삭제 실패 — 대시보드에서 직접 지우세요:', u.email);
  }
}

console.table(results);
const failed = results.filter((r) => r.결과 !== '통과').length;
console.log(failed ? `실패 ${failed}건` : '전부 통과 — 다른 계정에서 남의 데이터 0건, 쓰기 차단');
process.exit(failed ? 1 : 0);
