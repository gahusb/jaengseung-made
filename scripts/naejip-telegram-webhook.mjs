// 내집노트 전용 텔레그램 봇의 웹훅을 등록한다 (박재오가 봇을 만든 뒤 1회).
//
//   node scripts/naejip-telegram-webhook.mjs            등록 + 상태 출력
//   node scripts/naejip-telegram-webhook.mjs --info     상태만 출력
//
// 읽는 값(.env.local 또는 셸 환경변수): NAEJIP_TELEGRAM_BOT_TOKEN · NAEJIP_TELEGRAM_WEBHOOK_SECRET · NAEJIP_HOST(선택)
// 로또 봇(TELEGRAM_BOT_TOKEN)과 섞지 않는다. 토큰·비밀값은 출력하지 않는다.
import { config } from 'dotenv';

config({ path: '.env.local' });

const token = process.env.NAEJIP_TELEGRAM_BOT_TOKEN;
const secret = process.env.NAEJIP_TELEGRAM_WEBHOOK_SECRET;
const host = process.env.NAEJIP_HOST || 'home.jaengseung-made.com';
if (!token) {
  console.error('NAEJIP_TELEGRAM_BOT_TOKEN 이 없습니다.');
  process.exit(1);
}

const api = async (method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
};

if (!process.argv.includes('--info')) {
  if (!secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
    console.error('NAEJIP_TELEGRAM_WEBHOOK_SECRET 이 없거나 형식이 틀렸습니다 (영문·숫자·_- 16자 이상).');
    process.exit(1);
  }
  const url = `https://${host}/api/naejip/telegram/webhook`;
  const r = await api('setWebhook', { url, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true });
  console.log('setWebhook:', r.ok ? `완료 → ${url}` : r.description);
  if (!r.ok) process.exit(1);
}

const me = await api('getMe');
const info = await api('getWebhookInfo');
console.log('봇:', me.ok ? `@${me.result.username}` : me.description);
console.log('웹훅:', info.ok ? {
  url: info.result.url,
  pending: info.result.pending_update_count,
  last_error: info.result.last_error_message ?? null,
} : info.description);
