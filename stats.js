// 參加次數頁:讀 config/history(每次「開新一場」時記下的排定名單),統計每個 ID 被排進隊伍幾次
import { FIREBASE_CONFIG } from './firebase-config.js?v=6';
import { LANGS, STRINGS, detectLang } from './i18n.js?v=6';

const $ = sel => document.querySelector(sel);
const params = new URLSearchParams(location.search);

let LANG = 'zh';
try { LANG = params.get('lang') || localStorage.getItem('roster.lang') || detectLang(); } catch { LANG = detectLang(); }
if (!LANGS.some(l => l.code === LANG)) LANG = 'en';
const meta = LANGS.find(l => l.code === LANG);
const t = (key, vars) => {
  let s = (STRINGS[LANG] || {})[key] ?? STRINGS.en[key] ?? STRINGS.zh[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  return s;
};

function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

const asList = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []).filter(x => x != null);
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

function applyLang() {
  document.documentElement.lang = meta.html;
  if (meta.font) {
    document.head.append(h('link', { rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${meta.font}:wght@400;500;700;900&display=swap` }));
  }
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.title = `${t('st.title')} · Albion`;
}

async function loadHistory() {
  if (params.has('mock')) {
    const db = JSON.parse(localStorage.getItem('mockdb.v1') || '{}');
    return (db.config && db.config.history) || null;
  }
  const res = await fetch(`${FIREBASE_CONFIG.databaseURL}/config/history.json`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function render(history) {
  const events = Object.values(history || {}).filter(e => e && e.names).sort((a, b) => (a.at || 0) - (b.at || 0));
  // 同一個人用名字認(不分大小寫);顯示最近一次的寫法
  const people = new Map();
  for (const ev of events) {
    for (const name of new Set(asList(ev.names).map(n => String(n).trim()).filter(Boolean))) {
      const key = norm(name);
      const p = people.get(key) || { name, n: 0 };
      p.n += 1;
      p.name = name;
      people.set(key, p);
    }
  }
  const rows = [...people.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));

  const total = $('#stTotal');
  total.textContent = t('st.total', { n: events.length });
  total.hidden = false;

  const box = $('#stats');
  if (!rows.length) {
    box.replaceChildren(h('div', { class: 'pool-empty' }, t('st.empty')));
    return;
  }
  const max = rows[0].n;
  let rank = 0;
  let prev = null;
  const body = h('tbody', {}, rows.map((r, i) => {
    if (r.n !== prev) { rank = i + 1; prev = r.n; }
    return h('tr', {},
      h('td', { class: 'st-rank' }, rank),
      h('td', { class: 'st-name' }, r.name),
      h('td', { class: 'st-count' },
        h('span', { class: 'st-bar', style: `--w:${Math.round((r.n / max) * 100)}` }),
        h('b', {}, r.n)));
  }));
  box.replaceChildren(h('table', { class: 'stats-table' },
    h('thead', {}, h('tr', {}, h('th', { class: 'st-rank' }, '#'), h('th', {}, t('st.id')), h('th', { class: 'st-count' }, t('st.count')))),
    body));
}

applyLang();
loadHistory().then(render).catch(err => {
  console.error(err);
  $('#stats').replaceChildren(h('div', { class: 'board-error' }, t('st.loadFail')));
});
