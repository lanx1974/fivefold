// Family: a private group's chores. The first member to do a chore today (or this week) gets its points.
// Only the group's members see any of it; the database enforces that (supabase.sql, "Groups and family tasks").
// The admin makes groups, picks members and sets the chores, from Manage at the foot of the page.
{
const C = window.Core, $ = C.$, esc = C.esc;
let D = null;         // { groups, members, tasks, done, totals, players }
let gid = null;       // the group showing
let board = 'week';   // scoreboard: this week or all time
let mg = null;        // the admin's screen: { players, real }
const fst = () => C.gstate('family');
const me = () => C.store().auth?.uid;
const admin = () => !!C.store().isAdmin;

// ---------- dates, in UK time, matching the database ----------
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const monday = () => { const d = new Date(ukDay() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const period = t => t.every === 'week' ? monday() : ukDay();
const when = iso => { const d = new Date(iso); return d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) === ukDay()
  ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { weekday: 'short' }); };
const pts = n => `${n} point${n === 1 ? '' : 's'}`;

// ---------- loading ----------
async function load() {
  if (!C.online()) { D = null; return paint('Family needs the internet.'); }
  try {
    const [groups, members, tasks, done] = await Promise.all([
      C.api('groups?select=id,name&order=created_at'),
      C.api('group_members?select=group_id,player_id'),
      C.api('tasks?select=id,group_id,name,points,every,active&order=created_at'),
      C.api(`task_done?select=task_id,period,player_id,points,done_at&period=gte.${monday()}`)]);
    D = { groups: groups || [], members: members || [], tasks: tasks || [], done: done || [], totals: [], players: D?.players || {} };
    const mine = D.groups.filter(g => inGroup(g.id));
    if (!D.groups.some(g => g.id === gid)) gid = [fst().g, ...mine.map(g => g.id), D.groups[0]?.id].find(id => D.groups.some(g => g.id === id)) || null;
    if (gid) D.totals = (await C.api('rpc/task_totals', { method: 'POST', body: JSON.stringify({ g: gid }) })) || [];
    const ids = [...new Set([...D.members.map(m => m.player_id), ...D.done.map(d => d.player_id), ...D.totals.map(t => t.player_id)])].filter(id => !D.players[id]);
    if (ids.length) for (const p of (await C.api(`players?select=id,name,avatar&id=in.(${ids.join(',')})`)) || []) D.players[p.id] = p;
    summary(); paint();
  } catch { paint(D ? '' : 'Couldn’t load your group. Check your connection.'); }
}
const inGroup = (g, p = me()) => D.members.some(m => m.group_id === g && m.player_id === p);
const doneOf = t => D.done.find(d => d.task_id === t.id && d.period === period(t));
function summary() {   // what the hub's card says
  const mine = D.tasks.filter(t => t.active && inGroup(t.group_id)), left = mine.filter(t => !doneOf(t)).length;
  Object.assign(fst(), { g: gid, member: D.members.some(m => m.player_id === me()),
    text: !mine.length ? '' : left ? `${left} chore${left > 1 ? 's' : ''} left` : 'All chores done' });
  C.save();
}

// ---------- the page ----------
function paintSub() { $('sub').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); }
function paint(msg) {
  const F = $('fam');
  if (!C.isGreeting()) paintSub();
  if (!D) { F.innerHTML = `<p class="fempty">${esc(msg || 'Loading…')}</p>`; return; }
  const g = D.groups.find(x => x.id === gid);
  $('fTitle').textContent = g?.name || 'Family';
  if (!g) {
    F.innerHTML = `<div class="fempty"><b>Nothing here yet</b>${admin() ? 'Make a group, choose who’s in it and add some chores.' : 'This is for members of a group. Ask the organiser to add you.'}</div>${manageBtn()}`;
    return;
  }
  const member = inGroup(gid), tasks = D.tasks.filter(t => t.group_id === gid && t.active);
  const day = tasks.filter(t => t.every === 'day'), week = tasks.filter(t => t.every === 'week');
  const list = (ts, title) => !ts.length ? '' : `<h2 class="fh">${title}<span>${ts.filter(doneOf).length} of ${ts.length} done</span></h2><ul class="chores">${ts.map(row).join('')}</ul>`;
  function row(t) {
    const d = doneOf(t), p = d && D.players[d.player_id];
    const right = !d ? (member ? `<button class="claim" data-claim="${esc(t.id)}">Done</button>` : '')
      : `<span class="by"><span class="av">${C.avatarHTML(p?.name, p?.avatar)}</span><span>${d.player_id === me() ? 'You' : esc(p?.name || 'Someone')}<small>${esc(when(d.done_at))}</small></span></span>`
        + (d.player_id === me() ? `<button class="undo" data-undo="${esc(t.id)}">Undo</button>` : '');
    return `<li class="chore${d ? ' got' : ''}" data-t="${esc(t.id)}"><span class="ct"><b>${esc(t.name)}</b><small>${pts(d ? d.points : t.points)}${t.every === 'week' ? ' · once a week' : ''}</small></span>${right}</li>`;
  }
  const tabs = D.groups.length > 1 ? `<div class="tabs" role="group" aria-label="Group">${D.groups.map(x => `<button data-g="${esc(x.id)}" aria-pressed="${x.id === gid}">${esc(x.name)}</button>`).join('')}</div>` : '';
  F.innerHTML = tabs
    + (!member ? `<p class="note" style="text-align:left">You’re not in this group, so you can see it but not log chores. ${admin() ? 'Add yourself under Manage.' : ''}</p>` : '')
    + (tasks.length ? list(day, 'Today') + list(week, 'This week') : `<div class="fempty"><b>No chores yet</b>${admin() ? 'Add some under Manage.' : 'The organiser hasn’t added any.'}</div>`)
    + scores() + manageBtn();
}
function scores() {
  const k = board === 'week' ? 'week' : 'total';
  const rows = D.members.filter(m => m.group_id === gid).map(m => ({ id: m.player_id, n: 0 }));
  for (const t of D.totals) { const r = rows.find(x => x.id === t.player_id); if (r) r.n = +t[k] || 0; }
  rows.sort((a, b) => b.n - a.n || (D.players[a.id]?.name || '').localeCompare(D.players[b.id]?.name || ''));
  if (!rows.length) return '';
  return `<h2 class="fh">Scores<span>${board === 'week' ? 'Since Monday' : 'Since the start'}</span></h2>
    <div class="tabs" role="group" aria-label="Scores"><button data-b="week" aria-pressed="${board === 'week'}">This week</button><button data-b="all" aria-pressed="${board !== 'week'}">All time</button></div>
    <ol class="lb">${rows.map((r, i) => { const p = D.players[r.id];
      const rk = i && rows[i - 1].n === r.n ? rows.findIndex(x => x.n === r.n) + 1 : i + 1;
      return `<li${r.id === me() ? ' class="me"' : ''}><span class="rk">${rk}</span><span class="av">${C.avatarHTML(p?.name, p?.avatar)}</span><span class="nm">${esc(p?.name || 'Someone')}${rk === 1 && r.n ? '<span class="crown" aria-label="leading">★</span>' : ''}</span><span class="sc"><b>${r.n}</b> pts</span></li>`; }).join('')}</ol>`;
}
const manageBtn = () => admin() ? `<div class="manage"><button class="btn alt" id="bManage">Manage groups and chores</button></div>` : '';

$('fam').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.g) { gid = b.dataset.g; fst().g = gid; C.save(); D.totals = []; paint(); return load(); }
  if (b.dataset.b) { board = b.dataset.b; return paint(); }
  if (b.id === 'bManage') return openManage();
  const t = D.tasks.find(x => x.id === (b.dataset.claim || b.dataset.undo)); if (!t) return;
  b.disabled = true;
  if (b.dataset.claim) {
    try {
      await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) });
      C.toast(`+${pts(t.points)}`, 1800);
      D.done.push({ task_id: t.id, period: period(t), player_id: me(), points: t.points, done_at: new Date().toISOString() });
      paint(); document.querySelector(`[data-t="${t.id}"]`)?.classList.add('pop');
    } catch (err) { C.toast(err.status === 409 ? 'Someone’s already done that one' : err.status === 403 ? 'That chore is switched off' : 'Couldn’t save. Check your connection.', 2400); }
  } else {
    try {
      const gone = await C.api(`task_done?task_id=eq.${t.id}&period=eq.${period(t)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
      C.toast(gone?.length ? 'Undone' : 'Couldn’t undo that', 1800);
    } catch { C.toast('Couldn’t reach the database. Try again.', 2400); }
  }
  load();
};

// ---------- the admin's screen ----------
async function openManage() {
  C.show($('dManage')); $('mg').innerHTML = '<p class="note">Loading…</p>'; $('mgNote').textContent = '';
  try {
    const [pl, pv] = await Promise.all([C.api('players?select=id,name,avatar&order=name'), C.api('private_profiles?select=id,real_name').catch(() => [])]);
    mg = { players: pl || [], real: Object.fromEntries((pv || []).map(v => [v.id, v.real_name])) };
    for (const p of mg.players) D.players[p.id] = p;
    drawManage();
  } catch { $('mg').innerHTML = ''; $('mgNote').textContent = 'Couldn’t load players. Check your connection.'; }
}
function drawManage() {
  const g = D.groups.find(x => x.id === gid), tasks = D.tasks.filter(t => t.group_id === gid);
  const sw = (attr, on, label) => `<input type="checkbox" class="sw" ${attr} ${on ? 'checked' : ''} aria-label="${esc(label)}">`;
  $('mg').innerHTML = (D.groups.length ? `<div class="tabs" role="group" aria-label="Group">${D.groups.map(x => `<button data-mg="${esc(x.id)}" aria-pressed="${x.id === gid}">${esc(x.name)}</button>`).join('')}</div>` : '')
    + `<div class="addrow"><input class="inp" id="mgGName" maxlength="40" placeholder="New group, e.g. Family" autocomplete="off"><button class="btn sm" id="mgGAdd">Add group</button></div>`
    + (!g ? '' : `<h3 class="mgsec">Chores in ${esc(g.name)}</h3>
    <ul class="mgl">${tasks.map(t => `<li class="${t.active ? '' : 'off'}"><span class="nm">${esc(t.name)}<small>${t.every === 'week' ? 'Once a week' : 'Every day'}${t.active ? '' : ' · switched off'}</small></span>
      <input class="pts" type="number" inputmode="numeric" min="1" max="1000" value="${t.points}" data-pts="${esc(t.id)}" aria-label="Points for ${esc(t.name)}">
      ${sw(`data-act="${esc(t.id)}"`, t.active, 'Switched on')}<button class="rm" data-del="${esc(t.id)}">Remove</button></li>`).join('') || '<li class="note">No chores yet.</li>'}</ul>
    <div class="addrow"><input class="inp" id="mgTName" maxlength="60" placeholder="New chore, e.g. Walk the dog" autocomplete="off">
      <input class="pts" id="mgTPts" type="number" inputmode="numeric" min="1" max="1000" value="10" aria-label="Points">
      <div class="seg" role="group" aria-label="How often"><button data-ev="day" aria-pressed="true">Daily</button><button data-ev="week" aria-pressed="false">Weekly</button></div>
      <button class="btn sm" id="mgTAdd">Add chore</button></div>
    <h3 class="mgsec">Who’s in ${esc(g.name)}</h3>
    <ul class="mgl">${mg.players.map(p => `<li><span class="av">${C.avatarHTML(p.name, p.avatar)}</span><span class="nm">${esc(p.name)}${p.id === me() ? ' (you)' : ''}<small>${esc(mg.real[p.id] || '')}</small></span>${sw(`data-mem="${esc(p.id)}"`, inGroup(gid, p.id), 'In ' + g.name)}</li>`).join('')}</ul>
    <div class="manage"><button class="rm" id="mgGDel">Delete ${esc(g.name)}</button></div>`);
  $('mgNote').textContent = g ? 'Switching a chore off hides it and keeps its points in the scores. Removing it takes its points away too.' : '';
}
const fail = e => { $('mgNote').textContent = e?.status === 403 || e?.status === 401 ? 'The database didn’t accept this phone as an admin. Run the latest supabase.sql, then try again.' : 'Couldn’t save that. Check your connection and try again.'; };
async function act(f) { try { await f(); await load(); drawManage(); } catch (e) { fail(e); await load(); drawManage(); } }
const twice = (b, label, f) => {
  if (!b.classList.contains('sure')) { b.classList.add('sure'); const t = b.textContent; b.textContent = label; setTimeout(() => { b.classList.remove('sure'); b.textContent = t; }, 5000); return; }
  b.disabled = true; act(f);
};
$('mg').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mg) { gid = b.dataset.mg; fst().g = gid; C.save(); load().then(drawManage); return; }
  if (b.dataset.ev) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (b.id === 'mgGAdd') { const name = $('mgGName').value.trim(); if (!name) return $('mgGName').focus();
    return act(async () => { const [r] = await C.api('groups', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify([{ name }]) });
      gid = r.id; fst().g = gid; await C.api('group_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, player_id: me() }]) }); }); }
  if (b.id === 'mgTAdd') { const name = $('mgTName').value.trim(), points = Math.round(+$('mgTPts').value);
    if (!name) return $('mgTName').focus(); if (!(points >= 1 && points <= 1000)) return $('mgTPts').focus();
    const every = $('mg').querySelector('[data-ev][aria-pressed=true]')?.dataset.ev || 'day';
    return act(() => C.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, name, points, every }]) })); }
  if (b.dataset.del) return twice(b, 'Tap again: removes its points too', () => C.api('tasks?id=eq.' + b.dataset.del, { method: 'DELETE' }));
  if (b.id === 'mgGDel') return twice(b, 'Tap again to delete the group and its scores', async () => { await C.api('groups?id=eq.' + gid, { method: 'DELETE' }); gid = null; });
};
$('mg').onchange = e => {
  const x = e.target;
  if (x.dataset.mem) act(() => x.checked
    ? C.api('group_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, player_id: x.dataset.mem }]) })
    : C.api(`group_members?group_id=eq.${gid}&player_id=eq.${x.dataset.mem}`, { method: 'DELETE' }));
  if (x.dataset.act) act(() => C.api('tasks?id=eq.' + x.dataset.act, { method: 'PATCH', body: JSON.stringify({ active: x.checked }) }));
  if (x.dataset.pts) { const n = Math.round(+x.value); if (!(n >= 1 && n <= 1000)) return drawManage();
    act(() => C.api('tasks?id=eq.' + x.dataset.pts, { method: 'PATCH', body: JSON.stringify({ points: n }) })); }
};
$('dManage').addEventListener('close', () => paint());

// ---------- start ----------
let lastDay;
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (ukDay() !== lastDay) { lastDay = ukDay(); load(); } }, 30000);
C.start({ paintSub, render: () => paint(), boot() { lastDay = ukDay(); gid = fst().g || null; paint(); setTimeout(load, 300); setTimeout(() => D && paint(), 2600); } });   // 2.6s: after Core has checked for admin
}
