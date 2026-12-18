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
  $('hubT').textContent = front || !member() ? 'Elevenses' : 'Puzzles';
  $('hubBk').hidden = front || !member();
  $('prog').hidden = front; $('hubCd').parentNode.hidden = front;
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
    + `<a class="tile2" href="games/tasks/" id="tGroups"><span class="mk" style="background:var(--t-tasks)"><svg viewBox="0 0 24 24" aria-hidden="true">${PEOPLE('var(--a-tasks)')}</svg></span><span><span class="nm">Groups</span><span class="ds">${esc(gtext)}</span></span><span class="go" aria-hidden="true">›</span></a>`;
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
$('hubBk').onclick = e => { e.preventDefault(); if (fromFront) history.back(); else { history.replaceState(null, '', location.pathname); pickView(); draw(); } };
addEventListener('hashchange', () => { fromFront = location.hash === '#puzzles'; pickView(); draw(); });
const cd = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), t = Math.max(0, m - n) / 1000 | 0;
  $('hubCd').textContent = [t / 3600, t / 60 % 60, t % 60].map(x => String(x | 0).padStart(2, '0')).join(':'); };
let day;
setInterval(() => { cd(); if (C.dayIndex() !== day) { day = C.dayIndex(); draw(); } }, 1000);
addEventListener('pageshow', e => { if (e.persisted) C.reboot(); });   // back from a game: read its results afresh
C.start({ boot() { day = C.dayIndex(); pickView(); draw(); cd(); setTimeout(groupSummary, 2600); }, render: draw,
  onGroups() { const was = view; pickView(); if (view !== was) draw(); groupSummary(); } });   // joined or left a group since last time
}
