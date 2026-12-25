// The hub. For a player in a group it opens on a front page with two tiles, Puzzles and Groups;
// Puzzles (#puzzles) is every game's card, today's progress and the suite streak, with a way back.
// Everyone else goes straight to the puzzles, exactly as before.
{
const C = window.Core, $ = C.$, esc = C.esc;
const MARK = {   // each game's mark, drawn in its own colour
  fivefold: a => `<rect x="2" y="2" width="9" height="9" rx="2.2" fill="${a}"/><rect x="13" y="2" width="9" height="9" rx="2.2" fill="var(--near)"/><rect x="2" y="13" width="9" height="9" rx="2.2" fill="var(--near)"/><rect x="13" y="13" width="9" height="9" rx="2.2" fill="${a}"/>`,
  groups: a => [.45, .62, .8, 1].map((o, i) => `<rect x="2" y="${2 + i * 5.3}" width="20" height="4.2" rx="2" fill="${a}" opacity="${o}"/>`).join(''),
  search: a => `<path d="M5 18L12 11L19 6" fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>${[[5, 18], [12, 11], [19, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${a}"/>`).join('')}`,
  logic: a => { const on = ['0,1', '1,0', '1,1', '1,2', '2,1']; let s = ''; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += `<rect x="${2 + c * 7}" y="${2 + r * 7}" width="6" height="6" rx="1.4" fill="${a}" opacity="${on.includes(r + ',' + c) ? 1 : .22}"/>`; return s; },
  path: a => `<path d="M5 5H19V12H5V19H19" fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="5" r="3.4" fill="${a}"/><circle cx="19" cy="19" r="3.4" fill="${a}"/>`,
};
let view;            // 'front' or 'games'
let fromFront = false;   // reached the puzzles from the front page on this visit, so Back can simply go back
const member = () => !!C.store().inGroup;
const pickView = () => { view = location.hash === '#puzzles' || !member() ? 'games' : 'front'; };
const PEOPLE = a => `<circle cx="9" cy="8" r="3.2" fill="${a}"/><path d="M3.2 19.5c.6-3.6 2.9-5.6 5.8-5.6s5.2 2 5.8 5.6z" fill="${a}"/><circle cx="17" cy="9" r="2.6" fill="${a}" opacity=".55"/><path d="M15.2 14.3c2.9-.5 5 1.2 5.6 5.2h-4.3c-.2-2-.6-3.6-1.3-5.2z" fill="${a}" opacity=".55"/>`;
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function draw() {
  if (!view) pickView();
  $('hubDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const front = view === 'front';
  document.body.classList.toggle('vfront', front); document.body.classList.toggle('vgames', !front);
  $('hubT').textContent = front || !member() ? 'Elevenses' : 'Puzzles';
  $('hubBk').hidden = front || !member();
  $('prog').hidden = front; $('hubCd').parentNode.hidden = front; $('standW').hidden = front;
  if (front) return drawFront();
  const today = C.dayIndex(), live = SUITE.games.filter(g => g.live);
  const t = id => { const s = C.store().g?.[id]?.today; return s && s.day === today ? s : null; };
  const solved = live.filter(g => t(g.id)?.done).length, streak = C.suiteStreak();
  $('prog').innerHTML = `<span class="bars" aria-hidden="true">${live.map(g => `<i${t(g.id)?.done ? ` style="background:var(--a-${g.id})"` : ''}></i>`).join('')}</span><span>${solved} of ${live.length} solved${streak ? ` · ${streak}-day streak` : ''}</span>`;
  $('cards').innerHTML = SUITE.games.map(g => {
    const s = t(g.id), a = `var(--a-${g.id})`;
    const mark = `<span class="mk" style="background:var(--t-${g.id})"><svg viewBox="0 0 24 24" aria-hidden="true">${MARK[g.id]?.(a) || ''}</svg></span>`;
    if (!g.live) return `<div class="card soon">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(g.blurb)}</span></span><span class="soon">Soon</span></div>`;
    const right = s?.done ? `<span class="done" style="color:${a}">${s.won === false ? "" : CHECK}${esc(s.result)}</span>`
      : `<span class="pill" style="background:${a}">${s?.progress ? 'Continue' : 'Play'}</span>`;
    return `<a class="card" href="games/${g.id}/">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(s?.progress || g.blurb)}</span></span>${right}</a>`;
  }).join('');
}
function drawFront() {
  const today = C.dayIndex(), live = SUITE.games.filter(g => g.live), S = C.store();
  const solved = live.filter(g => { const t = S.g?.[g.id]?.today; return t && t.day === today && t.done; }).length, streak = C.suiteStreak(), gs = S.groupSum;
  const dots = live.map(g => { const t = S.g?.[g.id]?.today, done = t && t.day === today && t.done; return `<i style="background:var(--a-${g.id});opacity:${done ? 1 : .3}"></i>`; }).join('');
  const gtext = !gs ? 'Tasks, habits and points, alone or together' : `${gs.n === 1 ? '1 group' : gs.n + ' groups'}${gs.total ? ' · ' + (gs.left ? `${gs.left} to do` : 'all done') : ''}${gs.mine ? ` · ${gs.mine} yours` : ''}`;
  $('cards').innerHTML = `<a class="tile2" href="#puzzles" id="tPuzzles"><span class="dots" aria-hidden="true">${dots}</span><span><span class="nm">Puzzles</span><span class="ds">${solved} of ${live.length} solved today${streak ? ` · ${streak}-day streak` : ''}</span></span><span class="go" aria-hidden="true">›</span></a>`
    + `<a class="tile2" href="games/tasks/" id="tGroups"><span class="mk" style="background:var(--t-tasks)"><svg viewBox="0 0 24 24" aria-hidden="true">${PEOPLE('var(--a-tasks)')}</svg></span><span><span class="nm">Today</span><span class="ds">${esc(gtext)}</span></span><span class="go" aria-hidden="true">›</span></a>`;
}
async function groupSummary() {   // the Groups tile: how many groups, and how the chores stand
  const S = C.store(), uid = S.auth?.uid; if (!C.online() || !uid || !S.inGroup) return;
  try {
    const mem = (await C.api(`group_members?select=group_id&player_id=eq.${uid}`)) || [], gs = mem.map(m => m.group_id);
    if (!gs.length) return;
    const uk = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), d = new Date(uk + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); const mon = d.toISOString().slice(0, 10), per = t => t.every === 'week' ? mon : uk;
    const [tasks, done, claims] = await Promise.all([C.api(`tasks?select=id,every,days,active,removed_at,assigned_to&active=eq.true&group_id=in.(${gs.join(',')})`),
      C.api(`task_done?select=task_id,period&period=gte.${mon}`), C.api(`task_claims?select=task_id,period,player_id&period=gte.${mon}`)]);
    const dw = (new Date(uk + 'T12:00:00Z').getUTCDay() + 6) % 7;   // Monday 0: only what's on today counts
    const live = (tasks || []).filter(t => t.active && !t.removed_at && (t.every === 'week' || ((t.days ?? 127) >> dw & 1) || (done || []).some(x => x.task_id === t.id && x.period === per(t)))), left = live.filter(t => !(done || []).some(x => x.task_id === t.id && x.period === per(t)));
    const mine = left.filter(t => ((claims || []).find(c => c.task_id === t.id && c.period === per(t))?.player_id ?? t.assigned_to) === uid).length;
    S.groupSum = { n: gs.length, total: live.length, left: left.length, mine }; C.save();
    if (view === 'front') draw();
  } catch {}
}
// ---------- overall standings: every live game counts the same, and only placings matter ----------
// Each puzzle on each day is ranked with that puzzle's own leaderboard order (ties share a place). Everyone who
// finished at least one puzzle in the period is in the table; a puzzle-day they skipped counts as last place
// (the number of players in the table), the same for every puzzle. The score is the average place over every
// puzzle-day in the period, lowest first. Today: today. Week: Monday to today. Trending: the last 7 days, with
// each player's move against the 7 days before.
const ORDER = {
  fivefold: (a, b) => (b.won - a.won) || (a.won ? a.guesses - b.guesses : 0) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
  groups: (a, b) => (b.won - a.won) || (a.guesses - b.guesses) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
  search: (a, b) => (b.won - a.won) || (a.guesses - b.guesses) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
  logic: (a, b) => (b.won - a.won) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
  path: (a, b) => (b.won - a.won) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
};
const byOrder = id => ORDER[id] || ORDER.logic;
function standings(results, players, days) {   // pure: results rows, players by id, the day indexes in the period
  const games = SUITE.games.filter(g => g.live).map(g => g.id), P = {}, place = {};
  results = results.filter(r => players[r.player_id] && games.includes(r.game) && days.includes(r.day));
  for (const r of results) P[r.player_id] = 1;
  const ids = Object.keys(P), n = ids.length, ev = days.length * games.length;
  for (const d of days) for (const g of games) {
    const o = byOrder(g), rows = results.filter(r => r.game === g && r.day === d).sort(o), k = d + g, pl = place[k] = {};
    rows.forEach((r, i) => { pl[r.player_id] = i && o(rows[i - 1], r) === 0 ? pl[rows[i - 1].player_id] : i + 1; });
  }
  const rows = ids.map(id => {
    const all = days.flatMap(d => games.map(g => place[d + g][id] ?? null)), played = all.filter(x => x != null);
    const per = games.map(g => place[days[days.length - 1] + g][id] ?? null);   // the latest day's places, for Today's chips
    return { id, name: players[id].name, avatar: players[id].avatar, per, played: played.length, of: ev, best: Math.min(...played),
      avg: all.reduce((s, x) => s + (x ?? n), 0) / ev };
  });
  const cmp = (a, b) => (Math.round(a.avg * 100) - Math.round(b.avg * 100)) || (b.played - a.played) || (a.best - b.best);
  rows.sort((a, b) => cmp(a, b) || String(a.name).localeCompare(String(b.name)));
  rows.forEach((r, i) => { r.rank = i && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1; });
  return { rows, n, games };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
async function allResults(from) {   // the server hands back at most 1000 rows a time
  let out = [];
  for (let off = 0; off < 50000; off += 1000) {
    const page = (await C.api(`results?select=game,day,player_id,guesses,won,ms&day=gte.${from}&order=day,game,player_id&limit=1000&offset=${off}`)) || [];
    out = out.concat(page); if (page.length < 1000) break;
  }
  return out;
}
let stTab = 'today', stData = null, stShown = null;
$('stShare').onclick = () => { const b = stShown; if (!b?.rows.length) return;
  C.shareOut(C.boardText(`${SUITE.brand} leaderboard · ${b.tab === 'today' ? 'today' : b.tab === 'week' ? 'this week' : 'the last 7 days'} (average place)`, b.rows, C.myId(), r => `${r.name}  ${r.avg.toFixed(1)}`)); };
document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { stTab = b.dataset.st; drawStandings(); });
async function openStandings() {
  C.show($('dStand')); stData = null; $('stShare').hidden = true;
  const list = $('stList'), note = $('stNote');
  if (!C.online()) { list.innerHTML = ''; note.textContent = 'Standings need the shared leaderboard. Connect to see them.'; return drawTabs(); }
  list.innerHTML = '<li class="note" style="justify-content:center">Loading…</li>'; note.textContent = ''; drawTabs();
  try {
    const today = C.dayIndex(), [pl, res] = await Promise.all([C.api('players?select=id,name,avatar'), allResults(today - 13)]);
    stData = { today, players: Object.fromEntries((pl || []).map(p => [p.id, p])), res };
    drawStandings();
  } catch { list.innerHTML = ''; note.textContent = 'Couldn’t reach the standings. Try again in a moment.'; }
}
function drawTabs() { document.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === stTab)); }
function drawStandings() {
  drawTabs(); if (!stData) return;
  const { today, players, res } = stData, live = SUITE.games.filter(g => g.live).length, wd = (new Date().getDay() + 6) % 7;
  const days = stTab === 'today' ? [today] : stTab === 'week' ? range(today - wd, today) : range(today - 6, today);
  const { rows, n, games } = standings(res, players, days), me = C.myId();
  let prev = null;
  if (stTab === 'trend') { prev = {}; for (const r of standings(res, players, range(today - 13, today - 7)).rows) prev[r.id] = r.rank; }
  $('stSub').textContent = stTab === 'today' ? `Today · ${live} puzzles, each counts the same`
    : stTab === 'week' ? `This week · ${days.length} ${days.length === 1 ? 'day' : 'days'} so far, ${days.length * live} puzzles`
    : 'The last 7 days, and the move against the 7 before';
  const name = id => SUITE.games.find(g => g.id === id)?.name || id;
  const chips = r => `<span class="gp">${r.per.map((p, i) => p == null ? `<i class="sk" title="${esc(name(games[i]))}: skipped">–</i>`
    : `<i style="background:var(--t-${games[i]});color:var(--a-${games[i]})" title="${esc(name(games[i]))}: ${C.ord(p)}">${p}</i>`).join('')}</span>`;
  const move = r => { const p = prev?.[r.id]; if (p == null) return '<span class="mv nw">new</span>'; const d = p - r.rank;
    return d > 0 ? `<span class="mv up" aria-label="up ${d}">▲${d}</span>` : d < 0 ? `<span class="mv dn" aria-label="down ${-d}">▼${-d}</span>` : '<span class="mv eq" aria-label="no change">–</span>'; };
  const sub = r => stTab === 'today' ? chips(r) : `<small>${r.played} of ${r.of} played${stTab === 'trend' ? ' · ' + move(r) : ''}</small>`;
  $('stList').innerHTML = rows.map(r => `<li class="${r.id === me ? 'me' : ''}"><span class="rk">${r.rank}</span><span class="av">${C.avatarHTML(r.name, r.avatar)}</span>`
    + `<span class="nm">${esc(r.name)}${sub(r)}</span><span class="sc"><b>${r.avg.toFixed(1)}</b><small>avg place</small></span></li>`).join('');
  stShown = { tab: stTab, rows }; $('stShare').hidden = !rows.length;
  $('stNote').textContent = rows.length
    ? `Average place over every puzzle in the period, all counting the same. A skipped puzzle counts as last (${C.ord(n)} of ${n}). Ties go to more puzzles played, then best single place.`
    : stTab === 'today' ? 'No results yet today. Finish a puzzle to start the table.' : 'No results in this period yet.';
}
$('bStand').onclick = openStandings;
$('hubBk').onclick = e => { e.preventDefault(); if (fromFront) history.back(); else { history.replaceState(null, '', location.pathname); pickView(); draw(); } };
// v94: moving between the front page and Puzzles is one change, drawn as a view transition where the browser has them
const swap = () => { pickView(); draw(); };
addEventListener('hashchange', () => { fromFront = location.hash === '#puzzles'; document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(swap) : swap(); });
const cd = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), t = Math.max(0, m - n) / 1000 | 0;
  $('hubCd').textContent = [t / 3600, t / 60 % 60, t % 60].map(x => String(x | 0).padStart(2, '0')).join(':'); };
let day;
setInterval(() => { cd(); if (C.dayIndex() !== day) { day = C.dayIndex(); draw(); } }, 1000);
// v104: in a phone's browser (not the Home Screen app), a friendly card about adding it to the Home Screen. Not on
// the first day; "Not now" hides it for a week; after three it stops for good; never once installed.
function homeTip() {
  const el = $('htip'), st = C.store(), today = C.dayIndex(); if (!el) return;
  if (st.firstDay == null) { st.firstDay = today; C.save(); }
  const show = C.canInstall() && /iPhone|iPod|Android/.test(navigator.userAgent) && st.profile && today > st.firstDay && (st.tipNo || 0) < 3 && (st.tipNext || 0) <= today;
  if (!show) { el.hidden = true; return; }
  el.innerHTML = `<img src="icon-192.png" alt=""><b>Make it an app</b><p>Add ${C.BRAND} to your Home Screen: it opens full screen, works offline, and can nudge you each day.</p>
    <div class="hta"><button class="btn go" id="htGo">Show me</button><button class="btn alt" id="htNo">Not now</button></div>`;
  el.hidden = false;
  $('htGo').onclick = () => { st.tipNext = today + 3; C.save(); C.openInstall(); };
  $('htNo').onclick = () => { st.tipNo = (st.tipNo || 0) + 1; st.tipNext = today + 7; C.save();
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px) scale(.98)' }], { duration: 220, easing: 'ease-in' }).onfinish = () => { el.hidden = true; }; };
}
addEventListener('pageshow', e => { if (e.persisted) C.reboot(); });   // back from a game: read its results afresh
C.start({ boot() { day = C.dayIndex(); pickView(); draw(); cd(); setTimeout(groupSummary, 2600); setTimeout(homeTip, 900); }, render: draw,
  onGroups() { const was = view; pickView(); if (view !== was) draw(); groupSummary(); } });   // joined or left a group since last time
}
