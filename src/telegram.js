// Automatic family alerts through a Telegram bot (free).
// Needs TELEGRAM_BOT_TOKEN. Without it, alerts stay on the family page and the
// WhatsApp buttons, and this module does nothing.
//
// Linking: the family page shows a link like t.me/<bot>?start=<code>.
// A family member taps it and presses Start; only chats that send the right
// code are linked, so a stranger who finds the bot gets nothing.
const crypto = require('crypto');
const store = require('./store');

const API = process.env.TELEGRAM_API_BASE || 'https://api.telegram.org';
let botName = '';
let offset = 0;
let polling = false;

function token() { return process.env.TELEGRAM_BOT_TOKEN || ''; }
function enabled() { return Boolean(token()); }

async function call(method, body) {
  const res = await fetch(`${API}/bot${token()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {})
  }).catch((err) => { console.error(`Telegram ${method} not reachable: ${err.message}`); return null; });
  if (!res) return null;
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) {
    console.error(`Telegram ${method} failed: ${data ? data.description : 'no answer'}`);
    return null;
  }
  return data.result;
}

// The private code for this family, created once.
function linkCode() {
  const db = store.load();
  if (db.telegram && db.telegram.code) return db.telegram.code;
  const code = crypto.randomBytes(5).toString('hex');
  store.update((d) => { d.telegram = { ...(d.telegram || {}), code, chats: (d.telegram && d.telegram.chats) || [] }; });
  return code;
}

function status() {
  const db = store.load();
  const chats = (db.telegram && db.telegram.chats) || [];
  return {
    enabled: enabled(),
    bot: botName,
    link: botName ? `https://t.me/${botName}?start=${linkCode()}` : '',
    chats
  };
}

function saveChat(chat, from) {
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || 'Family';
  store.update((d) => {
    const t = d.telegram || { code: linkCode(), chats: [] };
    const existing = t.chats.find((c) => c.chatId === chat.id);
    if (!existing) t.chats.push({ chatId: chat.id, name, urgent: true, missed: true, daily: true });
    d.telegram = t;
  });
  return name;
}

async function handleUpdate(u) {
  const msg = u.message;
  if (!msg || !msg.text) return;
  const code = linkCode();
  const linked = (store.load().telegram.chats || []).some((c) => c.chatId === msg.chat.id);
  if (msg.text.trim() === `/start ${code}`) {
    const name = saveChat(msg.chat, msg.from || {});
    const who = store.load().patient.callName || store.load().patient.name;
    return call('sendMessage', { chat_id: msg.chat.id, text: `Hello ${name}. You are now connected to Mitra for ${who}. You will get urgent alerts, missed tablets and a daily update here.` });
  }
  if (!linked) return call('sendMessage', { chat_id: msg.chat.id, text: 'Please use the "Connect on Telegram" link on the Mitra family page.' });
  return null;
}

// Long-polls Telegram for new messages (only used for linking).
async function poll() {
  if (polling || !enabled()) return;
  polling = true;
  const me = await call('getMe');
  botName = me ? me.username : '';
  if (botName) console.log(`Telegram alerts: ON (@${botName})`);
  while (enabled()) {
    const updates = await call('getUpdates', { offset, timeout: 25 });
    if (!updates) { await new Promise((r) => setTimeout(r, 10000)); continue; }
    for (const u of updates) {
      offset = u.update_id + 1;
      await handleUpdate(u).catch((err) => console.error('Telegram update error:', err.message));
    }
  }
}

// kind: 'urgent' | 'missed' | 'daily'
async function notify(kind, text) {
  if (!enabled()) return 0;
  const chats = ((store.load().telegram || {}).chats || []).filter((c) => c[kind]);
  const prefix = kind === 'urgent' ? '🔴 URGENT\n' : kind === 'missed' ? '🟠 ' : '';
  for (const c of chats) await call('sendMessage', { chat_id: c.chatId, text: prefix + text });
  return chats.length;
}

function updateChats(list) {
  store.update((d) => {
    const t = d.telegram || { code: linkCode(), chats: [] };
    t.chats = t.chats
      .filter((c) => list.some((x) => x.chatId === c.chatId && !x.remove))
      .map((c) => ({ ...c, ...pick(list.find((x) => x.chatId === c.chatId)) }));
    d.telegram = t;
  });
}

function pick(x) {
  return { urgent: Boolean(x.urgent), missed: Boolean(x.missed), daily: Boolean(x.daily) };
}

module.exports = { enabled, poll, notify, status, updateChats };
