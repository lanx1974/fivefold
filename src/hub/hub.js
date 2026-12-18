// The hub: every game's card, today's progress, and the suite streak.
{
const C = window.Core, $ = C.$, esc = C.esc;
const MARK = {   // each game's mark, drawn in its own colour
  fivefold: a => `<rect x="2" y="2" width="9" height="9" rx="2.2" fill="${a}"/><rect x="13" y="2" width="9" height="9" rx="2.2" fill="var(--near)"/><rect x="2" y="13" width="9" height="9" rx="2.2" fill="var(--near)"/><rect x="13" y="13" width="9" height="9" rx="2.2" fill="${a}"/>`,
  groups: a => [.45, .62, .8, 1].map((o, i) => `<rect x="2" y="${2 + i * 5.3}" width="20" height="4.2" rx="2" fill="${a}" opacity="${o}"/>`).join(''),
  search: a => `<path d="M5 18L12 11L19 6" fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>${[[5, 18], [12, 11], [19, 6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="${a}"/>`).join('')}`,
  logic: a => { const on = ['0,1', '1,0', '1,1', '1,2', '2,1']; let s = ''; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += `<rect x="${2 + c * 7}" y="${2 + r * 7}" width="6" height="6" rx="1.4" fill="${a}" opacity="${on.includes(r + ',' + c) ? 1 : .22}"/>`; return s; },
  family: a => `<path d="M3.5 11.2L12 4l8.5 7.2V20a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" fill="${a}"/><path d="M8.6 14.6l2.4 2.4 4.6-4.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  path: a => `<path d="M5 5H19V12H5V19H19" fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="5" cy="5" r="3.4" fill="${a}"/><circle cx="19" cy="19" r="3.4" fill="${a}"/>`,
};
const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function draw() {
  const today = C.dayIndex(), live = SUITE.games.filter(g => g.live);
  const t = id => { const s = C.store().g?.[id]?.today; return s && s.day === today ? s : null; };
  $('hubDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const solved = live.filter(g => t(g.id)?.done).length, streak = C.suiteStreak();
  $('prog').innerHTML = `<span class="bars" aria-hidden="true">${live.map(g => `<i${t(g.id)?.done ? ` style="background:var(--a-${g.id})"` : ''}></i>`).join('')}</span><span>${solved} of ${live.length} solved${streak ? ` · ${streak}-day streak` : ''}</span>`;
  $('cards').innerHTML = SUITE.games.map(g => {
    const s = t(g.id), a = `var(--a-${g.id})`;
    const mark = `<span class="mk" style="background:var(--t-${g.id})"><svg viewBox="0 0 24 24" aria-hidden="true">${MARK[g.id]?.(a) || ''}</svg></span>`;
    if (!g.live) return `<div class="card soon">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(g.blurb)}</span></span><span class="soon">Soon</span></div>`;
    const right = s?.done ? `<span class="done" style="color:${a}">${s.won === false ? "" : CHECK}${esc(s.result)}</span>`
      : `<span class="pill" style="background:${a}">${s?.progress ? 'Continue' : 'Play'}</span>`;
    return `<a class="card" href="games/${g.id}/">${mark}<span class="tx"><span class="nm">${esc(g.name)}</span><span class="ds">${esc(s?.progress || g.blurb)}</span></span>${right}</a>`;
  }).join('') + family();
}
// Family chores: a card only for members of a group (and the admin, who sets them up). Nobody else sees a sign of it.
function family() {
  const f = C.store().g?.family || {};
  if (!f.member && !C.store().isAdmin) return '';
  return `<a class="card" href="games/family/"><span class="mk" style="background:var(--t-family)"><svg viewBox="0 0 24 24" aria-hidden="true">${MARK.family('var(--a-family)')}</svg></span>`
    + `<span class="tx"><span class="nm">Family</span><span class="ds">${esc(f.text || (f.member ? 'Chores and points' : 'Set up groups and chores'))}</span></span><span class="pill" style="background:var(--a-family)">Open</span></a>`;
}
async function checkFamily() {   // are you in a group, and how many chores are left?
  const S = C.store(), uid = S.auth?.uid; if (!C.online() || !uid) return;
  try {
    const mem = (await C.api(`group_members?select=group_id&player_id=eq.${uid}`)) || [], f = C.gstate('family');
    f.member = mem.length > 0;
    if (f.member) {
      const uk = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), d = new Date(uk + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); const mon = d.toISOString().slice(0, 10);
      const gs = mem.map(m => m.group_id).join(',');
      const [tasks, done] = await Promise.all([C.api(`tasks?select=id,every&active=eq.true&group_id=in.(${gs})`), C.api(`task_done?select=task_id,period&period=gte.${mon}`)]);
      const left = tasks.filter(t => !done.some(x => x.task_id === t.id && x.period === (t.every === 'week' ? mon : uk))).length;
      f.text = !tasks.length ? '' : left ? `${left} chore${left > 1 ? 's' : ''} left` : 'All chores done';
    }
    C.save(); draw();
  } catch {}
}
const cd = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), t = Math.max(0, m - n) / 1000 | 0;
  $('hubCd').textContent = [t / 3600, t / 60 % 60, t % 60].map(x => String(x | 0).padStart(2, '0')).join(':'); };
let day;
setInterval(() => { cd(); if (C.dayIndex() !== day) { day = C.dayIndex(); draw(); } }, 1000);
addEventListener('pageshow', e => { if (e.persisted) C.reboot(); });   // back from a game: read its results afresh
C.start({ boot() { day = C.dayIndex(); draw(); cd(); setTimeout(checkFamily, 1200); setTimeout(draw, 2600); }, render: draw });
addEventListener('visibilitychange', () => { if (!document.hidden) checkFamily(); });
}
