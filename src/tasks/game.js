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
const since = () => [monday(), dayAdd(ukDay(), -1)].sort()[0];   // this week, and yesterday even on a Monday
const period = () => ukDay();   // every task is daily (weekly ones were retired in v86)
const clock = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const when = iso => { const d = new Date(iso); return d.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) === ukDay()
  ? clock(d) : d.toLocaleDateString([], { weekday: 'short' }) + ' ' + clock(d); };
const whenLong = iso => { const d = new Date(iso); return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + clock(d); };
const dayName = ymd => new Date(ymd + 'T12:00:00Z').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const NOTE = '<svg class="ni" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="1.8" width="10" height="12.4" rx="1.6"/><path d="M5.6 5.6h4.8M5.6 8h4.8M5.6 10.4h3"/></svg>';
const byOrder = (a, b) => (a.sort - b.sort) || String(a.created_at).localeCompare(String(b.created_at));
const pts = n => `${n} point${n === 1 ? '' : 's'}`;
// the time window (UK time): outside it a chore can still be done, but scores no points; the database decides
const hm = x => (x || '').slice(0, 5);
const span = t => t.opens ? `${hm(t.opens)}–${hm(t.closes)}` : '';
const ukNow = () => new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
// which days of the week it's on: one bit a day, Monday = 1 … Sunday = 64; 127 is every day
const DAYN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], DL = ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'];
const dow = (d = ukDay()) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;   // Monday 0
const onDay = (t, d) => !!(((t.days ?? 127) >> dow(d)) & 1);
const onToday = t => onDay(t, ukDay());
const daysText = m => (m = m ?? 127) === 127 ? 'every day' : m === 31 ? 'weekdays' : m === 96 ? 'weekends' : [1, 2, 4, 8, 16, 32, 64].includes(127 - m) ? 'every day but ' + DAYN[Math.log2(127 - m)].slice(0, 3) : DAYN.filter((_, i) => m >> i & 1).map(x => x.slice(0, 3)).join(', ');
const nextOn = t => { for (let k = 1; k <= 7; k++) { const d = dayAdd(ukDay(), k); if (onDay(t, d)) return k === 1 ? 'tomorrow' : DAYN[dow(d)]; } return ''; };
const dayGrid = (m = 127) => `<div class="dgrid" role="group" aria-label="Days it’s on">${DL.map((l, i) => `<button type="button" data-day="${i}" aria-pressed="${!!(m >> i & 1)}" aria-label="${DAYN[i]}">${l}</button>`).join('')}</div>`;
const readDays = box => [...box.querySelectorAll('[data-day]')].reduce((m, b) => m | (b.getAttribute('aria-pressed') === 'true' ? 1 << +b.dataset.day : 0), 0);
// a day button: on or off, but never all off
function toggleDay(b) { const on = b.getAttribute('aria-pressed') === 'true'; if (on && readDays(b.parentNode) === 1 << +b.dataset.day) { C.toast('It needs at least one day', 1400); return; } b.setAttribute('aria-pressed', !on); }
// where a chore stands now: done, active (no window, or inside it), pending (its window opens later) or expired (closed for today)
function phase(t) {
  if (doneOf(t)) return 'done';
  if (!onToday(t)) return 'off';   // not one of its days
  if (!t.opens || inWin(t)) return 'active';
  const n = ukNow(), o = hm(t.opens), c = hm(t.closes);
  if (o > c || n < o) return 'pending';                       // a window past midnight, or one later today
  return 'expired';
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
const LIST = '<svg class="li" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4.2l1.2 1.2L5.4 3M2 8.7l1.2 1.2 2.2-2.4M2.6 13h1.6M7.5 4.4h6.5M7.5 8.8h6.5M7.5 13h6.5"/></svg>';   // steps
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

// ---------- loading ----------
async function load() {
  if (!C.online()) { D = null; return paint('Groups needs the internet.'); }
  if (!navigator.onLine) return offline();
  await flush();   // ticks saved with no signal go first, so what comes back includes them
  try {
    await window.Circles?.load?.(true);   // v111: roles decide who runs which list
    const [groups, members, tasks, done, notes, claims, shifts, stepsDone, away, rewards, rclaims] = await Promise.all([
      C.api('groups?select=id,name,word,owner,points,circle_id&order=created_at'),
      C.api('group_members?select=group_id,player_id,nickname'),
      C.api('tasks?select=id,group_id,name,points,every,days,active,sort,created_at,removed_at,assigned_to,instructions,opens,closes,links,suggested_by,subtasks,cue,mini,launch,step_links&order=sort,created_at'),
      C.api(`task_done?select=task_id,period,player_id,points,done_at,outside,mini&period=gte.${since()}`),
      C.api(`task_notes?select=id,task_id,period,player_id,body,created_at&period=gte.${monday()}&order=created_at`),
      C.api(`task_claims?select=task_id,period,player_id,claimed_by,claimed_at&period=gte.${since()}`),
      C.api(`task_shift?select=task_id,minutes&day=eq.${ukDay()}`).catch(() => []),
      C.api(`task_steps?select=task_id,period,step,player_id,done_at&period=gte.${monday()}`).catch(() => []),
      C.api('away?select=player_id,starts,ends').catch(() => []),   // v108
      C.api('rewards?select=id,group_id,name,cost,active,created_at&order=cost').catch(() => []),
      C.api('reward_claims?select=id,reward_id,group_id,player_id,name,cost,status,made_at,decided_at&order=made_at.desc').catch(() => [])]);
    D = { groups: groups || [], members: members || [], tasks: (tasks || []).sort(byOrder), done: done || [], notes: notes || [], claims: claims || [], steps: stepsDone || [], totals: [], players: D?.players || {}, away: away || [], rewards: rewards || [], rclaims: rclaims || [] };
    // running late: today's moved windows replace the usual ones everywhere; the usual ones stay in o0 and c0 for editing
    for (const t of D.tasks) { t.o0 = t.opens; t.c0 = t.closes; const sh = (shifts || []).find(x => x.task_id === t.id);
      if (sh && t.opens) { t.moved = sh.minutes; t.opens = addm(hm(t.o0), sh.minutes); t.closes = addm(hm(t.c0), sh.minutes); } }
    const mine = D.groups.filter(g => inGroup(g.id));
    if (view === 'group' && !D.groups.some(g => g.id === gid)) { view = 'list'; history.replaceState(null, '', location.pathname); }   // gone, or not yours
    if (!D.groups.some(g => g.id === gid)) gid = [fst().g, ...mine.map(g => g.id), D.groups[0]?.id].find(id => D.groups.some(g => g.id === id)) || null;
    if (view === 'group' && gid) D.totals = (await C.api('rpc/task_totals', { method: 'POST', body: JSON.stringify({ g: gid }) })) || [];
    // on your own, the last few months of what you did, for the streak
    if (view === 'group' && gid && solo()) D.hist = (await C.api(`task_done?select=task_id,period&player_id=eq.${me()}&period=gte.${dayAdd(ukDay(), -120)}`)) || [];
    await needPlayers([...D.members, ...D.done, ...D.notes, ...D.claims, ...D.steps, ...D.totals, ...D.rclaims].map(x => x.player_id));
    stale = null; lastLoad = Date.now(); applyQueue(); saveCopy();
    paint();
    if ($('dChore').open && !editing) drawChore();   // never redraw over the edit form
    if (wantManage && anyBoss()) { wantManage = false; openManage(); }
  } catch (e) { if (netErr(e)) return offline(); paint(D ? '' : 'Couldn’t load your lists. Check your connection.'); }
}
// ---------- no signal: the page keeps working from its last copy on this phone, and ticks wait to be sent ----------
// The copy is kept per player; ticks wait in a queue with the moment they were made, and log_done counts them for
// that moment (at most a day late) once the phone's back online.
const CK = () => 'ff.groups.copy.' + (me() || ''), QK = 'ff.groups.queue';
const queue = () => { try { return JSON.parse(localStorage.getItem(QK)) || []; } catch { return []; } };
const setQueue = q => { try { localStorage.setItem(QK, JSON.stringify(q)); } catch {} };
const mineQ = () => queue().filter(x => x.uid === me());
const netErr = e => !e?.status;   // no answer at all, not a refusal: no signal
let stale = null, lastLoad = 0, wantManage = false;   // stale: showing the copy, saved at this time
function saveCopy() { try { const { hist, ...rest } = D; localStorage.setItem(CK(), JSON.stringify({ at: Date.now(), D: rest })); } catch {} }
const ukDayOf = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
function applyQueue() {   // waiting ticks show as done, marked not sent yet
  for (const x of mineQ()) { const t = D.tasks.find(k => k.id === x.task_id); if (!t) continue;
    const per = ukDayOf(x.at);
    if (!D.done.some(d => d.task_id === t.id && d.period === per)) D.done.push({ task_id: t.id, period: per, player_id: me(), points: x.mini ? 0 : t.points, done_at: x.at, outside: false, pending: true, mini: !!x.mini }); }
}
function offline() {
  if (!D) { try { const c = JSON.parse(localStorage.getItem(CK())); if (c?.D) { D = c.D; lastLoad = c.at; } } catch {} }
  if (!D) return paint('No signal, and nothing saved on this phone yet. Open Groups once with a connection.');
  stale = lastLoad || Date.now(); applyQueue(); paint();
}
function saveTick(t, b, mini) {
  setQueue([...queue(), { task_id: t.id, at: new Date().toISOString(), uid: me(), name: t.name, ...(mini ? { mini: true } : {}) }]);
  applyQueue(); saveCopy(); stale ||= lastLoad || Date.now();
  C.toast('Saved on this phone. It’ll send when you’re back online.', 2600); C.buzz(12);
  paint(); document.querySelector(`[data-t="${t.id}"]`)?.classList.add('pop');
  if ($('dChore').open) drawChore();
}
const WHY = { done: 'someone had already done it', theirs: 'it was someone else’s turn', offday: 'it wasn’t on that day', old: 'it was more than a day late', gone: 'it isn’t there any more' };
let flushing = false;
async function flush() {
  const q = mineQ(); if (flushing || !q.length || !navigator.onLine) return;
  flushing = true; const sent = [], msgs = [];
  for (const x of q) {
    try { const r = await C.api('rpc/log_done', { method: 'POST', body: JSON.stringify({ p_task: x.task_id, p_at: x.at, ...(x.mini ? { p_mini: true } : {}) }) });
      sent.push(x); if (!r?.ok) msgs.push(`${x.name} wasn’t counted: ${WHY[r?.why] || 'the database said no'}`); }
    catch (e) { if (netErr(e)) break; sent.push(x); msgs.push(`${x.name} couldn’t be sent`); }
  }
  setQueue(queue().filter(x => !sent.some(y => y.task_id === x.task_id && y.at === x.at && y.uid === x.uid)));
  flushing = false;
  if (sent.length) C.toast(msgs.length ? msgs.join('. ') + '.' : `Sent ${sent.length === 1 ? 'the tick' : sent.length + ' ticks'} saved with no signal`, msgs.length ? 4200 : 2400);
}
addEventListener('online', () => load());
addEventListener('offline', () => { if (D) { stale = lastLoad || Date.now(); paint(); } });
async function needPlayers(list) {
  const ids = [...new Set(list)].filter(id => id && !D.players[id]);
  if (ids.length) for (const p of (await C.api(`players?select=id,name,avatar&id=in.(${ids.join(',')})`)) || []) D.players[p.id] = p;
}
// what a group calls its list: Tasks unless its organiser picked another word
const WORDS = { tasks: ['task', 'tasks', 'e.g. Walk the dog'], chores: ['chore', 'chores', 'e.g. Walk the dog'], jobs: ['job', 'jobs', 'e.g. Empty the dishwasher'],
  habits: ['habit', 'habits', 'e.g. Read for 20 minutes'], routines: ['routine', 'routines', 'e.g. Morning stretch'] };
const wd = (g = gid) => WORDS[D?.groups.find(x => x.id === g)?.word] || WORDS.tasks;
const w1 = g => wd(g)[0], wN = g => wd(g)[1], cap = s => s[0].toUpperCase() + s.slice(1);
const nW = (n, g) => `${n} ${n === 1 ? w1(g) : wN(g)}`;
// a group of one: no one to share with, so no Mine/Everyone, turns or scoreboard; streaks and a week grid instead
const solo = (g = gid) => { const ms = D.members.filter(m => m.group_id === g); return ms.length === 1 && ms[0].player_id === me(); };
// what someone is called here: their nickname in this group if they have one, else their player name
// whose group: a personal group (owner) is run by its owner; shared ones by the admin. Points can be off.
const grp = g => D?.groups.find(x => x.id === g);
const own = g => !!grp(g)?.owner && grp(g).owner === me();
// v111: a shared list belongs to a circle (circle_id); its admins run it, and people they allow add chores to it
const circ = g => grp(g)?.circle_id ? (window.Circles?.mine() || []).find(c => c.id === grp(g).circle_id) || null : null;
const boss = g => !!grp(g) && !grp(g).owner && (admin() || !!window.Circles?.isAdmin(circ(g)));   // sets points and turns, approves
const anyBoss = () => admin() || D?.groups.some(g => boss(g.id));
const runs = g => own(g) || boss(g) || (!!grp(g) && !grp(g).owner && (circ(g)?.adders || []).includes(me()));   // adds and edits its tasks directly
const showPts = g => grp(g)?.points !== false && !solo(g);
const addm = (x, m) => { const v = +x.slice(0, 2) * 60 + +x.slice(3, 5) + m; return String(Math.floor(v / 60) % 24).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
const nameIn = (id, g = gid) => D.members.find(m => m.group_id === g && m.player_id === id)?.nickname || D.players[id]?.name || 'Someone';
const who = (id, g) => id === me() ? 'You' : nameIn(id, g);
const av = (id, g) => C.avatarHTML(nameIn(id, g), D.players[id]?.avatar);
const inGroup = (g, p = me()) => D.members.some(m => m.group_id === g && m.player_id === p);
const doneOf = t => D.done.find(d => d.task_id === t.id && d.period === period(t));
// steps inside a task (habit stacking): each ticked on its own, a day can be left part-done, and the task is still ticked on its own
const subs = t => t.subtasks || [];
const sLink = (t, i) => (t.step_links || [])[i] || null;   // what step i opens, if anything (v89)
// an "after…" cue: typed with or without the "after", kept without it
// what a tile opens (v86): a web or app link (https only), or a Siri Shortcut by its name. The icons are our own,
// generic ones, picked by the link's site: nothing is fetched to show them, so no other service learns what people open.
const SC = 'shortcuts://run-shortcut?name=';
// v90: app links too (audible://…, music://…, spotify://…), but never the kinds that run code or read files
const NOAPP = new Set(['javascript', 'vbscript', 'data', 'file', 'blob', 'about', 'http', 'ftp', 'ws', 'wss', 'filesystem', 'view-source', 'chrome', 'intent', 'shortcuts']);
const readLaunch = v => { v = v.trim(); if (!v) return { v: null };
  if (v.length > 500) return { bad: 'that link is too long' };
  if (/^https:\/\/[^\s<>"'\\]+$/i.test(v)) return { v };
  if (/^shortcuts:/i.test(v)) {   // a Shortcuts link as it is: run or open one by name, plain or x-callback-url
    const u = 'shortcuts' + v.slice(9);
    return /^shortcuts:\/\/(x-callback-url\/)?(run-shortcut|open-shortcut)\?name=[^\s<>"'\\]+$/.test(u) ? { v: u } : { bad: 'Shortcuts links can run or open a shortcut by its name' }; }
  const m = /^([a-z][a-z0-9+.-]{1,29}):\/\//i.exec(v);
  if (m) { const sc = m[1].toLowerCase();
    if (sc === 'http') return { bad: 'it needs to start https://' };
    if (NOAPP.has(sc) || /[\s<>"'\\]/.test(v)) return { bad: 'that kind of link can’t be used here' };
    return { v: sc + v.slice(sc.length) }; }
  if (/^(javascript|vbscript|data|file|blob|https?|about):/i.test(v)) return { bad: 'that kind of link can’t be used here' };
  const name = v;
  return name.length > 100 ? { bad: 'that Shortcut name is too long' } : { v: SC + encodeURIComponent(name) }; };
const LI = {
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  ear: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10.5 9.5 4 2.5-4 2.5z"/>',
  run: '<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
};
function launchOf(t) {
  const u = t.launch; if (!u) return null;
  if (/^shortcuts:/.test(u)) {   // by name; x-callback-url ones and ones with extra details are shown as the link itself when editing
    let n = ''; try { n = new URL(u).searchParams.get('name') || ''; } catch {}
    const plain = u.startsWith(SC) && !u.slice(SC.length).includes('&');
    return { href: u, name: n, label: /open-shortcut/.test(u) ? 'Open' : 'Run', icon: 'run', sc: true, full: !plain }; }
  if (!/^https:/i.test(u)) {   // an app's own link: the app opens straight away (no new window)
    const sc = u.slice(0, u.indexOf(':')).toLowerCase(), k = { audible: ['Audible', 'ear'], music: ['Music', 'music'], spotify: ['Spotify', 'music'], podcasts: ['Podcasts', 'ear'], pcast: ['Podcasts', 'ear'],
      overcast: ['Overcast', 'ear'], pktc: ['Pocket Casts', 'ear'], youtube: ['YouTube', 'play'], 'vnd.youtube': ['YouTube', 'play'], kindle: ['Kindle', 'out'], headspace: ['Headspace', 'out'], calm: ['Calm', 'out'] }[sc];
    const nm = k ? k[0] : sc[0].toUpperCase() + sc.slice(1, 14);
    return { href: u, name: nm, label: nm, icon: k ? k[1] : 'out', sc: true, app: true, full: true }; }
  let h = ''; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch { return null; }
  const k = [[/^music\.apple\.com$/, 'Music', 'music'], [/(^|\.)spotify\.com$/, 'Spotify', 'music'], [/(^|\.)audible\.[a-z.]+$/, 'Audible', 'ear'],
    [/^podcasts\.apple\.com$/, 'Podcasts', 'ear'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube', 'play'], [/(^|\.)bbc\.co\.uk$/, 'BBC', 'play']].find(x => x[0].test(h));
  return { href: u, name: k ? k[1] : h, label: k ? k[1] : h.split('.').slice(-3).join('.').slice(0, 16), icon: k ? k[2] : 'out' };
}
const launchA = (t, cls, text) => { const l = launchOf(t); if (!l) return '';
  return `<a class="${cls}" href="${esc(l.href)}"${l.sc ? '' : ' target="_blank" rel="noopener noreferrer"'} data-launch="${esc(t.id)}" aria-label="${esc(l.sc && !l.app ? `Run the Shortcut ${l.name}` : `Open ${l.name}`)} for ${esc(t.name)}"><svg viewBox="0 0 24 24" aria-hidden="true">${LI[l.icon]}</svg>${esc(text ? text(l) : l.label)}</a>`; };
const readMini = v => { const x = v.trim().replace(/\s+/g, ' ').slice(0, 60).trim(); return x || null; };
const readCue = v => { const x = v.trim().replace(/^after\s+/i, '').replace(/\s+/g, ' ').slice(0, 60).trim(); return x || null; };
// missed yesterday: a daily task that was on yesterday, existed, and wasn't done (unless you took a Fresh start)
const missedY = t => { if (fst().fresh === ukDay()) return false; const y = dayAdd(ukDay(), -1);
  return onDay(t, y) && (t.created_at || '').slice(0, 10) < y && !D.done.some(d => d.task_id === t.id && d.period === y); };
const stepOf = (t, s) => (D.steps || []).find(r => r.task_id === t.id && r.period === period(t) && r.step === s);
const stepsN = t => subs(t).filter(s => stepOf(t, s)).length;
const canDo = t => { const o = ownerOf(t); return inGroup(t.group_id) && t.active && !t.removed_at && onToday(t) && (!o || o.id === me()); };
function stepList(t, cls) {   // a checklist; untickable ones (not yours, not today) just show
  const can = canDo(t), sol = solo(t.group_id), grip = cls === 'pg' && runs(t.group_id) && subs(t).length > 1;
  return `<ul class="subs ${cls}">${subs(t).map((s, i) => { const r = stepOf(t, s), by = r && !sol && r.player_id !== me() ? ` <em>${esc(who(r.player_id, t.group_id))}</em>` : '';
    return `<li data-s="${i}"${grip ? ' data-drag="s"' : ''}>${can ? `<button class="sub" data-sub="${esc(t.id)}" data-si="${i}" aria-pressed="${!!r}">${C.HAP}` : `<span class="sub" aria-disabled="true" data-on="${!!r}">`}<i>${TICK}</i><span>${esc(s)}${by}</span>${can ? '</button>' : '</span>'}${sLink(t, i) ? launchA({ id: t.id, name: s, launch: sLink(t, i) }, 'launchb sl') : ''}</li>`; }).join('')}</ul>`;
}
async function tickStep(t, s, b) {
  if (!navigator.onLine || stale) { C.toast(`Steps need a signal. You can still tick the whole ${w1(t.group_id)}.`, 2800); return; }
  const p = period(t), x = stepOf(t, s);
  b.disabled = true; C.buzz(8); b.setAttribute('aria-pressed', !x);
  try {
    if (x) { await C.api(`task_steps?task_id=eq.${t.id}&period=eq.${p}&step=eq.${encodeURIComponent(s)}`, { method: 'DELETE' }); D.steps = D.steps.filter(r => r !== x); }
    else { await C.api('task_steps', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id, step: s }]) });
      D.steps.push({ task_id: t.id, period: p, step: s, player_id: me(), done_at: new Date().toISOString() }); }
  } catch (err) { C.toast(err?.status === 409 ? 'Someone’s just ticked that' : err?.status === 403 ? doneErr(err, t) : 'Couldn’t save. Check your connection.', 2400); return load(); }
  // the last step done: the task too, if it's open now (outside its time, it's left for you to decide)
  if (!x && stepsN(t) === subs(t).length && !doneOf(t) && inWin(t) && phase(t) === 'active') {
    try { await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) });
      D.done.push({ task_id: t.id, period: p, player_id: me(), points: t.points, done_at: new Date().toISOString(), outside: false });
      C.toast(`All done: ${t.name}${showPts(t.group_id) ? `, +${pts(t.points)}` : ''}`, 2000); }
    catch (err) { if (err?.status !== 409) C.toast(doneErr(err, t), 2400); }
  }
  saveCopy(); paint(); if ($('dChore').open && !editing) drawChore();
}
// whose turn it is, as the database sees it: today's claim, else the person it's assigned to (if still in the group)
// v108 away mode: while someone's away, a turn that would be theirs is anyone's; their chains and streaks don't break
const awayOf = (p = me()) => D?.away?.find(a => a.player_id === p);
const awayOn = (p = me(), d = ukDay()) => { const a = awayOf(p); return !!a && d >= a.starts && d <= a.ends; };
const dShort = d => new Date(d + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
function rawOwner(t) {   // whose it would be, away or not
  const c = D.claims.find(x => x.task_id === t.id && x.period === period(t)), id = c ? c.player_id : t.assigned_to;
  return id && inGroup(t.group_id, id) ? { id, claim: c || null } : null;
}
function ownerOf(t) { const o = rawOwner(t); return o && !awayOn(o.id) ? o : null; }
const often = t => (t.days ?? 127) === 127 ? 'every day' : 'on ' + daysText(t.days);
const turn = () => 'today';

// ---------- press and hold to move: tiles, group sections and steps ----------
// Hold a tile still for a moment and it lifts; drag it to its new place and let go. Only the tile's body takes the
// hold: its tick box, buttons and links keep their taps, a short tap does what it always did, and moving first is a scroll.
const LD = { on: null, HOLD: 420, SLOP: 8 };
function holdToMove(root, o) {   // o: pick(e) -> the element to move, or null; start(el) -> ctx; drop(ctx)
  let p = null;   // a press that might become a move
  const clear = () => { if (p) { clearTimeout(p.t); p.el.classList.remove('press'); p = null; } };
  root.addEventListener('pointerdown', e => {
    if (LD.on || e.button > 0 || !e.isPrimary) return;
    const el = o.pick(e); if (!el) return;
    p = { el, x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(() => lift(e), LD.HOLD) };
    p.pt = setTimeout(() => p && p.el.classList.add('press'), 120);
  });
  function lift() {
    const { el, id, y } = p; clearTimeout(p.pt); el.classList.remove('press'); p = null;
    swClose(true);
    const ctx = o.start(el); if (!ctx) return;
    const r = el.getBoundingClientRect();
    // the gap it leaves: a dimmed slot where it will land, which moves as the others make room
    const box = el.parentNode, ph = document.createElement('div'); ph.className = 'dph'; ph.setAttribute('aria-hidden', 'true');
    box.classList.add('dbox'); box.append(ph);
    LD.on = { ...ctx, el, ph, box, off: Math.max(4, Math.min(y - r.top, r.height - 4)), o };
    try { el.setPointerCapture(id); } catch {}
    el.classList.add('lift'); document.documentElement.classList.add('moving'); C.buzz(15);
    place(y);
  }
  const sibsOf = d => d.items().filter(x => x !== d.el && !x.classList.contains('dph'));
  function place(y) {
    const d = LD.on, { el, off, ph } = d, sibs = sibsOf(d);
    const at = sibs.find(x => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
    const move = at ? (at !== el.nextElementSibling && at !== el ? () => at.before(el) : null)
      : sibs.length && sibs[sibs.length - 1].nextElementSibling !== el ? () => sibs[sibs.length - 1].after(el) : null;
    if (move) {   // the others slide apart on the snappy spring rather than jumping (FLIP), with a tick per place passed
      const before = new Map(sibs.map(x => [x, x.getBoundingClientRect().top]));
      move();
      for (const x of sibs) { const dy = before.get(x) - x.getBoundingClientRect().top;
        if (dy) x.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: DUR('snappy'), easing: SPR('snappy'), composite: 'add' }); }
      C.buzz(6);
    }
    ph.style.top = el.offsetTop + 'px'; ph.style.height = el.offsetHeight + 'px'; ph.style.left = el.offsetLeft + 'px'; ph.style.width = el.offsetWidth + 'px';
    el.style.transform = ''; d.dy = y - off - el.getBoundingClientRect().top; el.style.transform = `translateY(${d.dy}px) scale(1.03)`;
    const m = d.box.closest('main, .dc'), mr = m?.getBoundingClientRect();   // near an edge: scroll
    if (m) { if (y < mr.top + 48) m.scrollTop -= 10; else if (y > mr.bottom - 48) m.scrollTop += 10; }
  }
  // on the window, not the root: the moving tile changes places in the page, which can drop a pointer capture
  addEventListener('pointermove', e => {
    if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LD.SLOP) clear();   // a scroll, not a hold
    else if (LD.on?.o === o) place(e.clientY);
  });
  const up = () => {
    clear(); const d = LD.on; if (!d || d.o !== o) return;   // several engines share a root: only the one that lifted it drops it
    LD.on = null; document.documentElement.classList.remove('moving');
    LD.swallow = Date.now();   // the click that follows letting go isn't a tap
    // it settles into its slot on the playful spring, then the new order is saved
    const el = d.el; el.style.transform = '';
    const a = el.animate([{ transform: `translateY(${d.dy || 0}px) scale(1.03)` }, { transform: 'none' }], { duration: DUR('play'), easing: SPR('play') });
    d.ph.classList.add('out'); setTimeout(() => { d.ph.remove(); d.box.classList.remove('dbox'); }, 200);
    setTimeout(() => el.classList.remove('lift'), Math.round(DUR('play') * .45));
    setTimeout(() => { a.cancel(); el.classList.remove('lift'); o.drop(d); }, Math.round(DUR('play') * .55));
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', e => { if (p || LD.on) e.preventDefault(); });
}
document.addEventListener('touchmove', e => { if (LD.on || document.querySelector('.swd')) e.preventDefault(); }, { passive: false });   // while moving, the page doesn't scroll
document.addEventListener('click', e => { if (LD.swallow && Date.now() - LD.swallow < 500) { LD.swallow = 0; e.stopPropagation(); e.preventDefault(); } }, true);
const holdPick = (e, item, keep) => { const el = e.target.closest(item); return el && !e.target.closest(keep) ? el : null; };
// ---------- swipe left on a tile or a step (v91, reworked v94) ----------
// Habits: Edit, Pause (Switch on, when paused), Remove. Steps: Edit, Remove. Only for whoever runs the group.
// Left only, and only once the finger is clearly moving sideways, so scrolling, ticking, the Opens pill and press and
// hold keep working. The actions are icons, flush with the screen's edge: the row moves only as far as that needs,
// so its tick box and most of its words stay in view, and it never slides into the page's left margin (it's clipped
// at its own left edge). Each icon grows in as it's uncovered. Past the end the row resists; a long swipe past about
// half the row stretches Remove across it (a tick), and letting go there removes it, with Undo. Tapping Remove does
// the same. A tap on the row, a scroll or a touch anywhere else puts it back.
const SW = { open: null };
const SWI = {   // icons for the actions
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  pause: '<rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/>',
  on: '<path d="M8 5.5v13l11-6.5z"/>',
  rm: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>' };
const SWB = 54;   // each action's width
const SPR = k => getComputedStyle(document.documentElement).getPropertyValue('--spr-' + k).trim() || 'ease-out';
const DUR = k => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dur-' + k)) || 300;
function swSet(o, p) {   // the row at p px from home: the row, its clip, the actions' width and how far they've grown in
  const { li, box, T, gap } = o, f = Math.max(0, Math.min(1, p / Math.max(1, T)));
  li.style.transform = p ? `translateX(${-p}px)` : '';
  li.style.clipPath = p ? `inset(-2px -${p + gap + 40}px -2px ${p}px)` : '';
  li.style.setProperty('--swf', f.toFixed(3));
  box.style.width = (p ? p + gap : 0) + 'px';
}
function swClose(now) {
  const o = SW.open; if (!o) return; SW.open = null;
  const { li, box } = o; li.classList.remove('swd', 'swfull'); swSet(o, 0); box.classList.remove('full');
  const end = () => { if (SW.open?.li === li) return; box.remove(); li.classList.remove('swo'); li.style.clipPath = ''; li.style.removeProperty('--swf'); };
  if (now) end(); else setTimeout(end, DUR('snappy'));
}
function swOpen(li, o) {
  const a = o.acts(li); if (!a?.length) return false;
  swClose(true);
  const box = document.createElement('span'); box.className = 'swa'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Actions');
  box.innerHTML = a.map(([k, label, cls, ic]) => `<button class="${cls || ''}" data-swk="${k}" aria-label="${esc(label)}"><svg viewBox="0 0 24 24" aria-hidden="true">${SWI[ic || k]}</svg>${C.HAP}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); C.buzz(10); o.act(li, b.dataset.swk, b); };   // C.buzz: Android, and iOS before 26.5
  li.append(box); li.classList.add('swo');
  const r = li.getBoundingClientRect(), gap = Math.max(0, Math.round(document.documentElement.clientWidth - r.right)), A = a.length * SWB;
  SW.open = { li, box, gap, A, T: Math.max(24, A - gap), W: r.width, full: a.some(x => x[0] === 'rm') };
  return true;
}
// the row follows the finger with some weight (0.85) until its actions are all showing, then resists; where Remove
// can take the whole row, it follows on (at half speed) towards the long swipe
const SWK = 0.85;
function swPos(raw, o) {
  const r = Math.max(0, raw), T = o.T, reach = T / SWK;
  if (r <= reach) return r * SWK;
  return o.full ? T + (r - reach) * 0.55 : T + Math.min(70, (r - reach) * 0.22);
}
const swFullAt = o => Math.max(o.T + 60, o.W * 0.55);
function swipeRows(root, o) {   // o: pick(e) -> the row, or null; acts(row) -> [[key, label, class, icon]] or null; act(row, key, button, long)
  let s = null;
  root.addEventListener('pointerdown', e => {
    if (LD.on || e.button > 0 || !e.isPrimary || e.target.closest('.swa')) return;
    const li = o.pick(e); if (!li) return;
    s = { li, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, open: SW.open?.li === li };
  });
  addEventListener('pointermove', e => {
    if (!s || e.pointerId !== s.id) return;
    if (LD.on) { s = null; return; }
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { s = null; return; }   // a scroll
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (!s.open && dx > 0) { s = null; return; }   // rightwards on a closed row: nothing
      if (!s.open && !swOpen(s.li, o)) { s = null; return; }
      s.on = true; s.o = SW.open; s.ax = e.clientX; s.li.classList.add('swd'); s.past = s.open; s.long = false; s.v = 0; s.t = e.timeStamp; s.lx = e.clientX;
    }
    const O = s.o, raw = (s.open ? O.T / SWK : 0) - (e.clientX - s.ax), p = swPos(raw, O);
    const dt = Math.max(1, e.timeStamp - s.t); s.v = 0.6 * s.v + 0.4 * (e.clientX - s.lx) / dt; s.t = e.timeStamp; s.lx = e.clientX;
    s.p = p; swSet(O, p);
    const past = p > O.T * 0.5; if (past !== s.past) { s.past = past; C.buzz(8); }   // the detent
    const long = O.full && p > swFullAt(O); if (long !== s.long) { s.long = long; O.box.classList.toggle('full', long); s.li.classList.toggle('swfull', long); C.buzz(long ? 18 : 8); }
  });
  const up = () => {
    const d = s; s = null; if (!d?.on) return;
    d.li.classList.remove('swd'); SW.eat = true;   // letting go isn't a tap (a mouse sends a click after the drag)
    if (d.long && SW.open?.li === d.li) { const b = d.o.box.querySelector('[data-swk=rm]'); return o.act(d.li, 'rm', b, true); }
    const keep = d.v < -0.45 ? true : d.v > 0.45 ? false : d.p > d.o.T * 0.5;   // a flick wins, else where it is
    if (keep && SW.open?.li === d.li) swSet(d.o, d.o.T); else swClose();
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
// a touch anywhere else puts an open row back (and does nothing else); so does a tap on the row itself
document.addEventListener('pointerdown', e => { SW.eat = false; const o = SW.open; if (!o || e.target.closest('.swa') || o.li.contains(e.target)) return; swClose(); LD.swallow = Date.now(); }, true);
document.addEventListener('click', e => { const o = SW.open; if (SW.eat) { SW.eat = false; e.stopPropagation(); e.preventDefault(); return; } if (o && o.li.contains(e.target) && !e.target.closest('.swa')) { e.stopPropagation(); e.preventDefault(); swClose(); } }, true);
addEventListener('scroll', () => { if (SW.open && !SW.open.li.classList.contains('swd')) swClose(); }, true);
// a removed row: Remove sweeps across it, then it folds away on the smooth spring; resolves once it's gone
function swGone(li) {
  return new Promise(res => {
    const o = SW.open?.li === li ? SW.open : null;
    if (o) { o.box.classList.add('full'); li.classList.add('swfull'); swSet(o, Math.max(o.W, o.T)); }
    const h = li.offsetHeight; SW.open = null;
    setTimeout(() => {
      const a = li.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0 }],
        { duration: DUR('smooth'), easing: SPR('smooth'), fill: 'forwards' });
      li.style.overflow = 'hidden'; a.onfinish = res; a.oncancel = res;
    }, o ? 140 : 0);
  });
}
// ---------- the end of the day: the moment the last one's ticked off (once a day, only right after your own tick) ----------
let leftWas = null;
function allDone(left, ts) {
  const was = leftWas; leftWas = left;
  if (left || !was || !ts.length || fst().allDone === ukDay()) return;
  if (!D.done.some(d => d.player_id === me() && Date.now() - new Date(d.done_at) < 90e3)) return;
  fst().allDone = ukDay(); C.save();
  const tmr = dayAdd(ukDay(), 1), next = D.tasks.filter(t => t.active && !t.removed_at && inGroup(t.group_id) && onDay(t, tmr) && mineOrFree(t))
    .sort((a, b) => (a.opens ? mins(hm(a.opens)) : 1e4) - (b.opens ? mins(hm(b.opens)) : 1e4))[0];
  const n = ts.filter(doneOf).length;
  $('winP').innerHTML = `${n} of ${ts.length} done. Every one is a vote for who you’re becoming.`
    + (next ? `<span class="winnext">First tomorrow: <b>${esc(next.name)}</b>${next.opens ? ` at ${hm(next.opens)}` : next.cue ? `, after ${esc(next.cue)}` : ''}</span>` : '');
  C.buzz(25);
  setTimeout(() => C.show($('dWin')), 450);   // let the tick land first
}
// ---------- the page ----------
const SKEL = '<div class="skel" aria-label="Loading" role="status"><i></i><i></i><i></i><i></i><i></i></div>';   // the page's shape while the first copy loads
function paintSub() { $('fDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }); }
function paint(msg) {
  if (SW.open && $('fam').contains(SW.open.li)) swClose(true);   // the rows are about to be redrawn
  if (LD.on) { LD.on.later = true; return; }   // never redraw under a finger mid-move
  const F = $('fam');
  paintFoot();
  paintSub();
  if (view === 'join') { $('bAdd').hidden = true; return paintJoin(F); }
  if (!D) { F.innerHTML = msg ? `<p class="fempty">${esc(msg)}</p>` : SKEL; return; }
  const g = view === 'group' && D.groups.find(x => x.id === gid);
  $('fTitle').textContent = $('tbT').textContent = g ? g.name : 'Today';
  document.body.classList.toggle('ingroup', !!g);
  $('bAdd').hidden = false;
  // the line under the title, like the hub's "2 of 5 solved"
  const live = id => D.tasks.filter(t => t.group_id === id && t.active && !t.removed_at && (onToday(t) || doneOf(t))), mineG = D.groups.filter(x => inGroup(x.id) || admin());
  const left = mineG.reduce((n, x) => n + live(x.id).filter(t => !doneOf(t) && phase(t) !== 'expired').length, 0), gt = g && live(g.id);
  $('fProg').textContent = g ? (gt.length ? `${gt.filter(doneOf).length} of ${gt.length} done` : '')
    : mineG.length ? (left ? `${left} to do` : 'All done') : '';
  allDone(left, mineG.flatMap(x => live(x.id)));
  backTo(g ? 'list' : 'front');
  const n = mineQ().length, offl = stale ? `<p class="offl" role="status"><b>No signal.</b> Showing what was here at ${clock(new Date(stale))}. Ticks are saved on this phone and sent when you’re back online${n ? ` (${n} waiting)` : ''}.</p>` : '';
  if (!g) { paintList(F); if (offl) F.insertAdjacentHTML('afterbegin', offl); return; }
  const sugs = D.tasks.filter(t => t.group_id === gid && t.suggested_by === me() && !t.active && !t.removed_at);
  const member = inGroup(gid), tasks = D.tasks.filter(t => t.group_id === gid && t.active), todays = tasks.filter(t => onToday(t) || doneOf(t));
  // Mine (the default): chores that are yours or anyone's, and what you've done. Everyone: the whole group.
  const one = solo(), all = fst().all === 1 || !member || one;
  const visible = t => { if (all) return true; const d = doneOf(t); if (d) return d.player_id === me(); const o = ownerOf(t); return !o || o.id === me(); };
  const shown = tasks.filter(visible), hidden = tasks.length - shown.length;
  const today = shown.filter(t => phase(t) !== 'off'), offs = shown.filter(t => phase(t) === 'off');
  const paused = runs(gid) ? D.tasks.filter(t => t.group_id === gid && !t.active && !t.removed_at && !t.suggested_by) : [];
  F.innerHTML = offl
    + (member && tasks.length && !one ? `<div class="tabs view" role="group" aria-label="Show"><button data-v="mine" aria-pressed="${!all}">Mine</button><button data-v="all" aria-pressed="${all}">Everyone</button></div>` : '')
    + (!member ? `<p class="note" style="text-align:left">You’re not in this list, so you can see it but not log ${wN()}. ${admin() ? 'Add yourself under Manage.' : ''}</p>` : '')
    + (!tasks.length ? `<div class="fempty"><b>No ${wN()} yet</b>${runs(gid) ? 'Tap + to add one.' : 'Tap + to suggest one to an admin.'}</div>`
      : !shown.length ? `<div class="fempty"><b>Nothing for you right now</b>The rest ${hidden > 1 ? 'are' : 'is'} someone else’s or done. <button class="link" data-v="all">See everyone’s</button></div>`
      // one line down the day: what's done and missed since the morning, now, then what's left by its deadline
      : timeline(today, { yd: yday(tasks, !all), grip: runs(gid), late: true })
        + (offs.length ? `<h2 class="fh" data-sec="off">Not today<span>Other days</span></h2><ul class="chores tlr" data-sec="off">${offs.map(t => tRow(t, {})).join('')}</ul>` : ''))
    + (paused.length ? `<h2 class="fh" data-sec="paused">Paused<span>Swipe one left, or open it, to switch it back on</span></h2><ul class="chores tlr paused" data-sec="paused">${paused.map(t => tRow(t, {})).join('')}</ul>` : '')
    + (sugs.length ? `<p class="sugw">Waiting for an admin: ${sugs.map(t => esc(t.name)).join(', ')}</p>` : '')
    + (one ? streaks() : (showPts(gid) ? scores() + rewardsHTML(g) : '') + (member ? nickRow(g) : ''))
    + (g.owner && own(gid) ? `<p class="nick"><button class="link" id="bOwn">${esc(g.name)} settings</button></p>` : '');
  if (toPaused) { toPaused = false; requestAnimationFrame(() => F.querySelector('h2[data-sec="paused"]')?.scrollIntoView({ block: 'start' })); }
}
// the Groups homepage: every group you're in, with how its chores stand today
function paintList(F) {
  const gs = D.groups.filter(g => inGroup(g.id) || admin());
  const nowHTML = D.groups.some(g => inGroup(g.id)) ? todayPanel() : '';
  const jl = `<p class="nick"><a class="link" href="#join">Got an invite code? Join a circle</a></p>`;
  if (!gs.length) { F.innerHTML = `<div class="fempty"><b>Nothing here yet</b>Tap + to add your first habit, just for you. Or join a group with the invite code you were sent.</div>` + jl; return; }
  // By group already has a section for each of your groups, with Open: the list keeps only any others (the admin's)
  const rest = nowHTML && byGroupOn() ? gs.filter(g => !inGroup(g.id)) : gs;
  const aw = awayOf(), awb = aw && awayOn() ? `<p class="awayb" role="status"><span><b>You’re away</b> until ${esc(dShort(aw.ends))}. Your turns are open to others and your streaks are kept.</span><button class="link" data-awend="1">I’m back</button></p>` : '';
  F.innerHTML = awb + reviewHTML() + nowHTML + (nowHTML && rest.length ? `<h2 class="fh">${rest.length < gs.length ? 'Other groups' : 'Your groups'}</h2>` : '') + (!rest.length ? '' : `<ul class="glist">${rest.map(g => {
    const ts = D.tasks.filter(t => t.group_id === g.id && t.active && !t.removed_at && (onToday(t) || doneOf(t))), left = ts.filter(t => !doneOf(t)), mine = left.filter(t => ownerOf(t)?.id === me()).length;
    const ms = D.members.filter(m => m.group_id === g.id).map(m => D.players[m.player_id]).filter(Boolean);
    const st = (g.owner ? 'Just you · ' : '') + (!ts.length ? `No ${wN(g.id)} yet` : left.length ? `${left.length} of ${nW(ts.length, g.id)} left` : `All ${wN(g.id)} done`);
    return `<li><a class="gcard" href="#g=${esc(g.id)}"><span class="gt"><b>${esc(g.name)}</b><small>${st}${mine ? ` · <span class="mine">${mine} yours</span>` : ''}${inGroup(g.id) ? '' : ' · you’re not in it'}</small></span>
      <span class="avs">${ms.slice(0, 5).map(p => `<span class="av">${av(p.id, g.id)}</span>`).join('')}${ms.length > 5 ? `<span class="av more">+${ms.length - 5}</span>` : ''}</span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></a></li>`; }).join('')}</ul>`);
}
// ---------- steps, one at a time (v89) ----------
// In a habit's editor and the + sheet, steps are a list rather than a text box: tap one for its own small page (its
// words and what it opens), + Add a step for a new one, press and hold to move one. Whoever runs a group can also add
// a step straight from the habit's page. Nothing is saved from the editor until the habit is.
let SE = null;   // the editor on screen: { id, key, rows: [{ t, o }] }
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const seRows = t => subs(t).map((s, i) => ({ t: s, o: sLink(t, i) }));
const linkTag = o => { const l = launchOf({ launch: o }); return l ? `<small class="sto"><svg viewBox="0 0 24 24" aria-hidden="true">${LI[l.icon]}</svg>${esc(l.label)}</small>` : ''; };
function seHTML(id, rows, key) {
  if (!(SE && SE.id === id && SE.key === key)) SE = { id, key, rows: rows.map(r => ({ ...r })) };   // a redraw keeps unsaved changes
  return `<div class="sted" id="${id}">${seList()}</div>`;
}
function seList() {
  const r = SE.rows;
  return (r.length ? `<ul class="stl">${r.map((x, i) => `<li data-se="${i}"${r.length > 1 ? ' data-drag="e"' : ''}><button class="ste" data-sei="${i}" aria-label="Step ${i + 1}: ${esc(x.t)}${x.o ? ', opens something' : ''}. Change it"><span class="stn">${i + 1}</span><span class="stt">${esc(x.t)}</span>${x.o ? linkTag(x.o) : ''}${CHEV}</button></li>`).join('')}</ul>` : '')
    + (r.length < 12 ? `<button class="sadd" data-seadd="1">${PLUS}Add a step</button>` : '<p class="fine">12 steps is the most.</p>');
}
const seDraw = () => { const el = SE && $(SE.id); if (el) el.innerHTML = seList(); };
// in a habit that already exists, every change is saved as it's made (v94: the habit's other fields too)
const seLive = () => SE?.id === 'chSted' && D.tasks.some(x => x.id === SE.key);
async function seCommit() {
  const t = D.tasks.find(x => x.id === SE.key), body = seRead('chSted');
  try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); }
  catch { return C.toast('Couldn’t save the steps. Check your connection.', 2600); }
  Object.assign(t, body); savedTick('steps'); paint(); saveCopy();
}
const seRead = id => { const r = SE && SE.id === id ? SE.rows : [];
  return { subtasks: r.length ? r.map(x => x.t) : null, step_links: r.some(x => x.o) ? r.map(x => x.o || null) : null }; };
function seClick(b) {
  if (b.dataset.sei) { stepOpen({ editor: SE.id }, +b.dataset.sei, b); return true; }
  if (b.dataset.seadd) { stepOpen({ editor: SE.id }, -1, b); return true; }
  return false;
}
const seHold = {
  pick: e => holdPick(e, '.stl li[data-drag]', '.sadd'),
  start: li => ({ ul: li.parentNode, before: [...li.parentNode.children].filter(x => x.dataset.se).map(x => x.dataset.se).join(), items: () => [...li.parentNode.children].filter(x => x.dataset.se) }),
  drop: d => { const idx = [...d.ul.children].filter(x => x.dataset.se).map(x => +x.dataset.se); if (idx.join() === d.before) return seDraw();
    SE.rows = idx.map(i => SE.rows[i]); seDraw();
    // the numbers count over to their new places
    idx.forEach((was, i) => { if (was !== i) $(SE.id)?.querySelector(`[data-se="${i}"] .stn`)?.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: DUR('play'), easing: SPR('play'), delay: 40 * Math.abs(was - i) }); });
    if (seLive()) seCommit(); },
};
// a quiet "saved": a small tick fades in beside the field's label, then away. No message over the page.
function savedTick(key) {
  const el = document.querySelector(`[data-svd="${key}"]`); if (!el) return;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
const SVD = k => `<span class="svd" data-svd="${k}" aria-hidden="true">${TICK}</span>`;
// the step's own sheet (v94): it grows out of the row that was tapped and shrinks back into it, which then shows the
// change. Its words and what it opens save as they're typed; a new step is added when the sheet closes with words in it.
let stCtx = null;   // { editor: id } or { page: taskId }, i (-1 for a new one) and from (the row it grew from)
function stepRows(c) { return c.editor ? SE?.rows : seRows(D.tasks.find(x => x.id === c.page) || {}); }
function stepOpen(where, i, from) {
  const rows = where.editor ? SE.rows : seRows(D.tasks.find(x => x.id === where.page) || {}), x = rows[i] || { t: '', o: null };
  stCtx = { ...where, i, from: from || null, t0: x.t, o0: x.o || null };
  const lo = x.o && launchOf({ launch: x.o });
  $('stpH').textContent = i < 0 ? 'New step' : `Step ${i + 1} of ${rows.length}`;
  $('stp').innerHTML = `<label class="fld" for="stWhat">Step${SVD('st')}</label><input class="inp" id="stWhat" name="hz-step" maxlength="60" value="${esc(x.t)}" placeholder="e.g. Fill water bottle" autocomplete="off" data-1p-ignore enterkeyhint="done">
    <label class="fld" for="stOpen">Opens <small>(optional: a web or app link, or a Siri Shortcut’s name)</small></label><input class="inp" id="stOpen" maxlength="500" value="${esc(x.o ? (lo?.sc && !lo?.full ? lo.name : x.o) : '')}" placeholder="e.g. audible://, a playlist link, or Morning news" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done">
    <p class="fine err" id="stErr" role="alert" hidden></p>
    <p class="fine">Ticking the step and opening its link are separate taps: the link never ticks it.${i < 0 ? ' It’s added when you close this.' : ' Changes save as you type.'}</p>
    ${i < 0 ? '' : '<div class="stdel"><button class="rm" id="stDel">Remove step</button></div>'}`;
  const d = $('dStep'); C.show(d); sheetGrow(d, from);
  if (i < 0) setTimeout(() => $('stWhat')?.focus(), 80);
}
// grow a sheet out of a row: it starts as the row's own shape, where the row is, and opens on the smooth spring
function sheetGrow(d, from) {
  const box = d.getBoundingClientRect(), r = from?.getBoundingClientRect?.();
  if (!r || !r.height) return d.animate([{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: DUR('smooth'), easing: SPR('smooth') });
  const dy = r.top - box.top, cut = Math.max(0, box.height - r.height);
  d.animate([{ transform: `translateY(${dy}px)`, clipPath: `inset(0 ${Math.max(0, box.right - r.right)}px ${cut}px ${Math.max(0, r.left - box.left)}px round 12px)`, opacity: .4 },
    { transform: 'none', clipPath: 'inset(0 0 0 0 round 26px 26px 0 0)', opacity: 1 }], { duration: DUR('smooth'), easing: SPR('smooth') });
}
let stClosing = false;
async function stepClose() {   // save what's there, shrink back into the row, then close
  const d = $('dStep'); if (!d.open || stClosing) return; stClosing = true;
  clearTimeout(stTimer); const ok = await stepCommit(true);
  if (!ok) { stClosing = false; return; }
  const c = stCtx, from = c?.from && document.contains(c.from) ? c.from : null, r = from?.getBoundingClientRect(), box = d.getBoundingClientRect();
  if (r?.height) {
    const a = d.animate([{ transform: 'none', clipPath: 'inset(0 0 0 0 round 26px 26px 0 0)', opacity: 1 },
      { transform: `translateY(${r.top - box.top}px)`, clipPath: `inset(0 ${Math.max(0, box.right - r.right)}px ${Math.max(0, box.height - r.height)}px ${Math.max(0, r.left - box.left)}px round 12px)`, opacity: 0 }],
      { duration: Math.round(DUR('smooth') * .75), easing: SPR('smooth') });
    await new Promise(res => { a.onfinish = res; a.oncancel = res; });
  }
  stClosing = false;
  if (stCtx !== c) return;   // another step was opened while this one shrank away: leave that one open
  d.close();
}
// save the sheet's step: as it's typed (an existing one), or on closing (a new one). false: something needs fixing first.
async function stepCommit(closing) {
  const c = stCtx; if (!c) return true;
  const rows = stepRows(c); if (!rows) return true;
  const name = $('stWhat').value.trim().replace(/\s+/g, ' ').slice(0, 60).trim(), err = $('stErr');
  const bad = (m, f) => { err.textContent = m; err.hidden = false; if (closing) $(f).focus(); return false; };
  if (c.i < 0 && !name) return true;   // a new step left empty: nothing to add
  if (!name) return closing ? bad('A step needs some words.', 'stWhat') : false;
  if (rows.some((r, j) => j !== c.i && r.t === name)) return bad('There’s already a step with those words.', 'stWhat');
  const La = readLaunch($('stOpen').value); if (La.bad) return bad(`That link: ${La.bad}. Use a web link (https://…), an app link (like audible://…) or a Shortcut’s name.`, 'stOpen');
  err.hidden = true;
  if (c.i >= 0 && rows[c.i]?.t === name && (rows[c.i]?.o || null) === (La.v || null)) return true;   // nothing changed
  if (c.i < 0) { if (!closing) return true; rows.push({ t: name, o: La.v }); c.i = rows.length - 1; } else rows[c.i] = { t: name, o: La.v };
  if (c.editor) { seDraw(); if (seLive()) await seCommit(); }
  else { const t = D.tasks.find(x => x.id === c.page); if (!t || !await stepsPut(t, rows)) return false; }
  if (!closing) savedTick('st');
  if (c.from && !document.contains(c.from)) c.from = document.querySelector(c.editor ? `#${c.editor} [data-se="${c.i}"]` : `#ch .subs [data-s="${c.i}"], #fam .chore[data-t="${c.page}"] .subs [data-s="${c.i}"]`);
  return true;
}
// save a habit's steps now (from its page, Today, a swipe or Undo); then?.() runs after it's saved
async function stepsPut(t, rows, then) {
  const body = { subtasks: rows.length ? rows.map(r => r.t) : null, step_links: rows.some(r => r.o) ? rows.map(r => r.o || null) : null };
  try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); }
  catch { C.toast('Couldn’t save the step. Check your connection.', 2400); return false; }
  Object.assign(t, body); then?.();
  if ($('dChore').open && cur === t.id && editing !== t.id) drawChore(); paint(); saveCopy(); return true;
}
let stTimer = 0;
$('stp').addEventListener('input', () => { if (!stCtx || stCtx.i < 0) return; clearTimeout(stTimer); stTimer = setTimeout(() => stepCommit(false), 500); });
$('stp').onclick = async e => { const b = e.target.closest('button'); if (!b || b.id !== 'stDel') return;
  const c = stCtx; if (!c || c.i < 0) return; clearTimeout(stTimer);
  const rows = stepRows(c), back = rows.map(r => ({ ...r })); rows.splice(c.i, 1);
  stCtx = null; $('dStep').close();
  if (c.editor) { const ed = SE; seDraw(); if (seLive()) seCommit();
    C.toast('Step removed', 5000, { label: 'Undo', fn: () => { if (SE !== ed) return; SE.rows = back; seDraw(); if (seLive()) seCommit(); } }); }
  else { const t = D.tasks.find(x => x.id === c.page); if (t) stepGone(t, back, rows); } };
$('stp').onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); stepClose(); } };
$('stDone').onclick = () => stepClose();
$('dStep').addEventListener('cancel', e => { e.preventDefault(); stepClose(); });
$('dStep').addEventListener('click', e => { if (e.target === $('dStep')) { e.stopImmediatePropagation(); stepClose(); } }, true);   // the dimmed page behind: close, saving
// the close event comes a moment after close(): if another step's sheet opened in that gap, it's that step's now
$('dStep').addEventListener('close', () => { if (!$('dStep').open) stCtx = null; });
// ---------- the weekly review (v86): on Sunday and Monday, one quiet card on Today, for the groups you run ----------
// What slipped most in the last 7 days (change it, pause it or keep it), and a habit you keep doing outside its time
// (move the window to when you actually do it: real past ticks beat the plan). Each part is put away for the week once answered.
let rev = null, revFor = '';   // rev: the last 14 days' ticks, fetched once on a review day
const revWeek = () => { const t = ukDay(), d = dow(t); return d === 6 ? t : d === 0 ? dayAdd(t, -1) : null; };   // the Sunday it's about
const revSt = () => { const w = revWeek(), r = fst().rev; return r && r.w === w ? r : (fst().rev = { w }); };
async function revLoad() {
  const w = revWeek(); if (!w || revFor === w || stale) return; revFor = w;
  try { rev = (await C.api(`task_done?select=task_id,period,done_at&period=gte.${dayAdd(ukDay(), -14)}&limit=2000`)) || []; paint(); } catch { revFor = ''; }
}
const fmt = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function revFind() {
  const today = ukDay(), mineT = D.tasks.filter(t => t.active && !t.removed_at && !t.suggested_by && inGroup(t.group_id) && runs(t.group_id));
  const did = new Set(rev.map(r => r.task_id + r.period));
  let slip = null;
  for (const t of mineT) {
    const days = [1, 2, 3, 4, 5, 6, 7].map(i => dayAdd(today, -i)).filter(d => onDay(t, d) && (t.created_at || '').slice(0, 10) < d);
    const miss = days.filter(d => !did.has(t.id + d)).length;
    if (days.length >= 3 && miss >= 2 && (!slip || miss / days.length > slip.miss / slip.of || (miss / days.length === slip.miss / slip.of && miss > slip.miss))) slip = { t, miss, of: days.length };
  }
  let move = null;
  for (const t of mineT) {
    if (!t.o0 || !(hm(t.o0) < hm(t.c0))) continue;   // timed, and not overnight
    const o = mins(hm(t.o0)), c = mins(hm(t.c0)), w = c - o;
    const at = rev.filter(r => r.task_id === t.id).map(r => mins(new Date(r.done_at).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }))).sort((a, b) => a - b);
    const out = at.filter(m => m < o || m > c).length;
    if (at.length < 4 || out * 2 < at.length) continue;   // only when it's mostly done outside its time
    const med = at[at.length >> 1], no = Math.max(0, Math.min(1440 - w - 1, Math.round((med - w / 2) / 15) * 15));
    if (no !== o && (!move || out > move.out)) move = { t, med, o: fmt(no), c: fmt(no + w), out, n: at.length };
  }
  return { slip, move };
}
function reviewHTML() {
  const w = revWeek(); if (!w || !D) return '';
  if (!rev || revFor !== w) { revLoad(); return ''; }
  const st = revSt(), { slip, move } = revFind();
  const a = slip && !st.slip && slip.t, b = move && !st.move && move.t;
  if (!a && !b) return '';
  return `<section class="review" aria-label="Your week"><h2>Your week<small>${dow(ukDay()) === 6 ? 'Sunday' : 'Monday'} review</small></h2>`
    + (a ? `<div class="rvp"><p><b>${esc(a.name)}</b> slipped most: missed ${slip.miss} of ${slip.of} days. Make it easier, or put it down for now?</p>
      <div class="rva"><button class="btn sm" data-rv="edit" data-rt="${esc(a.id)}">Change it</button><button class="btn alt sm" data-rv="pause" data-rt="${esc(a.id)}">Pause it</button><button class="link" data-rv="keep">Keep it</button></div></div>` : '')
    + (b ? `<div class="rvp"><p>You usually do <b>${esc(b.name)}</b> around ${fmt(move.med)}, outside its ${span({ opens: b.o0, closes: b.c0 })}. Move it to when you actually do it?</p>
      <div class="rva"><button class="btn sm" data-rv="move" data-rt="${esc(b.id)}" data-ro="${move.o}" data-rc="${move.c}">Move to ${move.o}–${move.c}</button><button class="link" data-rv="nomove">Not now</button></div></div>` : '')
    + '</section>';
}
async function revAct(b) {
  const k = b.dataset.rv, t = D.tasks.find(x => x.id === b.dataset.rt), st = revSt();
  if (k === 'keep') { st.slip = 1; C.save(); C.toast('Kept. Never miss twice.', 1800); return paint(); }
  if (k === 'nomove') { st.move = 1; C.save(); return paint(); }
  if (!t) return;
  if (k === 'edit') { st.slip = 1; C.save(); paint(); await openChore(t.id); return editMode(true); }
  b.disabled = true;
  const body = k === 'pause' ? { active: false } : { opens: b.dataset.ro, closes: b.dataset.rc };
  try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); }
  catch { b.disabled = false; return C.toast('Couldn’t change it. Check your connection.', 2400); }
  if (k === 'pause') st.slip = 1; else st.move = 1; C.save();
  C.toast(k === 'pause' ? `Paused ${t.name}. Switch it back on from its group’s page.` : `Moved: ${t.name} is now ${b.dataset.ro}–${b.dataset.rc}`, 2800);
  load();
}
// ---------- joining with a code: #join=ABC234 from a shared link or QR, or typed in ----------
let joinCode = '', joinMsg = '', joining = false;
function paintJoin(F) {
  $('fTitle').textContent = $('tbT').textContent = 'Join a circle'; $('fProg').textContent = ''; backTo('list');
  F.innerHTML = `<div class="joinf"><p class="note" style="text-align:left;margin:0 0 14px">Type the 6-letter code someone in the circle shared, or open the link they sent.</p>
    <input class="inp" id="jnIn" maxlength="7" value="${esc(joinCode)}" placeholder="ABC234" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Invite code">
    <button class="btn" id="jnGo" style="margin-top:12px" ${joining ? 'disabled' : ''}>${joining ? 'Joining…' : 'Join'}</button>
    <p class="note" id="jnMsg" role="status" style="margin-top:12px">${esc(joinMsg)}</p></div>`;
}
async function tryJoin(auto) {
  if (joining) return;
  // a new phone has to pick a player name first; Core asks, then we carry on
  if (!C.store().profileSynced || !C.store().auth?.uid) { if (auto) { joinMsg = 'Pick your player name first, then you’ll join.'; paint(); setTimeout(() => view === 'join' && tryJoin(true), 1500); } return; }
  const code = joinCode.replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) { joinMsg = 'Codes are 6 letters and numbers.'; return paint(); }
  joining = true; joinMsg = ''; paint();
  try {
    const r = await C.api('rpc/join_group', { method: 'POST', body: JSON.stringify({ p_code: code }) });
    joining = false;
    if (r?.ok && r.circle) { C.toast(`You’re in ${r.name}`, 2200); joinCode = ''; history.replaceState(null, '', location.pathname); view = 'list'; route(); return window.Circles?.open(r.circle); }   // v108: a circle's code works here too
    if (r?.ok) { C.toast(`You’re in ${r.name}`, 2200); fst().g = r.group; C.save(); gid = r.group; fromList = false; history.replaceState(null, '', '#g=' + r.group); return route(); }
    joinMsg = r?.why === 'locked' ? 'Too many wrong codes. Try again in an hour.' : 'That code didn’t work. Check it, or ask for a new one: codes last 14 days.';
  } catch { joining = false; joinMsg = 'Couldn’t reach the server. Check your connection.'; }
  paint();
}
$('fam').addEventListener('input', e => { if (e.target.id === 'jnIn') joinCode = e.target.value.toUpperCase(); });
$('fam').addEventListener('keydown', e => { if (e.target.id === 'jnIn' && e.key === 'Enter') { e.preventDefault(); tryJoin(); } });
// ---------- the timeline: the day so far, a line for now, then what's left in opening order ----------
// The time on the left is when a task opens (or, once done, when it was done); when it closes is under its name.
// A task with no set time is due by bedtime: midnight, and comes last.
const mins = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const hhmm = iso => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const minsLeft = t => { const n = mins(ukNow()); return t.closes ? (mins(hm(t.closes)) - n + 1440) % 1440 || 1440 : 1440 - n; };
const dur = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8l8 8M16 8l-8 8"/></svg>';
const mineOrFree = t => { const d = doneOf(t); if (d) return d.player_id === me() || !ownerOf(t); const o = ownerOf(t); return !o || o.id === me(); };
function tRow(t, o) {
  const g = t.group_id, d = doneOf(t), ph = phase(t), mem = inGroup(g), ow = !d && ownerOf(t), theirs = ow && ow.id !== me();
  const n = d ? D.notes.filter(x => x.task_id === t.id && x.period === d.period).length : 0;
  const quick = mem && ph === 'active' && !theirs && inWin(t) && !(t.instructions || '').trim() && !(t.links || []).length;
  const meta = [];
  if (o.pill) meta.push(`<span class="pill">${esc(D.groups.find(x => x.id === g)?.name || '')}</span>`);
  let tm = '', box, cls = '';
  if (d) {
    tm = hhmm(d.done_at); cls = ' got';
    box = `<span class="tick${d.player_id === me() ? ' me' : ''}${d.mini ? ' mini' : ''}" role="img" aria-label="Done by ${esc(who(d.player_id, g))}${d.mini ? ', the two-minute version' : ''}">${TICK}</span>`;
    meta.push(d.player_id === me() ? 'Done' : esc(who(d.player_id, g)));
    if (d.mini) meta.push('<span class="minid">two-minute version</span>');
    if (d.pending) meta.push('<span class="moved">not sent yet</span>');
    else if (showPts(g)) meta.push(pts(d.points));
  } else {
    if (showPts(g)) meta.push(pts(t.points));
    if (t.moved && ph !== 'off') meta.push(`<span class="moved">moved ${dur(t.moved)} later</span>`);
    if (ph === 'off') { cls = ' later'; meta.push(`back ${nextOn(t)}`); }
    else if (ph === 'expired') { tm = hm(t.opens); cls = ' miss'; meta.push(`<span class="late">missed</span> · closed at ${hm(t.closes)}`); }
    else {
      // the left column is when it opens; under the name, when it closes
      const m = minsLeft(t), closes = t.closes && `closes at ${hm(t.closes)}${m > 1440 - mins(ukNow()) ? ' tomorrow' : ''}`;
      tm = !t.opens ? (t.cue ? 'after' : 'by bed') : ph === 'active' ? 'open' : hm(t.opens);
      if (t.cue) meta.push(`<span class="cue">${t.opens ? 'after ' : ''}${esc(t.cue)}</span>`);
      if (ph === 'pending') { cls = ' later'; meta.push(closes); }
      else if (m <= 60) meta.push(`<span class="late">${t.closes ? `closes in ${m} min` : `${m} min left`}</span>`);   // the last hour: red, whatever kind it is
      else if (closes || !t.cue) meta.push(closes || 'any time before midnight');
      if (missedY(t)) meta.push('<span class="again">missed yesterday · today counts</span>');
    }
    if (theirs) meta.push(`${esc(nameIn(ow.id, g))}’s ${ow.claim ? esc(turn(t)) : esc(often(t))}`);
    else if (ow) meta.push('<span class="mine">yours</span>');
    box = ph === 'off' ? '<span class="bx"></span>'   // not one of its days: nothing to tap but the row
      : ph === 'expired' ? `<span class="bx x" role="img" aria-label="Missed">${CROSS}</span>`
      : theirs ? `<span class="bx av" aria-hidden="true">${av(ow.id, g)}</span>`
      : quick ? `<button class="go do bx" data-quick="${esc(t.id)}" aria-label="Mark ${esc(t.name)} done">${TICK}${C.HAP}</button>`
      : mem ? `<button class="go bx" data-see="${esc(t.id)}" aria-label="Open ${esc(t.name)}"></button>` : '<span class="bx"></span>';
  }
  const sn = subs(t).length, sd = sn && stepsN(t), can = sn && !d && mem && !theirs && ph === 'active', inl = can && !!(fst().stepsOpen || {})[t.id];
  if (t.launch && !d && mem && ph !== 'off' && t.active) meta.push(launchA(t, 'launchb'));
  if (t.mini && !d && mem && !theirs && ph === 'active' && t.active) meta.push(`<button class="minib" data-mini="${esc(t.id)}" aria-label="Do the two-minute version: ${esc(t.mini)}">2 min${C.HAP}</button>`);
  if (can) meta.push(`<button class="stepsb" data-tfold="${esc(t.id)}" aria-expanded="${inl}" aria-label="${sd} of ${sn} steps done: ${inl ? 'hide' : 'show'} them">${LIST}${sd}/${sn}${CHEV}</button>`);
  else if (sn) meta.push(`<span class="stepsn${sd === sn ? ' all' : ''}" aria-label="${sd} of ${sn} steps done">${LIST}${sd}/${sn}</span>`);
  if (n) meta.push(`<span class="nn" aria-label="${n} note${n > 1 ? 's' : ''}">${NOTE}${n > 1 ? n : ''}</span>`);
  return `<li class="chore${cls}" data-t="${esc(t.id)}"${o.grip ? ' data-drag="t"' : ''} tabindex="0" aria-label="${esc(t.name)}: open${o.grip ? '. Press and hold to move' : ''}"><span class="tm">${tm}</span>${box}<span class="ct"><b>${esc(t.name)}</b><small>${meta.map(x => `<span>${x}</span>`).join('')}</small>${inl ? stepList(t, 'inl') : ''}</span>`
    + (d && d.player_id === me() ? `<button class="undo" data-undo="${esc(t.id)}">Undo</button>` : '')
    + '</li>';
}
function timeline(ts, o = {}) {
  const nm = mins(ukNow()), past = [], soon = [], bed = [];
  for (const t of ts) {
    const d = doneOf(t), ph = phase(t);
    if (d) past.push([mins(hhmm(d.done_at)), t]);
    else if (ph === 'expired') past.push([mins(hm(t.opens)), t]);
    else if (ph === 'off') continue;
    else if (!t.closes) bed.push(t);
    else soon.push(t);
  }
  past.sort((a, b) => a[0] - b[0] || byOrder(a[1], b[1]));
  // by opening time; one open since last night (opens after now) counts as having opened yesterday
  const op = t => { const o = mins(hm(t.opens)); return phase(t) === 'active' && o > nm ? o - 1440 : o; };
  const gi = t => D.groups.findIndex(g => g.id === t.group_id);
  soon.sort((a, b) => op(a) - op(b) || byOrder(a, b)); bed.sort((a, b) => gi(a) - gi(b) || byOrder(a, b));
  // only the untimed ones can be put in an order of your own: the rest go by the clock
  const ul = (k, list, grip) => list.length ? `<ul class="chores tlr" data-sec="${k}">${list.map(t => tRow(t, { pill: o.pill, grip: grip && list.length > 1 })).join('')}</ul>` : '';
  const left = soon.length + bed.length;
  return `<div class="tl">${o.yd || ''}${ul('past', past.map(x => x[1]))}`
    + `<div class="nowl${o.quiet ? ' quiet' : ''}" role="separator" aria-label="Now, ${ukNow()}"><span class="tm">${o.quiet ? '' : ukNow()}</span><i></i>${o.late && (lateCan(ts).length || ts.some(t => t.moved)) && !late ? '<button class="link lateb" id="bLate">Running late?</button>' : ''}</div>`
    + (o.late && late ? latePanel(ts) : '')
    + ul('soon', soon) + ul('bed', bed, o.grip)
    + (!left ? `<p class="tlend">${past.length ? 'Nothing left for today' : 'Nothing set for today'}</p>` : '') + '</div>';
}
// running late: move your own timed tasks later, for today only. The database decides what moves (run_late);
// this mirrors it for the preview: yours, timed, not done, not closed yet, never past midnight.
let toPaused = false;   // set by Today's paused link: the group's page opens at its Paused list
let late = 0;   // 0 closed · -1 open · 30, 60 or 120: the move chosen
const lateCan = ts => ts.filter(t => t.active && !t.removed_at && t.o0 && hm(t.o0) < hm(t.c0) && onToday(t) && inGroup(t.group_id) && !doneOf(t)
  && (own(t.group_id) || ownerOf(t)?.id === me()) && mins(hm(t.closes)) > mins(ukNow()) && 1439 - mins(hm(t.c0)) > (t.moved || 0));
function latePanel(ts) {
  const can = lateCan(ts), by = late > 0 ? late : 0, moved = ts.some(t => t.moved);
  const to = t => Math.min((t.moved || 0) + by, 1439 - mins(hm(t.c0)));
  return `<div class="latep"><b>Running late?</b><small>Move your timed ${wN(ts[0]?.group_id)} later, for today only. Anything missed stays missed.</small>`
    + (can.length ? `<div class="tabs view" role="group" aria-label="How much later">${[30, 60, 120].map(m => `<button data-late="${m}" aria-pressed="${by === m}">${m < 60 ? '+30 min' : m === 60 ? '+1 hour' : '+2 hours'}</button>`).join('')}</div>`
      + (by ? `<ul class="latel">${can.map(t => `<li><b>${esc(t.name)}</b> ${hm(t.opens)}–${hm(t.closes)} → <b>${addm(hm(t.o0), to(t))}–${addm(hm(t.c0), to(t))}</b></li>`).join('')}</ul>` : '')
      : `<p class="fine">Nothing of yours can move: only your own timed ones that are still to come.</p>`)
    + `<div class="acts">${moved ? '<button class="link" id="lateBack">Put today’s times back</button>' : ''}<button class="btn alt sm" data-late="0">Cancel</button>${can.length ? `<button class="btn sm" id="lateGo"${by ? '' : ' disabled'}>Move them</button>` : ''}</div></div>`;
}
async function runLate(b, m) {
  b.disabled = true;
  try { const n = await C.api('rpc/run_late', { method: 'POST', body: JSON.stringify({ p_minutes: m }) });
    C.toast(m ? (n ? `Moved ${n} later for today` : 'Nothing could move') : 'Today’s times are back as usual', 2200); late = 0; }
  catch { C.toast('Couldn’t move them. Check your connection.', 2400); b.disabled = false; return; }
  load();
}
// yesterday, closed: what was missed, plainly. Nothing can be done about it now: tapping the line puts it behind you (a fresh start).
function yday(ts, mineOnly) {
  const y = dayAdd(ukDay(), -1);
  const doneY = t => D.done.find(x => x.task_id === t.id && x.period === y);
  const ownY = t => { const c = D.claims.find(x => x.task_id === t.id && x.period === y), id = c ? c.player_id : t.assigned_to; return id && inGroup(t.group_id, id) ? id : null; };
  const on = ts.filter(t => t.active && onDay(t, y) && (t.created_at || '').slice(0, 10) <= y && (!t.removed_at || t.removed_at.slice(0, 10) > y))
    .filter(t => { if (!mineOnly) return true; const d = doneY(t); if (d) return d.player_id === me() || !ownY(t); const o = ownY(t); return !o || o === me(); });
  if (!on.length) return '';
  const miss = on.filter(t => !doneY(t)), day = new Date(y + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  const names = miss.slice(0, 3).map(t => esc(t.name)).join(', ') + (miss.length > 3 ? ` and ${miss.length - 3} more` : '');
  const fresh = miss.length && fst().fresh === ukDay();
  if (miss.length && !fresh) return `<button class="yday bad" data-fresh="1" aria-label="Yesterday: ${miss.length} missed. Tap to put ${miss.length === 1 ? 'it' : 'them'} behind you"><span class="tm"></span>`
    + `<span class="bx x" aria-hidden="true">${CROSS}</span><span class="ct"><b>Yesterday: <span class="late">${miss.length} missed</span></b><small>${names} · ${on.length - miss.length} of ${on.length} done</small><small class="fresh">Tap to put ${miss.length === 1 ? 'it' : 'them'} behind you</small></span></button>`;
  // v94: once seen, either line can be put away for the day (×); the fresh start is a small card, not a timeline row
  if (fst().ydHide === ukDay()) return '';
  return fresh ? `<div class="ydcard"><span class="ct"><b>Fresh start</b><small>Yesterday’s ${miss.length} missed ${miss.length === 1 ? 'is' : 'are'} behind you. Today counts.</small></span><button class="ydx" data-ydx="1" aria-label="Put this away for today">${CROSS}</button></div>`
    : `<div class="yday"><span class="tm"></span><span class="tick me" aria-hidden="true">${TICK}</span><span class="ct"><b>Yesterday: all ${on.length} done</b><small>Nothing missed</small></span><button class="ydx" data-ydx="1" aria-label="Put this away for today">${CROSS}</button></div>`;
}
// the Groups homepage: today across every group you're in, mine and anyone's
// By group: each group's section folds away to its heading and a one-line summary (remembered on this phone)
const shut = () => fst().shut || (fst().shut = {});
function groupFold(g, ts, grip, quiet) {
  const open = !shut()[g.id], left = ts.filter(t => !doneOf(t) && !['expired', 'off'].includes(phase(t))).length;
  const miss = ts.filter(t => !doneOf(t) && phase(t) === 'expired').length, done = ts.filter(t => doneOf(t)).length;
  const sum = [left ? `${left} left` : 'nothing left', miss ? `<span class="late">${miss} missed</span>` : '', done ? `${done} done` : ''].filter(Boolean).join(' · ');
  return `<section class="gsec" data-g="${esc(g.id)}"${grip ? ' data-drag="g"' : ''}><h3 class="nowg"><button class="fold" data-gfold="${esc(g.id)}" aria-expanded="${open}">${CHEV}<span>${esc(g.name)}</span>${open ? '' : `<small>${ts.length ? sum : 'nothing today'}</small>`}</button>`
    + `<a class="gopen" href="#g=${esc(g.id)}" aria-label="Open ${esc(g.name)}">${CHEV}</a></h3>${open ? timeline(ts, { quiet }) : ''}</section>`;
}
// your own order for the By group sections: press and hold a heading to move it (kept on this phone, for whoever plays here)
const gOrder = gs => { const o = fst().gorder || [], at = id => { const i = o.indexOf(id); return i < 0 ? 1e6 : i; };
  return gs.map((g, i) => [g, i]).sort((a, b) => (at(a[0].id) - at(b[0].id)) || (a[1] - b[1])).map(x => x[0]); };
const gsecs = box => [...box.querySelectorAll(':scope > .gsec')];
holdToMove($('fam'), {
  pick: e => { const h = holdPick(e, '.gsec[data-drag] > .nowg', '.gopen'); return h && h.parentNode; },   // the heading; › still opens the group
  start: sec => { const box = sec.parentNode; $('fam').classList.add('gdrag');   // every section shows just its heading while one moves
    return { box, before: gsecs(box).map(x => x.dataset.g).join(), items: () => gsecs(box) }; },
  drop: d => { $('fam').classList.remove('gdrag'); const ids = gsecs(d.box).map(x => x.dataset.g);
    if (ids.join() !== d.before) { fst().gorder = ids; C.save(); } paint(); },
});
const byGroupTabs = () => new Set(D.members.filter(m => m.player_id === me()).map(m => m.group_id)).size > 1
  && D.tasks.filter(t => t.active && !t.removed_at && inGroup(t.group_id) && onToday(t) && mineOrFree(t)).length > 1;
const byGroupOn = () => new Set(D.members.filter(m => m.player_id === me()).map(m => m.group_id)).size > 1 && fst().nowBy === 'group'
  && D.tasks.filter(t => t.active && !t.removed_at && inGroup(t.group_id) && onToday(t) && mineOrFree(t)).length > 1;   // the By time / By group tabs show
function todayPanel() {
  const many = new Set(D.members.filter(m => m.player_id === me()).map(m => m.group_id)).size > 1;
  const all = D.tasks.filter(t => t.active && !t.removed_at && inGroup(t.group_id));
  const ts = all.filter(t => onToday(t) && mineOrFree(t));
  const yd = yday(all, true);
  // two ways to see it: one line by time, or a line for each group
  const byGroup = byGroupOn();   // By group: the time on the now line shows once, on the first open section
  const body = !ts.length ? yd + `<div class="nownone"><b>Nothing set for today</b>Enjoy the day off.</div>`
    : byGroup ? (yd ? `<div class="tl ydonly">${yd}</div>` : '') + (gs => { let seen = false; return gs.map(g => { const q = seen; if (!shut()[g.id]) seen = true; return groupFold(g, ts.filter(t => t.group_id === g.id), gs.length > 1, q); }).join(''); })(gOrder(D.groups.filter(g => inGroup(g.id))))
    : timeline(ts, { pill: many, yd, late: true });
  const timed = D.tasks.some(t => t.active && !t.removed_at && inGroup(t.group_id) && t.opens) || pushState === 'on';
  const pz = D.groups.filter(g => inGroup(g.id) && runs(g.id)).map(g => [g, D.tasks.filter(t => t.group_id === g.id && !t.active && !t.removed_at && !t.suggested_by).length]).filter(x => x[1]);
  const pzl = pz.length ? `<p class="pzl">${PAUSE}<span>${pz.map(([g, n]) => `<a href="#g=${esc(g.id)}" data-pz="1">${n} paused${many ? ` in ${esc(g.name)}` : ''}</a>`).join(' · ')}</span></p>` : '';
  return (byGroupTabs() ? `<div class="tabs view" role="group" aria-label="Show Today"><button data-nowby="time" aria-pressed="${!byGroup}">By time</button><button data-nowby="group" aria-pressed="${byGroup}">By group</button></div>` : '') + body + pzl;
}
// ---------- reminders: a push notification when a timed task opens ----------
const VAPID = 'BBiXyKapL-kz00b-l6_ZeBzzNjKG6uLKzOcDXtsHg9DHND-vIWX7nRWwhOQBnD4cQeuICM-Sig0J1oUl45lNS4s';
let pushState = '';   // '' checking · none · install (iPhone: add to Home Screen first) · denied · off · on
const swReg = () => navigator.serviceWorker.getRegistration(new URL(C.ROOT, location.href).href);
async function checkPush() {
  if (!('serviceWorker' in navigator) || !window.Notification) pushState = /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'none';
  else if (!('PushManager' in window)) pushState = /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'install' : 'none';
  else if (Notification.permission === 'denied') pushState = 'denied';
  else {
    const sub = await (await swReg())?.pushManager.getSubscription().catch(() => null);
    pushState = sub ? 'on' : 'off';
    if (sub) saveSub(sub).catch(() => {});   // keep the server's copy current, and with whoever's playing on this phone now
  }
  if (D && view === 'list') paint();
}
const saveSub = sub => { const j = sub.toJSON(); return C.api('rpc/push_on', { method: 'POST', body: JSON.stringify({ e: j.endpoint, k: j.keys.p256dh, a: j.keys.auth }) }); };
// the ••• menu is the suite's (core.js); Manage opens here, and says how many suggestions are waiting
const manageSub = g => (n => n ? `${n} suggestion${n > 1 ? 's' : ''} waiting` : 'Members, tasks and invites')(D ? D.tasks.filter(t => t.suggested_by && !t.active && !t.removed_at && (!g || t.group_id === g.id) && !grp(t.group_id)?.owner).length : 0);
// the big title scrolls away with the page; the bar then shows it small
// v94: the + button tucks smaller while the list scrolls down, and comes back as soon as it scrolls up
let lastY = 0;
document.querySelector('main.fam').addEventListener('scroll', e => { const y = e.target.scrollTop; $('tbar').classList.toggle('scrolled', y > 76);
  if (Math.abs(y - lastY) > 6) { $('bAdd').classList.toggle('tuck', y > lastY && y > 40); lastY = y; } }, { passive: true });
// reminders live in Settings (the suite's Settings page, opened from •••); Groups adds the row when it opens
function remindSet() {
  const tip = 'A nudge when a timed task opens, on this phone';
  const row = (sub, btns) => `<div class="set"><span>Reminders<small>${sub}</small></span>${btns}</div>`;
  if (pushState === 'on') return row(`On. ${tip}. <button class="link" id="pushTest"${Date.now() - testAt < 15000 ? ' disabled' : ''}>Send a test</button>`, '<button class="btn alt sm" id="pushOff">Turn off</button>');
  if (pushState === 'off') return row(tip, '<button class="btn alt sm" id="pushOn">Turn on</button>');
  if (pushState === 'install') return row('On iPhone, add this app to your Home Screen and open it from there, then turn reminders on here.', '');
  if (pushState === 'denied') return row('Notifications are switched off for this app in your phone’s settings.', '');
  return '';
}
const drawSet = () => { $('setGame').innerHTML = remindSet() + awaySet(); };
// v108 away mode, in Settings: a date range; turns go to anyone, reminders stop, streaks are kept
function awaySet() {
  if (!D || !C.store().profile) return '';
  const a = awayOf(), now = ukDay();
  if (a && a.ends >= now) return `<div class="set"><span>Away<small>${a.starts > now ? `From ${esc(dShort(a.starts))} to ${esc(dShort(a.ends))}` : `Until ${esc(dShort(a.ends))}`}. Your turns are open to others, reminders stop and your streaks are kept.</small></span><button class="btn alt sm" data-awend="1">${a.starts > now ? 'Cancel' : 'I’m back'}</button></div>`;
  return `<div class="set"><span>Away<small>Going away? Your turns open up to others, reminders stop and your streaks are kept.</small></span></div>
    <div class="awrow"><label>From<input type="date" class="inp" id="awFrom" value="${now}" min="${now}"></label><label>Until<input type="date" class="inp" id="awTo" value="${dayAdd(now, 6)}" min="${now}"></label><button class="btn sm" id="awayGo">Set</button></div>`;
}
async function awayGo(b) {
  const f = $('awFrom').value, t = $('awTo').value;
  if (!f || !t || t < f) return C.toast('The end date is before the start.', 2000);
  if ((new Date(t) - new Date(f)) / 864e5 > 92) return C.toast('Up to about 3 months at a time.', 2000);
  b.disabled = true;
  try { await C.api('away?on_conflict=player_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ player_id: me(), starts: f, ends: t }]) });
    C.toast(`Away until ${dShort(t)}`, 1800); await load(); }
  catch { C.toast('Couldn’t save that. Check your connection.', 2400); }
  drawSet();
}
async function awayEnd(b) {   // back early: the days already away stay kept, so streaks don't break over them
  const a = awayOf(), y = dayAdd(ukDay(), -1); if (!a) return; b.disabled = true;
  try {
    if (a.starts <= y) await C.api('away?player_id=eq.' + me(), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ends: y }) });
    else await C.api('away?player_id=eq.' + me(), { method: 'DELETE' });
    C.toast('Welcome back', 1400); await load();
  } catch { C.toast('Couldn’t save that. Check your connection.', 2400); }
  if ($('setGame')) drawSet();
}
$('setGame').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'awayGo') return awayGo(b);
  if (b.dataset.awend) return awayEnd(b);
  if (b.id === 'pushOn') await pushOn(b); else if (b.id === 'pushOff') await pushOff(b); else if (b.id === 'pushTest') await pushTest(b); else return;
  drawSet();
};
async function pushOn(b) {
  b.disabled = true;
  try {
    const p = await Notification.requestPermission();
    if (p !== 'granted') { pushState = p === 'denied' ? 'denied' : 'off'; return paint(); }
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(VAPID.replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0)) });
    await saveSub(sub); pushState = 'on'; C.toast('Reminders on', 1400);
  } catch { C.toast('Couldn’t turn reminders on. Try again.', 2400); }
  paint();
}
let testAt = 0;   // the menu redraws, so the rest between tests is kept here, not on the button
async function pushTest(b) {
  b.disabled = true; testAt = Date.now();
  try { const n = await C.api('rpc/push_test', { method: 'POST', body: '{}' });
    C.toast(n ? 'Sent. It should arrive in a few seconds.' : 'Wait half a minute between tests.', 2600); }
  catch { C.toast('Couldn’t send a test. Check your connection.', 2400); }
  setTimeout(() => { b.disabled = false; }, 15000);
}
async function pushOff(b) {
  b.disabled = true;
  try { const sub = await (await swReg())?.pushManager.getSubscription(); if (sub) { await C.api('rpc/push_off', { method: 'POST', body: JSON.stringify({ e: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); C.nudgeOff(); }   // v104: the puzzle nudge used the same address
    pushState = 'off'; C.toast('Reminders off', 1400); }
  catch { C.toast('Couldn’t turn reminders off. Try again.', 2400); }
  paint();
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
  const m = location.hash.match(/^#g=([0-9a-f-]{36})$/i), j = location.hash.match(/^#join(?:=([A-Za-z0-9-]{0,12}))?$/i);
  if (j) { view = 'join'; joinCode = (j[1] || '').toUpperCase(); joinMsg = ''; paint(); if (joinCode) tryJoin(true); return; }
  view = m ? 'group' : 'list';
  if (m && m[1] !== gid) { gid = m[1]; if (D) D.totals = []; }
  if (m) { fst().g = gid; C.save(); }
  if (D) paint(); load();
}
addEventListener('hashchange', () => { if (/^#g=/.test(location.hash)) fromList = true; else fromList = false; route(); });
// days as YYYY-MM-DD, counted in UTC so clocks going forward or back never skip one
const dayAdd = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a group of one: your streak (days in a row with every daily one done) and this week, a square a day
function streaks() {
  const daily = D.tasks.filter(t => t.group_id === gid && t.active && !t.removed_at);
  const hist = [...(D.hist || []), ...D.done.filter(d => d.player_id === me())];
  const did = d => new Set(hist.filter(h => h.period === d && daily.some(t => t.id === h.task_id)).map(h => h.task_id)).size;
  const need = d => daily.filter(t => (t.created_at || '').slice(0, 10) <= d && onDay(t, d)).length;   // only what existed that day
  const full = d => need(d) > 0 && did(d) >= need(d);
  const today = ukDay();
  let n = 0, d = full(today) ? today : dayAdd(today, -1);
  for (let k = 0; k < 120; k++, d = dayAdd(d, -1)) { if (!need(d) || (awayOn(me(), d) && !full(d))) continue; if (!full(d)) break; n++; }   // a day with nothing set, or away, doesn't break it
  const mon = monday();
  const cells = [...'MTWTFSS'].map((l, i) => { const day = dayAdd(mon, i), q = need(day), f = day > today || !q ? 0 : Math.min(1, did(day) / q);
    return `<span class="wd${day === today ? ' now' : ''}${day > today || !q ? ' later' : ''}" aria-label="${new Date(day + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}: ${day > today ? 'to come' : q ? `${Math.min(did(day), q)} of ${q}` : 'nothing set'}"><i style="height:${Math.round(f * 100)}%"></i>${f === 1 ? TICK : ''}</span><small>${l}</small>`; });
  return `<h2 class="fh">Your streak<span>Every daily ${w1()} done</span></h2>
    <div class="streak"><b>${n}</b><span>day${n === 1 ? '' : 's'} in a row${n ? '' : ' so far'}</span></div>
    <h2 class="fh">This week<span>${(k => k ? `${k} full day${k === 1 ? '' : 's'}` : '')([0, 1, 2, 3, 4, 5, 6].map(i => dayAdd(mon, i)).filter(d => d <= today && full(d)).length)}</span></h2>
    <div class="wk">${cells.map(c => `<div>${c}</div>`).join('')}</div>`;
}
const tG = id => D.tasks.find(t => t.id === id)?.group_id;
function scores() {
  const k = board === 'week' ? 'week' : 'total';
  const rows = D.members.filter(m => m.group_id === gid).map(m => ({ id: m.player_id, n: 0 }));
  for (const t of D.totals) { const r = rows.find(x => x.id === t.player_id); if (r) r.n = +t[k] || 0; }
  rows.sort((a, b) => b.n - a.n || nameIn(a.id).localeCompare(nameIn(b.id)));
  if (!rows.length) return '';
  return `<h2 class="fh">Scores<span>${board === 'week' ? 'Since Monday' : 'Since the start'}</span></h2>
    <div class="tabs" role="group" aria-label="Scores"><button data-b="week" aria-pressed="${board === 'week'}">This week</button><button data-b="all" aria-pressed="${board !== 'week'}">All time</button></div>
    <ol class="lb">${rows.map((r, i) => { const p = D.players[r.id];
      const rk = i && rows[i - 1].n === r.n ? rows.findIndex(x => x.n === r.n) + 1 : i + 1;
      return `<li${r.id === me() ? ' class="me"' : ''}><span class="rk">${rk}</span><span class="av">${av(r.id)}</span><span class="nm">${esc(nameIn(r.id))}${rk === 1 && r.n ? '<span class="crown" aria-label="leading">★</span>' : ''}</span><span class="sc"><b>${r.n}</b> pts</span></li>`; }).join('')}</ol>`;
}
// ---------- v108 rewards: the organiser sets them; members spend points on them; the organiser approves ----------
function rewardsHTML(g) {
  if (g.owner) return '';
  const rs = D.rewards.filter(r => r.group_id === g.id && r.active), cl = D.rclaims.filter(c => c.group_id === g.id), adm = boss(g.id), member = inGroup(g.id);
  if (!rs.length && !adm && !cl.some(c => c.player_id === me())) return '';
  const earned = +(D.totals.find(x => x.player_id === me())?.total || 0), bal = earned - cl.filter(c => c.player_id === me() && c.status !== 'no').reduce((a, c) => a + c.cost, 0);
  const waiting = cl.filter(c => c.status === 'waiting'), recent = cl.filter(c => c.player_id === me() && (c.status === 'waiting' || Date.now() - new Date(c.decided_at) < 14 * 864e5));
  return `<h2 class="fh">Rewards<span>${member ? `You have ${bal} point${bal === 1 ? '' : 's'} to spend` : 'What points can buy'}</span></h2>`
    + (adm && waiting.length ? `<ul class="rwl rwq">${waiting.map(c => `<li><span class="av">${av(c.player_id)}</span><span class="rwt"><b>${esc(nameIn(c.player_id))}</b> would like <b>${esc(c.name)}</b><small>${c.cost} points · ${esc(when(c.made_at))}</small></span><span class="rwa"><button class="btn sm" data-rwyes="${esc(c.id)}">Approve</button><button class="btn alt sm" data-rwno="${esc(c.id)}">Decline</button></span></li>`).join('')}</ul>` : '')
    + (rs.length ? `<ul class="rwl">${rs.map(r => `<li><span class="rwt"><b>${esc(r.name)}</b><small>${r.cost} points</small></span>${member ? (bal >= r.cost ? `<button class="btn sm" data-rwclaim="${esc(r.id)}" data-cost="${r.cost}">Claim</button>` : `<span class="rwneed">${r.cost - bal} more</span>`) : ''}${adm ? `<button class="rm" data-rwrm="${esc(r.id)}">Remove</button>` : ''}</li>`).join('')}</ul>`
      : `<p class="note" style="text-align:left">No rewards yet. Add one below, like “Choose Friday’s film”: members spend their points on them, and you approve each claim.</p>`)
    + (recent.length ? `<ul class="rwmine">${recent.map(c => `<li>${c.status === 'waiting' ? `Waiting for an admin: <b>${esc(c.name)}</b> <button class="link" data-rwback="${esc(c.id)}">Take back</button>` : c.status === 'yes' ? `Approved: <b>${esc(c.name)}</b>. Enjoy!` : `Declined: <b>${esc(c.name)}</b>. Your points are back.`}</li>`).join('')}</ul>` : '')
    + (adm ? `<div class="rwadd"><input class="inp" id="rwName" maxlength="60" placeholder="New reward" aria-label="New reward"><input class="inp" id="rwCost" type="number" inputmode="numeric" min="1" max="100000" placeholder="Points" aria-label="Points it costs"><button class="btn sm" id="rwAdd">Add</button></div>` : '');
}
const sure = (b, label, f) => { if (!b.classList.contains('sure')) { const was = b.textContent; b.classList.add('sure'); b.textContent = label; setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = was; } }, 5000); return; } f(); };
async function rewardAct(b) {
  const rpc = (f, body) => C.api('rpc/' + f, { method: 'POST', body: JSON.stringify(body) });
  try {
    if (b.dataset.rwclaim) return sure(b, `Spend ${b.dataset.cost}?`, async () => { b.disabled = true;
      const r = await rpc('claim_reward', { r: b.dataset.rwclaim });
      C.toast(r?.ok ? 'Claimed. An admin will approve it.' : { points: 'Not enough points for that yet.', many: 'You have 3 claims waiting already.' }[r?.why] || 'That reward isn’t available.', 2400);
      if (r?.ok) C.sfx?.('good'); await load(); });
    if (b.dataset.rwback) { await C.api('reward_claims?id=eq.' + b.dataset.rwback, { method: 'DELETE' }); C.toast('Taken back. Your points are back.', 1800); return load(); }
    if (b.dataset.rwyes || b.dataset.rwno) { b.disabled = true; await rpc('decide_claim', { c: b.dataset.rwyes || b.dataset.rwno, ok: !!b.dataset.rwyes }); C.toast(b.dataset.rwyes ? 'Approved' : 'Declined: their points are back', 1600); return load(); }
    if (b.dataset.rwrm) return sure(b, 'Tap again to remove', async () => { await C.api('rewards?id=eq.' + b.dataset.rwrm, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: false }) }); await load(); });
    if (b.id === 'rwAdd') {
      const name = $('rwName').value.trim(), cost = Math.round(+$('rwCost').value);
      if (!name) { C.toast('Name the reward first', 1600); return $('rwName').focus(); }
      if (!(cost >= 1 && cost <= 100000)) { C.toast('How many points does it cost?', 1800); return $('rwCost').focus(); }
      await C.api('rewards', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, name, cost }]) }); C.toast('Reward added', 1400); return load();
    }
  } catch { C.toast('Couldn’t do that. Check your connection.', 2400); load(); }
}
// the admin's Manage button lives in a bar pinned to the foot of the screen, on the list and in each group
function paintFoot() { $('fFoot').hidden = true; }   // Manage now sits at the end of the page, not under your thumb
const manageLink = g => !anyBoss() ? '' : `<p class="nick"><button class="link" id="bManage">${g ? `Manage ${esc(g.name)}` : 'Manage chores'}${(n => n ? ` · ${n} suggested` : '')(D.tasks.filter(t => t.suggested_by && !t.active && !t.removed_at && (!g || t.group_id === g.id) && !grp(t.group_id)?.owner).length)}</button></p>`;

const famClick = async e => {
  const b = e.target.closest('button');
  if (!b) { if (e.target.closest('a[data-pz]')) toPaused = true; if (e.target.closest('a[href]')) return; const li = e.target.closest('.chore'); if (li) openChore(li.dataset.t); return; }
  if (b.dataset.b) { board = b.dataset.b; return paint(); }
  if (b.dataset.rwclaim || b.dataset.rwback || b.dataset.rwyes || b.dataset.rwno || b.dataset.rwrm || b.id === 'rwAdd') return rewardAct(b);
  if (b.dataset.awend) return awayEnd(b);
  if (b.dataset.v) { fst().all = b.dataset.v === 'all' ? 1 : 0; C.save(); return paint(); }
  if (b.dataset.gfold) { const m = shut(); if (m[b.dataset.gfold]) delete m[b.dataset.gfold]; else m[b.dataset.gfold] = 1; C.save(); return paint(); }
  if (b.dataset.tfold) { const m = fst().stepsOpen || (fst().stepsOpen = {}); if (m[b.dataset.tfold]) delete m[b.dataset.tfold]; else m[b.dataset.tfold] = 1; C.save(); return paint(); }
  if (b.dataset.sub) { const t = D.tasks.find(x => x.id === b.dataset.sub); return t && tickStep(t, subs(t)[+b.dataset.si], b); }
  if (b.dataset.quick) { const t = D.tasks.find(x => x.id === b.dataset.quick); return t && quickDone(t, b); }
  if (b.dataset.mini) { const t = D.tasks.find(x => x.id === b.dataset.mini); return t && quickDone(t, b, true); }
  if (b.dataset.nick) { nicking = true; paint(); const i = $('nkIn'); i?.focus(); i?.select(); return; }
  if (b.id === 'nkNo') { nicking = false; return paint(); }
  if (b.id === 'nkGo') return saveNick(b);
  if (b.id === 'jnGo') return tryJoin();
  if (b.id === 'pushOn') return pushOn(b);
  if (b.id === 'pushOff') return pushOff(b);
  if (b.id === 'pushTest') return pushTest(b);
  if (b.dataset.nowby) { fst().nowBy = b.dataset.nowby; C.save(); return paint(); }
  if (b.id === 'bManage') return openManage();
  if (b.id === 'bOwn') return openOwn();
  if (b.id === 'bLate') { late = -1; return paint(); }
  if (b.dataset.late) { late = +b.dataset.late || 0; return paint(); }
  if (b.id === 'lateGo') return runLate(b, late);
  if (b.id === 'lateBack') return runLate(b, 0);
  if (b.dataset.rv) return revAct(b);
  if (b.dataset.fresh) { fst().fresh = ukDay(); C.save(); return paint(); }
  if (b.dataset.ydx) { const card = b.closest('.ydcard, .yday'); fst().ydHide = ukDay(); C.save();
    if (!card) return paint(); const a = card.animate([{ opacity: 1, height: card.offsetHeight + 'px' }, { opacity: 0, height: '0px', marginTop: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }], { duration: DUR('smooth'), easing: SPR('smooth'), fill: 'forwards' }); card.style.overflow = 'hidden'; a.onfinish = () => paint(); return; }
  // Chores are marked done only on their own page, where the instructions are, so Open goes there.
  if (b.dataset.see) return openChore(b.dataset.see);
  const t = D.tasks.find(x => x.id === b.dataset.undo); if (t) undo(t, b);
};
$('fam').onclick = famClick;
$('fam').onkeydown = e => { const li = e.target.closest?.('.chore'); if (li && e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openChore(li.dataset.t); } };

// done in one tap: the circle fills straight away, the database decides the rest
async function quickDone(t, b, mini) {
  if (!navigator.onLine || stale) return saveTick(t, b, mini);
  b.disabled = true; b.classList.add('ing'); C.buzz(12);
  try {
    await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id, ...(mini ? { mini: true } : {}) }]) });
    if (mini || showPts(t.group_id)) C.toast(mini ? 'Two-minute version done. The chain holds.' : `+${pts(t.points)}`, mini ? 2200 : 1600);
    D.done.push({ task_id: t.id, period: period(t), player_id: me(), points: mini ? 0 : t.points, done_at: new Date().toISOString(), outside: false, mini: !!mini });
    paint(); document.querySelector(`[data-t="${t.id}"]`)?.classList.add('pop');
  } catch (err) { if (netErr(err)) return saveTick(t, b, mini); C.toast(doneErr(err, t), 2400); b.disabled = false; b.classList.remove('ing'); }
  load();
}
// your name in this group: "Dad" in Dog care, still Fearless Raccoon in the puzzles
let nicking = false;
function nickRow(g) {
  const mine = D.members.find(m => m.group_id === g.id && m.player_id === me())?.nickname || '';
  return nicking ? `<div class="nickf"><label class="fld" for="nkIn">Your name in ${esc(g.name)}</label><div class="addrow" style="margin-top:0"><input class="inp" id="nkIn" maxlength="24" value="${esc(mine)}" placeholder="${esc(D.players[me()]?.name || 'e.g. Dad')}" autocomplete="off"><button class="btn alt sm" id="nkNo">Cancel</button><button class="btn sm" id="nkGo">Save</button></div><p class="fine">Leave it empty to use your player name. Only this group sees it.</p></div>`
    : `<p class="nick"><button class="link" data-nick="1">Your name in ${esc(g.name)}: <b>${esc(nameIn(me(), g.id))}</b> · Change</button></p>`;
}
async function saveNick(b) {
  const v = $('nkIn').value.trim() || null; b.disabled = true;
  try { await C.api(`group_members?group_id=eq.${gid}&player_id=eq.${me()}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nickname: v }) });
    const m = D.members.find(x => x.group_id === gid && x.player_id === me()); if (m) m.nickname = v; nicking = false; C.toast('Saved', 1200); paint(); }
  catch { C.toast('Couldn’t save that. Check your connection.', 2400); b.disabled = false; }
}
$('fam').addEventListener('keydown', e => { if (e.target.id === 'nkIn' && e.key === 'Enter') { e.preventDefault(); $('nkGo')?.click(); } });
function doneErr(err, t) {
  if (err.status === 409) return 'Someone’s already done that one';
  if (err.status === 403) { const o = ownerOf(t); return o && o.id !== me() ? `That one’s ${nameIn(o.id, t.group_id)}’s ${o.claim ? turn(t) : often(t)}` : `That ${w1(t.group_id)} is switched off`; }
  return 'Couldn’t save. Check your connection.';
}
// Undo takes two presses: the first says what will happen, the second does it.
async function undo(t, b, p = period(t)) {
  const d = D.done.find(x => x.task_id === t.id && x.period === p) || hist?.find(x => x.period === p); if (!d) return;
  if (d.pending) { setQueue(queue().filter(x => !(x.task_id === t.id && x.uid === me() && ukDayOf(x.at) === d.period)));
    D.done = D.done.filter(x => x !== d); saveCopy(); C.toast(`Undone: ${t.name}`, 1600); paint(); if ($('dChore').open) drawChore(); return; }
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

// ---------- press and hold to reorder the untimed ones (whoever runs the group) ----------
holdToMove($('fam'), {
  pick: e => holdPick(e, '.chore[data-drag]', 'button, a, input, textarea, .bx, .subs, .undo'),   // the tile's body, never its box or buttons
  start: li => runs(gid) ? { ul: li.parentNode, before: [...li.parentNode.children].map(x => x.dataset.t).join(), items: () => [...li.parentNode.querySelectorAll(':scope > [data-t]')] } : null,
  drop: async d => {
    const ids = [...d.ul.children].filter(x => x.dataset.t).map(x => x.dataset.t);
    if (ids.join() === d.before) { if (d.later) paint(); return; }
    // the section's chores take their new order within the places they already hold in the group's order;
    // every other chore keeps its place, and the whole group is numbered afresh so nothing ties
    const all = D.tasks.filter(t => t.group_id === gid).sort(byOrder), next = [...ids], ch = [];
    all.map(t => { if (!ids.includes(t.id)) return t; const id = next.shift(); return D.tasks.find(x => x.id === id); })
      .forEach((t, i) => { if (t.sort !== i) { t.sort = i; ch.push(t); } });
    D.tasks.sort(byOrder); paint();
    try { await Promise.all(ch.map(t => C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sort: t.sort }) }))); }
    catch { C.toast('Couldn’t save the order. Check your connection.', 2400); load(); }
  },
});

// ---------- a chore's own page ----------
let cur = null, hist = null, chainP = null, celeb = null, cheered = new Set();   // cheered: chores you've cheered (task:period)   // chainP: the periods it was done in, the last 12 weeks
let _unused_chain;   // the chore showing, and its recent days: [{ period, player_id, points, done_at, notes }]
async function openChore(id) {
  const t = D.tasks.find(x => x.id === id); if (!t) return;
  cur = id; hist = null; chainP = null;
  C.api(`cheers?select=ref&from_id=eq.${me()}&kind=eq.done`).then(r => { cheered = new Set((r || []).map(x => x.ref)); if (cur === id && editing !== id) drawChore(); }).catch(() => {});
  if (!$('dChore').open) { C.show($('dChore')); try { history.pushState({ chore: id }, ''); } catch {} }
  drawChore();
  try {
    const [done, notes, ch] = await Promise.all([
      C.api(`task_done?select=period,player_id,points,done_at,outside,mini&task_id=eq.${id}&order=period.desc&limit=14`),
      C.api(`task_notes?select=id,task_id,period,player_id,body,created_at&task_id=eq.${id}&order=created_at&limit=300`),
      C.api(`task_done?select=period,mini&task_id=eq.${id}&period=gte.${dayAdd(ukDay(), -84)}&limit=200`).catch(() => null)]);
    if (cur !== id) return;
    chainP = ch ? new Map(ch.map(x => [x.period, !!x.mini])) : null;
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
  const noteLi = n => `<li><span class="av">${av(n.player_id, t.group_id)}</span><span class="nb"><span class="nh"><b>${esc(who(n.player_id, t.group_id))}</b> <small>${esc(when(n.created_at))}</small></span>${esc(n.body)}</span>${n.player_id === me() || boss(t.group_id) ? `<button class="rm" data-dn="${esc(n.id)}">Delete</button>` : ''}</li>`;
  const now = period(t), past = (hist || []).filter(h => h.period !== now);
  $('chH').textContent = t.name; $('chT').textContent = t.name;
  $('chMore').hidden = !runs(t.group_id) || editing === t.id; $('chDone').hidden = editing !== t.id; chMenu(false);
  const P = showPts(t.group_id);
  $('ch').innerHTML = (editing === t.id ? '<p class="chmeta edm">Changes save as you make them</p>' : `<p class="chmeta"><span>${P ? pts(t.points) + ' · ' : ''}${daysText(t.days)}${t.cue ? ', after ' + esc(t.cue) : ''}${t.opens ? ', ' + span(t) + (t.moved ? ` (moved ${dur(t.moved)} later today)` : '') : ''}${t.active ? '' : t.suggested_by ? ' · suggested, waiting for the organiser' : ' · switched off'}</span></p>`) + `
    ${editing === t.id || !t.launch || t.removed_at ? '' : `<p class="launchp">${launchA(t, 'btn alt sm', l => l.sc && !l.app ? `Run “${l.name}”` : `Open ${l.name}`)}</p>`}
    ${editing === t.id ? '' : chainHTML(t)}
    ${steps(t)}
    ${subs(t).length && editing !== t.id ? `<h3 class="mgsec">Steps <small>${stepsN(t)} of ${subs(t).length}</small></h3>${stepList(t, 'pg')}` : ''}
    ${editing !== t.id && runs(t.group_id) && !t.removed_at && subs(t).length < 12 ? `${subs(t).length ? '' : '<h3 class="mgsec">Steps</h3>'}<button class="sadd" data-seaddp="1">${PLUS}Add a step</button>` : ''}
    <div class="chcard${d ? ' got' : ''}">${d
      ? `<span class="av">${av(d.player_id, t.group_id)}</span><span class="cw"><small>Today · done by</small><b>${esc(who(d.player_id, t.group_id))}</b><small>${esc(whenLong(d.done_at))}${d.mini ? ' · the two-minute version' : ''}${P ? ' · ' + pts(d.points) : ''}${d.outside ? ', outside its time' : ''}</small></span>`
        + (d.player_id === me() || boss(t.group_id) ? `<button class="btn alt sm undo2" data-undo2="${esc(d.period)}" data-label="Undo">Undo</button>` : '')
        + (d.player_id !== me() && member && !solo(t.group_id) ? (k => `<button class="clap${cheered.has(k) ? ' done' : ''}" data-dcheer="${esc(k)}" aria-pressed="${cheered.has(k)}" aria-label="${cheered.has(k) ? 'Cheered' : 'Cheer'} ${esc(who(d.player_id, t.group_id))}"><span aria-hidden="true">👏</span></button>`)(`${t.id}:${d.period}`) : '')
      : (() => { const o = ownerOf(t), mine = o?.id === me(), can = member && t.active && (!o || mine) && onToday(t);
          const win = t.opens ? ` between ${hm(t.opens)} and ${hm(t.closes)}` : '';
          const sub = !member ? 'Only members of the group can log it.' : !onToday(t) ? `Not on today. It’s on ${daysText(t.days)}: back ${nextOn(t)}.` : t.opens && !inWin(t) && (!o || mine) ? `Outside its time (${span(t)})${P ? ': done now, it scores no points' : ''}.`
            : solo(t.group_id) ? (t.opens ? `Open${win}.` : 'Any time today.')
            : !o ? (P ? `First to do it${win} gets ${pts(t.points)}.` : `Anyone can do it${win}.`)
            : mine ? (P ? `It’s yours: ${pts(t.points)} when it’s done${win}.` : `It’s yours${win ? ' to do' + win : ''}.`) : `It’s ${esc(nameIn(o.id, t.group_id))}’s to do.`;
          return `<span class="cw"><small>Today</small><b>${onToday(t) ? 'Not done yet' : 'Not today'}</b><small>${sub}</small></span>` + (can ? `<button class="claim" data-claim2="1">Done${C.HAP}</button>` : '')
            + (can && t.mini ? `<button class="minic" data-mini2="1"><b>Short on time?</b> Just the two-minute version: ${esc(t.mini)}${C.HAP}</button>` : ''); })()}</div>
    ${turnHTML(t, d, member)}
    <h3 class="mgsec">Notes</h3>
    ${notes.length ? `<ul class="notes">${notes.map(noteLi).join('')}</ul>` : `<p class="chnone">${d ? 'No notes yet.' : `Notes can be added once the ${w1(cur && D.tasks.find(x => x.id === cur)?.group_id)} is done.`}</p>`}
    ${d && member ? `<div class="addnote"><textarea class="inp" id="chNote" rows="2" maxlength="280" placeholder="Add a note for the group, e.g. the dog didn’t eat straight away"></textarea><button class="btn sm" id="chAdd">Add note</button></div>` : ''}
    <h3 class="mgsec">Recently</h3>
    ${!hist ? '<p class="chnone">Loading…</p>' : !past.length ? '<p class="chnone">Nothing before this.</p>'
      : `<ul class="hist">${past.map(h => { return `<li><span class="av">${av(h.player_id, t.group_id)}</span><span class="hw"><b>${esc(who(h.player_id, t.group_id))}</b><small>${esc(dayName(h.period))} · ${esc(clock(new Date(h.done_at)))}${h.mini ? ' · two-minute version' : ''}${P ? ' · ' + pts(h.points) : ''}${h.outside ? ', outside its time' : ''}</small>${h.notes.length ? `<ul class="notes sm">${h.notes.map(noteLi).join('')}</ul>` : ''}</span></li>`; }).join('')}</ul>`}`;
}
// the chain: the last 30 days (or 12 weeks) as dots, and how many in a row; today's own tick counts as soon as it's made
function chainHTML(t) {
  if (!chainP) return '';
  const today = ukDay(), born = (t.created_at || '').slice(0, 10), done = new Map(chainP);
  D.done.filter(d => d.task_id === t.id).forEach(d => done.set(d.period, !!d.mini));
  const n = 30, cells = [], mineT = solo(t.group_id) || t.assigned_to === me();   // v108: your own days away don't break your chain
  for (let i = n - 1; i >= 0; i--) {
    const p = dayAdd(today, -i), on = onDay(t, p), past = p > born;   // the day it was made in can't be missed
    cells.push({ p, k: !on ? 'off' : done.has(p) ? 'on' : mineT && awayOn(me(), p) ? 'away' : i === 0 ? 'now' : past ? 'miss' : 'off', mini: done.get(p) });
  }
  let run = 0;   // counts back from today (or from yesterday while today's still open); days it isn't on don't break it
  for (let i = cells.length - 1; i >= 0; i--) { const c = cells[i]; if (c.k === 'on') run++; else if (c.k === 'off' || c.k === 'now' || c.k === 'away') continue; else break; }
  const got = cells.filter(c => c.k === 'on').length, of = cells.filter(c => c.k !== 'off' && c.k !== 'away').length, unit = 'day';
  const lab = c => `${dayName(c.p)}: ${{ on: 'done', miss: 'missed', now: 'not done yet', off: 'not on', away: 'away' }[c.k]}`;
  const cel = celeb === t.id; if (cel) celeb = null;
  // v94: on Done, a ripple runs along the chain, oldest first, and lands in today's square
  return `<div class="chain${cel ? ' cele' : ''}"><div class="cdots" role="img" aria-label="${got} of ${of} ${unit}s done in the last ${n} ${unit}s">${cells.map((c, i) => `<i class="${c.k}${c.mini ? ' mini' : ''}"${cel ? ` style="--d:${Math.round(i * 22)}ms"` : ''} title="${esc(lab(c))}${c.mini ? ' (two-minute version)' : ''}"></i>`).join('')}</div>`
    + `<p><b>${run ? `${run} ${unit}${run > 1 ? 's' : ''} in a row` : 'Start a chain today'}</b><span>${of ? `Done ${got} of the last ${of} ${unit}${of > 1 ? 's' : ''}` : 'Nothing to count yet'}</span></p></div>`;
}
function steps(t) {   // the chore's details and standing instructions: everyone reads them; the admin edits them all here
  const txt = (t.instructions || '').trim();
  if (runs(t.group_id) && editing === t.id) {
    const F = (k, label, small = '') => `<label class="fld" for="ch${k}">${label}${small ? ` <small>${small}</small>` : ''}${SVD(k)}</label>`, E = k => `<p class="ferr" data-ferr="${k}" role="alert" hidden></p>`;
    return `<div class="steps2 edit editin">
    ${F('What', cap(w1(t.group_id)))}<input class="inp" id="chWhat" name="hz-what" maxlength="60" value="${esc(t.name)}" autocomplete="off" data-1p-ignore enterkeyhint="done">${E('What')}
    ${showPts(t.group_id) && (own(t.group_id) || boss(t.group_id)) ? `<div class="erow"><span>${F('Pts', 'Points')}<input class="pts" id="chPts" type="number" inputmode="numeric" min="1" max="1000" value="${t.points}">${E('Pts')}</span></div>` : ''}
    <span class="fld">Days${SVD('Days')}</span>${dayGrid(t.days)}
    ${F('Steps', 'Instructions')}<textarea class="inp" id="chSteps" rows="4" maxlength="1000" placeholder="Steps or tips, e.g. 1 scoop of food with warm water. Check the water bowl.">${esc(txt)}</textarea>
    ${F('Cue', 'After', '(optional: something you already do)')}<input class="inp" id="chCue" maxlength="66" value="${esc(t.cue || '')}" placeholder="e.g. morning coffee" autocomplete="off">
    ${F('Launch', 'Opens', '(optional: a web or app link, or a Siri Shortcut’s name)')}<input class="inp" id="chLaunch" maxlength="500" value="${esc(t.launch ? (launchOf(t)?.sc && !launchOf(t)?.full ? launchOf(t).name : t.launch) : '')}" placeholder="e.g. an Audible link, or Play audiobook" autocomplete="off" autocapitalize="off" spellcheck="false">${E('Launch')}
    ${F('Mini', 'Two-minute version', '(optional: for days you’re short on time)')}<input class="inp" id="chMini" maxlength="60" value="${esc(t.mini || '')}" placeholder="e.g. Put on running shoes" autocomplete="off">
    <span class="fld">Steps <small>(tap one to change it or give it a link; press and hold to move it)</small>${SVD('steps')}</span>${seHTML('chSted', seRows(t), t.id)}
    <p class="fine">Each can be ticked off on its own. The ${w1(t.group_id)} can still be ticked without them all.</p>
    ${winFields('ch', { opens: t.o0, closes: t.c0 }).replace('<span class="fld">Only between (optional, UK time)</span>', `<span class="fld">Only between <small>(optional, UK time)</small>${SVD('win')}</span>`)}
    ${F('Links', 'Links')}<textarea class="inp" id="chLinks" rows="3" placeholder="One per line: a label, then the web address, e.g. Vet booking https://…">${esc(linksText(t))}</textarea>${E('Links')}
    ${showPts(t.group_id) ? '<p class="fine">Changing the points only affects it from now on; points already earned stay as they were.</p>' : ''}
    ${own(t.group_id) ? `<div class="stdel"><button class="rm" data-steps="remove">Remove ${esc(w1(t.group_id))}</button></div>` : ''}</div>`;
  }
  const ls = (t.links || []).filter(l => /^https?:\/\//i.test(l.url));
  return (txt ? `<div class="steps2"><p class="stx">${esc(txt)}</p></div>` : '')
    + (ls.length ? `<ul class="links">${ls.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${LINK}<span><b>${esc(l.label || host(l.url))}</b>${l.label ? `<small>${esc(host(l.url))}</small>` : ''}</span></a></li>`).join('')}</ul>` : '');
}
// "Can be done between [time] and [time]", for the add form and the edit form; both empty means any time
function winFields(id, t) {
  setTimeout(() => winHint(id));
  return `<span class="fld">Only between (optional, UK time)</span><div class="win2">${tPick(id + 'Opens', hm(t?.opens), 'From')}<span>and</span>${tPick(id + 'Closes', hm(t?.closes), 'Until')}</div><p class="winhint" id="${id}Hint" role="status"></p>`;   // the hint fills in once it's on the page
}
// a time as two wheels, hours and minutes, that start empty (an iPhone's own time field fills in the time
// now as soon as it's tapped). The chosen time is kept as HH:MM in a hidden field with the id, for reading.
const two = n => String(n).padStart(2, '0');
function tPick(id, v, label) {
  const [h, m] = v ? v.split(':') : ['', ''];
  const opt = (n, sel) => `<option value="">–</option>` + Array.from({ length: n }, (_, i) => `<option${two(i) === sel ? ' selected' : ''}>${two(i)}</option>`).join('');
  return `<span class="inp tpick"><select data-tp="${id}" data-p="h" aria-label="${label}, hour">${opt(24, h)}</select><b>:</b><select data-tp="${id}" data-p="m" aria-label="${label}, minutes">${opt(60, m)}</select><input class="tval" id="${id}" value="${esc(v || '')}" tabindex="-1" aria-hidden="true" autocomplete="off"></span>`;
}
document.addEventListener('change', e => {   // a wheel moved: an hour on its own means on the hour; no hour, no time
  const x = e.target; if (!x.dataset?.tp) return;
  const box = x.parentNode, [h, m] = box.querySelectorAll('select'), out = $(x.dataset.tp);
  if (x === h && h.value && !m.value) m.value = '00';
  if (!h.value) m.value = '';
  if (x === m && m.value && !h.value) h.value = two(new Date().getHours());
  out.value = h.value ? h.value + ':' + m.value : '';
  out.dispatchEvent(new Event('input', { bubbles: true }));
});
document.addEventListener('input', e => {   // the hidden field set directly (as tests do): the wheels show it
  const x = e.target; if (!x.classList?.contains('tval')) return;
  const [h, m] = x.parentNode.querySelectorAll('select'), [vh, vm] = /^\d\d:\d\d$/.test(x.value) ? x.value.split(':') : ['', ''];
  h.value = vh; m.value = vm;
}, true);
function readWin(id) {   // {opens, closes}, or null if half filled, the same, or overnight and not yet confirmed
  const o = $(id + 'Opens').value, c = $(id + 'Closes').value, h = $(id + 'Hint');
  if (!o && !c) return { opens: null, closes: null };
  if (!o || !c || o === c) { C.toast(!o || !c ? 'Give both times, or neither.' : 'The times can’t be the same.', 2400); $(id + (o ? 'Closes' : 'Opens')).parentNode.querySelector('select').focus(); winHint(id); return null; }
  // ends before it starts: that's a window past midnight. Fine on purpose (17:00 to 07:00), a slip otherwise: ask once
  if (c < o && h && h.dataset.ok !== o + c) { h.dataset.ok = o + c; winHint(id, true); C.toast('It ends before it starts, so it runs overnight. Save again to keep it.', 3200); return null; }
  return { opens: o, closes: c };
}
// the line under the times: says plainly what the window is, and warns about a slip
function winHint(id, loud) {
  const h = $(id + 'Hint'); if (!h) return;
  const o = $(id + 'Opens').value, c = $(id + 'Closes').value;
  if (h.dataset.ok && h.dataset.ok !== o + c) delete h.dataset.ok;   // changed since it was confirmed
  const span = (a, b) => { let m = (+b.slice(0, 2) * 60 + +b.slice(3, 5)) - (+a.slice(0, 2) * 60 + +a.slice(3, 5)); if (m <= 0) m += 1440; const h = Math.floor(m / 60), r = m % 60; return m < 60 ? `${m} minutes` : `${h} hour${h > 1 ? 's' : ''}${r ? ` ${r} minutes` : ''}`; };
  h.className = 'winhint';
  if (!o || !c) h.textContent = o || c ? 'Give both times, or neither.' : '';
  else if (o === c) { h.textContent = 'Start and end can’t be the same.'; h.classList.add('warn'); }
  else if (c < o) { h.textContent = `Runs overnight: ${o} to ${c} the next morning (${span(o, c)}).`; h.classList.add('warn'); if (loud) h.classList.add('loud'); }
  else h.textContent = `${o} to ${c} (${span(o, c)}).`;
}
document.addEventListener('input', e => { const m = (e.target.id || '').match(/^(.*)(Opens|Closes)$/); if (m) winHint(m[1]); });
let editing = null;
// ---------- editing a habit (v94): a mode of its own page, and every change saves as it's made ----------
// The page's words turn into fields where they are; the Today card, notes and history step aside; ••• becomes Done.
// Each field saves half a second after typing stops (days at once), and a small tick by its label says so. A field
// that isn't right yet says why underneath and waits. Done, Back and closing the page save anything still waiting.
const ED = {};   // waiting saves: key -> { t, timer }
const EDK = { What: 'chWhat', Pts: 'chPts', Steps: 'chSteps', Cue: 'chCue', Launch: 'chLaunch', Mini: 'chMini', Links: 'chLinks' };
async function editMode(on) {
  const t = D?.tasks.find(x => x.id === cur); if (!t) return;
  const box = $('ch'), out = box.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
  if (!on) await flushEdits();
  await new Promise(r => { out.onfinish = r; out.oncancel = r; });
  editing = on ? t.id : null; SE = null; drawChore(); out.cancel();
  box.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: DUR('smooth'), easing: SPR('smooth') });
  if (on) $('dChore').querySelector('.dc').scrollTo({ top: 0, behavior: 'smooth' }); else load();
}
function editSoon(k, ms = 500) {
  const t = D?.tasks.find(x => x.id === editing); if (!t) return;
  clearTimeout(ED[k]?.timer); ED[k] = { t, timer: setTimeout(() => editSave(k), ms) };
}
function flushEdits() { return Promise.all(Object.keys(ED).map(k => { clearTimeout(ED[k].timer); return editSave(k); })); }
const ferr = (k, m) => { const e = document.querySelector(`[data-ferr="${k}"]`); if (e) { e.textContent = m || ''; e.hidden = !m; } return !m; };
async function editSave(k) {
  const w = ED[k]; delete ED[k]; if (!w) return; const t = w.t, v = id => $(id)?.value ?? '';
  let ch = null;
  if (k === 'What') { const n = v('chWhat').trim().replace(/\s+/g, ' '); if (!ferr(k, n ? '' : 'It needs a name.')) return; ch = { name: n }; }
  else if (k === 'Pts') { const n = Math.round(+v('chPts')); if (!ferr(k, n >= 1 && n <= 1000 ? '' : 'Points go from 1 to 1000.')) return; ch = { points: n }; }
  else if (k === 'Steps') ch = { instructions: v('chSteps').trim() || null };
  else if (k === 'Cue') ch = { cue: readCue(v('chCue')) };
  else if (k === 'Mini') ch = { mini: readMini(v('chMini')) };
  else if (k === 'Launch') { const La = readLaunch(v('chLaunch')); if (!ferr(k, La.bad ? `That link: ${La.bad}. Use a web link (https://…), an app link (like audible://…) or a Shortcut’s name.` : '')) return; ch = { launch: La.v }; }
  else if (k === 'Links') { const L = parseLinks(v('chLinks')); if (!ferr(k, L.bad ? `That doesn’t look right: ${L.bad}` : '')) return; ch = { links: L.links }; }
  else if (k === 'Days') { const box = $('ch').querySelector('.dgrid'); if (!box) return; ch = { days: readDays(box) }; }
  else if (k === 'win') { const o = v('chOpens'), c = v('chCloses');
    if ((!o) !== (!c) || (o && o === c)) return;   // the hint under the times says what's missing; it saves once it's whole
    ch = { opens: o || null, closes: c || null }; }
  if (!ch) return;
  const same = Object.keys(ch).every(x => JSON.stringify(x === 'opens' ? hm(t.o0) || null : x === 'closes' ? hm(t.c0) || null : t[x] ?? null) === JSON.stringify(ch[x] ?? null));
  if (same) return;
  try { await patchTask(t, ch); } catch { return C.toast('Couldn’t save that. Check your connection.', 2400); }
  Object.assign(t, ch); if ('opens' in ch) { t.o0 = ch.opens; t.c0 = ch.closes; t.moved = 0; }
  if (k === 'What') { $('chH').textContent = $('chT').textContent = t.name; }
  savedTick(k); paint(); saveCopy();
}
$('ch').addEventListener('input', e => {
  if (!editing) return; const id = e.target.id;
  const k = Object.keys(EDK).find(x => EDK[x] === id) || (id === 'chOpens' || id === 'chCloses' ? 'win' : null);
  if (k) editSoon(k, k === 'win' ? 300 : 500);
});
$('ch').addEventListener('keydown', e => { if (editing && e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
$('chDone').onclick = () => editMode(false);
function turnHTML(t, d, member) {
  if (solo(t.group_id)) return '';   // on your own, everything's yours
  const o = ownerOf(t), op = o && D.players[o.id], mine = o?.id === me();
  let line = '', btn = '';
  if (!d) {
    const ro = rawOwner(t);
    if (!o && ro) { line = `${ro.id === me() ? 'You’re' : esc(nameIn(ro.id, t.group_id)) + ' is'} away until ${esc(dShort(awayOf(ro.id).ends))}, so anyone can do it ${turn(t)}.`; if (member && t.active && ro.id !== me()) btn = `<button class="btn sm" data-take="1">I’ll do it</button>`; }
    else if (!o) { line = `Nobody’s said they’ll do it ${turn(t)}.`; if (member && t.active) btn = `<button class="btn sm" data-take="1">I’ll do it</button>`; }
    else if (o.claim) { line = `${mine ? 'You’ve' : esc(nameIn(o.id, t.group_id)) + ' has'} got it ${turn(t)}${o.claim.claimed_by && o.claim.claimed_by !== o.id ? `, given by ${esc(who(o.claim.claimed_by))}` : ''} · ${esc(when(o.claim.claimed_at))}.`;
      if (mine || boss(t.group_id)) btn = `<button class="btn alt sm" data-give="1">${mine ? 'Hand it back' : 'Take it off them'}</button>`; }
    else line = `${mine ? 'It’s yours' : `It’s ${esc(nameIn(o.id, t.group_id))}’s`} ${often(t)}.`;
  }
  const members = D.members.filter(m => m.group_id === t.group_id).map(m => D.players[m.player_id]).filter(Boolean);
  const opts = (sel, first) => `<option value="">${first}</option>` + members.map(p => `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(nameIn(p.id, t.group_id) + (p.id === me() ? ' (you)' : ''))}</option>`).join('');
  const adm = !boss(t.group_id) ? '' : `<div class="alloc"><label>Belongs to, ${often(t)}<select class="inp" data-assign="1">${opts(inGroup(t.group_id, t.assigned_to) ? t.assigned_to : '', 'Anyone (first come)')}</select></label>`
    + (d ? '' : `<label>${turn(t)[0].toUpperCase() + turn(t).slice(1)} only<select class="inp" data-today="1">${opts(o?.claim ? o.id : '', 'As usual')}</select></label>`) + '</div>';
  return (line || adm) ? `<h3 class="mgsec">Whose turn</h3>${line ? `<div class="turn"><span>${line}</span>${btn}</div>` : ''}${adm}` : '';
}
$('ch').onchange = async e => {
  const x = e.target, t = D.tasks.find(y => y.id === cur); if (!t || !boss(t.group_id) || (x.dataset.assign == null && x.dataset.today == null)) return;   // only the two allocation lists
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
// the habit page's ••• : what you can do with it (Edit, for whoever runs the group)
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/></svg>';
const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
function chMenu(on) {
  const m = $('chMenu'), t = D?.tasks.find(x => x.id === cur);
  if (on && t) m.innerHTML = `<button class="mi" role="menuitem" data-chedit="1">${PEN}<span>Edit ${esc(w1(t.group_id))}<small>Name, days, time, steps and instructions</small></span></button>`
    + (t.suggested_by && !t.active ? '' : `<button class="mi" role="menuitem" data-chpause="1">${PAUSE}<span>${t.active ? `Pause ${esc(w1(t.group_id))}<small>Off Today until you switch it back on</small>` : 'Switch back on<small>Back on Today from now</small>'}</span></button>`);
  m.hidden = !on; $('chMore').setAttribute('aria-expanded', !!on);
}
$('chMore').onclick = () => chMenu($('chMenu').hidden);
$('chMenu').onclick = async e => {
  if (e.target.closest('[data-chedit]')) SE = null;
  const pb = e.target.closest('[data-chpause]');
  if (pb) { const t = D.tasks.find(x => x.id === cur); if (!t) return; chMenu(false); const on = !t.active;
    try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: on }) }); }
    catch { return C.toast('Couldn’t change it. Check your connection.', 2400); }
    t.active = on; C.toast(on ? `${t.name} is back on` : `Paused ${t.name}`, 1800); drawChore(); return load(); }
  if (!e.target.closest('[data-chedit]')) return; chMenu(false); editMode(true); };
$('dChore').addEventListener('pointerdown', e => { if (!$('chMenu').hidden && !e.target.closest('#chMenu,#chMore')) chMenu(false); });
$('ch').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const t = D.tasks.find(x => x.id === cur); if (!t) return;
  if (b.dataset.undo2) return undo(t, b, b.dataset.undo2);
  if (b.dataset.dcheer) { const d = doneOf(t); if (!d || !window.Circles) return; await Circles.send(d.player_id, 'done', b.dataset.dcheer, b, who(d.player_id, t.group_id)); if (b.classList.contains('done')) cheered.add(b.dataset.dcheer); return; }
  if (b.dataset.sub) return tickStep(t, subs(t)[+b.dataset.si], b);
  if (seClick(b)) return;
  if (b.dataset.seaddp) return stepOpen({ page: t.id }, -1, b);
  if (b.dataset.steps === 'edit') return editMode(true);
  if (b.dataset.day) { toggleDay(b); return editing === t.id && editSoon('Days', 0); }
  if (b.dataset.steps === 'remove') { await flushEdits(); editing = null; SE = null; $('dChore').close(); return removeTask(t); }
  if (b.dataset.take) { b.disabled = true;
    try { await C.api('task_claims', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) }); C.toast(`It’s yours ${turn(t)}. Nobody else can take its points.`, 2600); }
    catch { C.toast('Someone got there first', 2200); }
    await load(); return openChore(t.id); }
  if (b.dataset.give) { b.disabled = true;
    try { await C.api(`task_claims?task_id=eq.${t.id}&period=eq.${period(t)}`, { method: 'DELETE' }); C.toast('It’s open to anyone again', 2000); }
    catch { C.toast('Couldn’t reach the database. Try again.', 2400); }
    await load(); return openChore(t.id); }
  if (b.dataset.mini2) { if (!navigator.onLine || stale) return saveTick(t, b, true); b.disabled = true;
    try { await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id, mini: true }]) }); C.toast('Two-minute version done. The chain holds.', 2200); }
    catch (err) { if (netErr(err)) return saveTick(t, b, true); C.toast(doneErr(err, t), 2400); }
    await load(); return openChore(t.id); }
  if (b.dataset.claim2) { if (!navigator.onLine || stale) return saveTick(t, b); b.disabled = true;
    try { await C.api('task_done', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ task_id: t.id }]) });
      celeb = t.id; C.buzz(25);
      if (showPts(t.group_id)) C.toast(inWin(t) ? `+${pts(t.points)}` : `Done. Outside its time (${span(t)}), so no points.`, inWin(t) ? 1800 : 3000); }
    catch (err) { if (netErr(err)) return saveTick(t, b); C.toast(doneErr(err, t), 2400); }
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
// press and hold a step's words to move it (whoever runs the group); its tick square keeps its tap; today's ticks go with their steps
holdToMove($('ch'), seHold);
// swipe left (v91): a habit's tile on Today or its group's page; a step on Today, the habit's page or in its editor
const patchTask = (t, ch) => C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(ch) });
async function setActive(t, on, undo) {
  try { await patchTask(t, { active: on }); } catch { return C.toast('Couldn’t change it. Check your connection.', 2400); }
  t.active = on; paint(); saveCopy();
  if (on) C.toast(`${t.name} is back on`, 1800);
  else C.toast(`Paused ${t.name}`, 4500, undo && { label: 'Undo', fn: () => setActive(t, true) });
}
// Remove, from a swipe (a tap on Remove or a long swipe): the row folds away and a message offers Undo
async function removeTask(t, li) {
  const was = t.active;
  if (li) await swGone(li);
  try { await patchTask(t, { removed_at: new Date().toISOString(), active: false }); } catch { paint(); return C.toast('Couldn’t remove it. Check your connection.', 2400); }
  t.removed_at = new Date().toISOString(); t.active = false; paint(); saveCopy();
  C.toast(`Removed ${t.name}`, 5000, { label: 'Undo', fn: async () => {
    try { await patchTask(t, { removed_at: null, active: was }); } catch { return C.toast('Couldn’t bring it back. Check your connection.', 2400); }
    t.removed_at = null; t.active = was; paint(); saveCopy(); load(); } });
  load();
}
swipeRows($('fam'), {
  pick: e => e.target.closest('.subs li') ? null : e.target.closest('li.chore'),
  acts: li => { const t = D?.tasks.find(x => x.id === li.dataset.t);
    return t && runs(t.group_id) && !t.removed_at && !(t.suggested_by && !t.active) ? [['edit', 'Edit'], ['pause', t.active ? 'Pause' : 'Switch on', 'sp', t.active ? 'pause' : 'on'], ['rm', 'Remove', 'srm']] : null; },
  async act(li, k) {
    const t = D.tasks.find(x => x.id === li.dataset.t); if (!t) return swClose();
    if (k === 'edit') { swClose(); await openChore(t.id); if (cur !== t.id) return; editMode(true); return; }
    if (k === 'pause') { swClose(); return setActive(t, !t.active, true); }
    return removeTask(t, li);
  },
});
// a step removed (swipe, or its sheet): gone at once, with Undo; rows is the list without it, back the list with it
async function stepGone(t, back, rows, li) {
  if (li) await swGone(li);
  if (!await stepsPut(t, rows)) return;
  C.toast('Step removed', 5000, { label: 'Undo', fn: () => stepsPut(t, back) });
}
const stepT = li => D?.tasks.find(x => x.id === (li.closest('.chore')?.dataset.t || cur));
const stepSwipe = {
  pick: e => e.target.closest('.subs li'),
  acts: li => { const t = stepT(li); return t && runs(t.group_id) && !t.removed_at && editing !== t.id ? [['edit', 'Edit'], ['rm', 'Remove', 'srm']] : null; },
  act(li, k) {
    const t = stepT(li), i = +li.dataset.s; if (!t) return swClose();
    if (k === 'edit') { swClose(); return stepOpen({ page: t.id }, i, li); }
    const back = seRows(t), rows = seRows(t); rows.splice(i, 1); stepGone(t, back, rows, li);
  },
};
swipeRows($('fam'), stepSwipe); swipeRows($('ch'), stepSwipe);
const edSwipe = {   // the steps list in Edit and the + sheet
  pick: e => SE && e.target.closest('.stl li'),
  acts: () => SE ? [['edit', 'Edit'], ['rm', 'Remove', 'srm']] : null,
  async act(li, k) {
    const i = +li.dataset.se; if (!SE) return swClose();
    if (k === 'edit') { swClose(); return stepOpen({ editor: SE.id }, i, li); }
    const back = SE.rows.map(r => ({ ...r })), ed = SE;
    await swGone(li); if (SE !== ed) return;
    SE.rows.splice(i, 1); seDraw();
    const undo = () => { if (SE !== ed) return; SE.rows = back; seDraw(); if (seLive()) seCommit(); };
    if (seLive()) seCommit(); C.toast('Step removed', 5000, { label: 'Undo', fn: undo });
  },
};
swipeRows($('ch'), edSwipe); swipeRows($('ad'), edSwipe);
holdToMove($('ch'), {
  pick: e => { const li = holdPick(e, '.subs.pg li[data-drag]', 'i, a'); if (!li) return null;   // not on its tick square (under the haptic label, so by position)
    const r = li.querySelector('.sub i')?.getBoundingClientRect(), on = r && e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6;
    return on ? null : li; },
  start: li => ({ ul: li.parentNode, before: [...li.parentNode.children].map(x => x.dataset.s).join(), items: () => [...li.parentNode.querySelectorAll(':scope > [data-s]')] }),
  drop: async d => {
    const t = D.tasks.find(x => x.id === cur); if (!t) return;
    const idx = [...d.ul.children].filter(x => x.dataset.s).map(x => x.dataset.s); if (idx.join() === d.before) return;
    const old = subs(t), oldL = t.step_links || null, next = idx.map(i => old[+i]), nextL = oldL && idx.map(i => oldL[+i] || null);
    t.subtasks = next; t.step_links = nextL; drawChore(); paint();
    try { await C.api('tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ subtasks: next, step_links: nextL }) }); saveCopy(); }
    catch { t.subtasks = old; t.step_links = oldL; C.toast('Couldn’t save the order. Check your connection.', 2400); drawChore(); paint(); }
  },
});
$('dChore').addEventListener('close', () => { if ($('dManage').open && mg) drawManage(); });
$('dChore').addEventListener('close', () => { flushEdits().then(() => load()); cur = null; hist = null; editing = null; if ($('dStep').open) $('dStep').close(); if (SE?.id === 'chSted') SE = null; try { if (history.state?.chore) history.back(); } catch {} });
addEventListener('popstate', () => { if ($('dChore').open) $('dChore').close(); });

// ---------- the admin's screen ----------
async function openManage() {
  if (!boss(gid)) gid = D.groups.find(g => boss(g.id))?.id || null;   // your own groups have their own settings; v111: and circle admins see their circles' lists
  C.show($('dManage')); $('mg').innerHTML = '<p class="note">Loading…</p>'; $('mgNote').textContent = '';
  try {
    // the full player list and real names are for the site admin only; a circle admin manages people under Circles
    const [pl, pv] = admin() ? await Promise.all([C.api('players?select=id,name,avatar&order=name'), C.api('private_profiles?select=id,real_name').catch(() => [])]) : [[], []];
    mg = { players: pl || [], real: Object.fromEntries((pv || []).map(v => [v.id, v.real_name])) };
    for (const p of mg.players) D.players[p.id] = p;
    drawManage();
  } catch { $('mg').innerHTML = ''; $('mgNote').textContent = 'Couldn’t load players. Check your connection.'; }
}
function drawManage() {
  const g = D.groups.find(x => x.id === gid && boss(x.id)), cc = g && circ(g.id), sugs = D.tasks.filter(t => t.group_id === gid && t.suggested_by && !t.active && !t.removed_at);
  const tasks = D.tasks.filter(t => t.group_id === gid && !t.removed_at && !(t.suggested_by && !t.active)).sort(byOrder);
  const sw = (attr, on, label) => `<input type="checkbox" class="sw" ${attr} ${on ? 'checked' : ''} aria-label="${esc(label)}">`;
  $('mg').innerHTML = (D.groups.some(x => boss(x.id)) ? `<div class="tabs" role="group" aria-label="List">${D.groups.filter(x => boss(x.id)).map(x => `<button data-mg="${esc(x.id)}" aria-pressed="${x.id === gid}">${esc(x.name)}</button>`).join('')}</div>` : '')
    + (admin() ? `<div class="addrow"><input class="inp" id="mgGName" maxlength="40" placeholder="New list outside a circle" autocomplete="off"><button class="btn sm" id="mgGAdd">Add list</button></div>` : '<p class="note" style="text-align:left">New lists are made on a circle’s page (••• › Circles).</p>')
    + (!g ? '' : `${cc ? `<p class="note" style="text-align:left">A list of <b>${esc(cc.name)}</b>: everyone in the circle is in it.</p>` : ''}<h3 class="mgsec">List name</h3><div class="addrow" style="margin-top:0"><input class="inp" id="mgGRen" maxlength="40" value="${esc(g.name)}" autocomplete="off" aria-label="List name"><button class="btn alt sm" id="mgGRenGo">Rename</button></div>
    <h3 class="mgsec">Call them</h3>
    <div class="seg words" role="group" aria-label="What this group calls its list">${Object.keys(WORDS).map(k => `<button data-word="${k}" aria-pressed="${(g.word || 'tasks') === k}">${cap(k)}</button>`).join('')}</div>
    <h3 class="mgsec">Points</h3>
    <div class="seg" role="group" aria-label="Points"><button data-gpts="1" aria-pressed="${g.points !== false}">Keep score</button><button data-gpts="0" aria-pressed="${g.points === false}">No points</button></div>
    ${sugs.length ? `<h3 class="mgsec">Suggested by members</h3><ul class="mgl">${sugs.map(t => `<li><span class="nm">${esc(t.name)}<small>From ${esc(nameIn(t.suggested_by))} · ${cap(daysText(t.days))}${t.opens ? ' · ' + span({ opens: t.o0, closes: t.c0 }) : ''}</small></span><button class="rm" data-sno="${esc(t.id)}">Decline</button><button class="btn sm" data-sok="${esc(t.id)}">Add it</button></li>`).join('')}</ul>` : ''}
    <h3 class="mgsec">${cap(wN())} in ${esc(g.name)}</h3>
    <ul class="mgl">${tasks.map(t => `<li class="${t.active ? '' : 'off'}"><span class="nm" data-open="${esc(t.id)}" role="button" tabindex="0">${esc(t.name)}<small>${cap(daysText(t.days))}${t.assigned_to && D.players[t.assigned_to] && inGroup(gid, t.assigned_to) ? ' · ' + esc(D.players[t.assigned_to].name) + '’s' : ''}${t.opens ? ' · ' + span({ opens: t.o0, closes: t.c0 }) : ''}${t.instructions ? ' · has instructions' : ''}${t.links?.length ? ' · links' : ''}${t.active ? '' : ' · switched off'}</small></span>
      <input class="pts" type="number" inputmode="numeric" min="1" max="1000" value="${t.points}" data-pts="${esc(t.id)}" aria-label="Points for ${esc(t.name)}">
      ${sw(`data-act="${esc(t.id)}"`, t.active, 'Switched on')}<button class="rm" data-del="${esc(t.id)}" data-nm="${esc(t.name)}">Remove</button><p class="why" hidden></p></li>`).join('') || `<li class="note">No ${wN()} yet.</li>`}</ul>
    <div class="addrow"><input class="inp" id="mgTName" maxlength="60" placeholder="New ${w1()}, ${wd()[2]}" autocomplete="off">
      <input class="pts" id="mgTPts" type="number" inputmode="numeric" min="1" max="1000" value="10" aria-label="Points">
      ${dayGrid()}
      <button class="btn sm" id="mgTAdd">Add ${w1()}</button>
      <textarea class="inp" id="mgTSteps" rows="2" maxlength="1000" placeholder="Instructions (optional): steps or tips everyone sees on its page"></textarea>
      <div class="addmore">${winFields('mgT')}</div>
      <textarea class="inp" id="mgTLinks" rows="2" placeholder="Links (optional): one per line, a label then the web address"></textarea></div>
    <p class="note" style="text-align:left;margin-top:8px">Tap a name to open it, where you can edit its name, points, how often, instructions, time and links, and see whose it is, notes and history.</p>
    ${cc ? `<h3 class="mgsec">People</h3><p class="note" style="text-align:left">Who’s in ${esc(g.name)}, who’s an admin and who can add ${wN()} are set on ${esc(cc.name)}’s page.</p><button class="btn alt" id="mgCirc" data-c="${esc(cc.id)}">Open ${esc(cc.name)}</button>` : `    <h3 class="mgsec">Invite people to ${esc(g.name)}</h3>
    <div class="inv" id="mgInv"><p class="note">Loading…</p></div>
    <h3 class="mgsec">Who’s in ${esc(g.name)}</h3>
    <ul class="mgl">${mg.players.map(p => { const m = D.members.find(x => x.group_id === gid && x.player_id === p.id);
      return `<li><span class="av">${C.avatarHTML(p.name, p.avatar)}</span><span class="nm">${esc(p.name)}${p.id === me() ? ' (you)' : ''}<small>${esc(mg.real[p.id] || '')}</small>${m ? `<input class="inp nkin" data-nk="${esc(p.id)}" maxlength="24" value="${esc(m.nickname || '')}" placeholder="Name in this group" aria-label="${esc(p.name)}’s name in ${esc(g.name)}" autocomplete="off">` : ''}</span>${sw(`data-mem="${esc(p.id)}"`, !!m, 'In ' + g.name)}</li>`; }).join('')}</ul>
    <p class="note" style="text-align:left;margin-top:8px">A name in the group, like Mum or Sam, shows instead of the player name in this group only. Members can set their own too.</p>`}
    <div class="manage"><button class="rm" id="mgGDel">Delete ${esc(g.name)}</button></div>`);
  if (g && !cc) drawInvite(g);
  $('mgNote').textContent = g ? `Switching ${/^[aeiou]/.test(w1()) ? 'an' : 'a'} ${w1()} off hides it from the group until you switch it back on. Removing it takes it off the list for good. Either way, points already earned stay in the scores.` : '';
}
// an invite: a 6-character code that lasts 14 days, shared as a link, or shown as a QR code to scan across the table
const CODECH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0 or 1, which read alike
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => CODECH[b % 32]).join('');
const joinURL = code => new URL(C.ROOT + 'games/tasks/#join=' + code, location.href).href;
function qrSVG(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR code for the invite link" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
}
async function drawInvite(g, fresh) {
  const box = $('mgInv'); if (!box) return;
  try {
    let [iv] = (await C.api(`group_invites?group_id=eq.${g.id}&select=code,made_at`)) || [];
    const old = iv && Date.now() - new Date(iv.made_at) > 13.5 * 864e5;   // nearly gone: give a new one
    if (fresh || !iv || old) {
      for (let k = 0; k < 3; k++) try {
        [iv] = await C.api('group_invites?on_conflict=group_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify([{ group_id: g.id, code: newCode(), made_at: new Date().toISOString() }]) }); break;
      } catch (e) { if (k === 2 || e?.status !== 409) throw e; }   // 409: that code's taken, pick another
    }
    if (g.id !== gid || !$('mgInv')) return;
    const until = new Date(+new Date(iv.made_at) + 14 * 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    box.innerHTML = `<p class="fine" style="margin:0">Code</p><p class="code">${esc(iv.code)}</p><p class="fine" style="margin:0">Works until ${esc(until)}</p>${qrSVG(joinURL(iv.code))}
      <p class="fine" style="margin:4px 0 0">Scan with the phone camera, or share the link</p>
      <div class="acts"><button class="btn sm" data-share="${esc(iv.code)}">Share invite</button><button class="btn alt sm" data-newcode="1">New code</button></div>`;
  } catch (e) { box.innerHTML = `<p class="note">${e?.status === 404 ? 'Run the latest supabase.sql to turn on invites.' : 'Couldn’t load the invite. Check your connection.'}</p>`; }
}
async function shareInvite(code) {
  const g = D.groups.find(x => x.id === gid), url = joinURL(code);
  const text = `Join ${g?.name || 'our group'} in ${SUITE.brand}: tap the link, or open Groups → Join a group and enter ${code}`;
  try { if (navigator.share) return await navigator.share({ title: 'Join ' + (g?.name || 'our group'), text, url }); } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); C.toast('Invite copied', 1600); } catch { C.toast(url, 4000); }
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
  if (b.dataset.share) return shareInvite(b.dataset.share);
  if (b.dataset.newcode) return twice(b, 'Tap again: the old code stops working', async () => { await drawInvite(D.groups.find(x => x.id === gid), true); });
  if (b.dataset.gpts) return act(() => C.api('groups?id=eq.' + gid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ points: b.dataset.gpts === '1' }) }));
  if (b.dataset.sok) return act(() => C.api('tasks?id=eq.' + b.dataset.sok, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: true, suggested_by: null }) }));
  if (b.dataset.sno) return twice(b, 'Tap again to decline', () => act(() => C.api('tasks?id=eq.' + b.dataset.sno, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ removed_at: new Date().toISOString() }) })));
  if (b.dataset.word) return act(() => C.api('groups?id=eq.' + gid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ word: b.dataset.word }) }));
  if (b.dataset.mg) { gid = b.dataset.mg; fst().g = gid; C.save(); load().then(drawManage); return; }
  if (b.dataset.day) return toggleDay(b);
  if (b.id === 'mgCirc') { $('dManage').close(); return window.Circles?.open(b.dataset.c); }
  if (b.id === 'mgGAdd') { const name = $('mgGName').value.trim(); if (!name) return $('mgGName').focus();
    return act(async () => { const [r] = await C.api('groups', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify([{ name }]) });
      gid = r.id; fst().g = gid; await C.api('group_members', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, player_id: me() }]) }); }); }
  if (b.id === 'mgGRenGo') { const name = $('mgGRen').value.trim(); if (!name) return $('mgGRen').focus();
    return act(() => C.api('groups?id=eq.' + gid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name }) })); }
  if (b.id === 'mgTAdd') { const name = $('mgTName').value.trim(), points = Math.round(+$('mgTPts').value);
    if (!name) return $('mgTName').focus(); if (!(points >= 1 && points <= 1000)) return $('mgTPts').focus();
    const every = 'day', days = readDays($('mg').querySelector('.dgrid')), instructions = $('mgTSteps').value.trim() || null;
    const w = readWin('mgT'); if (!w) return;
    const L = parseLinks($('mgTLinks').value); if (L.bad) { C.toast(`That link doesn’t look right: ${L.bad}`, 3000); return $('mgTLinks').focus(); }
    return act(() => C.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: gid, name, points, every, days, instructions, ...w, links: L.links, sort: Math.max(0, ...D.tasks.filter(t => t.group_id === gid).map(t => t.sort + 1)) }]) })); }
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
  if (x.dataset.nk) act(() => C.api(`group_members?group_id=eq.${gid}&player_id=eq.${x.dataset.nk}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nickname: x.value.trim() || null }) }));
  if (x.dataset.act) act(() => C.api('tasks?id=eq.' + x.dataset.act, { method: 'PATCH', body: JSON.stringify({ active: x.checked }) }));
  if (x.dataset.pts) { const n = Math.round(+x.value); if (!(n >= 1 && n <= 1000)) return drawManage();
    act(() => C.api('tasks?id=eq.' + x.dataset.pts, { method: 'PATCH', body: JSON.stringify({ points: n }) })); }
};
$('dManage').addEventListener('close', () => route());   // back to whatever the address shows

// ---------- + : add a task. Into your own group straight away (starting one if you have none), or, in a shared
// group, as a suggestion the organiser approves. The organiser adds straight into shared groups. ----------
function openAdd() {
  SE = null;   // a fresh steps list each time
  if (!C.store().profileSynced || !C.store().auth?.uid) { C.toast('Pick a player name first', 2000); return; }
  const owns = D.groups.filter(g => own(g.id)), shared = D.groups.filter(g => !g.owner && inGroup(g.id));
  const opts = [...owns.map(g => [g.id, g.name]), ...(owns.length ? [] : [['new', 'Just me (a new list of your own)']]), ...shared.map(g => [g.id, g.name + (runs(g.id) ? '' : ' (suggest)')])];
  const pick = view === 'group' && opts.some(o => o[0] === gid) ? gid : opts[0][0];
  $('ad').innerHTML = `<label class="fld" for="adWhat">What</label><input class="inp" id="adWhat" name="hz-what" maxlength="60" placeholder="e.g. Read 10 pages" autocomplete="off" data-1p-ignore>
    <label class="fld" for="adIn">Where</label><select class="inp" id="adIn">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === pick ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
    <label class="fld" for="adCue">After <small>(optional: something you already do)</small></label><input class="inp" id="adCue" maxlength="66" placeholder="e.g. morning coffee" autocomplete="off">
    <label class="fld" for="adLaunch">Opens <small>(optional: a web or app link, or a Siri Shortcut’s name)</small></label><input class="inp" id="adLaunch" maxlength="500" placeholder="e.g. an Audible link, or Play audiobook" autocomplete="off" autocapitalize="off" spellcheck="false">
    <label class="fld" for="adMini">Two-minute version <small>(optional: for days you’re short on time)</small></label><input class="inp" id="adMini" maxlength="60" placeholder="e.g. Put on running shoes" autocomplete="off">
    <span class="fld">Steps <small>(optional: a routine, one step at a time)</small></span>${seHTML('adSted', [], 'add')}
    <span class="fld">Days</span>${dayGrid()}
    ${winFields('ad')}
    <p class="fine" id="adWhy"></p>
    <div class="acts"><button class="btn sm" id="adGo">Add</button></div>`;
  addWhy(); C.show($('dAdd')); setTimeout(() => $('adWhat')?.focus(), 60);
}
function addWhy() {
  const v = $('adIn').value, sug = v !== 'new' && !runs(v);
  $('adGo').textContent = sug ? 'Suggest it' : 'Add';
  $('adWhy').textContent = v === 'new' ? 'This starts a list of your own. Only you see it.' : own(v) ? 'Only you see this list.'
    : sug ? `${grp(v)?.name} is run by its circle’s admins. They’ll see your suggestion and can add it.` : 'It goes straight onto the list.';
}
async function addGo(b) {
  const name = $('adWhat').value.trim(); if (!name) return $('adWhat').focus();
  const w = readWin('ad'); if (!w) return;
  const days = readDays($('ad').querySelector('.dgrid'));
  const La = readLaunch($('adLaunch').value); if (La.bad) { C.toast(`What it opens: ${La.bad}.`, 3000); return $('adLaunch').focus(); }
  let g = $('adIn').value; const sug = g !== 'new' && !runs(g);
  b.disabled = true;
  try {
    if (g === 'new') g = await C.api('rpc/start_own', { method: 'POST', body: JSON.stringify({ p_name: 'Just me' }) });
    const sort = Math.max(-1, ...D.tasks.filter(t => t.group_id === g).map(t => t.sort || 0)) + 1;
    await C.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: g, name, points: 10, days, ...w, ...seRead('adSted'), cue: readCue($('adCue').value), mini: readMini($('adMini').value), launch: La.v, sort, ...(sug ? { active: false, suggested_by: me() } : {}) }]) });
    C.toast(sug ? 'Sent to the admins' : `Added ${name}`, 2000); $('dAdd').close();
  } catch (e) {
    C.toast(e?.status === 400 ? 'You’ve 5 lists of your own already.' : e?.status === 403 && sug ? 'You’ve 5 suggestions waiting already.' : 'Couldn’t save that. Check your connection.', 2600);
    b.disabled = false; return;
  }
  load();
}
$('dCirc')?.addEventListener('close', () => setTimeout(() => { if (!$('dCirc').open && D) load(); }, 50));   // v111: roles or lists changed under Circles
$('bAdd').onclick = () => D && openAdd();
$('ad').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (seClick(b)) return; if (b.dataset.day) return toggleDay(b); if (b.id === 'adGo') return addGo(b); };
holdToMove($('ad'), seHold);
$('ad').onchange = e => { if (e.target.id === 'adIn') addWhy(); };
$('ad').onkeydown = e => { if (e.target.id === 'adWhat' && e.key === 'Enter') { e.preventDefault(); $('adGo').click(); } };
// your own group's settings: its name, what it calls them, or delete it. Its tasks are edited on their own pages.
function openOwn() { C.show($('dOwn')); drawOwn(); }
function drawOwn() {
  const g = grp(gid); if (!g || !own(gid)) return $('dOwn').close();
  $('owH').textContent = g.name;
  $('ow').innerHTML = `<h3 class="mgsec">Name</h3><div class="addrow" style="margin-top:0"><input class="inp" id="owName" maxlength="40" value="${esc(g.name)}" autocomplete="off" aria-label="Group name"><button class="btn alt sm" id="owRen">Rename</button></div>
    <h3 class="mgsec">Call them</h3>
    <div class="seg words" role="group" aria-label="What this group calls its list">${Object.keys(WORDS).map(k => `<button data-oword="${k}" aria-pressed="${(g.word || 'tasks') === k}">${cap(k)}</button>`).join('')}</div>
    <p class="note" style="text-align:left;margin-top:14px">Only you see this group. To change or remove one of its ${wN()}, tap it on the list and choose Edit.</p>
    <div class="manage"><button class="rm" id="owDel">Delete ${esc(g.name)}</button></div>`;
}
$('ow').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  const save = async ch => { b.disabled = true; try { await C.api('groups?id=eq.' + gid, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(ch) }); Object.assign(grp(gid), ch); C.toast('Saved', 1200); } catch { C.toast('Couldn’t save that. Check your connection.', 2400); } drawOwn(); paint(); };
  if (b.id === 'owRen') { const n = $('owName').value.trim(); return n ? save({ name: n }) : $('owName').focus(); }
  if (b.dataset.oword) return save({ word: b.dataset.oword });
  if (b.id === 'owDel') {
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Tap again: this deletes it and its history'; setTimeout(() => { b.classList.remove('sure'); b.textContent = `Delete ${grp(gid)?.name}`; }, 4000); return; }
    b.disabled = true;
    try { await C.api('groups?id=eq.' + gid, { method: 'DELETE' }); C.toast('Deleted', 1600); $('dOwn').close(); history.replaceState(null, '', location.pathname); view = 'list'; }
    catch { C.toast('Couldn’t delete it. Check your connection.', 2400); b.disabled = false; return; }
    load();
  }
};

// ---------- start ----------
let lastDay;
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
let phases = '';
setInterval(() => {
  if (ukDay() !== lastDay) { lastDay = ukDay(); return load(); }
  // a window opening or closing moves chores between sections: redraw when that happens
  const now = !D ? '' : D.tasks.filter(t => t.active && (view === 'group' ? t.group_id === gid : inGroup(t.group_id))).map(t => t.id + phase(t)).join();
  const busy = LD.on || document.querySelector('#fam :is(input,textarea), #fam .sure');
  if (now !== phases) { const was = phases; phases = now; if (was && !busy) return paint(); }
  if (D && view !== 'join' && !busy && $('fam').querySelector('.nowl .tm')?.textContent !== ukNow()) paint();   // the now line and the countdowns
}, 15000);
function sizeReport() {
  const e = document.createElement('div'); e.style.cssText = 'position:fixed;left:0;top:0;width:1px;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
  document.body.append(e); const cs = getComputedStyle(e), b = document.body.getBoundingClientRect();
  const txt = `screen ${screen.width}×${screen.height} · window ${innerWidth}×${innerHeight} · visual ${Math.round(visualViewport?.height || 0)} · safe top ${cs.paddingTop} bottom ${cs.paddingBottom} · body to ${Math.round(b.bottom)} · ${navigator.standalone ? 'home screen app' : 'browser'}`;
  e.remove(); C.toast(txt, 15000); console.log(txt);
}
C.start({ paintSub, settingsOpen: drawSet, onManage: () => D && openManage(), manageSub: () => manageSub(), render: () => paint(), boot() { lastDay = ukDay(); gid = fst().g || null; const m = location.hash.match(/^#g=([0-9a-f-]{36})$/i); if (m) { view = 'group'; gid = m[1]; } if (location.hash === '#manage') { wantManage = true; history.replaceState(null, '', location.pathname); setTimeout(() => { if (wantManage && admin() && D) { wantManage = false; openManage(); } }, 3000); }
  if (location.hash === '#size') { history.replaceState(null, '', location.pathname); setTimeout(sizeReport, 1500); } if (/^#join/i.test(location.hash)) return route();
  // v94: the last copy on this phone shows at once, so the page arrives whole; the fresh one replaces it moments later
  if (!D) try { const c = JSON.parse(localStorage.getItem(CK())); if (c?.D && ukDayOf(new Date(c.at).toISOString()) === ukDay()) { D = c.D; lastLoad = c.at; applyQueue(); } } catch {}
  paint(); setTimeout(load, D ? 60 : 300); setTimeout(() => D && paint(), 2600); setTimeout(checkPush, 1200); } });   // 2.6s: after Core has checked for admin
}
