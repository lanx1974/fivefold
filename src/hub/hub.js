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
const pickView = () => { view = location.hash === '#puzzles' ? 'games' : 'front'; };   // v110: the front page (Puzzles, Today, Circles) is for everyone
const PEOPLE = a => `<circle cx="9" cy="8" r="3.2" fill="${a}"/><path d="M3.2 19.5c.6-3.6 2.9-5.6 5.8-5.6s5.2 2 5.8 5.6z" fill="${a}"/><circle cx="17" cy="9" r="2.6" fill="${a}" opacity=".55"/><path d="M15.2 14.3c2.9-.5 5 1.2 5.6 5.2h-4.3c-.2-2-.6-3.6-1.3-5.2z" fill="${a}" opacity=".55"/>`;
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function draw() {
  if (!view) pickView();
  $('hubDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const front = view === 'front';
  document.body.classList.toggle('vfront', front); document.body.classList.toggle('vgames', !front);
  $('hubT').textContent = front ? 'Elevenses' : 'Puzzles';
  $('hubBk').hidden = front;
  $('prog').hidden = front; $('hubCd').parentNode.hidden = front; $('standW').hidden = front;
  if (front) return drawFront();
  const today = C.dayIndex(), live = SUITE.games.filter(g => g.live);
  const t = id => { const s = C.store().g?.[id]?.today; return s && s.day === today ? s : null; };
  const solved = live.filter(g => t(g.id)?.done).length, streak = C.suiteStreak(), sweep = solved === live.length && live.length > 0;
  if (sweep) markSweep(today);
  $('prog').innerHTML = `<span class="bars" aria-hidden="true">${live.map(g => `<i${t(g.id)?.done ? ` style="background:var(--a-${g.id})"` : ''}></i>`).join('')}</span><span>${solved} of ${live.length} solved${streak ? ` · ${streak}-day streak` : ''}</span>`;
  $('prog').classList.toggle('swept', sweep);
  drawSweep(sweep, today); drawRecap(); drawCRecap(); drawFam();
  $('cards').innerHTML = SUITE.games.map(g => {
    const s = t(g.id), a = `var(--a-${g.id})`;
    const mark = `<span class="mk" style="background:var(--t-${g.id})"><svg viewBox="0 0 24 24" aria-hidden="true">${MARK[g.id]?.(a) || ''}</svg></span>`;
    if (!g.live) return `<div class="card soon">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(g.blurb)}</span></span><span class="soon">Soon</span></div>`;
    const right = s?.done ? `<span class="done" style="color:${a}">${s.won === false ? "" : CHECK}${esc(s.result)}</span>`
      : `<span class="pill" style="background:${a}">${s?.progress ? 'Continue' : 'Play'}</span>`;
    return `<a class="card" href="games/${g.id}/">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(liveLine(g.id, s) || s?.progress || g.blurb)}</span></span>${right}</a>`;
  }).join('');
}
// ---------- v105: live info on the cards, the clean sweep, the weekly recap ----------
let todayRes = null;   // today's results on the shared board: [{game, player_id, guesses, won, ms}]
async function pullToday() {
  if (!C.online() || !C.store().profile) return;
  try { todayRes = (await C.api(`results?select=game,player_id,guesses,won,ms&day=eq.${C.dayIndex()}`)) || []; if (view === 'games') draw(); } catch {}
}
function liveLine(id, s) {   // "2nd of 4 today" once you've played; "3 played today" before
  if (!todayRes) return '';
  const rows = todayRes.filter(r => r.game === id), me = C.myId(), o = byOrder(id);
  if (s?.done) {
    if (rows.length < 2 || !rows.some(r => r.player_id === me)) return '';
    rows.sort(o); const i = rows.findIndex(r => r.player_id === me);
    let p = i; while (p > 0 && o(rows[p - 1], rows[i]) === 0) p--;
    return `${C.ord(p + 1)} of ${rows.length} today`;
  }
  const n = rows.filter(r => r.player_id !== me).length;
  return n ? `${s?.progress ? s.progress + ' · ' : ''}${n} played today` : '';
}
function markSweep(day) { const S = C.store(), d = S.sweeps ||= []; if (!d.includes(day)) { d.push(day); if (d.length > 400) d.splice(0, d.length - 400); C.save(); } }
function sweepStreak() { const d = new Set(C.store().sweeps || []); let t = C.dayIndex(), n = 0; if (!d.has(t)) t--; while (d.has(t)) { n++; t--; } return n; }
function drawSweep(on, today) {
  const el = $('sweep'); if (!el) return;
  if (!on) { el.hidden = true; return; }
  const n = sweepStreak(), S = C.store(), first = S.sweepSeen !== today;
  el.innerHTML = `<span class="sw-dots" aria-hidden="true">${SUITE.games.filter(g => g.live).map(g => `<i style="background:var(--a-${g.id})"></i>`).join('')}</span><b>Clean sweep</b><p>All five solved today.${n > 1 ? ` That’s ${n} days running.` : ''} New puzzles at midnight.</p>`;
  el.hidden = false;
  if (first) { S.sweepSeen = today; C.save();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
      setTimeout(() => { if (el.isConnected) { C.cheer(el, 3); C.sfx('rare'); } }, 450); } }
}
// The weekly recap: on Sunday (this week so far) and Monday (last week), a card of your week, until you close it.
const weekOf = today => { const wd = (new Date().getDay() + 6) % 7; return wd === 6 ? [today - 6, today] : wd === 0 ? [today - 7, today - 1] : null; };
let recap = null;
async function pullRecap() {
  const today = C.dayIndex(), w = weekOf(today), S = C.store();
  if (!w || S.recapShut === w[0] || !C.online() || !S.profile) return;
  try {
    const [pl, res] = await Promise.all([C.api('players?select=id,name,avatar'), C.api(`results?select=game,day,player_id,guesses,won,ms&day=gte.${w[0]}&day=lte.${w[1]}&limit=5000`)]);
    const me = C.myId(), mine = (res || []).filter(r => r.player_id === me), live = SUITE.games.filter(g => g.live).map(g => g.id);
    if (!mine.length) return;
    const days = range(w[0], w[1]), solved = mine.filter(r => r.won).length;
    const sweeps = days.filter(d => live.every(g => mine.some(r => r.day === d && r.game === g && r.won))).length;
    const st = standings(res || [], Object.fromEntries((pl || []).map(p => [p.id, p])), days), rk = st.rows.find(r => r.id === me);
    const fast = id => { const t = mine.filter(r => r.game === id && r.won && r.ms != null).map(r => r.ms); return t.length ? Math.min(...t) : null; };
    recap = { w, solved, of: days.length * live.length, played: new Set(mine.map(r => r.day)).size, sweeps, rank: rk?.rank, of2: st.rows.length,
      perfect: mine.filter(r => r.game === 'groups' && r.won && !r.guesses).length, logic: fast('logic'), path: fast('path'),
      ace: mine.filter(r => r.game === 'fivefold' && r.won).reduce((m, r) => Math.min(m, r.guesses), 9), done: weekOf(today)[1] < today };
    if (view === 'games') draw();
  } catch {}
}
function recapText(r) {
  return [`${SUITE.brand} · my week`, `${r.solved} of ${r.of} puzzles solved · ${r.played} of 7 days`, r.sweeps ? `${r.sweeps} clean sweep${r.sweeps > 1 ? 's' : ''}` : '',
    r.rank && r.of2 > 1 ? `${C.ord(r.rank)} of ${r.of2} on the weekly standings` : '', r.ace < 9 ? `Best Fivefold: ${r.ace}/6` : '',
    r.logic != null ? `Fastest Logic: ${C.fmtTime(r.logic)}` : '', r.path != null ? `Fastest Path: ${C.fmtTime(r.path)}` : ''].filter(Boolean).join('\n');
}
function drawRecap() {
  const el = $('recap'); if (!el) return;
  const r = recap, today = C.dayIndex(), w = weekOf(today);
  if (!r || !w || r.w[0] !== w[0] || C.store().recapShut === w[0]) { el.hidden = true; return; }
  const tile = (v, l, raw) => `<div><b${raw == null ? '' : ` data-roll="${raw}"`}>${esc(v)}</b><span>${esc(l)}</span></div>`;
  const tiles = [tile(r.solved, `of ${r.of} solved`, r.solved), tile(r.played, r.played === 1 ? 'day played' : 'days played', r.played)];
  if (r.sweeps) tiles.push(tile(r.sweeps, r.sweeps === 1 ? 'clean sweep' : 'clean sweeps', r.sweeps));
  if (r.rank && r.of2 > 1) tiles.push(tile(C.ord(r.rank), `of ${r.of2} this week`));
  else if (r.perfect) tiles.push(tile(r.perfect, 'perfect Fours', r.perfect));
  const best = [r.ace < 9 ? `Fivefold in ${r.ace}` : '', r.logic != null ? `Logic ${C.fmtTime(r.logic)}` : '', r.path != null ? `Path ${C.fmtTime(r.path)}` : ''].filter(Boolean).join(' · ');
  const fresh = el.hidden || el.dataset.w !== String(w[0]);
  el.dataset.w = w[0];
  el.innerHTML = `<div class="rc-h"><b>${r.done ? 'Last week' : 'Your week'}</b><button class="rc-x" id="rcX" aria-label="Close the weekly recap">×</button></div>
    <div class="rc-n">${tiles.join('')}</div>${best ? `<p class="rc-b">Best: ${esc(best)}</p>` : ''}<button class="btn alt" id="rcShare">Share my week</button>`;
  el.hidden = false;
  $('rcX').onclick = () => { C.store().recapShut = w[0]; C.save(); el.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.98)' }], { duration: 200 }).onfinish = () => { el.hidden = true; }; };
  $('rcShare').onclick = () => C.shareOut(recapText(r));
  if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    el.querySelectorAll('b[data-roll]').forEach((b, i) => { const goal = +b.dataset.roll; if (!goal) return; const t0 = performance.now() + 250 + i * 110;
      const step = now => { const k = Math.min(1, Math.max(0, (now - t0) / 700)); b.textContent = Math.round(goal * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      b.textContent = 0; requestAnimationFrame(step); });
  }
}
function drawFront() {
  const today = C.dayIndex(), live = SUITE.games.filter(g => g.live), S = C.store();
  const solved = live.filter(g => { const t = S.g?.[g.id]?.today; return t && t.day === today && t.done; }).length, streak = C.suiteStreak(), gs = S.groupSum;
  const dots = live.map(g => { const t = S.g?.[g.id]?.today, done = t && t.day === today && t.done; return `<i style="background:var(--a-${g.id});opacity:${done ? 1 : .3}"></i>`; }).join('');
  const gtext = !gs ? 'Tasks, habits and points, alone or together' : `${gs.n === 1 ? '1 group' : gs.n + ' groups'}${gs.total ? ' · ' + (gs.left ? `${gs.left} to do` : 'all done') : ''}${gs.mine ? ` · ${gs.mine} yours` : ''}`;
  $('cards').innerHTML = `<a class="tile2" href="#puzzles" id="tPuzzles"><span class="dots" aria-hidden="true">${dots}</span><span><span class="nm">Puzzles</span><span class="ds">${solved} of ${live.length} solved today${streak ? ` · ${streak}-day streak` : ''}</span></span><span class="go" aria-hidden="true">›</span></a>`
    + `<a class="tile2" href="games/tasks/" id="tGroups"><span class="mk" style="background:var(--t-tasks)"><svg viewBox="0 0 24 24" aria-hidden="true">${PEOPLE('var(--a-tasks)')}</svg></span><span><span class="nm">Today</span><span class="ds">${esc(gtext)}</span></span><span class="go" aria-hidden="true">›</span></a>`
    + circTile();
}
// v110: the third section: circles, for the question of the day, the quiz and polls
const RINGS = a => `<circle cx="9" cy="12" r="5.2" fill="none" stroke="${a}" stroke-width="2"/><circle cx="15" cy="12" r="5.2" fill="none" stroke="${a}" stroke-width="2" opacity=".55"/>`;
function circTile() {
  const cs = window.Circles?.mine?.() || [], f1 = fam?.find(f => !f.said) || fam?.[0];
  const ds = !cs.length ? 'Family and friends: a question a day, a quiz and polls'
    : f1 ? `${esc(f1.c.name)} · ${f1.said ? 'answered' : 'today’s question'}: <i class="tq">${esc(famQ(f1.c.id))}</i>`
    : `${cs.length === 1 ? esc(cs[0].name) : cs.length + ' circles'} · question, quiz and polls`;
  return `<a class="tile2" href="games/family/" id="tCircles"><span class="mk" style="background:var(--t-fivefold)"><svg viewBox="0 0 24 24" aria-hidden="true">${RINGS('var(--a-fivefold)')}</svg></span><span><span class="nm">Circles</span><span class="ds">${ds}</span></span><span class="go" aria-hidden="true">›</span></a>`;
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
// ---------- v108: each circle's week, on Sunday and Monday ----------
let crecap = null;   // [{ c, lines: [[label, text]], share }]
const dateOf = i => new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10);
async function pullCRecap() {
  const today = C.dayIndex(), w = weekOf(today), S = C.store(), CI = window.Circles;
  if (!w || !C.online() || !S.profile || !CI) return;
  const cs = (await CI.load()).filter(c => c.members.length > 1 && (S.crShut || {})[c.id] !== w[0]);
  if (!cs.length) { crecap = null; return drawCRecap(); }
  try {
    const ids = [...new Set(cs.flatMap(c => c.members))], mon = dateOf(w[0]), sun = dateOf(w[1]);
    const [res, done, pl] = await Promise.all([
      C.api(`results?select=game,day,player_id,guesses,won,ms&day=gte.${w[1] - 60}&player_id=in.(${ids.join(',')})&limit=10000`),
      C.api(`task_done?select=player_id,period&period=gte.${mon}&period=lte.${sun}&limit=5000`).catch(() => []),
      C.api(`players?select=id,name,avatar&id=in.(${ids.join(',')})`)]);
    const P = Object.fromEntries((pl || []).map(p => [p.id, p])), name = id => P[id]?.name || 'Someone', live = SUITE.games.filter(g => g.live).map(g => g.id);
    const since = new Date(mon + 'T00:00:00Z').toISOString();
    crecap = [];
    for (const c of cs) {
      const mem = c.members.filter(i => P[i]), R = (res || []).filter(r => mem.includes(r.player_id)), wk = R.filter(r => r.day >= w[0] && r.day <= w[1]);
      if (!wk.length) continue;
      const cheers = await C.api('rpc/circle_cheers', { method: 'POST', body: JSON.stringify({ c: c.id, since }) }).catch(() => []);
      const eng = await C.api('rpc/circle_engagement', { method: 'POST', body: JSON.stringify({ c: c.id }) }).catch(() => []);   // v109
      const top = (score, min = 1) => { let best = null; for (const i of mem) { const v = score(i); if (v >= min && (!best || v > best.v)) best = { i, v }; } return best; };
      const solved = top(i => wk.filter(r => r.player_id === i && r.won).length);
      const streak = top(i => { const d = new Set(R.filter(r => r.player_id === i).map(r => r.day)); let t = w[1], n = 0; if (!d.has(t) && w[1] === today) t--; while (d.has(t)) { n++; t--; } return n; }, 2);
      const st = standings(wk, Object.fromEntries(mem.map(i => [i, P[i]])), range(w[0], w[1])).rows[0];
      const fast = g => { const r = wk.filter(x => x.game === g && x.won && x.ms != null).sort((a, b) => a.ms - b.ms)[0]; return r && { i: r.player_id, t: C.fmtTime(r.ms) }; };
      const lg = fast('logic'), ph = fast('path');
      const chores = top(i => (done || []).filter(d => d.player_id === i).length);
      const cheered = top(i => +((cheers || []).find(x => x.player_id === i)?.n || 0));
      const lines = [
        st && ['Top of the week', `${name(st.id)} · average place ${st.avg.toFixed(1)}`],
        solved && ['Most puzzles solved', `${name(solved.i)} · ${solved.v} of ${7 * live.length}`],
        streak && ['Longest streak', `${name(streak.i)} · ${streak.v} days`],
        (lg || ph) && ['Puzzles of the week', [lg && `Logic: ${name(lg.i)} ${lg.t}`, ph && `Path: ${name(ph.i)} ${ph.t}`].filter(Boolean).join(' · ')],
        chores && ['Most jobs done', `${name(chores.i)} · ${chores.v}`],
        cheered && ['Most cheered', `${name(cheered.i)} · ${cheered.v} cheer${cheered.v === 1 ? '' : 's'}`],
        (e => e && ['Most engaged 🏅', `${name(e.i)} · ${e.v} points for joining in`])(top(i => +((eng || []).find(x => x.player_id === i)?.week || 0)))].filter(Boolean);
      crecap.push({ c, w, lines, done: w[1] < today, played: new Set(wk.map(r => r.player_id)).size, of: mem.length });
    }
    drawCRecap();
  } catch {}
}
// ---------- v109: each circle's question of the day, on the puzzles page ----------
let fam = null;   // [{ c, said, n }]
async function pullFam() {
  const S = C.store(), CI = window.Circles;
  if (!C.online() || !S.profile || !CI || typeof QOTD === 'undefined') return;
  const cs = await CI.load(); if (!cs.length) { fam = null; return drawFam(); }
  const d = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  try {
    const rows = await C.api(`qotd_answers?select=circle_id,player_id&day=eq.${d}&circle_id=in.(${cs.map(c => c.id).join(',')})`) || [];
    fam = cs.map(c => ({ c, said: rows.some(r => r.circle_id === c.id && r.player_id === C.myId()), n: rows.filter(r => r.circle_id === c.id).length }));
  } catch { fam = cs.map(c => ({ c, said: false, n: 0 })); }
  drawFam();
}
const famQ = cid => { const N = QOTD.length, d = Math.round((Date.parse(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / 864e5);
  return QOTD[(parseInt(String(cid).replace(/-/g, '').slice(0, 8), 16) % N + d * 389) % N].split('|')[1]; };   // the same order as family/game.js
// v110: circles stay out of the puzzles page (v109 put the question card there, and it ran into the clean sweep card);
// the question of the day shows on the Circles tile of the front page, and on the Family page
function drawFam() {
  if (view !== 'front') return;
  const t = $('tCircles'); if (t) t.outerHTML = circTile();
}
function drawCRecap() {
  const el = $('crecap'); if (!el) return;
  const w = weekOf(C.dayIndex()), S = C.store();
  const cards = (crecap || []).filter(r => w && r.w[0] === w[0] && (S.crShut || {})[r.c.id] !== w[0]);
  if (view !== 'games' || !cards.length) { el.innerHTML = ''; return; }
  el.innerHTML = cards.map(r => `<div class="recap crc" data-c="${esc(r.c.id)}"><div class="rc-h"><b>${esc(r.c.name)}</b><button class="rc-x" data-crx="${esc(r.c.id)}" aria-label="Close ${esc(r.c.name)}’s recap">×</button></div>
    <p class="rc-b">${r.done ? 'Last week' : 'This week'} · ${r.played} of ${r.of} played</p>
    <dl class="crl">${r.lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <button class="btn alt" data-crs="${esc(r.c.id)}">Share with ${esc(r.c.name)}</button></div>`).join('');
  el.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const r = cards.find(x => x.c.id === (b.dataset.crx || b.dataset.crs)); if (!r) return;
    if (b.dataset.crs) return C.shareOut([`${r.c.name} · ${r.done ? 'last week' : 'this week'} on ${SUITE.brand}`, ...r.lines.map(([k, v]) => `${k}: ${v}`)].join('\n'));
    (S.crShut ||= {})[r.c.id] = r.w[0]; C.save(); const card = b.closest('.crc');
    card.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.98)' }], { duration: 200 }).onfinish = () => drawCRecap();
  };
}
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
    await window.Circles?.load();
    drawStandings();
  } catch { list.innerHTML = ''; note.textContent = 'Couldn’t reach the standings. Try again in a moment.'; }
}
function drawTabs() { document.querySelectorAll('[data-st]').forEach(b => b.setAttribute('aria-pressed', b.dataset.st === stTab)); }
function drawStandings() {
  drawTabs(); if (!stData) return;
  const { today, res } = stData, live = SUITE.games.filter(g => g.live).length, wd = (new Date().getDay() + 6) % 7;
  // v108: one circle only, if one is picked: places are then among its people
  let players = stData.players;
  if (window.Circles) { Circles.wireChips($('stCirc'), drawStandings); const c = Circles.mine().find(x => x.id === C.store().lbCirc); if (c) players = Object.fromEntries(Object.entries(players).filter(([id]) => c.members.includes(id))); }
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
setInterval(() => { cd(); if (C.dayIndex() !== day) { day = C.dayIndex(); todayRes = null; recap = null; crecap = null; draw(); pullToday(); pullRecap(); pullCRecap(); pullFam(); } }, 1000);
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
C.start({ boot() { day = C.dayIndex(); pickView(); draw(); cd(); setTimeout(groupSummary, 2600); setTimeout(homeTip, 900); setTimeout(pullToday, 700); setTimeout(pullRecap, 1200); setTimeout(pullCRecap, 3200); setTimeout(pullFam, 2900); }, render: draw,
  onGroups() { const was = view; pickView(); if (view !== was) draw(); groupSummary(); } });   // joined or left a group since last time
}
