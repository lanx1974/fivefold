// Suite core, shared by the hub and every game: storage, sign-in, your player (name, picture, recovery words),
// the menu, settings, install help, the leaderboard and admin. A page hands its game to Core.start(game).
{
const $ = id => document.getElementById(id);
const ROOT = document.documentElement.dataset.root || './';
const BRAND = SUITE.brand;
const EPOCH = new Date(2026, 0, 1);
const dayIndex = (d = new Date()) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5);
const WORDS = ANSWERS.match(/.{5}/g);   // recovery words come from Fivefold's answer list
let G = {};                              // this page's game; the hub is a game with no id

// ---------- storage ----------
// Everything lives under one key, named for Fivefold's first version so nobody loses anything.
// store.g[<game id>] holds each game's own state.
const KEY = 'fivefold.v1';
let store;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
function migrate(s) {   // Version 18 and earlier kept Fivefold's game at the top level
  s.g ||= {};
  if (s.daily || s.free || s.stats || s.mode || s.settings?.hard != null) {
    const f = s.g.fivefold ||= {};
    for (const k of ['daily', 'free', 'stats', 'mode', 'seenHelp']) if (k in s) { f[k] = s[k]; delete s[k]; }
    if (s.settings && 'hard' in s.settings) { f.hard = s.settings.hard; delete s.settings.hard; }
    const st = f.stats;   // the suite streak starts from Fivefold's
    if (st?.last != null && !s.days) s.days = st.lastWon ? Array.from({ length: st.streak || 1 }, (_, i) => st.last - i).reverse() : [st.last];
  }
  return s;
}
const gstate = id => (store.g ||= {})[id] ||= {};
function markPlayed(day) {   // days with any game finished, for the hub's streak
  const d = store.days ||= [];
  if (!d.includes(day)) { d.push(day); d.sort((a, b) => a - b); if (d.length > 400) d.splice(0, d.length - 400); save(); }
}
function suiteStreak() {
  const d = new Set(store.days || []); let t = dayIndex(), n = 0;
  if (!d.has(t)) t--;
  while (d.has(t)) { n++; t--; }
  return n;
}

// ---------- small helpers ----------
const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeImg = v => typeof v === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 200000 ? v : '';
function avatarHTML(name, img) {
  const src = safeImg(img);
  if (src) return `<img src="${src}" alt="">`;
  const n = String(name || '?');
  const w = n.trim().split(/\s+/);
  return esc(((w[0]?.[0] || '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase());
}
const fmtTime = ms => { if (ms == null) return '–'; const t = Math.round(ms / 1000), h = t / 3600 | 0, m = (t / 60 | 0) % 60, x = t % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
// Messages sit in the top open dialog, if any: a modal dialog covers everything outside it, so a message left
// in the page would never be seen (v90). When a dialog closes, they move back down to whatever is showing.
function toastHost() { const t = $('toasts'); if (!t) return; const h = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (t.parentNode !== h) h.appendChild(t); }
document.addEventListener('close', () => setTimeout(toastHost, 0), true);
function toast(msg, ms = 1600, act) {   // act: { label, fn }, a button in the message (Undo)
  toastHost();
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg;
  if (act) { const b = document.createElement('button'); b.className = 'tact'; b.textContent = act.label; b.onclick = () => { d.remove(); act.fn(); }; d.append(b); }
  d.style.setProperty('--toastEnd', Math.max(0, ms - 260) + 'ms');   // it sinks away in the last quarter second
  $('toasts').prepend(d); setTimeout(() => d.remove(), ms);
}
// Haptics on iPhone from iOS 26.5: only a real tap on a switch (or its label) ticks; a switch flipped by script is
// silent. So buttons that should tick carry HAP: an invisible label over the button with a switch inside it. The
// finger's tap lands on the label, which flips the switch (the tick) and bubbles to the button as its own click; the
// switch's forwarded click and change stop at the switch, so the button acts once and no other handler sees them.
const HAP = '<label class="hap" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>';
let hapTap = 0;
for (const k of ['click', 'change', 'input']) document.addEventListener(k, e => {
  const t = e.target; if (!t.closest?.('.hap')) return;
  if (t.tagName === 'INPUT') e.stopImmediatePropagation(); else if (k === 'click') hapTap = Date.now();
}, true);
// a haptic tick. Android: the vibration API. iPhone (iOS 18+): Safari has no vibration API, but flipping a switch
// control gives the system's own switch tick, so a hidden one is flipped. Best effort: silent where neither works.
let hapEl = null;
function buzz(ms = 10) {
  try { if (navigator.vibrate) { navigator.vibrate(ms); return; } } catch {}
  if (!/iPhone|iPad/.test(navigator.userAgent) || Date.now() - hapTap < 400) return;   // a tap on a HAP button has already ticked
  try {   // iOS 18 to 26.4 only (script-flipped switch)
    if (!hapEl) { hapEl = document.createElement('label'); hapEl.setAttribute('aria-hidden', 'true');
      hapEl.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-9px;top:0';
      hapEl.innerHTML = '<input type="checkbox" switch tabindex="-1">'; hapEl.addEventListener('change', e => e.stopPropagation()); }
    const h = [...document.querySelectorAll('dialog[open]')].pop() || document.body;   // a modal dialog makes the rest inert
    if (hapEl.parentNode !== h) h.appendChild(hapEl);
    hapEl.click();
  } catch {}
}
function show(d) { if (!d.open) d.showModal(); }
const ADJ = 'Agile Amber Bold Brave Breezy Bright Bubbly Calm Cheeky Clever Cosmic Cozy Crafty Curious Daring Dapper Dizzy Eager Fancy Fearless Fluffy Frosty Gentle Giddy Glowing Golden Happy Hasty Humble Jolly Jumpy Keen Kind Lively Lucky Lunar Merry Mighty Misty Nimble Noble Peppy Plucky Polite Quick Quiet Quirky Rapid Rosy Rusty Sassy Shiny Silly Sleepy Sly Snappy Sneaky Sparkly Speedy Spry Sunny Swift Thrifty Tidy Witty Zany Zesty'.split(' ');
const ANI = 'Alpaca Badger Beaver Bison Bobcat Camel Cheetah Chipmunk Cobra Coyote Crane Dingo Dolphin Donkey Eagle Falcon Ferret Flamingo Gecko Gibbon Giraffe Gorilla Hamster Hedgehog Heron Hippo Ibis Iguana Jackal Jaguar Koala Lemur Leopard Llama Lobster Lynx Magpie Marmot Meerkat Mole Moose Narwhal Ocelot Octopus Otter Owl Panda Panther Parrot Pelican Penguin Puffin Quokka Rabbit Raccoon Raven Rhino Robin Salmon Seal Sloth Squirrel Stork Tapir Tiger Toucan Turtle Walrus Weasel Wombat Yak Zebra'.split(' ');
const pick = a => a[Math.floor(Math.random() * a.length)];
// v113: names people make themselves. Same shape as ours: two words of 3 to 12 letters, capitalised.
const NOPE = 'arse ass anal anus balls bastard bitch bloody bollock boob boobs bugger bum butt cock crap cum damn dick dildo dong fanny fart fag fuck gay hell hitler homo jizz kkk knob kill lesbo milf nazi nigga nigger nude orgasm penis piss poo poop porn prick pube puss pussy rape retard scrotum semen sex sexy shag shit slag slut spunk suck tit tits titty turd twat vagina wank whore'.split(' ');
const NOPE_IN = ['fuck', 'shit', 'cunt', 'nigg', 'twat', 'wank', 'bitch', 'whore', 'slut', 'rape', 'nazi', 'porn', 'dildo', 'penis', 'vagin', 'pussy', 'bollock', 'fagg', 'retard', 'hitler'];
const tidyWord = s => { s = String(s || '').replace(/[^A-Za-z]/g, '').slice(0, 12); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : ''; };
function nameProblem(n, real) {
  const w = String(n).split(' ');
  if (w.length !== 2 || w.some(x => !/^[A-Z][a-z]{2,11}$/.test(x))) return 'Two words, 3 to 12 letters each, letters only.';
  const lw = w.map(x => x.toLowerCase()), all = lw.join('');
  if (lw.some(x => NOPE.includes(x)) || NOPE_IN.some(b => all.includes(b))) return 'Please choose another name.';
  const rp = String(real || '').toLowerCase().split(/[^a-z]+/).filter(x => x.length >= 3);
  if (lw.some(x => rp.includes(x))) return 'Leave your real name out: other players see this one.';
  return '';
}
const genNames = n => { const o = new Set(); while (o.size < n) o.add(pick(ADJ) + ' ' + pick(ANI)); return [...o]; };

// ---------- the hub ----------
// While the hub is off, games show no way back to it. ?hub on any page previews it for this visit.
try { if (/[?&]hub\b/.test(location.search)) sessionStorage.setItem('hubPreview', '1'); } catch {}
const hubOn = () => { try { return SUITE.hubLive || sessionStorage.getItem('hubPreview') === '1'; } catch { return SUITE.hubLive; } };

// ---------- Supabase REST, no library ----------
// Shared leaderboard backend. Leave blank for a device-only leaderboard. See README.
const CLOUD = { url: 'https://jrrmmempewnjsjhdmvjl.supabase.co', key: 'sb_publishable_C6w9IoGUA3QSdGrl9a4fTw_MAvLWT3I' };
const APP_URL = 'https://lanx1974.github.io/fivefold/';
const online = () => !!(CLOUD.url && CLOUD.key);
async function token() {
  const a = store.auth, now = Date.now() / 1000;
  if (a?.at && a.exp - 60 > now) return a.at;
  const H = { apikey: CLOUD.key, 'Content-Type': 'application/json' };
  let r = a?.rt ? await fetch(CLOUD.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: H, body: JSON.stringify({ refresh_token: a.rt }) }) : null;
  if (!r || !r.ok) r = await fetch(CLOUD.url + '/auth/v1/signup', { method: 'POST', headers: H, body: JSON.stringify({ data: {} }) });
  if (!r.ok) throw new Error('auth ' + r.status);
  const j = await r.json();
  store.auth = { at: j.access_token, rt: j.refresh_token, exp: j.expires_at || now + (j.expires_in || 3600), uid: j.user?.id };
  save(); return j.access_token;
}
async function api(path, opt = {}) {
  const at = await token();
  const r = await fetch(CLOUD.url + '/rest/v1/' + path, { ...opt, headers: { apikey: CLOUD.key, Authorization: 'Bearer ' + at, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
  if (!r.ok) { const e = new Error('api ' + r.status); e.status = r.status; try { e.body = await r.json(); } catch {} throw e; }
  return r.status === 204 || r.headers.get('content-length') === '0' ? null : r.json().catch(() => null);
}
const myId = () => online() ? store.auth?.uid : (store.localId ||= (crypto.randomUUID?.() || String(Math.random()).slice(2)));
async function savePriv() {
  const v = store.priv;
  if (!online() || !v || store.privSynced || !store.profileSynced) return;
  await api('private_profiles?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ id: store.auth.uid, real_name: v.real, referred_by: v.ref || null, referrer_id: v.refId && v.refId !== store.auth.uid ? v.refId : null }]) });
  store.privSynced = 1; save();
}
// referral links: ?ref=<player id>, on any page
try {
  const r = new URLSearchParams(location.search).get('ref');
  if (r && /^[0-9a-f-]{36}$/i.test(r)) {
    const st = load();
    if (!st.profile) { st.refId = r; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }
    history.replaceState(null, '', location.pathname);
  }
} catch {}
async function saveProfile(p) {
  if (!online()) return;
  await token();
  await api('players?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ id: store.auth.uid, name: p.name, avatar: p.avatar || null }]) });
}
// A game's result for the shared board. Throws if it couldn't be sent; the game retries on its next launch.
async function postResult(row) {
  if (!online() || !store.profile || !G.id) return false;
  await token();
  if (!store.profileSynced) { await saveProfile(store.profile); store.profileSynced = 1; setTimeout(gate, 50); }
  await savePriv();
  await api('results?on_conflict=game,day,player_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify([{ game: G.id, ...row, player_id: store.auth.uid }]) });
  return true;
}
const sendResult = () => G.sendResult ? G.sendResult() : Promise.resolve();
addEventListener('online', () => sendResult());

// ---------- v106: share a result as a picture ----------
// Each results screen calls prepCard(text, art) so the picture is drawn before Share is tapped (iPhone only lets a
// page share right after a tap, so there's no time to draw it then). art: { big, sub, grid: rows of colours (null =
// empty square) | lines: { w, h, list: [{ cells, color }] } }. Colours may be CSS (var(--hit) and so on).
let card = null;
function cssColor(v, probe) { probe.style.color = ''; probe.style.color = v; return getComputedStyle(probe).color; }
function rr(x, ctx, X, Y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X, Y, w, h, r) : ctx.rect(X, Y, w, h); }
async function cardBlob(art) {
  try { await document.fonts?.ready; } catch {}
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe);
  const c = v => cssColor(v, probe), gm = SUITE.games.find(g => g.id === G.id) || { name: BRAND }, acc = c(`var(--a-${G.id})`);
  const sans = getComputedStyle(document.body).fontFamily, serif = 'Newsreader, Georgia, serif';
  x.fillStyle = c('var(--bg)'); x.fillRect(0, 0, W, H);
  x.fillStyle = c(`var(--t-${G.id})`); rr(0, x, 60, 60, W - 120, H - 120, 56); x.fill();
  x.fillStyle = acc; x.font = `700 34px ${sans}`; x.textBaseline = 'alphabetic'; x.fillText(BRAND.toUpperCase().split('').join('\u200a'), 130, 175);
  x.fillStyle = c('var(--ink)'); x.font = `700 64px ${sans}`; x.fillText(gm.name, 130, 255);
  x.fillStyle = c('var(--soft)'); x.font = `500 36px ${sans}`; x.fillText(art.cap || '', 130, 310);
  // the picture of the game, in a square
  const S = 600, X0 = (W - S) / 2, Y0 = 370;
  if (art.grid) {
    const rows = art.grid.length, cols = Math.max(...art.grid.map(r => r.length)), gap = 14, cs = Math.min((S - gap * (cols - 1)) / cols, (S - gap * (rows - 1)) / rows);
    const gw = cols * cs + gap * (cols - 1), gh = rows * cs + gap * (rows - 1), ox = (W - gw) / 2, oy = Y0 + (S - gh) / 2;
    const g2 = cols > 8 ? Math.max(3, cs * .1) : gap, cs2 = cols > 8 ? (S - g2 * (cols - 1)) / cols : cs;
    const bw = cols * cs2 + g2 * (cols - 1), bx = (W - bw) / 2, by = Y0 + (S - (rows * cs2 + g2 * (rows - 1))) / 2;
    art.grid.forEach((row, r) => row.forEach((v, k) => { x.fillStyle = v ? c(v) : c('var(--line)'); if (!v) x.globalAlpha = .35;
      rr(0, x, bx + k * (cs2 + g2), by + r * (cs2 + g2), cs2, cs2, Math.max(4, cs2 * .16)); x.fill(); x.globalAlpha = 1; }));
  } else if (art.lines) {
    const { w, h, list } = art.lines, cs = S / Math.max(w, h), ox = (W - w * cs) / 2, oy = Y0 + (S - h * cs) / 2, pt = i => [ox + (i % w + .5) * cs, oy + ((i / w | 0) + .5) * cs];
    x.fillStyle = c('var(--line)'); x.globalAlpha = .5; for (let i = 0; i < w * h; i++) { const [px, py] = pt(i); x.beginPath(); x.arc(px, py, cs * .09, 0, 7); x.fill(); } x.globalAlpha = 1;
    for (const l of list) { const col = c(l.color); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = cs * .34; x.lineCap = x.lineJoin = 'round';
      x.beginPath(); l.cells.forEach((i, k) => { const [px, py] = pt(i); k ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
      for (const i of [l.cells[0], l.cells[l.cells.length - 1]]) { const [px, py] = pt(i); x.beginPath(); x.arc(px, py, cs * .3, 0, 7); x.fill(); } }
  }
  // the result, big, and what it means
  x.textAlign = 'center'; x.fillStyle = c('var(--ink)'); x.font = `400 120px ${serif}`; x.fillText(art.big || '', W / 2, 1110);
  x.fillStyle = c('var(--soft)'); x.font = `italic 400 44px ${serif}`; x.fillText(art.sub || '', W / 2, 1172);
  if (art.badge) { x.font = `600 34px ${sans}`; const tw = x.measureText('★ ' + art.badge).width + 60; x.fillStyle = '#ffe2a6'; rr(0, x, (W - tw) / 2, 1205, tw, 62, 31); x.fill(); x.fillStyle = '#5b3d00'; x.fillText('★ ' + art.badge, W / 2, 1247); }
  probe.remove();
  return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}
async function prepCard(text, art) {
  const mine = card = { text, file: null };
  try { const b = await cardBlob({ ...art, badge: art.badge ?? fin?.rare?.[0]?.t }); if (b && card === mine) mine.file = new File([b], `${(SUITE.games.find(g => g.id === G.id)?.name || BRAND).toLowerCase()}-result.png`, { type: 'image/png' }); } catch {}
}
async function shareResult(text) {   // share the picture and the text where the phone can; else copy the text
  const ta = $('stCopy');
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    const f = card?.text === text ? card.file : null, data = f && navigator.canShare?.({ files: [f] }) ? { files: [f], text } : { text };
    try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(text); toast('Copied result to clipboard'); return; } catch {}
  if (ta) { ta.value = text; ta.hidden = false; ta.focus(); ta.select(); }
  toast('Select and copy the text below', 2200);
}

// ---------- v106: sounds (off unless switched on in a puzzle's Settings) ----------
// Made on the fly with Web Audio: no files. iPhone only plays them once a tap has unlocked audio, and its silent switch mutes them.
let AC = null; const sfxLog = [];
const soundOn = () => !!store.sound;
function actx() {
  if (!AC) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { AC = new A(); } catch { return null; } }
  if (AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
addEventListener('pointerdown', () => { if (soundOn()) actx(); }, { capture: true, passive: true });
const SFX = {   // [frequency, start, length, wave, volume]
  tap: [[1320, 0, .04, 'triangle', .035]],
  good: [[660, 0, .12, 'sine', .09], [990, .07, .18, 'sine', .08]],
  bad: [[233, 0, .14, 'triangle', .07], [185, .07, .2, 'triangle', .06]],
  win: [[523, 0, .2, 'sine', .09], [659, .09, .2, 'sine', .09], [784, .18, .24, 'sine', .09], [1047, .3, .45, 'sine', .08]],
  rare: [[784, 0, .2, 'sine', .08], [988, .09, .2, 'sine', .08], [1175, .18, .24, 'sine', .08], [1568, .3, .6, 'sine', .07], [2349, .46, .7, 'sine', .03]],
};
function sfx(name) {
  if (!soundOn() || !SFX[name]) return;
  sfxLog.push(name); if (sfxLog.length > 50) sfxLog.shift();
  const c = actx(); if (!c) return;
  const t = c.currentTime + .01;
  for (const [f, d, len, type, vol] of SFX[name]) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(vol, t + d + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d + len);
    o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + len + .03);
  }
}
function paintSound() {
  const box = $('setSound'); if (!box) return;
  if (!(G.menu || G.lb)) { box.innerHTML = ''; return; }
  box.innerHTML = `<label class="set"><span>Sounds<small>Soft taps and chimes in the puzzles</small></span><input type="checkbox" class="sw" id="sSound"${soundOn() ? ' checked' : ''}></label>`;
}
$('setSound')?.addEventListener('change', e => { const sw = e.target.closest('#sSound'); if (!sw) return; store.sound = sw.checked ? 1 : 0; save(); if (sw.checked) { actx(); sfx('good'); } });

// ---------- finishing flourishes (v104) ----------
// A win's celebration grows with how well it went (level 0 scrape … 3 superb), rare moments (a streak milestone,
// a personal best, first to finish today) get their own banner on the results screen, its numbers count up, and
// a line reacts to how it went. Games call finished() when a puzzle ends and moment(key) when results show.
let fin = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const MILES = [7, 14, 30, 50, 100, 150, 200, 250, 300, 365, 500, 730, 1000];
const finStore = () => 'elevenses.fin.' + G.id;
const gapText = ms => { const t = Math.max(1, Math.round(ms / 1000)); return t < 60 ? `${t} second${t > 1 ? 's' : ''}` : `${t / 60 | 0} min${t % 60 ? ` ${t % 60} s` : ''}`; };
const QUIPS = {
  3: ['Barely broke a sweat.', 'That was showing off.', 'Clean as a whistle.', 'Somebody’s had their coffee.', 'Textbook.', 'Effortless. Or it looked it.'],
  2: ['Smooth work.', 'Nicely done.', 'Tidy.', 'Right on the money.', 'Very neat.', 'Sharp today.'],
  1: ['Got there, and that’s what counts.', 'A solid day’s work.', 'Steady does it.', 'Done and dusted.', 'One more for the collection.'],
  0: ['Phew. That was close.', 'By the skin of your teeth.', 'Last-gasp heroics.', 'Close one. Still counts.', 'Down to the wire.'],
  lost: ['Even the best miss one.', 'Shake it off. New puzzle at midnight.', 'Tomorrow’s won’t know what hit it.', 'That one was mean.', 'A rare off day.'],
  ace: ['First try. Did you peek?', 'One guess. Unreal.'],
  nohint: ['No hints needed.', 'Not a single hint.'],
};
const pickBy = (list, seed) => { let h = 7; for (const c of String(seed)) h = h * 31 + c.charCodeAt(0) | 0; return list[Math.abs(h) % list.length]; };
function finished(o) {   // o: {key, won, level, board, daily, streak, ms, old (best time before), tag}
  const rare = [];
  if (o.daily && o.won) {
    if (MILES.includes(o.streak)) rare.push({ k: 'streak', t: `${o.streak} days in a row`, s: o.streak >= 30 ? 'That’s a habit now.' : 'Your longest run is growing.' });
    if (o.old != null && o.ms != null && o.ms < o.old) rare.push({ k: 'pb', t: 'New personal best', s: `${gapText(o.old - o.ms)} faster than your old best` });
  }
  const level = o.won ? Math.max(0, Math.min(3, o.level | 0)) : null;
  fin = { key: o.key, won: !!o.won, level, rare, tag: o.tag || '', fresh: true, daily: !!o.daily, day: o.day };
  if (o.daily) try { localStorage.setItem(finStore(), JSON.stringify({ ...fin, fresh: false })); } catch {}
  if (o.won) setTimeout(() => { if (o.board) cheer(o.board, rare.length ? 3 : level); sfx(rare.length ? 'rare' : 'win'); }, o.delay || 0);
}
const PAL = ['#4c8c5a', '#d9a520', '#7a4e9c', '#3d6fd1', '#d2603f', '#2e8a86'];   // the five puzzles' colours plus gold
function burst(x, y, n, spread, delay = 0) {
  const lay = document.createElement('div'); lay.className = 'cheer'; lay.setAttribute('aria-hidden', 'true'); document.body.append(lay);
  let last;
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i'), a = Math.random() * Math.PI * 2, d = spread * (.45 + Math.random() * .65), sz = 5 + Math.random() * 6;
    b.style.cssText = `left:${x}px;top:${y}px;width:${sz}px;height:${sz * (Math.random() < .5 ? 1 : .55)}px;background:${PAL[i % PAL.length]}`;
    lay.append(b);
    last = b.animate([
      { transform: 'translate(-50%,-50%) scale(.2) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1) rotate(${(Math.random() - .5) * 540}deg)`, opacity: 1, offset: .55 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.15}px), calc(-50% + ${Math.sin(a) * d * 1.15 + 60}px)) scale(.7) rotate(${(Math.random() - .5) * 720}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 500, delay: delay + Math.random() * 90, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
  }
  if (last) last.onfinish = () => lay.remove(); else lay.remove();
}
const timeLevel = (ms, s) => !s?.played || ms == null ? 2 : s.best != null && ms <= s.best ? 3 : ms <= s.total / s.played ? 2 : ms <= 1.6 * s.total / s.played ? 1 : 0;   // a time against your own record
function cheer(el, level) {   // bigger wins make a bigger moment; a scrape gets only the game's own finish
  if (!el || !level || calm()) return;
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, w = Math.min(r.width, 420);
  burst(x, y, [0, 10, 22, 34][level], w * [0, .45, .6, .75][level]);
  if (level === 3) setTimeout(() => burst(x, y, 20, w * .95), 260);
  if (level >= 2) el.animate([{ transform: 'scale(1)' }, { transform: `scale(${level === 3 ? 1.04 : 1.025})` }, { transform: 'scale(1)' }], { duration: 460, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  if (level === 3) el.animate([{ translate: '0 0' }, { translate: '-3px 0' }, { translate: '3px 0' }, { translate: '-2px 0' }, { translate: '0 0' }], { duration: 300, delay: 120 });
}
function rollNums(box) {   // the results' numbers count up into place
  [...box.querySelectorAll('b')].forEach((b, i) => {
    const t = b.textContent, m = t.match(/^(\d+)(%?)$/), c = t.match(/^(?:(\d+):)?(\d+):(\d\d)$/);
    if (!m && !c) return;
    const goal = m ? +m[1] : (+(c[1] || 0) * 3600 + +c[2] * 60 + +c[3]), fmt = m ? v => v + m[2] : v => fmtTime(v * 1000);
    if (!goal) return;
    const t0 = performance.now() + i * 90, dur = 650 + Math.min(400, goal * 8);
    b.textContent = fmt(0); b.classList.add('rolling');
    const step = now => { const k = Math.min(1, Math.max(0, (now - t0) / dur)), v = Math.round(goal * (1 - Math.pow(1 - k, 3)));
      b.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); else { b.textContent = t; b.classList.remove('rolling'); b.animate([{ scale: 1.18 }, { scale: 1 }], { duration: 260, easing: 'cubic-bezier(.3,1.6,.5,1)' }); } };
    requestAnimationFrame(step);
  });
}
function paintRare(f, fresh) {
  const word = $('stWord'); word.querySelector('.moment')?.remove();
  if (!f.rare.length) return;
  const [top, ...more] = f.rare, el = document.createElement('div');
  el.className = 'moment m-' + top.k; el.setAttribute('role', 'status');
  el.innerHTML = `<b>${esc(top.t)}</b><span>${esc(top.s)}</span>${more.map(r => `<i>and ${esc(r.t.charAt(0).toLowerCase() + r.t.slice(1))}</i>`).join('')}`;
  word.prepend(el);
  if (fresh && !calm()) { el.classList.add('reveal'); setTimeout(() => { if (!el.isConnected) return; const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 26, Math.min(260, r.width * .6)); }, 380); }
}
function moment(key) {   // called by a game's results screen: key names the finished puzzle, or nothing if unfinished
  const word = $('stWord'); if (!word) return;
  word.querySelector('.moment')?.remove(); $('stQuip')?.remove();
  if (!key) return;
  let f = fin && fin.key === key ? fin : null;
  if (!f) try { const j = JSON.parse(localStorage.getItem(finStore()) || 'null'); if (j && j.key === key) f = j; } catch {}
  if (!f) return;
  paintRare(f, f.fresh);
  const q = document.createElement('p'); q.className = 'quip'; q.id = 'stQuip';
  q.textContent = pickBy(QUIPS[f.tag] && f.level >= 2 ? QUIPS[f.tag] : QUIPS[f.won ? f.level : 'lost'], key + G.id);
  word.append(q);
  if (f.fresh) { f.fresh = false; const box = $('stNums'); if (box && !calm()) rollNums(box); }
}
function firstToday(rows) {   // from rankLine: if yours is the only result today, it's the day's first
  const f = fin; if (!f || !f.daily || !f.won || f.day !== G.day() || f.rare.some(r => r.k === 'first')) return;
  if (rows.length !== 1 || rows[0].player_id !== myId()) return;
  f.rare.push({ k: 'first', t: 'First to finish today', s: 'Everyone else is chasing you now.' });
  try { localStorage.setItem(finStore(), JSON.stringify({ ...f, fresh: false })); } catch {}
  if ($('dStats')?.open && !$('stWord').hidden) { paintRare(f, true); sfx('rare'); }
}

// v105: midnight while your results are open: the countdown flips to "New puzzles are here" instead of the page reloading
function dayTurned() {
  const cdEl = $('cd'), p = cdEl?.closest('.cd');
  if (!$('dStats')?.open || !p) return boot();
  p.innerHTML = `<button class="newday" id="bNewDay">New puzzles are here<span>Play</span></button>`;
  if (!calm()) p.firstChild.animate([{ transform: 'perspective(400px) rotateX(-90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  $('bNewDay').onclick = () => { $('dStats').close(); boot(); };
}

// ---------- name + picture ----------
let draft;
function nmPaint() {
  $('nmCur').textContent = draft.name;
  $('nmAv').innerHTML = avatarHTML(draft.name, draft.avatar);
}
function openName(first) {
  draft = { name: store.profile?.name || genNames(1)[0], avatar: store.profile?.avatar || '', first };
  $('nmErr').textContent = ''; $('nmGo').textContent = first ? 'Start playing' : 'Save';
  $('nmHead').style.visibility = first ? 'hidden' : '';
  $('nmReal').value = store.priv?.real || '';
  ownShow(false);
  $('nmHome').hidden = !(first && isStandalone() && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent));   // v104: a fresh Home Screen app on iPhone
  nmPaint(); show($('dName'));
}
$('nmMore').onclick = () => { let n; do n = genNames(1)[0]; while (n === draft.name); draft.name = n; nmPaint(); if (draft.own) ownFill(); };
// v113: Make your own. Two boxes, filled with the current name so one word can be kept.
function ownFill() { const [a, b] = draft.name.split(' '); $('nmW1').value = a || ''; $('nmW2').value = b || ''; ownCheck(); }
function ownShow(on) { draft.own = on; $('nmOwnBox').hidden = !on; $('nmOwn').setAttribute('aria-expanded', on); $('nmOwn').classList.toggle('on', on);
  if (on) { ownFill(); $('nmW1').focus(); } }
let ownT, ownSeq = 0;
function ownCheck() {
  const m = $('nmOwnMsg'), why = nameProblem(draft.name, $('nmReal').value);
  m.className = 'nmhint' + (why ? ' bad' : ''); clearTimeout(ownT); const k = ++ownSeq;
  if (why) { m.textContent = why; return; }
  m.textContent = 'Checking…';
  if (!online()) { m.textContent = 'Looks good.'; return; }
  ownT = setTimeout(async () => { try {
    const t = await api('players?select=id&name=ilike.' + encodeURIComponent(draft.name));
    if (k !== ownSeq) return;
    const taken = t?.some(r => r.id !== store.auth?.uid);
    m.className = 'nmhint ' + (taken ? 'bad' : 'ok'); m.textContent = taken ? 'Someone already has that name.' : draft.name + ' is free.';
  } catch { if (k === ownSeq) m.textContent = 'Looks good.'; } }, 350);
}
$('nmOwn').onclick = () => ownShow(!draft.own);
for (const id of ['nmW1', 'nmW2']) $(id).addEventListener('input', () => {
  const a = tidyWord($('nmW1').value), b = tidyWord($('nmW2').value);
  draft.name = (a + ' ' + b).trim(); $('nmCur').textContent = draft.name || ' ';
  if (!draft.avatar) $('nmAv').innerHTML = avatarHTML(draft.name || '?', '');
  ownCheck(); });
$('nmW1').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('nmW2').focus(); } });
$('nmW2').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('nmW2').blur(); } });
$('nmReal').addEventListener('input', () => { if (draft?.own) ownCheck(); });
$('nmAv').onclick = () => $('nmFile').click();
function toAvatar(src) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => {
    const S = 160, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const k = Math.max(S / im.width, S / im.height), w = im.width * k, h = im.height * k;
    x.drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
    try { ok(c.toDataURL('image/png')); } catch (e) { no(e); } }; im.onerror = no; im.src = src; });
}
async function takeImage(blobOrUrl) {
  try {
    const url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    draft.avatar = await toAvatar(url); nmPaint(); $('nmErr').textContent = '';
  } catch { $('nmErr').textContent = 'That picture couldn’t be used. Try another one.'; }
}
$('nmFile').onchange = e => { const f = e.target.files[0]; if (f) takeImage(f); e.target.value = ''; };
const pasteBox = $('nmPaste'), PASTE_TXT = pasteBox.textContent;
pasteBox.addEventListener('paste', e => {
  const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
  if (f) { e.preventDefault(); takeImage(f); pasteBox.textContent = PASTE_TXT; pasteBox.blur(); }
});
pasteBox.addEventListener('focus', () => { if (pasteBox.textContent === PASTE_TXT) pasteBox.textContent = ''; });
pasteBox.addEventListener('blur', () => { pasteBox.textContent = PASTE_TXT; });
pasteBox.addEventListener('input', () => {  // Memoji stickers from the emoji keyboard arrive as images
  const im = pasteBox.querySelector('img, picture img, source');
  const src = im?.currentSrc || im?.src || im?.srcset?.split(' ')[0];
  if (src) { takeImage(src); pasteBox.blur(); }
  else if (pasteBox.textContent.length > 40) pasteBox.textContent = '';
});
$('nmGo').onclick = async () => {
  const p = { name: draft.name, avatar: draft.avatar };
  const real = $('nmReal').value.trim(), refTxt = store.priv?.ref || store.refName || '';
  if (!real) { $('nmErr').textContent = 'Please add your name.'; $('nmReal').focus(); return; }
  if (draft.own) { const why = nameProblem(p.name, real); if (why) { $('nmErr').textContent = why; return; } }
  const busy = draft.own ? 'Someone already has that name. Try another.' : 'Someone already has that name. Tap Shuffle for another.';
  const priv = { real, ref: refTxt, refId: store.priv?.refId || store.refId || null };
  $('nmGo').disabled = true; $('nmErr').textContent = '';
  try {
    if (online()) {
      const taken = await api('players?select=id&name=ilike.' + encodeURIComponent(p.name.replace(/[%_]/g, '')));
      if (taken?.some(r => r.id !== store.auth?.uid)) { $('nmErr').textContent = busy; return; }
      await saveProfile(p); store.profileSynced = 1; setTimeout(gate, 50);
      store.priv = priv; store.privSynced = 0; await savePriv();
    }
  } catch (e) {
    if (e.status === 409) { $('nmErr').textContent = busy; return; }
    store.profileSynced = 0; // offline: saved locally and synced later
  } finally { $('nmGo').disabled = false; }
  store.profile = p; if (store.priv !== priv) { store.priv = priv; store.privSynced = 0; } save(); paintMe(); $('dName').close();
  if (draft.first) setTimeout(greet, 400);
  syncRecovery();
  sendResult();
};
$('dName').addEventListener('close', () => {
  if (!store.profile) { store.profile = { name: draft.name, avatar: draft.avatar }; store.profileSynced = 0; save(); paintMe(); }
  if (draft?.first) firstHelp(250);
  setTimeout(gate, 120);   // v112
});
function paintMe() {
  const p = store.profile || {};
  $('setName').textContent = p.name || 'No name yet';
  const who = store.priv?.real || p.name;   // your own initials on your own phone
  $('setAv').innerHTML = avatarHTML(who, p.avatar);
  $('meAv').innerHTML = avatarHTML(who, p.avatar);
  $('bMe').setAttribute('aria-label', p.name ? `Menu. Playing as ${p.name}` : 'Menu');
}
$('bEditMe').onclick = () => { $('dMenu').close(); openName(false); };
// each game's "How to play", once, the first time you open that game
function firstHelp(ms) {
  if (!G.id || !G.help) return false;
  const gs = gstate(G.id); if (gs.seenHelp) return false;
  gs.seenHelp = 1; save(); setTimeout(G.help, ms); return true;
}

// ---------- the header's date line greets you on launch ----------
let greeting = false;
function greet() {   // "Playing as …" for three seconds, then the date
  const n = store.profile?.name, s = $('sub');
  if (!n || greeting || !s || !G.paintSub) return;
  greeting = true; s.innerHTML = `Playing as <b>${esc(n)}</b>`;
  setTimeout(() => { s.classList.add('fade'); setTimeout(() => { greeting = false; G.paintSub(); s.classList.remove('fade'); }, 320); }, 3000);
}

// ---------- share the app ----------
const appLink = () => {   // v112: shared links land on games/share/ (never a playable puzzle), with your invite (ref)
  let url = APP_URL; try { if (window.top === window && /^https?:/.test(location.protocol)) url = new URL(ROOT, location.href).href; } catch {}
  url += 'games/share/' + (G.id && SUITE.games.some(g => g.id === G.id) ? '?g=' + G.id : '');
  if (online() && store.auth?.uid && store.profileSynced) url += (url.includes('?') ? '&' : '?') + 'ref=' + store.auth.uid;
  return url;
};
// a leaderboard as text (v94): the top five (medals for the first three), you if you're further down, then the link
function boardText(head, rows, me, line) {   // rows in order, each { id, rank }; line(r) -> "Name  score"
  const mark = k => ['🥇', '🥈', '🥉'][k - 1] || `${k}.`, top = rows.slice(0, 5), mi = rows.findIndex(r => r.id === me);
  const out = [head, ...top.map(r => `${mark(r.rank)} ${line(r)}${r.id === me ? ' (me)' : ''}`)];
  if (mi >= 5) out.push(mi > 5 ? '…' : '', `${mark(rows[mi].rank)} ${line(rows[mi])} (me)`);
  return out.filter(x => x !== '').join('\n') + `\n${rows.length} playing · ${appLink()}`;
}
async function shareOut(text) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } catch { toast('Couldn’t share it from here', 2200); }
}
const shareApp = async () => {
  const url = appLink();
  const data = { title: BRAND, text: G.invite || `Play today’s puzzles with me on ${BRAND}.`, url };
  if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${data.text} ${url}`); toast('Link copied'); } catch { toast(url, 4000); }
};

// ---------- recovery words: five words bring your player back after a reinstall ----------
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function ensureRecovery() {
  if (store.profile && !store.recovery) { store.recovery = { code: Array.from({ length: 5 }, () => WORDS[rnd(WORDS.length)]).join(' '), synced: 0 }; save(); }
}
async function syncRecovery() {
  ensureRecovery(); const r = store.recovery;
  if (!online() || !r || r.synced || !store.profileSynced) return;
  try { await api('rpc/set_recovery', { method: 'POST', body: JSON.stringify({ code: r.code }) }); r.synced = 1; save(); } catch {}
}
function openRec() {
  ensureRecovery(); if (!store.recovery) return;
  store.recSeen = 1; save();
  $('recGrid').innerHTML = store.recovery.code.split(' ').map(w => `<div>${[...w].map(c => `<span>${esc(c)}</span>`).join('')}</div>`).join('');
  $('recGrid').setAttribute('aria-label', 'Your recovery words: ' + store.recovery.code);
  show($('dRec')); syncRecovery();
}
$('recCopy').onclick = async () => {
  const t = `${BRAND} recovery for ${store.profile?.name}: ${store.recovery.code}`;
  try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { toast(store.recovery.code, 5000); }
};
// ---------- your results from the server, for every game at once ----------
// After a restore (or a move by the organiser) the phone's own copy is empty: this fills in the hub's
// streak and today's solved games without opening each game. Runs once per player on each install.
const RESULT = { fivefold: r => r.won ? `Solved in ${r.guesses}` : 'Missed',
  groups: r => r.won ? (r.guesses ? `${r.guesses} mistake${r.guesses > 1 ? 's' : ''}` : 'Perfect') : 'Not solved',
  search: r => r.guesses ? `${r.guesses} hint${r.guesses > 1 ? 's' : ''}` : 'No hints',
  logic: r => r.ms != null ? fmtTime(r.ms) : 'Solved', path: r => r.ms != null ? fmtTime(r.ms) : 'Solved' };
async function pullResults() {
  if (!online() || !store.profileSynced || !store.auth?.uid || store.resPulled === store.auth.uid) return;
  const rs = await api(`results?select=game,day,guesses,won,ms&player_id=eq.${store.auth.uid}`);   // fails: try again next time
  const today = dayIndex();
  for (const r of rs || []) {
    markPlayed(r.day);
    if (r.day === today && RESULT[r.game]) gstate(r.game).restoredToday = { day: today, done: true, won: !!r.won, result: RESULT[r.game](r) };
  }
  for (const id in store.g || {}) keepToday(store.g[id]);
  store.resPulled = store.auth.uid; save(); G.render?.();
}
// a game you finished on your old install stays finished today, even though this phone's board is fresh
function keepToday(gs) {
  const r = gs.restoredToday, t = gs.today;
  if (!r || r.day !== dayIndex()) return;
  if (!t || t.day !== r.day || (!t.done && !t.progress)) gs.today = { ...r, restored: 1 };
}
// your player as the server knows it: name, picture and this game's results (after a restore, or a move by the organiser)
async function syncMe() {
  if (!online() || !store.profile || !store.profileSynced || !store.auth?.uid) return;
  try {
    const [p] = (await api(`players?select=name,avatar&id=eq.${store.auth.uid}`)) || [];
    if (p && (p.name !== store.profile.name || (p.avatar || '') !== (store.profile.avatar || ''))) {
      if (p.name !== store.profile.name && store.recovery) store.recovery.synced = 0;   // moved to this phone: save this phone's words for it
      if (p.name !== store.profile.name) store.resPulled = 0;                            // and fetch its results again
      store.profile = { name: p.name, avatar: p.avatar || '' }; save(); paintMe();
    }
    if (G.id && G.syncResults) G.syncResults((await api(`results?select=day,guesses,won,ms&player_id=eq.${store.auth.uid}&game=eq.${G.id}`)) || []);
    await pullResults();
    if (G.id) { const gs = gstate(G.id), r = gs.restoredToday;
      if (r && r.day === dayIndex() && gs.today?.restored && !gs.restoredSaid) {
        gs.restoredSaid = 1; save(); toast(`You finished today’s on your old install: ${r.result}. It still counts.`, 4200); } }
  } catch {}
}
$('nmBack').onclick = () => { $('rsErr').textContent = ''; show($('dRestore')); };
const WHY = { name: 'No player has that name. Check the spelling.', nocode: 'That player never saved recovery words. Ask the organiser to restore you.',
  code: 'Those words don’t match. Check the spelling and order.', locked: 'Too many tries. Wait 15 minutes, then try again.', same: 'You’re already playing as that name.' };
$('rsGo').onclick = () => restoreWith($('rsName').value.trim(), $('rsCode').value.toLowerCase().replace(/[^a-z]+/g, ' ').trim(), $('rsErr'), $('rsGo'), 'Restore');
// v104: "Elevenses player: Spry Otter / Words: a b c d e" (the install sheet's copy), or the older "… recovery for NAME: words"
function readKeep(t) {
  t = String(t || ''); const words = c => (c || '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  let m = t.match(/player:\s*([^\n]{3,30})\s*\n\s*words:\s*([a-z ,.-]+)/i) || t.match(/recovery for\s+([^:\n]{3,30}):\s*([a-z ,.-]+)/i);
  if (m && words(m[2]).split(' ').length === 5) return { name: m[1].trim(), code: words(m[2]) };
  const w = words(t).split(' ').filter(x => WORDS.includes(x)); return w.length === 5 ? { name: '', code: w.join(' ') } : null;
}
['rsName', 'rsCode'].forEach(id => $(id).addEventListener('paste', e => {   // pasting the whole copied block into either box fills both
  const k = readKeep(e.clipboardData?.getData('text')); if (!k) return; e.preventDefault();
  if (k.name) $('rsName').value = k.name; $('rsCode').value = k.code; }));
$('nmType').onclick = () => { $('rsErr').textContent = ''; show($('dRestore')); };
$('nmPasteGo').onclick = async () => {
  let t = ''; try { t = await navigator.clipboard.readText(); } catch {}
  const k = readKeep(t);
  if (k?.name) return restoreWith(k.name, k.code, $('nmErr'), $('nmPasteGo'), 'Paste my words');
  if (k) $('rsCode').value = k.code;
  $('rsErr').textContent = t ? 'Couldn’t find your name and words in what you copied. Type them here.' : 'Nothing to paste. Type your player name and five words here.';
  show($('dRestore'));
};
async function restoreWith(name, code, E, B, label) {
  if (!name || code.split(' ').length !== 5) { E.textContent = 'Enter your player name and all five words.'; return; }
  if (!online()) { E.textContent = 'Restoring needs the shared leaderboard.'; return; }
  B.disabled = true; B.textContent = 'Restoring…'; E.textContent = '';
  try {
    const r = await api('rpc/restore_player', { method: 'POST', body: JSON.stringify({ p_name: name, p_code: code }) });
    if (!r?.ok) { E.textContent = WHY[r?.why] || 'That didn’t work. Try again.'; if (B.id === 'nmPasteGo') { $('rsName').value = name; $('rsCode').value = code; $('rsErr').textContent = E.textContent; show($('dRestore')); } return; }
    Object.assign(store, { resPulled: 0, profile: { name: r.name, avatar: r.avatar || '' }, profileSynced: 1, priv: { real: r.real_name || '' }, privSynced: 1,
      askedPriv: 1, recSeen: 1, recovery: { code, synced: 1 } });
    if (G.id) gstate(G.id).seenHelp = 1;
    save(); $('dRestore').close(); $('dName').close();
    await syncMe(); paintMe(); G.render?.(); checkAdmin(); checkGroups();
    toast(`Welcome back, ${r.name}`, 2400);
  } catch { E.textContent = 'Couldn’t reach the leaderboard. Check your connection.'; }
  finally { B.disabled = false; B.textContent = label; }
}

// ---------- admin ----------
async function checkAdmin() {
  if (!online() || !store.auth?.uid) return;
  try { const r = await api('admins?select=id'); store.isAdmin = !!r?.length; save(); } catch {}
  $('adRow').hidden = !store.isAdmin;
}
async function lookupReferrer() {  // turn a referral code into the referrer's player name
  if (!online() || !store.refId || store.refName || store.profile) return;
  try { const r = await api('players?select=name&id=eq.' + store.refId); if (r?.[0]) { store.refName = r[0].name; save(); } } catch {}
}
$('bAdmin').onclick = () => { $('dSet').close(); show($('dAdmin')); drawAdmin(); };
async function drawAdmin() {
  const L = $('adList'); L.innerHTML = '<li class="note">Loading…</li>'; $('adNote').textContent = '';
  try {
    const [pl, pv, rs, ad] = await Promise.all([api('players?select=id,name,avatar,created_at&order=created_at.desc'),
      api('private_profiles?select=id,real_name,referred_by,referrer_id'), api('results?select=player_id,won,day&limit=50000'),
      api('admins?select=id').catch(() => [])]);
    const ADM = new Set((ad || []).map(a => a.id)); ADM.add(store.auth?.uid);
    const P = Object.fromEntries(pl.map(p => [p.id, p])), V = Object.fromEntries(pv.map(v => [v.id, v])), N = {}, refs = {};
    for (const r of rs) { const g = N[r.player_id] ||= { n: 0, w: 0, last: 0 }; g.n++; g.w += r.won; g.last = Math.max(g.last, r.day); }
    for (const v of pv) if (v.referrer_id) refs[v.referrer_id] = (refs[v.referrer_id] || 0) + 1;
    const today = dayIndex();
    $('adSum').innerHTML = `<span><b>${pl.length}</b> players</span><span><b>${new Set(rs.filter(r => r.day === today).map(r => r.player_id)).size}</b> played today</span><span><b>${pv.filter(v => v.referrer_id || v.referred_by).length}</b> referred</span>`;
    L.innerHTML = pl.map(p => { const v = V[p.id] || {}, g = N[p.id] || { n: 0, w: 0 };
      const by = v.referrer_id && P[v.referrer_id] ? P[v.referrer_id].name + (v.referred_by && v.referred_by !== P[v.referrer_id].name ? ` (“${v.referred_by}”)` : ' (link)') : (v.referred_by || '–');
      return `<li><span class="av">${avatarHTML(p.name, p.avatar)}</span><span class="nm">${esc(p.name)}</span>
        <span class="adb"><button class="rm ren" data-ren="${esc(p.id)}" data-nm="${esc(p.name)}" data-real="${esc(v.real_name || '')}">Rename</button>${p.id === store.auth?.uid ? '<span class="tag">You · admin</span>' : ADM.has(p.id) ? '<span class="tag">Admin</span>' : `<button class="rm" data-rm="${esc(p.id)}" data-nm="${esc(p.name)}">Remove</button>`}</span>
        <dl><dt>Real name</dt><dd>${esc(v.real_name || '–')}</dd><dt>Referred by</dt><dd>${esc(by)}</dd>
        <dt>Brought in</dt><dd>${refs[p.id] || 0} player${refs[p.id] === 1 ? '' : 's'}</dd>
        <dt>Games</dt><dd>${g.n} played, ${g.w} won</dd><dt>Joined</dt><dd>${esc(new Date(p.created_at).toLocaleDateString())}</dd></dl></li>`; }).join('');
    $('adNote').textContent = 'Rename changes a player’s name everywhere. Remove deletes a player with all their results.';
  } catch { L.innerHTML = ''; $('adNote').textContent = 'Couldn’t load players. Check your connection.'; }
}
// v113: the admin renames a player (their own two words, same checks as Make your own)
async function adRename(li, id, real) {
  const f = li.querySelector('.renf'), inp = f.querySelector('input'), go = f.querySelector('[data-rgo]');
  const n = inp.value.trim().split(/\s+/).map(tidyWord).filter(Boolean).join(' ');
  const why = nameProblem(n, real); if (why) { $('adNote').textContent = why; inp.focus(); return; }
  go.disabled = true;
  try { const r = await api('rpc/admin_rename', { method: 'POST', body: JSON.stringify({ p: id, p_name: n }) });
    if (r?.ok) { toast('Renamed to ' + n); if (id === store.auth?.uid && store.profile) { store.profile.name = n; save(); paintMe(); } drawAdmin(); return; }
    $('adNote').textContent = { taken: 'Someone already has that name.', format: 'Two words, 3 to 12 letters each, letters only.', gone: 'That player has gone.' }[r?.why]
      || 'The database didn’t accept this phone as an admin. Run the latest supabase.sql, then try again.';
  } catch { $('adNote').textContent = 'Couldn’t rename. Check your connection.'; }
  go.disabled = false;
}
$('adList').onclick = async e => {
  const rn = e.target.closest('[data-ren]'), li = e.target.closest('li');
  if (rn) { li.querySelector('.renf')?.remove(); li.querySelector('.adb').insertAdjacentHTML('afterend', `<span class="renf"><input class="inp" maxlength="25" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="New name" value="${esc(rn.dataset.nm)}"><button class="btn sm" data-rgo>Save</button><button class="link" data-rno>Cancel</button></span>`);
    const i = li.querySelector('.renf input'); i.focus(); i.select(); i.onkeydown = ev => { if (ev.key === 'Enter') adRename(li, rn.dataset.ren, rn.dataset.real); }; return; }
  if (e.target.closest('[data-rgo]')) { const r = li.querySelector('[data-ren]'); return adRename(li, r.dataset.ren, r.dataset.real); }
  if (e.target.closest('[data-rno]')) { li.querySelector('.renf')?.remove(); $('adNote').textContent = ''; return; }
  const b = e.target.closest('[data-rm]'); if (!b) return;
  if (b.dataset.rm === store.auth?.uid) return;   // never remove yourself
  if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Tap again to remove'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Remove'; }, 6000); return; }
  b.disabled = true; b.textContent = 'Removing…';
  try {
    const gone = await api('players?id=eq.' + b.dataset.rm, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (gone?.length) { toast(b.dataset.nm + ' removed'); drawAdmin(); }
    else { $('adNote').textContent = `${b.dataset.nm} wasn’t removed: the database didn’t accept this phone as an admin, or that player is an admin. Run the latest supabase.sql, then try again.`; b.disabled = false; b.textContent = 'Remove'; b.classList.remove('sure'); }
  } catch { $('adNote').textContent = 'Couldn’t reach the database. Check your connection and try again.'; b.disabled = false; b.textContent = 'Remove'; b.classList.remove('sure'); }
};

// ---------- leaderboard: one per game, shaped by the game's G.lb ----------
async function rankLine(el) {   // "Fearless Raccoon is 2nd today" on a results screen
  const name = store.profile?.name || 'You';
  if (!online() || !store.profile || !G.lb) return;
  try {
    await sendResult();
    const rows = ((await api(`results?select=player_id,guesses,won,ms&game=eq.${G.id}&day=eq.${G.day()}`)) || []).sort(G.lb.order);
    const i = rows.findIndex(r => r.player_id === myId());
    if (i >= 0 && el.isConnected) el.textContent = `${name} is ${ord(i + 1)} today`;
    firstToday(rows);
  } catch {}
}
let lbTab = 'today', lbShown = null;
$('lbShare').onclick = () => { const b = lbShown; if (!b?.rows.length) return;
  const nm = SUITE.games.find(g => g.id === G.id)?.name || BRAND;
  shareOut(boardText(`${nm} leaderboard · ${b.tab === 'today' ? 'today' : 'all time'}`, b.rows, myId(), r => `${r.name}  ${b.sc(r)}`)); };
document.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => { lbTab = b.dataset.lb; drawBoard(); });
function openBoard() { show($('dBoard')); drawBoard(); }
if (window.Circles && $('lbList')) Circles.wireClaps($('lbList'), () => `${G.id}:${G.day()}`);
async function drawBoard() {
  const L = G.lb; $('lbShare').hidden = true;
  document.querySelectorAll('[data-lb]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lb === lbTab));
  const list = $('lbList'), note = $('lbNote'), day = G.day();
  let rows, msg = '';
  if (online()) {
    list.innerHTML = '<li class="note" style="justify-content:center">Loading…</li>'; note.textContent = '';
    try {
      await sendResult();
      if (lbTab === 'today' && window.Circles) await Circles.boardCheers(`${G.id}:${day}`);
      const [players, res] = await Promise.all([api('players?select=id,name,avatar'),
        api(lbTab === 'today' ? `results?select=player_id,guesses,won,ms&game=eq.${G.id}&day=eq.${day}` : `results?select=player_id,guesses,won,ms&game=eq.${G.id}&limit=20000`)]);
      const P = Object.fromEntries((players || []).map(p => [p.id, p]));
      if (lbTab === 'today') rows = (res || []).filter(r => P[r.player_id]).map(r => ({ ...r, id: r.player_id, name: P[r.player_id].name, avatar: P[r.player_id].avatar }));
      else {
        const A = {};
        for (const r of res || []) { const a = A[r.player_id] ||= { id: r.player_id, played: 0, wins: 0, g: 0, t: 0, tn: 0 };
          a.played++; if (r.won) { a.wins++; a.g += r.guesses; if (r.ms != null) { a.t += r.ms; a.tn++; } } }
        rows = Object.values(A).filter(a => P[a.id]).map(a => ({ ...a, name: P[a.id].name, avatar: P[a.id].avatar, avg: a.wins ? a.g / a.wins : null, avgMs: a.tn ? a.t / a.tn : null }));
      }
    } catch { rows = L.localRows(lbTab, myId()); msg = 'Couldn’t reach the leaderboard. Showing this phone only.'; }
  } else { rows = L.localRows(lbTab, myId()); msg = 'Only this phone is shown until the shared leaderboard is connected.'; }
  // v108: one circle's people only, if one is picked; on today's, a cheer for each circle-mate
  const CI = online() && window.Circles; let circ = '';
  if (CI) { Circles.wireChips($('lbCirc'), drawBoard); const n = rows.length; rows = Circles.filter(rows); if (rows.length < n || store.lbCirc) circ = Circles.mine().find(c => c.id === store.lbCirc)?.name || ''; } else $('lbCirc').hidden = true;
  const clap = r => CI && lbTab === 'today' ? Circles.clap(r) : '';
  const me = myId(), row = (r, i, nm, sub, sc) => `<span class="rk">${i + 1}</span><span class="av">${avatarHTML(r.name, r.avatar)}</span><span class="nm">${esc(nm)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${clap(r)}<span class="sc">${esc(sc)}</span>`;
  const sub = r => lbTab === 'today' ? '' : L.allSub(r);
  const sc = r => lbTab === 'today' ? L.todayScore(r) : L.allScore(r);
  if (lbTab === 'today') {
    rows.sort(L.order);
    if (!rows.length) msg = (circ ? `Nobody in ${circ} has finished today’s yet.` : L.unfinished() ? L.joinMsg : 'No results yet today.') + (msg ? ' ' + msg : '');
    else if (L.unfinished()) msg = L.addMsg + (msg ? ' ' + msg : '');
  } else {
    rows.sort(L.allOrder);
    if (!rows.length) msg = 'No games yet.' + (msg ? ' ' + msg : '');
  }
  list.innerHTML = rows.map((r, i) => `<li class="${r.id === me ? 'me' : ''}">${row(r, i, r.name, sub(r), sc(r))}</li>`).join('');
  lbShown = { tab: lbTab, rows: rows.map((r, i) => ({ ...r, rank: i + 1 })), sc };
  $('lbShare').hidden = !rows.length;
  const mi = rows.findIndex(r => r.id === me);
  $('lbMe').innerHTML = mi >= 0 && rows.length > 6 ? `<div class="pin">${row(rows[mi], mi, 'You', '', sc(rows[mi]))}</div>` : '';
  note.textContent = (lbTab === 'today' ? L.todayNote : L.allNote) + msg;
}

// ---------- theme ----------
function applyTheme() {
  const t = store.settings?.theme || 'auto', r = document.documentElement;
  if (t === 'auto') { if (r.dataset.ff) { delete r.dataset.theme; delete r.dataset.ff; } } else { r.dataset.theme = t; r.dataset.ff = 1; }
  document.querySelectorAll('[data-th]').forEach(b => b.setAttribute('aria-pressed', b.dataset.th === t));
  const dark = t === 'dark' || (t === 'auto' && (r.dataset.theme === 'dark' || (!r.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)));
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = dark ? '#171a21' : '#fafaf8');
}
document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { (store.settings ||= {}).theme = b.dataset.th; save(); applyTheme(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());

// ---------- install on your phone ----------
let deferred;
const SV = d => `<span class="glyph"><svg viewBox="0 0 24 24">${d}</svg></span>`;
const GL = { share: SV('<path d="M12 15V3m0 0L8 7m4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/>'), dots: SV('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  kebab: SV('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'), plus: SV('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  inst: SV('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 8v6m-3-3 3 3 3-3M8 21h8"/>') };
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const canInstall = () => /^https?:/.test(location.protocol) && window.top === window && !isStandalone();
function installSteps() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (deferred) return { lede: `Your browser can install ${BRAND} in one tap.`, go: 'Install', steps: [['Tap <b>Install</b> below', 'Then confirm in the box that appears'], [`Find ${BRAND} on your Home Screen`, 'Open it from there from now on']] };
  if (ios && /CriOS|FxiOS|EdgiOS/.test(ua)) return { steps: [[`Tap ${GL.share} <b>Share</b> in the address bar`, 'It may be under the ' + GL.dots + ' menu'], [`Choose ${GL.plus} <b>Add to Home Screen</b>`, 'Tap <b>View More</b> if you don’t see it'], ['Tap <b>Add</b>', `${BRAND} appears with your other apps`]] };
  if (ios) return { steps: [[`Tap ${GL.share} <b>Share</b>`, `On newer iPhones, tap ${GL.dots} or ☰ in the address bar first`], [`Scroll down and tap ${GL.plus} <b>Add to Home Screen</b>`, 'Tap <b>View More</b> if you don’t see it'], ['Keep <b>Open as Web App</b> on, then tap <b>Add</b>', `${BRAND} appears with your other apps`]] };
  if (/Android/.test(ua)) return { steps: [[`Tap ${GL.kebab} in the top corner of the browser`], [`Choose <b>Add to Home screen</b> or <b>Install app</b>`], ['Tap <b>Install</b>', `${BRAND} appears with your other apps`]] };
  return { lede: 'On a computer, you can install it as a desktop app.', steps: [[`In Chrome or Edge, click ${GL.inst} in the address bar`, 'Or open the browser menu and choose Install'], ['In Safari on a Mac, choose <b>File → Add to Dock</b>'], ['On your phone, open this same page to add it there']] };
}
const keepText = () => `${BRAND} player: ${store.profile?.name}\nWords: ${store.recovery?.code}`;
function paintKeep() {   // v104: the Home Screen app on iPhone has its own storage, so the player has to be carried across
  const K = $('instKeep'), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  K.hidden = !(ios && !deferred && store.profile && !isStandalone()); if (K.hidden) return;
  ensureRecovery(); syncRecovery();
  $('instCard').innerHTML = `<span class="kn">${esc(store.profile.name)}</span><span class="kw">${store.recovery.code.split(' ').map(w => `<i>${esc(w)}</i>`).join('')}</span>`;
  $('instCopy').textContent = 'Copy my name and words'; $('instCopy').classList.remove('done');
}
$('instCopy').onclick = async () => {
  if (store.recovery && !store.recovery.synced) await syncRecovery();
  if (store.recovery && !store.recovery.synced) { $('instKeepNote').textContent = 'Connect to the internet first, so your words are saved for the app to find.'; return; }
  try { await navigator.clipboard.writeText(keepText()); $('instCopy').textContent = 'Copied ✓'; $('instCopy').classList.add('done'); store.keptAt = Date.now(); store.movedToApp = 1; save(); gate(); }
  catch { $('instKeepNote').textContent = 'Couldn’t copy. Take a screenshot of this card instead.'; }
};
function openInstall() {
  paintKeep();
  const c = installSteps();
  $('instLede').textContent = c.lede || 'Add it to your Home Screen and it opens like an app, full screen, one tap away.';
  $('instSteps').innerHTML = c.steps.map(([a, b]) => `<li><div>${a}${b ? `<small>${b}</small>` : ''}</div></li>`).join('');
  $('instGo').textContent = c.go || 'Got it';
  show($('dInst'));
}
$('instGo').onclick = async () => {
  if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch {} deferred = null; }
  $('dInst').close();
};
$('bHow').onclick = () => { $('dSet').close(); openInstall(); };
// after your first game: your recovery words once, then (after a win) how to install
function maybeTip() {
  setTimeout(() => {
    if (!document.querySelector('dialog[open]') && store.profile && !store.recSeen && G.finishedAny?.()) { openRec(); return; }
    if (store.installTipShown || !canInstall() || document.querySelector('dialog[open]') || !G.wonAny?.()) return;
    store.installTipShown = 1; save(); openInstall();
  }, 350);
}
$('dBoard').addEventListener('close', maybeTip);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
addEventListener('appinstalled', () => { store.installTipShown = 1; save(); });
if (isStandalone()) { document.documentElement.classList.add('app'); $('instTxt').textContent = `Installed. ${BRAND} works offline too.`; $('bHow').hidden = true; }

// ---------- menu and settings, with the game's own rows ----------
const ICON = {
  groups: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2c2.4-.3 4.2 1.3 4.6 4.3"/>',
  board: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  mode: '<path d="M3 7h12l-3-3M21 17H9l3 3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 4"/><path d="M12 17.2h.01"/>',
  share: '<path d="M12 15V3m0 0L8 7m4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/>',
  rec: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3M14 9l2 2"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
};
function buildMenu() {
  const items = [...(G.lb ? [{ go: 'board', label: 'Leaderboard' }] : []), ...(G.menu || []),
    { go: 'share', label: `Share ${BRAND}` }, { go: 'rec', label: 'Recovery words' }, { go: 'settings', label: 'Settings' }];
  $('menuList').innerHTML = items.map(i => `<li><button data-go="${i.go}"${i.id ? ` id="${i.id}"` : ''}><svg viewBox="0 0 24 24">${ICON[i.icon || i.go]}</svg>${i.label}</button></li>`).join('');
  $('setGame').innerHTML = G.settingsHTML || '';
  $('setFine').textContent = `${G.credits ? G.credits + ' ' : ''}Type: Inter and Newsreader (SIL Open Font License). Your stats are saved on this device. Daily results, your player name and picture go to the shared leaderboard; your real name and who referred you are visible only to the organiser. Version ${SUITE.version}.`;
  const bk = $('bk'); if (bk && hubOn()) { bk.hidden = false; bk.closest('header')?.classList.add('withbk'); if (!onGroupsPage()) bk.href = ROOT + '#puzzles'; }   // a game's back arrow: the puzzles list
}
// Groups: a menu item only for members of a group (and nobody else sees a sign of it), never on the hub
const onGroupsPage = () => /\/games\/tasks\/?(index\.html)?$/.test(location.pathname);
function paintGroupsItem() {
  const L = $('menuList'), old = $('miGroups');
  if (!store.inGroup || onGroupsPage()) { old?.remove(); return; }
  if (old) return;
  const li = document.createElement('li'); li.id = 'miGroups';
  li.innerHTML = `<button data-go="groups"><svg viewBox="0 0 24 24">${ICON.groups}</svg>Groups</button>`;
  L.insertBefore(li, L.querySelector('[data-go="share"]')?.closest('li') || null);
}
async function checkGroups() {
  if (!online() || !store.auth?.uid) return;
  try { const r = await api(`group_members?select=group_id&player_id=eq.${store.auth.uid}&limit=1`); store.inGroup = !!r?.length; save(); } catch {}
  paintGroupsItem(); G.onGroups?.();
}
$('bMe').onclick = () => show($('dMenu'));
// ---------- the top bar's ••• menu, the same on every page: you, Settings, Manage chores (admins) and Circles ----------
const MI = {
  cog: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  groups: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M7.5 9h9M7.5 13h9M7.5 17h5"/></svg>',
  join: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-4A3.5 3.5 0 0 0 4 17.5V19M9.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 8v6M16 11h6"/></svg>',
  circ: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="8.6" r="1.9"/><circle cx="8.4" cy="14.4" r="1.9"/><circle cx="15.6" cy="14.4" r="1.9"/></svg>',
  guide: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/></svg>' };
const mItem = (attrs, label, sub, icon) => `<button class="mi" role="menuitem" ${attrs}>${icon}<span>${label}<small>${sub}</small></span></button>`;
// v101: a puzzle's own items (Leaderboard, Practice or back to today's, How to play). The v74 ••• menu left them
// out, so they were only reachable through Profile.
function gameItems() {
  if (!G.menu && !G.lb) return '';
  const sv = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`, practice = $('modeTxt')?.textContent || 'Practice';
  const sub = { board: 'Today and all time', mode: practice === 'Practice' ? 'Unlimited puzzles, just for fun' : 'Back to today’s', help: 'The rules, with an example' };
  const its = [...(G.lb ? [{ go: 'board', label: 'Leaderboard' }] : []), ...(G.menu || [])], at = g => its.findIndex(i => i.go === g), rank = { help: 0, board: 1, mode: 2 };
  return its.sort((x, y) => (rank[x.go] ?? 9) - (rank[y.go] ?? 9) || at(x.go) - at(y.go))
    .map(i => mItem(`data-go="${i.go}"`, i.go === 'mode' ? esc(practice) : i.label, sub[i.go] || '', sv(i.icon || i.go))).join('');
}
// ---------- v112: today's puzzles are only for a saved player, and not in a browser this player has left for the app ----------
// A link opens in the browser as a stranger (iPhone can't open the Home Screen app from a link), so a browser could be
// used to pre-solve today's puzzle and then solve it "first time" in the app. In a browser (not the installed app):
// a player who handed over to the app (copied their words, or installed it) gets Practice only; and a player with no
// saved name gets Practice until they pick one. The installed app is never gated.
const hasModes = () => !!G.menu?.some(i => i.go === 'mode');
const inDaily = () => $('modeTxt')?.textContent === 'Practice';   // the menu offers Practice while today's is showing
function gateWhy() {
  if (isStandalone() || !/^https?:/.test(location.protocol) || !hasModes()) return null;
  if ((store.movedToApp || store.keptAt) && !store.notApp) return 'app';
  if (online() && !store.profileSynced) return 'name';
  return null;
}
let gateBusy = false;
function gate() {
  const d = $('dGate'); if (!d) return;
  const why = inDaily() ? gateWhy() : null;
  if (!why) { if (d.open) { gateBusy = true; d.close(); gateBusy = false; } return; }
  if ($('dName')?.open || $('dRestore')?.open) return;   // asked again when they close
  const game = SUITE.games.find(g => g.id === G.id)?.name || 'puzzle';
  $('gtH').textContent = why === 'app' ? 'Today’s puzzles are in your app' : `Pick a name for today’s ${game}`;
  $('gtP').textContent = why === 'app' ? `You moved ${BRAND} to your Home Screen, so today’s puzzles are played and counted there. Open it from your Home Screen. Practice is open here.`
    : `Today’s puzzles count on the leaderboard, so they need a saved player name first.${navigator.onLine ? '' : ' Connect to the internet to save it.'} Practice is open to everyone.`;
  $('gtMain').textContent = why === 'app' ? 'Play practice' : 'Pick a name';
  $('gtMain').dataset.why = why; $('gtPrac').hidden = why === 'app'; $('gtGone').hidden = why !== 'app';
  show(d);
}
if ($('dGate')) {
  const toPractice = () => { gateBusy = true; $('dGate').close(); gateBusy = false; if (inDaily()) G.onMenu?.('mode'); };
  $('gtMain').onclick = () => { if ($('gtMain').dataset.why === 'app') return toPractice(); gateBusy = true; $('dGate').close(); gateBusy = false; openName(false); };
  $('gtPrac').onclick = toPractice;
  $('gtGone').onclick = () => { store.notApp = 1; save(); gate(); toast('Okay: today’s puzzles are open here again', 2000); };
  $('dGate').addEventListener('cancel', e => e.preventDefault());
  $('dGate').addEventListener('close', () => { if (!gateBusy) setTimeout(gate, 0); });   // a stray tap doesn't let them through
}
// v102: each screen's ••• menu holds only its own items. A puzzle: How to play, Leaderboard, Practice, Settings.
// The home screen: you, Settings, the two group items and the Guide. Groups: you, Settings and the group items.
const onHome = () => !/\/games\//.test(location.pathname);
function drawMore() {
  const p = store.profile || {}, set = mItem('data-set="1"', 'Settings', onGroupsPage() ? 'Theme, reminders, install' : 'Theme, install', MI.cog);
  if (G.menu || G.lb) { $('more').innerHTML = gameItems() + set; return; }
  const groups = onHome() || onGroupsPage();
  $('more').innerHTML = `<button class="mi mme" role="menuitem" data-me="1"><span class="av">${$('meAv').innerHTML}</span><span>${esc(p.name || 'You')}<small>Profile</small></span></button>`
    + set
    + (groups && (store.isAdmin || window.Circles?.mine().some(c => window.Circles.isAdmin(c))) ? mItem('id="bManage" data-manage="1"', 'Manage chores', esc(G.manageSub?.() || 'Lists, chores and suggestions'), MI.groups) : '')   // v111: circle admins too
    + (groups || /\/games\/family\//.test(location.pathname) ? mItem('data-circ="1"', 'Circles', 'Family and friends: join, invite, roles', MI.circ) : '')   // v109: and on the Family page; v111: joining is here
    + (onHome() ? `<a class="mi" role="menuitem" href="${ROOT}games/guide/">${MI.guide}<span>Guide<small>Get the most out of Elevenses</small></span></a>` : '');
}
function openMore(on) {
  const M = $('more'), b = $('bMore'); if (!M || !b) return;
  if (on) drawMore();
  M.hidden = !on; b.setAttribute('aria-expanded', on);
  if (on) M.querySelector('button,a')?.focus({ preventScroll: true });
}
if ($('bMore')) {
  $('bMore').onclick = () => openMore($('more').hidden);
  document.addEventListener('pointerdown', e => { if (!$('more').hidden && !e.target.closest('#more,#bMore')) openMore(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('more').hidden) { openMore(false); $('bMore').focus(); } });
  $('more').onclick = e => {
    const b = e.target.closest('button,a'); if (!b) return;
    openMore(false);
    if (b.dataset.me) return show($('dMenu'));
    if (b.dataset.set) return openSettings();
    if (b.dataset.circ) return window.Circles?.open();
    if (b.dataset.manage) { if (G.onManage) G.onManage(); else location.href = ROOT + 'games/tasks/#manage'; }
    if (b.dataset.go) { if (b.dataset.go === 'board') return openBoard(); G.onMenu?.(b.dataset.go); return setTimeout(gate, 60); }
  };
}
function openSettings() { G.settingsOpen?.(); paintNudge(); paintSound(); show($('dSet')); }
// ---------- v104: the daily puzzle nudge, in a puzzle's Settings ----------
// One notification a day if you haven't played: from 11am once someone has set the day's first score, or at 5pm
// (the database decides; see nudge_due in supabase.sql). It shares this phone's push address with Groups' reminders.
const VAPID_PUB = 'BBiXyKapL-kz00b-l6_ZeBzzNjKG6uLKzOcDXtsHg9DHND-vIWX7nRWwhOQBnD4cQeuICM-Sig0J1oUl45lNS4s';
const swReg = () => navigator.serviceWorker?.getRegistration(new URL(ROOT, location.href).href);
const iOSish = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const saveNudge = (sub, want) => { const j = sub.toJSON(); return api('rpc/push_nudge', { method: 'POST', body: JSON.stringify({ e: j.endpoint, k: j.keys.p256dh, a: j.keys.auth, want }) }); };
async function nudgeState() {
  if (iOSish() && !isStandalone()) return 'install';
  if (!('serviceWorker' in navigator) || !window.Notification || !('PushManager' in window)) return 'none';
  if (Notification.permission === 'denied') return 'denied';
  const sub = await (await swReg())?.pushManager.getSubscription().catch(() => null);
  if (sub && store.nudge) saveNudge(sub, true).catch(() => {});   // keep the server's copy current, and with whoever plays here now
  return sub && store.nudge ? 'on' : 'off';
}
async function paintNudge() {
  const box = $('setNudge'); if (!box) return;
  const live = SUITE.nudgeLive || localStorage.getItem('elevenses.nudgeTest') === '1';   // tests turn it on early
  if (!(G.menu || G.lb) || !live) { box.innerHTML = ''; return; }
  const st = await nudgeState(), tip = 'Once a day if you haven’t played yet, from 11am';
  box.innerHTML = st === 'install' ? `<div class="set"><span>Daily puzzle nudge<small>On iPhone, add ${BRAND} to your Home Screen and open it from there to turn this on.</small></span></div>`
    : st === 'denied' ? `<div class="set"><span>Daily puzzle nudge<small>Notifications are switched off for this app in your phone’s settings.</small></span></div>`
    : st === 'none' ? ''
    : `<label class="set"><span>Daily puzzle nudge<small>${tip}</small></span><input type="checkbox" class="sw" id="sNudge"${st === 'on' ? ' checked' : ''}></label>`;
}
$('setNudge')?.addEventListener('change', async e => {
  const sw = e.target.closest('#sNudge'); if (!sw) return;
  const want = sw.checked; sw.disabled = true;
  try {
    if (want) {
      const p = await Notification.requestPermission();
      if (p !== 'granted') { sw.checked = false; sw.disabled = false; if (p === 'denied') paintNudge(); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(VAPID_PUB.replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0)) });
      await saveNudge(sub, true); store.nudge = 1; save(); toast('Daily puzzle nudge on', 1400);
    } else {
      const sub = await (await swReg())?.pushManager.getSubscription(); if (sub) await saveNudge(sub, false);
      store.nudge = 0; save(); toast('Daily puzzle nudge off', 1400);
    }
  } catch { sw.checked = !want; toast('Couldn’t change that. Check your connection and try again.', 2400); }
  sw.disabled = false;
});   // a page can add its own rows first (Groups: reminders)
$('dMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  $('dMenu').close();
  const core = { board: openBoard, settings: openSettings, share: shareApp, rec: openRec, groups: () => { location.href = ROOT + 'games/tasks/'; } };
  (core[b.dataset.go] || (() => { G.onMenu?.(b.dataset.go); setTimeout(gate, 60); }))();
});
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && G.staleDay?.()) boot(); });

// ---------- start ----------
function boot(data) {
  store = migrate(data && (data.g || data.daily) ? data : load());
  G.boot?.();
  $('adRow').hidden = !store.isAdmin;
  applyTheme(); save();
  setTimeout(sendResult, 1500);
  paintMe();
  lookupReferrer(); setTimeout(checkAdmin, 2000); paintGroupsItem(); setTimeout(checkGroups, 2200);
  setTimeout(() => syncMe().then(syncRecovery), 1800);
  setTimeout(() => window.Circles?.boot(), 2600);   // v108: circles, invite links and new cheers
  const later = (f, ms) => (window.splashDone || Promise.resolve()).then(() => setTimeout(f, ms));
  later(greet, 150);
  later(gate, 200);   // v112
  addEventListener('appinstalled', () => { store.movedToApp = 1; save(); });   // Android and computers say when it's installed
  if (!store.profile) later(() => openName(true), 250);
  else if (!store.priv && !store.askedPriv) { store.askedPriv = 1; save(); later(() => openName(false), 250); }
  else if (G.id && !gstate(G.id).seenHelp && G.help) { gstate(G.id).seenHelp = 1; save(); later(G.help, 250); }
  else if (G.resume) later(G.resume, 350);
}
// On an iPhone Home Screen app, iOS 26 can hand the page a window one status bar shorter than the screen
// (WebKit bug 301994), leaving an empty band at the bottom, and anything position:fixed is clipped to it.
// It can also misreport the window's height while the app is starting, so nothing here is measured: on an
// iPhone Home Screen app the page is always laid out at the screen's full height as ordinary content (not
// pinned), which iOS does draw. Where the window really is the whole screen, that changes nothing.
const typing = () => !!document.activeElement?.matches?.('input,textarea,select,[contenteditable]');   // iOS may scroll a field into view above the keyboard: leave it
const iosApp = () => isStandalone() && /iPhone|iPod/.test(navigator.userAgent);
function fitScreen() {
  if (!iosApp()) return;
  const tall = matchMedia('(orientation: portrait)').matches ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height), h = document.documentElement;
  h.classList.add('fit'); h.style.setProperty('--appH', tall + 'px');
  // v98: coming back from another app (a Shortcut that had the keyboard up), iOS can give us a window far shorter
  // than the screen for a moment. The page fills the screen (above), but full-screen pages and sheets are pinned to
  // the window, so they covered only the top and Today showed underneath. While the window is short and nobody is
  // typing, lay them out like the page instead (base.css: html.short).
  const gap = Math.max(0, tall - innerHeight), short = gap > 80 && !typing();
  h.classList.toggle('short', short); h.style.setProperty('--gap', (short ? gap : 0) + 'px');
  if (scrollY && !typing()) scrollTo(0, 0);
}

function start(game) {
  G = game;
  fitScreen(); addEventListener('resize', fitScreen); visualViewport?.addEventListener('resize', fitScreen); addEventListener('pageshow', fitScreen); document.addEventListener('visibilitychange', fitScreen); addEventListener('focusout', () => setTimeout(fitScreen, 300)); addEventListener('scroll', () => { if (scrollY && document.documentElement.classList.contains('fit') && !typing()) scrollTo(0, 0); }); addEventListener('focusout', () => setTimeout(() => { if (scrollY && !typing() && document.documentElement.classList.contains('fit')) scrollTo(0, 0); }, 150)); addEventListener('orientationchange', () => setTimeout(fitScreen, 300));
  buildMenu();
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => store);
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && window.top === window)
    navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT }).catch(() => {});
}

window.Core = { gate, finished, moment, cheer, timeLevel, dayTurned, sfx, sfxLog, prepCard, shareResult, cardBlob, nudgeOff: () => { store.nudge = 0; save(); }, canInstall, openInstall, isStandalone, boardText, shareOut, openSettings, openMenu: () => show($('dMenu')), $, esc, ord, fmtTime, toast, show, buzz, HAP, dayIndex, avatarHTML, online, api, myId, postResult, sendResult, rankLine, openBoard,
  maybeTip, markPlayed, keepToday, suiteStreak, gstate, save, hubOn, start, reboot: () => boot(), store: () => store, isGreeting: () => greeting, BRAND, ROOT };
}
