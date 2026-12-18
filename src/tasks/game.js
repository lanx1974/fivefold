// Groups: a private group's chores. The first member to do a chore today (or this week) gets its points.
// Only the group's members see any of it; the database enforces that (supabase.sql, "Groups and tasks").
// The admin makes groups, picks members and sets the chores, from Manage at the foot of the page, and drags the
// chores into order. Tap a chore for its own page: who did it and when, its notes, and its recent history.
{
const C = window.Core, $ = C.$, esc = C.esc;
let D = null;         // { groups, members, tasks, done, notes, claims, totals, players }
let gid = null;       // the group showing (or, on the list, the one Manage opens on)
let view = 'list';    // 'list': the groups you're in · 'group': one group's chores (#g=<id>)
let fromList = false; // opened a group from the list on this visit, so Back can simply go back
let board = 'week';   // scoreboard: this week or all time
let mg = null;        // the admin's screen: { players, real }
const fst = () => C.gstate('tasks');
const me = () => C.store().auth?.uid;
const admin = () => !!C.store().isAdmin;

// ---------- dates, in UK time, matching the database ----------
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const monday = () => { const d = new Date(ukDay() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const period = t => t.every === 'week' ? monday() : ukDay();
const clock = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const when = iso => { const d = new Date(iso); return d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) === ukDay()
  ? clock(d) : d.toLocaleDateString([], { weekday: 'short' }) + ' ' + clock(d); };
const whenLong = iso => { const d = new Date(iso); return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + clock(d); };
const dayName = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const NOTE = '<svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="1.8" width="10" height="12.4" rx="1.6"/><path d="M5.6 5.6h4.8M5.6 8h4.8M5.6 10.4h3"/></svg>';
const GRIP = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="5.5" cy="4" r="1.3"/><circle cx="10.5" cy="4" r="1.3"/><circle cx="5.5" cy="8" r="1.3"/><circle cx="10.5" cy="8" r="1.3"/><circle cx="5.5" cy="12" r="1.3"/><circle cx="10.5" cy="12" r="1.3"/></svg>';
const byOrder = (a, b) => (a.sort - b.sort) || String(a.created_at).localeCompare(String(b.created_at));
const pts = n => `${n} point${n === 1 ? '' : 's'}`;
// the time window (UK time): outside it a chore can still be done, but scores no points; the database decides
const hm = x => (x || '').slice(0, 5);
const span = t => t.opens ? `${hm(t.opens)}–${hm(t.closes)}` : '';
const ukNow = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
// where a chore stands now: done, active (no window, or inside it), pending (its window opens later) or expired (closed for today)
function phase(t) {
  if (doneOf(t)) return 'done';
  if (!t.opens || inWin(t)) return 'active';
  const n = ukNow(), o = hm(t.opens), c = hm(t.closes);
  if (o > c || n < o) return 'pending';                       // a window past midnight, or one later today
  const sunday = new Date().toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short' }) === 'Sun';
  return t.every === 'week' && !sunday ? 'pending' : 'expired';   // a weekly chore opens again tomorrow
}
const inWin = t => { if (!t.opens) return true; const n = ukNow(), o = hm(t.opens), c = hm(t.closes); return o < c ? n >= o && n < c : n >= o || n < c; };
// links: one per line in the editor, "Label https://…" or just the address
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const linksText = t => (t.links || []).map(l => (l.label ? l.label + ' ' : '') + l.url).join('\n');
function parseLinks(txt) {
  const out = [];
  for (const line of (txt || '').split('\n').map(x => x.trim()).filter(Boolean)) {
    let m = line.match(/https?:\/\/\S+/i), url = m ? m[0] : null, label = m ? line.replace(m[0], '') : '';
    if (!url) { const w = line.split(/\s+/).find(x => /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(x)); if (!w) return { bad: line }; url = 'https://' + w; label = line.replace(w, ''); }
    label = label.replace(/^[\s:–—|-]+|[\s:–—|-]+$/g, '').slice(0, 60);
    if (url.length > 500 || /[<>"]/.test(url)) return { bad: line };
    out.push(label ? { label, url } : { url });
  }
  return out.length > 5 ? { bad: 'more than 5 links' } : { links: out.length ? out : null };
}
const LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.4l3.3 3.3L17.2 8.8"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

// ---------- loading ----------
async function load() {
  if (!C.online()) { D = null; return paint('Groups needs the internet.'); }
  try {
    const [groups, members, tasks, done, notes, claims] = await Promise.all([
      C.api('groups?select=id,name&order=created_at'),
      C.api('group_members?select=group_id,player_id'),
      C.api('tasks?select=id,group_id,name,points,every,active,sort,created_at,removed_at,assigned_to,instructions,opens,closes,links&order=sort,created_at'),
      C.api(`task_done?select=task_id,period,player_id,points,done_at,outside&period=gte.${monday()}`),
      C.api(`task_notes?select=id,task_id,period,player_id,body,created_at&period=gte.${monday()}&order=created_at`),
      C.api(`task_claims?select=task_id,period,player_id,claimed_by,claimed_at&period=gte.${monday()}`)]);
    D = { groups: groups || [], members: members || [], tasks: (tasks || []).sort(byOrder), done: done || [], notes: notes || [], claims: claims || [], totals: [], players: D?.players || {} };
    const mine = D.groups.filter(g => inGroup(g.id));
    if (view === 'group' && !D.groups.some(g => g.id === gid)) { view = 'list'; history.replaceState(null, '', location.pathname); }   // gone, or not yours
    if (!D.groups.some(g => g.id === gid)) gid = [fst().g, ...mine.map(g => g.id), D.groups[0]?.id].find(id => D.groups.some(g => g.id === id)) || null;
    if (view === 'group' && gid) D.totals = (await C.api('rpc/task_totals', { method: 'POST', body: JSON.stringify({ g: gid }) })) || [];
    await needPlayers([...D.members, ...D.done, ...D.notes, ...D.claims, ...D.totals].map(x => x.player_id));
    paint();
    if ($('dChore').open && !editing) drawChore();   // never redraw over the edit form
  } catch { paint(D ? '' : 'Couldn’t load your group. Check your connection.'); }
}
async function needPlayers(list) {
  const ids = [...new Set(list)].filter(id => id && !D.players[id]);
  if (ids.length) for (const p of (await C.api(`players?select=id,name,avatar&id=in.(${ids.join(',')})`)) || []) D.players[p.id] = p;
}
const who = id => id === me() ? 'You' : D.players[id]?.name || 'Someone';
const inGroup = (g, p = me()) => D.members.some(m => m.group_id === g && m.player_id === p);
const doneOf = t => D.done.find(d => d.task_id === t.id && d.period === period(t));
// whose turn it is, as the database sees it: today's claim, else the person it's assigned to (if still in the group)
function ownerOf(t) {
  const c = D.claims.find(x => x.task_id === t.id && x.period === period(t));
  const id = c ? c.player_id : t.assigned_to;
  return id && inGroup(t.group_id, id) ? { id, claim: c || null } : null;
}
const often = t => t.every === 'week' ? 'every week' : 'every day';
const turn = t => t.every === 'week' ? 'this week' : 'today';

// ---------- the page ----------
function paintSub() { $('fDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); }
function paint(msg) {
  if (drag) { drag.later = true; return; }   // never redraw under a finger mid-drag
  const F = $('fam');
  paintFoot();
  paintSub();
  if (!D) { F.innerHTML = `<p class="fempty">${esc(msg || 'Loading…')}</p>`; return; }
  const g = view === 'group' && D.groups.find(x => x.id === gid);
  $('fTitle').textContent = g ? g.name : 'Groups';
  // the line under the title, like the hub's "2 of 5 solved"
  const live = id => D.tasks.filter(t => t.group_id === id && t.active && !t.removed_at), mineG = D.groups.filter(x => inGroup(x.id) || admin());
  const left = mineG.reduce((n, x) => n + live(x.id).filter(t => !doneOf(t)).length, 0), gt = g && live(g.id);
  $('fProg').textContent = g ? (gt.length ? `${gt.filter(doneOf).length} of ${gt.length} done` : '')
    : mineG.length ? `${mineG.length} group${mineG.length > 1 ? 's' : ''} · ${left ? `${left} chore${left > 1 ? 's' : ''} left` : 'all chores done'}` : '';
  backTo(g ? 'list' : 'front');
  if (!g) return paintList(F);
  const member = inGroup(gid), tasks = D.tasks.filter(t => t.group_id === gid && t.active);
  // sections by time window: active (points now), pending (opens later), expired (closed for today), then done
  const by = { active: [], pending: [], expired: [], done: [] };
  tasks.forEach(t => by[phase(t)].push(t));
  const sec = (k, title, note) => !by[k].length ? '' : `<h2 class="fh" data-sec="${k}">${title}<span>${note}</span></h2><ul class="chores" data-sec="${k}">${by[k].map(row).join('')}</ul>`;
  function row(t) {
    const d = doneOf(t), p = d && D.players[d.player_id], n = d ? D.notes.filter(x => x.task_id === t.id && x.period === d.period).length : 0;
    const o = !d && ownerOf(t), op = o && D.players[o.id];
    const right = !d ? (o && o.id !== me() ? `<span class="by own"><span class="av">${C.avatarHTML(op?.name, op?.avatar)}</span><span>${esc(op?.name || 'Someone')}’s<small>${o.claim ? esc(turn(t)) : esc(often(t))}</small></span></span>`
        : member ? `<button class="go" data-see="${esc(t.id)}" aria-label="Open ${esc(t.name)}">${CHEV}</button>` : '')
      : `<span class="by"><span>${esc(who(d.player_id))}<small>${esc(when(d.done_at))}</small></span></span>`
        + (d.player_id === me() ? `<button class="undo" data-undo="${esc(t.id)}">Undo</button>` : '')
        // done: a solid circle with a white tick, green if you did it, grey if someone else did
        + `<span class="tick${d.player_id === me() ? ' me' : ''}" role="img" aria-label="Done by ${esc(who(d.player_id))}">${TICK}</span>`;
    // outside its time window: greyed out, but it can still be opened and done (for no points)
    const shut = !d && t.opens && !inWin(t);
    return `<li class="chore${d ? ' got' : ''}${shut ? ' shut' : ''}" data-t="${esc(t.id)}" tabindex="0" aria-label="${esc(t.name)}: open">${admin() ? `<span class="grip" aria-label="Drag to reorder">${GRIP}</span>` : ''}<span class="ct"><b>${esc(t.name)}</b><small>${pts(d ? d.points : t.points)}${t.every === 'week' ? ' · once a week' : ''}${!d && t.opens ? ` · <span class="win${inWin(t) ? '' : ' shut'}">${span(t)}</span>` : ''}${o && o.id === me() ? ' · <span class="mine">yours</span>' : ''}${n ? ` <span class="nn" aria-label="${n} note${n > 1 ? 's' : ''}">${NOTE}${n > 1 ? n : ''}</span>` : ''}</small></span>${right}</li>`;
  }
  F.innerHTML = ''
    + (!member ? `<p class="note" style="text-align:left">You’re not in this group, so you can see it but not log chores. ${admin() ? 'Add yourself under Manage.' : ''}</p>` : '')
    + (tasks.length ? sec('active', 'Active', 'Points now') + sec('pending', 'Pending', 'Opens later') + sec('expired', 'Expired', 'No points today')
        + sec('done', 'Done', `${by.done.length} of ${tasks.length}`) : `<div class="fempty"><b>No chores yet</b>${admin() ? 'Add some under Manage.' : 'The organiser hasn’t added any.'}</div>`)
    + scores();
}
// the Groups homepage: every group you're in, with how its chores stand today
function paintList(F) {
  const gs = D.groups.filter(g => inGroup(g.id) || admin());
  if (!gs.length) { F.innerHTML = `<div class="fempty"><b>No groups yet</b>${admin() ? 'Make a group, choose who’s in it and add some chores.' : 'You’re not in a group yet. Ask the organiser to add you.'}</div>`; return; }
  F.innerHTML = `<ul class="glist">${gs.map(g => {
    const ts = D.tasks.filter(t => t.group_id === g.id && t.active && !t.removed_at), left = ts.filter(t => !doneOf(t)), mine = left.filter(t => ownerOf(t)?.id === me()).length;
    const ms = D.members.filter(m => m.group_id === g.id).map(m => D.players[m.player_id]).filter(Boolean);
    const st = !ts.length ? 'No chores yet' : left.length ? `${left.length} of ${ts.length} chore${ts.length > 1 ? 's' : ''} left` : 'All chores done';
    return `<li><a class="gcard" href="#g=${esc(g.id)}"><span class="gt"><b>${esc(g.name)}</b><small>${st}${mine ? ` · <span class="mine">${mine} yours</span>` : ''}${inGroup(g.id) ? '' : ' · you’re not in it'}</small></span>
      <span class="avs">${ms.slice(0, 5).map(p => `<span class="av">${C.avatarHTML(p.name, p.avatar)}</span>`).join('')}${ms.length > 5 ? `<span class="av more">+${ms.length - 5}</span>` : ''}</span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a></li>`; }).join('')}</ul>`;
}
// the back arrow: from a group to the list; from the list to the front page (Puzzles and Groups)
function backTo(where) {
  const bk = $('bk'); if (!bk) return;
  bk.hidden = false; bk.closest('header')?.classList.add('withbk');
  bk.setAttribute('aria-label', where === 'list' ? 'All groups' : 'Home');
  bk.href = where === 'list' ? '#' : C.ROOT;
  bk.onclick = where === 'list' ? e => { e.preventDefault(); if (fromList) history.back(); else { history.replaceState(null, '', location.pathname); route(); } } : null;
}
function route() {   // the address says what to show
  const m = location.hash.match(/^#g=([0-9a-f-]{36})$/i);
  view = m ? 'group' : 'list';
  if (m && m[1] !== gid) { gid = m[1]; if (D) D.totals = []; }
  if (m) { fst().g = gid; C.save(); }
  if (D) paint(); load();
}
addEventListener('hashchange', () => { if (/^#g=/.test(location.hash)) fromList = true; else fromList = false; route(); });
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
// the admin's Manage button lives in a bar pinned to the foot of the screen, on the list and in each group
function paintFoot() { const f = $('fFoot'); f.hidden = !admin(); if (admin() && !f.firstChild) f.innerHTML = '<button class="btn alt" id="bManage">Manage groups and chores</button>'; }
$('fFoot').onclick = e => { if (e.target.closest('#bManage')) openManage(); };

$('fam').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) { const li = e.target.closest('.chore'); if (li && !e.target.closest('.grip')) openChore(li.dataset.t); return; }
  if (b.dataset.b) { board = b.dataset.b; return paint(); }
  // Chores are marked done only on their own page, where the instructions are, so Open goes there.
  if (b.dataset.see) return openChore(b.dataset.see);
  const t = D.tasks.find(x => x.id === b.dataset.undo); if (t) undo(t, b);
};
$('fam').onkeydown = e => { const li = e.target.closest?.('.chore'); if (li && e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openChore(li.dataset.t); } };

function doneErr(err, t) {
  if (err.status === 409) return 'Someone’s already done that one';
  if (err.status === 403) { const o = ownerOf(t); return o && o.id !== me() ? `That one’s ${D.players[o.id]?.name || 'someone else'}’s ${o.claim ? turn(t) : often(t)}` : 'That chore is switched off'; }
  return 'Couldn’t save. Check your connection.';
}
// Undo takes two presses: the first says what will happen, the second does it.
async function undo(t, b, p = period(t)) {
  const d = D.done.find(x => x.task_id === t.id && x.period === p) || hist?.find(x => x.period === p); if (!d) return;
  if (!b.classList.contains('sure')) {
    const n = p === period(t) ? D.notes.filter(x => x.task_id === t.id && x.period === p).length : hist?.find(x => x.period === p)?.notes.length || 0;
    b.classList.add('sure'); b.textContent = 'Tap again to undo';
    C.toast(`Press again to undo “${t.name}”. ${d.player_id === me() ? 'Your' : who(d.player_id) + '’s'} ${pts(d.points)} come off${n ? `, and its note${n > 1 ? 's go' : ' goes'} too` : ''}.`, 3800);
    clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('sure'); b.textContent = b.dataset.label || 'Undo'; }, 4000);
    return;
  }
  clearTimeout(b._t); b.disabled = true;
  try {
    const gone = await C.api(`task_done?task_id=eq.${t.id}&period=eq.${p}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    C.toast(gone?.length ? `Undone: ${t.name}` : 'Couldn’t undo that. It may be from an earlier day.', 2200);
  } catch { C.toast('Couldn’t reach the database. Try again.', 2400); }
  await load(); if ($('dChore').open) openChore(t.id);
}

// ---------- drag to reorder (the admin) ----------
let drag = null;
$('fam').addEventListener('pointerdown', e => {
  const h = e.target.closest('.grip'); if (!h || !admin()) return;
  const li = h.closest('.chore'), r = li.getBoundingClientRect();
  e.preventDefault(); h.setPointerCapture(e.pointerId);
  drag = { li, ul: li.parentNode, off: e.clientY - r.top, before: [...li.parentNode.children].map(x => x.dataset.t) };
  li.classList.add('lift');
});
$('fam').addEventListener('pointermove', e => {
  if (!drag) return;
  const { li, ul, off } = drag, y = e.clientY, sibs = [...ul.children].filter(x => x !== li);
  const at = sibs.find(s => { const r = s.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;
  if (at !== li.nextElementSibling) ul.insertBefore(li, at);
  li.style.transform = ''; li.style.transform = `translateY(${y - off - li.getBoundingClientRect().top}px)`;
  const m = $('fam').closest('main'), mr = m.getBoundingClientRect();   // near an edge: scroll
  if (y < mr.top + 40) m.scrollTop -= 8; else if (y > mr.bottom - 40) m.scrollTop += 8;
});
const drop = async () => {
  if (!drag) return;
  const { li, ul, before, later } = drag; drag = null;
  li.classList.remove('lift'); li.style.transform = '';
  const ids = [...ul.children].map(x => x.dataset.t);
  if (ids.join() === before.join()) { if (later) paint(); return; }
  // the section's chores take their new order within the places they already hold in the group's order;
  // every other chore keeps its place, and the whole group is numbered afresh so nothing ties
  const all = D.tasks.filter(t => t.group_id === gid).sort(byOrder), next = [...ids], ch = [];
  all.map(t => { if (!ids.includes(t.id)) return t; const id = next.shift(); return D.tasks.find(x => x.id === id); })
    .forEach((t, i) => { if (t.sort !== i) { t.sort = i; ch.push(t); } });
  D.tasks.sort(byOrder); paint();
  try { await Promise.all(ch.map(t => C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sort: t.sort }) }))); C.toast('Order saved', 1200); }
  catch { C.toast('Couldn’t save the order. Check your connection.', 2400); load(); }
};
$('fam').addEventListener('pointerup', drop);
$('fam').addEventListener('pointercancel', drop);

// ---------- a chore's own page ----------
let cur = null, hist = null;   // the chore showing, and its recent days: [{ period, player_id, points, done_at, notes }]
async function openChore(id) {
  const t = D.tasks.find(x => x.id === id); if (!t) return;
  cur = id; hist = null;
  if (!$('dChore').open) { C.show($('dChore')); try { history.pushState({ chore: id }, ''); } catch {} }
  drawChore();
  try {
    const [done, notes] = await Promise.all([
      C.api(`task_done?select=period,player_id,points,done_at,outside&task_id=eq.${id}&order=period.desc&limit=14`),
      C.api(`task_notes?select=id,task_id,period,player_id,body,created_at&task_id=eq.${id}&order=created_at&limit=300`)]);
    if (cur !== id) return;
    const ds = (done || []).sort((a, b) => b.period.localeCompare(a.period)).slice(0, 14);
    hist = ds.map(d => ({ ...d, notes: (notes || []).filter(n => n.period === d.period).sort((a, b) => a.created_at.localeCompare(b.created_at)) }));
    await needPlayers([...ds, ...(notes || [])].map(x => x.player_id));
    if (editing !== id) drawChore();
  } catch { hist = []; if (editing !== id) drawChore(); }
}
function drawChore() {
  const t = D?.tasks.find(x => x.id === cur); if (!t) { $('dChore').close(); return; }
  const d = doneOf(t), member = inGroup(t.group_id), p = d && D.players[d.player_id];
  const notes = d ? D.notes.filter(n => n.task_id === t.id && n.period === d.period) : [];
  const noteLi = n => { const a = D.players[n.player_id]; return `<li><span class="av">${C.avatarHTML(a?.name, a?.avatar)}</span><span class="nb"><span class="nh"><b>${esc(who(n.player_id))}</b> <small>${esc(when(n.created_at))}</small></span>${esc(n.body)}</span>${n.player_id === me() || admin() ? `<button class="rm" data-dn="${esc(n.id)}">Delete</button>` : ''}</li>`; };
  const now = period(t), past = (hist || []).filter(h => h.period !== now);
  $('chH').textContent = t.name;
  $('ch').innerHTML = (editing === t.id ? '' : `<p class="chmeta"><span>${pts(t.points)} · ${t.every === 'week' ? 'once a week, Monday to Sunday' : 'every day'}${t.opens ? ', ' + span(t) : ''}${t.active ? '' : ' · switched off'}</span>${admin() ? `<button class="link" data-steps="edit">Edit chore</button>` : ''}</p>`) + `
    ${steps(t)}
    <div class="chcard${d ? ' got' : ''}">${d
      ? `<span class="av">${C.avatarHTML(p?.name, p?.avatar)}</span><span class="cw"><small>${t.every === 'week' ? 'This week' : 'Today'} · done by</small><b>${esc(who(d.player_id))}</b><small>${esc(whenLong(d.done_at))} · ${pts(d.points)}${d.outside ? ', outside its time' : ''}</small></span>`
        + (d.player_id === me() || admin() ? `<button class="btn alt sm undo2" data-undo2="${esc(d.period)}" data-label="Undo">Undo</button>` : '')
      : (() => { const o = ownerOf(t), mine = o?.id === me(), can = member && t.active && (!o || mine);
          const win = t.opens ? ` between ${hm(t.opens)} and ${hm(t.closes)}` : '';
          const sub = !member ? 'Only members of the group can log it.' : t.opens && !inWin(t) && (!o || mine) ? `Outside its time (${span(t)}): done now, it scores no points.`
            : !o ? `First to do it${win} gets ${pts(t.points)}.`
            : mine ? `It’s yours: ${pts(t.points)} when it’s done${win}.` : `It’s ${esc(D.players[o.id]?.name || 'someone')}’s to do.`;
          return `<span class="cw"><small>${t.every === 'week' ? 'This week' : 'Today'}</small><b>Not done yet</b><small>${sub}</small></span>` + (can ? `<button class="claim" data-claim2="1">Done</button>` : ''); })()}</div>
    ${turnHTML(t, d, member)}
    <h3 class="mgsec">Notes</h3>
    ${notes.length ? `<ul class="notes">${notes.map(noteLi).join('')}</ul>` : `<p class="chnone">${d ? 'No notes yet.' : 'Notes can be added once the chore is done.'}</p>`}
    ${d && member ? `<div class="addnote"><textarea class="inp" id="chNote" rows="2" maxlength="280" placeholder="Add a note for the group, e.g. the dog didn’t eat straight away"></textarea><button class="btn sm" id="chAdd">Add note</button></div>` : ''}
    <h3 class="mgsec">Recently</h3>
    ${!hist ? '<p class="chnone">Loading…</p>' : !past.length ? '<p class="chnone">Nothing before this.</p>'
      : `<ul class="hist">${past.map(h => { const a = D.players[h.player_id]; return `<li><span class="av">${C.avatarHTML(a?.name, a?.avatar)}</span><span class="hw"><b>${esc(who(h.player_id))}</b><small>${esc(t.every === 'week' ? 'Week of ' + dayName(h.period) : dayName(h.period))} · ${esc(clock(new Date(h.done_at)))} · ${pts(h.points)}${h.outside ? ', outside its time' : ''}</small>${h.notes.length ? `<ul class="notes sm">${h.notes.map(noteLi).join('')}</ul>` : ''}</span></li>`; }).join('')}</ul>`}`;
}
function steps(t) {   // the chore's details and standing instructions: everyone reads them; the admin edits them all here
  const txt = (t.instructions || '').trim();
  if (admin() && editing === t.id) return `<div class="steps2 edit">
    <label class="fld" for="chName">Name</label><input class="inp" id="chName" maxlength="60" value="${esc(t.name)}" autocomplete="off">
    <div class="erow"><span><label class="fld" for="chPts">Points</label><input class="pts" id="chPts" type="number" inputmode="numeric" min="1" max="1000" value="${t.points}"></span>
      <span><span class="fld">How often</span><div class="seg" role="group" aria-label="How often"><button data-ev2="day" aria-pressed="${t.every === 'day'}">Daily</button><button data-ev2="week" aria-pressed="${t.every === 'week'}">Weekly</button></div></span></div>
    <label class="fld" for="chSteps">Instructions</label><textarea class="inp" id="chSteps" rows="4" maxlength="1000" placeholder="Steps or tips, e.g. 1 scoop of food with warm water. Check the water bowl.">${esc(txt)}</textarea>
    ${winFields('ch', t)}
    <label class="fld" for="chLinks">Links</label><textarea class="inp" id="chLinks" rows="3" placeholder="One per line: a label, then the web address, e.g. Vet booking https://…">${esc(linksText(t))}</textarea>
    <p class="fine">Changing the points only affects it from now on; points already earned stay as they were.</p>
    <div class="acts"><button class="btn alt sm" data-steps="cancel">Cancel</button><button class="btn sm" data-steps="save">Save</button></div></div>`;
  const ls = (t.links || []).filter(l => /^https?:\/\//i.test(l.url));
  return (txt ? `<div class="steps2"><p class="stx">${esc(txt)}</p></div>` : '')
    + (ls.length ? `<ul class="links">${ls.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${LINK}<span><b>${esc(l.label || host(l.url))}</b>${l.label ? `<small>${esc(host(l.url))}</small>` : ''}</span></a></li>`).join('')}</ul>` : '');
}
// "Can be done between [time] and [time]", for the add form and the edit form; both empty means any time
function winFields(id, t) {
  return `<span class="fld">Points only between (optional, UK time)</span><div class="win2"><input class="inp" type="time" id="${id}Opens" value="${hm(t?.opens)}" aria-label="From"><span>and</span><input class="inp" type="time" id="${id}Closes" value="${hm(t?.closes)}" aria-label="Until"></div>`;
}
function readWin(id) {   // {opens, closes}, or null if half filled or the same
  const o = $(id + 'Opens').value, c = $(id + 'Closes').value;
  if (!o && !c) return { opens: null, closes: null };
  if (!o || !c || o === c) { C.toast(!o || !c ? 'Give both times, or neither.' : 'The times can’t be the same.', 2400); $(id + (o ? 'Closes' : 'Opens')).focus(); return null; }
  return { opens: o, closes: c };
}
let editing = null;
function turnHTML(t, d, member) {
  const o = ownerOf(t), op = o && D.players[o.id], mine = o?.id === me();
  let line = '', btn = '';
  if (!d) {
    if (!o) { line = `Nobody’s said they’ll do it ${turn(t)}.`; if (member && t.active) btn = `<button class="btn sm" data-take="1">I’ll do it</button>`; }
    else if (o.claim) { line = `${mine ? 'You’ve' : esc(op?.name || 'Someone') + ' has'} got it ${turn(t)}${o.claim.claimed_by && o.claim.claimed_by !== o.id ? `, given by ${esc(who(o.claim.claimed_by))}` : ''} · ${esc(when(o.claim.claimed_at))}.`;
      if (mine || admin()) btn = `<button class="btn alt sm" data-give="1">${mine ? 'Hand it back' : 'Take it off them'}</button>`; }
    else line = `${mine ? 'It’s yours' : `It’s ${esc(op?.name || 'someone')}’s`} ${often(t)}.`;
  }
  const members = D.members.filter(m => m.group_id === t.group_id).map(m => D.players[m.player_id]).filter(Boolean);
  const opts = (sel, first) => `<option value="">${first}</option>` + members.map(p => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(p.id === me() ? p.name + ' (you)' : p.name)}</option>`).join('');
  const adm = !admin() ? '' : `<div class="alloc"><label>Belongs to, ${often(t)}<select class="inp" data-assign="1">${opts(inGroup(t.group_id, t.assigned_to) ? t.assigned_to : '', 'Anyone (first come)')}</select></label>`
    + (d ? '' : `<label>${turn(t)[0].toUpperCase() + turn(t).slice(1)} only<select class="inp" data-today="1">${opts(o?.claim ? o.id : '', 'As usual')}</select></label>`) + '</div>';
  return (line || adm) ? `<h3 class="mgsec">Whose turn</h3>${line ? `<div class="turn"><span>${line}</span>${btn}</div>` : ''}${adm}` : '';
}
$('ch').onchange = async e => {
  const x = e.target, t = D.tasks.find(y => y.id === cur); if (!t || !admin() || (x.dataset.assign == null && x.dataset.today == null)) return;   // only the two allocation lists
  x.disabled = true;
  try {
    if (x.dataset.assign != null) await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ assigned_to: x.value || null }) });
    if (x.dataset.today != null) {
      await C.api(`task_claims?task_id=eq.${t.id}&period=eq.${period(t)}`, { method: 'DELETE' });
      if (x.value) await C.api('task_claims', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id, player_id: x.value }]) });
    }
    C.toast('Saved', 1200);
  } catch { C.toast('Couldn’t save that. Check your connection.', 2400); }
  await load(); openChore(t.id);
};
$('ch').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = D.tasks.find(x => x.id === cur); if (!t) return;
  if (b.dataset.undo2) return undo(t, b, b.dataset.undo2);
  if (b.dataset.steps === 'edit') { editing = t.id; drawChore(); $('chName')?.focus(); return; }
  if (b.dataset.ev2) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (b.dataset.steps === 'cancel') { editing = null; return drawChore(); }
  if (b.dataset.steps === 'save') {
    const name = $('chName').value.trim(), points = Math.round(+$('chPts').value), instructions = $('chSteps').value.trim() || null;
    const every = $('ch').querySelector('[data-ev2][aria-pressed=true]')?.dataset.ev2 || t.every;
    if (!name) return $('chName').focus(); if (!(points >= 1 && points <= 1000)) return $('chPts').focus();
    const w = readWin('ch'); if (!w) return;
    const L = parseLinks($('chLinks').value); if (L.bad) { C.toast(`That link doesn’t look right: ${L.bad}`, 3000); return $('chLinks').focus(); }
    const ch = { name, points, every, instructions, ...w, links: L.links };
    b.disabled = true;
    try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(ch) });
      Object.assign(t, ch); editing = null; C.toast('Chore saved', 1400); }
    catch { C.toast('Couldn’t save them. Check your connection.', 2400); b.disabled = false; return; }
    await load(); return openChore(t.id); }
  if (b.dataset.take) { b.disabled = true;
    try { await C.api('task_claims', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) }); C.toast(`It’s yours ${turn(t)}. Nobody else can take its points.`, 2600); }
    catch { C.toast('Someone got there first', 2200); }
    await load(); return openChore(t.id); }
  if (b.dataset.give) { b.disabled = true;
    try { await C.api(`task_claims?task_id=eq.${t.id}&period=eq.${period(t)}`, { method: 'DELETE' }); C.toast('It’s open to anyone again', 2000); }
    catch { C.toast('Couldn’t reach the database. Try again.', 2400); }
    await load(); return openChore(t.id); }
  if (b.dataset.claim2) { b.disabled = true;
    try { await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) });
      C.toast(inWin(t) ? `+${pts(t.points)}` : `Done. Outside its time (${span(t)}), so no points.`, inWin(t) ? 1800 : 3000); }
    catch (err) { C.toast(doneErr(err, t), 2400); }
    await load(); return openChore(t.id); }
  if (b.id === 'chAdd') { const body = $('chNote').value.trim(), d = doneOf(t); if (!body) return $('chNote').focus(); if (!d) return;
    b.disabled = true;
    try { await C.api('task_notes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id, period: d.period, body }]) }); C.toast('Note added', 1400); }
    catch { C.toast('Couldn’t save the note. Check your connection.', 2400); b.disabled = false; return; }
    await load(); return openChore(t.id); }
  if (b.dataset.dn) {
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Tap again'; setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Delete'; }, 4000); return; }
    b.disabled = true;
    try { await C.api('task_notes?id=eq.' + b.dataset.dn, { method: 'DELETE' }); } catch { C.toast('Couldn’t delete it. Check your connection.', 2400); }
    await load(); return openChore(t.id); }
};
$('dChore').addEventListener('close', () => { if ($('dManage').open && mg) drawManage(); });
$('dChore').addEventListener('close', () => { cur = null; hist = null; editing = null; try { if (history.state?.chore) history.back(); } catch {} });
addEventListener('popstate', () => { if ($('dChore').open) $('dChore').close(); });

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
  const g = D.groups.find(x => x.id === gid), tasks = D.tasks.filter(t => t.group_id === gid && !t.removed_at).sort((a, b) => (a.every > b.every) - (a.every < b.every) || byOrder(a, b));
  const sw = (attr, on, label) => `<input type="checkbox" class="sw" ${attr} ${on ? 'checked' : ''} aria-label="${esc(label)}">`;
  $('mg').innerHTML = (D.groups.length ? `<div class="tabs" role="group" aria-label="Group">${D.groups.map(x => `<button data-mg="${esc(x.id)}" aria-pressed="${x.id === gid}">${esc(x.name)}</button>`).join('')}</div>` : '')
    + `<div class="addrow"><input class="inp" id="mgGName" maxlength="40" placeholder="New group, e.g. Family or Flatmates" autocomplete="off"><button class="btn sm" id="mgGAdd">Add group</button></div>`
    + (!g ? '' : `<h3 class="mgsec">Group name</h3><div class="addrow" style="margin-top:0"><input class="inp" id="mgGRen" maxlength="40" value="${esc(g.name)}" autocomplete="off" aria-label="Group name"><button class="btn alt sm" id="mgGRenGo">Rename</button></div>
    <h3 class="mgsec">Chores in ${esc(g.name)}</h3>
    <ul class="mgl">${tasks.map(t => `<li class="${t.active ? '' : 'off'}"><span class="nm" data-open="${esc(t.id)}" role="button" tabindex="0">${esc(t.name)}<small>${t.every === 'week' ? 'Once a week' : 'Every day'}${t.assigned_to && D.players[t.assigned_to] && inGroup(gid, t.assigned_to) ? ' · ' + esc(D.players[t.assigned_to].name) + '’s' : ''}${t.opens ? ' · ' + span(t) : ''}${t.instructions ? ' · has instructions' : ''}${t.links?.length ? ' · links' : ''}${t.active ? '' : ' · switched off'}</small></span>
      <input class="pts" type="number" inputmode="numeric" min="1" max="1000" value="${t.points}" data-pts="${esc(t.id)}" aria-label="Points for ${esc(t.name)}">
      ${sw(`data-act="${esc(t.id)}"`, t.active, 'Switched on')}<button class="rm" data-del="${esc(t.id)}" data-nm="${esc(t.name)}">Remove</button><p class="why" hidden></p></li>`).join('') || '<li class="note">No chores yet.</li>'}</ul>
    <div class="addrow"><input class="inp" id="mgTName" maxlength="60" placeholder="New chore, e.g. Walk the dog" autocomplete="off">
      <input class="pts" id="mgTPts" type="number" inputmode="numeric" min="1" max="1000" value="10" aria-label="Points">
      <div class="seg" role="group" aria-label="How often"><button data-ev="day" aria-pressed="true">Daily</button><button data-ev="week" aria-pressed="false">Weekly</button></div>
      <button class="btn sm" id="mgTAdd">Add chore</button>
      <textarea class="inp" id="mgTSteps" rows="2" maxlength="1000" placeholder="Instructions (optional): steps or tips everyone sees on the chore’s page"></textarea>
      <div class="addmore">${winFields('mgT')}</div>
      <textarea class="inp" id="mgTLinks" rows="2" placeholder="Links (optional): one per line, a label then the web address"></textarea></div>
    <p class="note" style="text-align:left;margin-top:8px">Tap a chore’s name to open it, where you can edit its name, points, how often, instructions, time and links, and see whose it is, notes and history.</p>
    <h3 class="mgsec">Who’s in ${esc(g.name)}</h3>
    <ul class="mgl">${mg.players.map(p => `<li><span class="av">${C.avatarHTML(p.name, p.avatar)}</span><span class="nm">${esc(p.name)}${p.id === me() ? ' (you)' : ''}<small>${esc(mg.real[p.id] || '')}</small></span>${sw(`data-mem="${esc(p.id)}"`, inGroup(gid, p.id), 'In ' + g.name)}</li>`).join('')}</ul>
    <div class="manage"><button class="rm" id="mgGDel">Delete ${esc(g.name)}</button></div>`);
  $('mgNote').textContent = g ? 'Switching a chore off hides it from the group until you switch it back on. Removing it takes it off the list for good. Either way, points already earned stay in the scores.' : '';
}
const fail = e => { $('mgNote').textContent = e?.status === 403 || e?.status === 401 ? 'The database didn’t accept this phone as an admin. Run the latest supabase.sql, then try again.' : 'Couldn’t save that. Check your connection and try again.'; };
async function act(f) { try { await f(); await load(); drawManage(); } catch (e) { fail(e); await load(); drawManage(); } }
const twice = (b, label, f) => {
  if (!b.classList.contains('sure')) { b.classList.add('sure'); const t = b.textContent; b.textContent = label; setTimeout(() => { b.classList.remove('sure'); b.textContent = t; }, 5000); return; }
  b.disabled = true; act(f);
};
$('mg').onclick = e => {
  const o = e.target.closest('[data-open]'); if (o) return openChore(o.dataset.open);
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mg) { gid = b.dataset.mg; fst().g = gid; C.save(); load().then(drawManage); return; }
  if (b.dataset.ev) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (b.id === 'mgGAdd') { const name = $('mgGName').value.trim(); if (!name) return $('mgGName').focus();
    return act(async () => { const [r] = await C.api('groups', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify([{ name }]) });
      gid = r.id; fst().g = gid; await C.api('group_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, player_id: me() }]) }); }); }
  if (b.id === 'mgGRenGo') { const name = $('mgGRen').value.trim(); if (!name) return $('mgGRen').focus();
    return act(() => C.api('groups?id=eq.' + gid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name }) })); }
  if (b.id === 'mgTAdd') { const name = $('mgTName').value.trim(), points = Math.round(+$('mgTPts').value);
    if (!name) return $('mgTName').focus(); if (!(points >= 1 && points <= 1000)) return $('mgTPts').focus();
    const every = $('mg').querySelector('[data-ev][aria-pressed=true]')?.dataset.ev || 'day', instructions = $('mgTSteps').value.trim() || null;
    const w = readWin('mgT'); if (!w) return;
    const L = parseLinks($('mgTLinks').value); if (L.bad) { C.toast(`That link doesn’t look right: ${L.bad}`, 3000); return $('mgTLinks').focus(); }
    return act(() => C.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, name, points, every, instructions, ...w, links: L.links, sort: Math.max(0, ...D.tasks.filter(t => t.group_id === gid).map(t => t.sort + 1)) }]) })); }
  if (b.dataset.del) {   // two presses; the button stays short and the explanation gets its own line underneath
    const why = b.parentNode.querySelector('.why');
    if (!b.classList.contains('sure')) {
      b.classList.add('sure'); b.textContent = 'Confirm';
      why.textContent = `Tap Confirm to remove “${b.dataset.nm}”. Points already earned from it stay in the scores.`; why.hidden = false;
      clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Remove'; why.hidden = true; }, 5000); return;
    }
    clearTimeout(b._t); b.disabled = true;
    return act(() => C.api('tasks?id=eq.' + b.dataset.del, { method: 'PATCH', body: JSON.stringify({ active: false, removed_at: new Date().toISOString() }) }));
  }
  if (b.id === 'mgGDel') return twice(b, 'Tap again to delete the group and its scores', async () => { await C.api('groups?id=eq.' + gid, { method: 'DELETE' }); gid = null; });
};
$('mg').onkeydown = e => { const o = e.target.closest?.('[data-open]'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openChore(o.dataset.open); } };
$('mg').onchange = e => {
  const x = e.target;
  if (x.dataset.mem) act(() => x.checked
    ? C.api('group_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, player_id: x.dataset.mem }]) })
    : C.api(`group_members?group_id=eq.${gid}&player_id=eq.${x.dataset.mem}`, { method: 'DELETE' }));
  if (x.dataset.act) act(() => C.api('tasks?id=eq.' + x.dataset.act, { method: 'PATCH', body: JSON.stringify({ active: x.checked }) }));
  if (x.dataset.pts) { const n = Math.round(+x.value); if (!(n >= 1 && n <= 1000)) return drawManage();
    act(() => C.api('tasks?id=eq.' + x.dataset.pts, { method: 'PATCH', body: JSON.stringify({ points: n }) })); }
};
$('dManage').addEventListener('close', () => route());   // back to whatever the address shows

// ---------- start ----------
let lastDay;
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
let phases = '';
setInterval(() => {
  if (ukDay() !== lastDay) { lastDay = ukDay(); return load(); }
  // a window opening or closing moves chores between sections: redraw when that happens
  const now = D && view === 'group' ? D.tasks.filter(t => t.group_id === gid && t.active).map(t => t.id + phase(t)).join() : '';
  if (now !== phases) { const was = phases; phases = now; if (was && !drag) paint(); }
}, 30000);
C.start({ paintSub, render: () => paint(), boot() { lastDay = ukDay(); gid = fst().g || null; const m = location.hash.match(/^#g=([0-9a-f-]{36})$/i); if (m) { view = 'group'; gid = m[1]; } paint(); setTimeout(load, 300); setTimeout(() => D && paint(), 2600); } });   // 2.6s: after Core has checked for admin
}
