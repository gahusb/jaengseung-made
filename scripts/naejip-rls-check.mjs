// 내집노트 실 DB RLS 확인 — 완료 조건 「다른 계정으로 로그인 시 박재오 데이터 0건」 (DoD S5-수동)
//
//   node scripts/naejip-rls-check.mjs
//
// 하는 일 (마이그레이션 2026-12-01-naejip-v1.sql 을 적용한 DB 에서):
//  1) service role 로 주인 계정(NAEJIP_OWNER_EMAIL)의 내집노트 행 수를 센다 — 0이면 확인이 무의미하므로 중단
//  2) 일회용 테스트 계정을 만들어 로그인한다
//  3) 그 계정으로 naejip_* 6개 테이블을 읽어 0건인지, 주인 집에 항목을 넣거나 주인 행을 고칠 수 없는지 확인한다
//  4) 테스트 계정을 지운다 (실패해도 지운다)
//
// 읽는 값: NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY · SUPABASE_SERVICE_ROLE_KEY · NAEJIP_OWNER_EMAIL
// 기본은 .env.local. NAS 를 확인할 때는 셸 환경변수로 값을 넘긴다(셸 값이 우선). 데이터 내용은 출력하지 않는다.
import { randomBytes } from 'node:crypto';
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local', override: false });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ownerEmail = process.env.NAEJIP_OWNER_EMAIL;
if (!url || !anon || !service || !ownerEmail) {
  console.error('필요한 값: NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_ANON_KEY · SUPABASE_SERVICE_ROLE_KEY · NAEJIP_OWNER_EMAIL');
  process.exit(1);
}

const TABLES = ['naejip_members', 'naejip_homes', 'naejip_ledger_items', 'naejip_checklist_items', 'naejip_events', 'naejip_reminder_log'];
const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const check = (name, ok, detail = '') => { results.push({ 확인: name, 결과: ok ? '통과' : '실패', 비고: detail }); };

// 1) 주인 데이터
const { data: owner } = await admin.from('naejip_members').select('user_id').eq('email', ownerEmail).maybeSingle();
if (!owner) {
  console.error(`주인 계정(${ownerEmail})이 내집노트에 아직 없습니다. 내집노트에 한 번 들어가 집을 만든 뒤 다시 실행하세요.`);
  process.exit(1);
}
const ownerCounts = {};
for (const t of TABLES) {
  const { count } = await admin.from(t).select('*', { count: 'exact', head: true }).eq('user_id', owner.user_id);
  ownerCounts[t] = count ?? 0;
}
console.log('주인 행 수:', ownerCounts);
const { data: ownerHome } = await admin.from('naejip_homes').select('id').eq('user_id', owner.user_id).limit(1).maybeSingle();
const { data: ownerItem } = await admin.from('naejip_ledger_items').select('id').eq('user_id', owner.user_id).limit(1).maybeSingle();

// 2) 일회용 계정
const email = `naejip-rls-${randomBytes(4).toString('hex')}@example.com`;
const password = randomBytes(18).toString('base64url');
const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (createError) {
  console.error('테스트 계정 생성 실패:', createError.message);
  process.exit(1);
}

try {
  const other = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: signInError } = await other.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`테스트 계정 로그인 실패: ${signInError.message}`);

  // 3-a) 읽기 0건
  for (const t of TABLES) {
    const { data, error } = await other.from(t).select('*');
    check(`${t} 읽기`, !error && Array.isArray(data) && data.length === 0, error ? error.message : `${data?.length ?? '?'}건`);
  }
  // 3-b) 주인 집에 항목 넣기 — 거절돼야 한다(RLS 또는 FK)
  if (ownerHome) {
    const { error } = await other.from('naejip_ledger_items').insert({
      user_id: created.user.id, home_id: ownerHome.id, stage: 'contract_to_balance', direction: 'out', label: 'rls-check',
    });
    check('주인 집에 내 항목 넣기', !!error, error?.code ?? '들어감!');
    const { error: e2 } = await other.from('naejip_ledger_items').insert({
      user_id: owner.user_id, home_id: ownerHome.id, stage: 'contract_to_balance', direction: 'out', label: 'rls-check',
    });
    check('주인 이름으로 항목 넣기', !!e2, e2?.code ?? '들어감!');
  }
  // 3-c) 주인 행 고치기·지우기 — 0행
  if (ownerItem) {
    const { data: upd } = await other.from('naejip_ledger_items').update({ label: 'rls-check' }).eq('id', ownerItem.id).select('id');
    check('주인 항목 고치기', (upd ?? []).length === 0, `${(upd ?? []).length}행`);
    const { data: del } = await other.from('naejip_ledger_items').delete().eq('id', ownerItem.id).select('id');
    check('주인 항목 지우기', (del ?? []).length === 0, `${(del ?? []).length}행`);
  }
  // 3-d) members 는 본인 것도 직접 못 쓴다(telegram_chat_id 보호)
  const { error: memErr } = await other.from('naejip_members').insert({ user_id: created.user.id, email });
  check('members 직접 쓰기', !!memErr, memErr?.code ?? '들어감!');
} catch (e) {
  check('실행', false, e instanceof Error ? e.message : String(e));
} finally {
  // 4) 정리
  await admin.from('naejip_ledger_items').delete().eq('label', 'rls-check').eq('user_id', created.user.id);
  const { error } = await admin.auth.admin.deleteUser(created.user.id);
  if (error) console.error('테스트 계정 삭제 실패 — 대시보드에서 직접 지우세요:', email);
}

console.table(results);
const failed = results.filter((r) => r.결과 !== '통과').length;
console.log(failed ? `실패 ${failed}건` : '전부 통과 — 다른 계정에서 주인 데이터 0건');
process.exit(failed ? 1 : 0);
