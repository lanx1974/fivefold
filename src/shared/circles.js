// v108 circles: groups of people ("The Lancashires", "Uni friends"). Anyone makes one, names it and invites people with
// a code. A circle filters the leaderboards to just its people, lets them cheer each other's results, and gets a
// Sunday recap on the home page. Someone can be in several. v111: circles are the only shared thing: a circle's chore
// lists (groups with circle_id) are run by its admins. Its maker is the lead admin; the lead or any admin makes others
// admins and lets people add chores; only the lead hands the lead on. Cheers on chores live in Groups (games/tasks).
const Circles = (() => {
  // core keeps its helpers to itself: borrow them through window.Core when they're needed
  const K = () => window.Core, $ = id => document.getElementById(id), S = () => K().store();
  const api = (p, o) => K().api(p, o), online = () => K().online(), myId = () => K().myId(), save = () => K().save();
  const toast = (m, ms) => K().toast(m, ms), sfx = n => K().sfx(n), buzz = ms => K().buzz?.(ms), show = d => K().show(d), shareOut = t => K().shareOut(t);
  const avatarHTML = (n, i) => K().avatarHTML(n, i), esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let reqs = [], list = null, at = 0, busy = null, view = null, renaming = false;
  const P = {};   // players we've looked up: id -> { id, name, avatar }
  const mine = () => list || S()?.circles?.list || [];
  const me = () => myId();
  const nm = id => id === me() ? 'You' : P[id]?.name || 'Someone';
  async function needNames(ids) {
    const want = [...new Set(ids)].filter(i => i && !P[i]); if (!want.length || !online()) return;
    try { ((await api(`players?select=id,name,avatar&id=in.(${want.join(',')})`)) || []).forEach(p => P[p.id] = p); } catch {}
  }
  async function load(force) {
    if (!online() || !S()?.profile) return mine();
    if (busy) return busy;
    if (!force && list && Date.now() - at < 60000) return list;
    busy = (async () => {
      try {
        const [cs, ms, ls] = await Promise.all([api('circles?select=id,name,owner,approve,created_at&order=created_at'), api('circle_members?select=circle_id,player_id,joined_at,admin,can_add'),
          api('groups?select=id,name,circle_id&circle_id=not.is.null&order=created_at').catch(() => [])]);
        reqs = (await api('circle_requests?select=circle_id,player_id,made_at&order=made_at').catch(() => [])) || [];   // v111: yours, and ones you can approve
        list = (cs || []).map(c => { const mm = (ms || []).filter(m => m.circle_id === c.id).sort((a, b) => String(a.joined_at).localeCompare(String(b.joined_at)));
          return { ...c, members: mm.map(m => m.player_id), admins: mm.filter(m => m.admin || m.player_id === c.owner).map(m => m.player_id),
            adders: mm.filter(m => m.can_add).map(m => m.player_id), lists: (ls || []).filter(l => l.circle_id === c.id).map(l => ({ id: l.id, name: l.name })) }; });
        at = Date.now(); S().circles = { at, list }; save();
        await needNames([...list.flatMap(c => c.members), ...reqs.map(r => r.player_id)]);
      } catch {}
      busy = null; return mine();
    })();
    return busy;
  }
  const mates = () => new Set(mine().flatMap(c => c.members).filter(i => i !== me()));
  const isAdmin = (c, p = me()) => !!c && (c.owner === p || (c.admins || []).includes(p));   // v111
  const runBy = c => c.owner === me() ? 'you lead it' : isAdmin(c) ? 'you’re an admin' : 'led by ' + nm(c.owner);

  // ---------- on a leaderboard: Everyone, or one circle ----------
  const pick = () => mine().some(c => c.id === S().lbCirc) ? S().lbCirc : '';
  const filter = rows => { const c = mine().find(x => x.id === pick()); return c ? rows.filter(r => c.members.includes(r.id)) : rows; };
  function chips() {
    const cs = mine(); if (!cs.length) return '';
    return `<div class="cchips" role="group" aria-label="Whose results">${[['', 'Everyone'], ...cs.map(c => [c.id, c.name])]
      .map(([id, n]) => `<button data-circ="${esc(id)}" aria-pressed="${pick() === id}">${esc(n)}</button>`).join('')}</div>`;
  }
  function wireChips(box, redraw) {
    if (!box) return;
    box.innerHTML = chips(); box.hidden = !box.innerHTML;
    box.onclick = e => { const b = e.target.closest('[data-circ]'); if (!b) return; S().lbCirc = b.dataset.circ || ''; save(); redraw(); };
  }

  // ---------- cheers: one tap on a circle-mate's result today (or a groupmate's chore, from Groups) ----------
  let sent = new Set(), got = 0, sentRef = '';
  async function boardCheers(ref) {   // who you've cheered for this, and how many cheered you
    sent = new Set(); got = 0; sentRef = ref; if (!online()) return;
    try { ((await api(`cheers?select=from_id,to_id&ref=eq.${encodeURIComponent(ref)}`)) || []).forEach(r => { if (r.from_id === me()) sent.add(r.to_id); else if (r.to_id === me()) got++; }); } catch {}
  }
  const CLAP = '<span aria-hidden="true">👏</span>';
  function clap(r) {   // the button on a row of today's leaderboard
    if (r.id === me()) return got ? `<span class="claps" aria-label="${got} cheer${got === 1 ? '' : 's'} for you">${CLAP}${got}</span>` : '';
    if (!mates().has(r.id)) return '';
    const done = sent.has(r.id);
    return `<button class="clap${done ? ' done' : ''}" data-cheer="${esc(r.id)}" aria-pressed="${done}" aria-label="${done ? 'Cheered' : 'Cheer'} ${esc(r.name)}">${CLAP}</button>`;
  }
  async function send(to, kind, ref, btn, who) {
    if (btn.classList.contains('done')) return;
    btn.disabled = true;
    try {
      const r = await api('rpc/cheer', { method: 'POST', body: JSON.stringify({ p_to: to, p_kind: kind, p_ref: ref }) });
      if (r?.ok) { btn.classList.add('done', 'pop'); btn.setAttribute('aria-pressed', 'true'); if (ref === sentRef) sent.add(to); sfx('good'); buzz(10); toast(`Cheers sent to ${who || 'them'}`, 1600); }
      else toast('That cheer couldn’t be sent.', 2200);
    } catch { toast('Couldn’t send that. Check your connection.', 2200); }
    btn.disabled = false;
  }
  function wireClaps(list, ref) {
    list.addEventListener('click', e => { const b = e.target.closest('[data-cheer]'); if (!b) return;
      const name = b.closest('li')?.querySelector('.nm')?.firstChild?.textContent || '';
      send(b.dataset.cheer, 'result', ref(), b, name); });
  }
  // cheers you've had since you last looked: one line, once
  async function inbox() {
    if (!online() || !S()?.profile) return;
    try {
      const rs = (await api(`cheers?select=from_id,kind,label&to_id=eq.${me()}&seen=eq.false&order=created_at`)) || [];
      if (!rs.length) return;
      await needNames(rs.map(r => r.from_id));
      const who = [...new Set(rs.map(r => P[r.from_id]?.name || 'Someone'))], one = rs[0];
      const msg = rs.length === 1 ? `${who[0]} cheered ${one.kind === 'result' ? 'your ' + one.label : 'you for ' + one.label}`
        : `${who.length === 1 ? who[0] : who.length === 2 ? who.join(' and ') : `${who[0]} and ${who.length - 1} others`} sent you ${rs.length} cheers`;
      toast('👏 ' + msg, 3600); sfx('good');
      api('rpc/cheers_seen', { method: 'POST', body: '{}' }).catch(() => {});
    } catch {}
  }

  // ---------- the Circles page (••• › Circles on the home screen and in Groups) ----------
  const D = () => $('dCirc');
  async function open(id) {
    view = id || null; renaming = false;
    show(D()); draw();
    await load(true); draw();
  }
  function draw() {
    const B = $('ciBody'); if (!B) return;
    const c = view && mine().find(x => x.id === view);
    if (view && !c) view = null;
    $('ciH').textContent = c ? c.name : 'Circles';
    $('ciSub').textContent = c ? `${c.members.length} ${c.members.length === 1 ? 'person' : 'people'} · ${runBy(c)}` : 'Family and friends: chores, questions, a leaderboard of just you and cheers';
    if (!online() || !S().profile) { B.innerHTML = '<p class="note">Circles need the shared leaderboard and a player name.</p>'; return; }
    B.innerHTML = c ? detail(c) : home();
  }
  function home() {
    const cs = mine();
    return (cs.length ? `<ul class="cilist">${cs.map(c => `<li><button class="cicard" data-open="${esc(c.id)}"><span class="cin">${esc(c.name)}</span><span class="cis">${c.members.length} ${c.members.length === 1 ? 'person' : 'people'} · ${esc(runBy(c))}</span><span class="cifaces">${c.members.slice(0, 5).map(i => `<span class="av">${avatarHTML(P[i]?.name || '?', P[i]?.avatar)}</span>`).join('')}</span></button></li>`).join('')}</ul>`
      : (myAsks().length ? '' : '<p class="ciempty">Make a circle for your family or friends, then share its code. Share chores and points, answer a question a day, have a leaderboard of just you and cheer each other on.</p>')) + (myAsks().length ? `<p class="fine ciask">Waiting for an admin to let you in: ${myAsks().map(r => '<b>a circle</b>').join(', ')}.</p>` : '')
      + `<div class="ciform"><label class="fld" for="ciName">Make a circle</label><div class="cirow"><input class="inp" id="ciName" maxlength="40" placeholder="e.g. The Lancashires" autocomplete="off"><button class="btn sm" id="ciMake">Make</button></div>
        <label class="fld" for="ciCode">Join with a code</label><div class="cirow"><input class="inp" id="ciCode" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABC234"><button class="btn sm alt" id="ciJoin">Join</button></div>
        <p class="err" id="ciErr" aria-live="polite"></p></div>`;
  }
  let opened = null;   // the person whose options are showing
  function detail(c) {
    const lead = c.owner === me(), adm = isAdmin(c), R = K().ROOT;
    const tag = i => i === c.owner ? 'Lead' : isAdmin(c, i) ? 'Admin' : (c.adders || []).includes(i) ? 'Adds chores' : '';
    const opts = i => adm && i !== c.owner && opened === i ? `<div class="ciopts">${i !== me() || lead ? `<button class="chip" data-role="admin" data-p="${esc(i)}" aria-pressed="${isAdmin(c, i)}">Admin</button>` : ''}
        <button class="chip" data-role="add" data-p="${esc(i)}" aria-pressed="${isAdmin(c, i) || (c.adders || []).includes(i)}"${isAdmin(c, i) ? ' disabled' : ''}>Can add chores</button>
        ${lead ? `<button class="chip" data-lead="${esc(i)}">Make lead</button>` : ''}${i !== me() ? `<button class="rm" data-rmm="${esc(i)}">Remove</button>` : ''}</div>` : '';
    return (adm && renaming ? `<div class="cirow ciren"><input class="inp" id="ciNew" maxlength="40" value="${esc(c.name)}" aria-label="Circle name"><button class="btn sm" id="ciRenGo">Save</button></div>` : adm ? '<p class="cimeta"><button class="link" id="ciRen">Rename</button></p>' : '')
      + `<a class="btn cifam" href="${esc(R)}games/family/#c=${esc(c.id)}">Question of the day, quiz and polls</a>`   // v109
      + `<h3 class="mgsec">Chores</h3>${(c.lists || []).length ? `<ul class="cilists">${c.lists.map(l => `<li><a class="cilist2" href="${esc(R)}games/tasks/#g=${esc(l.id)}"><span>${esc(l.name)}</span><span aria-hidden="true">›</span></a></li>`).join('')}</ul>`
          : `<p class="fine">${adm ? 'No chore lists yet. Make one: “Kitchen”, “Dog care”, “Garden”.' : 'No chore lists yet. An admin can make one.'}</p>`}`
      + (adm ? `<div class="cirow cinewl"><input class="inp" id="ciList" maxlength="40" placeholder="New chore list, e.g. Kitchen" autocomplete="off" aria-label="New chore list"><button class="btn sm alt" id="ciListGo">Make</button></div>` : '')
      + `<h3 class="mgsec">People</h3>${adm ? '<p class="fine">Tap someone to make them an admin or let them add chores. Admins set points and turns; anyone can suggest a chore.</p>' : ''}
        <ul class="lb cimem">${c.members.map(i => `<li${i === me() ? ' class="me"' : ''}>${adm && i !== c.owner ? `<button class="cip" data-who="${esc(i)}" aria-expanded="${opened === i}">` : '<span class="cip">'}<span class="av">${avatarHTML(P[i]?.name || '?', P[i]?.avatar)}</span><span class="nm">${esc(i === me() ? (P[i]?.name || S().profile?.name || 'You') + ' (you)' : nm(i))}${tag(i) ? `<small>${tag(i)}</small>` : ''}</span>${adm && i !== c.owner ? '<span class="cich" aria-hidden="true">›</span></button>' : '</span>'}${opts(i)}</li>`).join('')}</ul>`
      + (adm ? `${waiting(c).length ? `<h3 class="mgsec">Waiting to join</h3><ul class="lb cireq">${waiting(c).map(r => `<li><span class="av">${avatarHTML(P[r.player_id]?.name || '?', P[r.player_id]?.avatar)}</span><span class="nm">${esc(nm(r.player_id))}</span><button class="btn alt sm" data-no="${esc(r.player_id)}">Decline</button><button class="btn sm" data-yes="${esc(r.player_id)}">Let in</button></li>`).join('')}</ul>` : ''}
        <h3 class="mgsec">Add someone</h3><div class="cirow"><input class="inp" id="ciAdd" maxlength="40" placeholder="Their player name, exactly" autocomplete="off" autocapitalize="words" aria-label="Player name to add"><button class="btn sm alt" id="ciAddGo">Add</button></div><p class="err" id="ciErr" aria-live="polite"></p>
        <button class="ciapp" id="ciApp" aria-pressed="${!!c.approve}"><span>Ask an admin before people join<small>${c.approve ? 'On: the code sends you a request to let them in' : 'Off: anyone with the code joins straight away'}</small></span><i aria-hidden="true"></i></button>` : '')
      + (adm ? `<h3 class="mgsec">Invite people</h3><div class="ciinv"><b class="cicode" id="ciCodeShow">······</b><p class="fine">Anyone with this code can join for 30 days. They type it in ••• › Circles, or tap your link.</p><div class="cirow"><button class="btn" id="ciShare">Share invite</button><button class="btn alt" id="ciFresh">New code</button></div></div>` : '')
      + `<div class="ciend">${lead ? `${c.members.length > 1 ? '<p class="fine">To leave, make someone else the lead first.</p>' : ''}<button class="rm" id="ciDel">Delete circle</button>` : '<button class="rm" id="ciLeave">Leave circle</button>'}</div>`;
  }
  const waiting = c => reqs.filter(r => r.circle_id === c.id);
  const myAsks = () => reqs.filter(r => r.player_id === me() && !mine().some(c => c.id === r.circle_id));
  async function role(c, body, done) {
    try { const ok = await api('rpc/circle_role', { method: 'POST', body: JSON.stringify({ c: c.id, ...body }) }); if (!ok) throw 0; toast(done, 1400); }
    catch { toast('Couldn’t change that. Check your connection.', 2200); }
    await load(true); draw();
  }
  async function code(c, fresh) {
    try { const k = await api('rpc/circle_code', { method: 'POST', body: JSON.stringify({ c: c.id, fresh: !!fresh }) }); c.code = k; const el = $('ciCodeShow'); if (el && k) el.textContent = k; return k; } catch { toast('Couldn’t get a code. Check your connection.', 2200); }
  }
  const twice = (b, label, f) => { if (!b.classList.contains('sure')) { const was = b.textContent; b.classList.add('sure'); b.textContent = label; setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = was; } }, 5000); return; } f(); };
  const err = m => { const e = $('ciErr'); if (e) e.textContent = m || ''; };
  async function join(raw) {
    const k = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (k.length !== 6) return err('Codes are 6 letters and numbers.');
    err('');
    try {
      const r = await api('rpc/join_group', { method: 'POST', body: JSON.stringify({ p_code: k }) });
      if (r?.ok && r.pending) { toast(`Asked to join ${r.name}. An admin will let you in.`, 3000); await load(true); draw(); return true; }
      if (r?.ok && r.circle) { toast(`You’ve joined ${r.name}`, 2200); sfx('good'); await load(true); view = r.circle; draw(); return true; }
      if (r?.ok) { toast(`You’ve joined the group ${r.name}`, 2600); return true; }
      err({ code: 'That code didn’t work. Check it, or ask for a new one.', locked: 'Too many tries. Wait an hour and try again.', full: 'That circle is full (50 people).', many: 'You’re in 20 circles already.', player: 'Pick a player name first.' }[r?.why] || 'That didn’t work.');
    } catch { err('Couldn’t reach the server. Check your connection.'); }
  }
  async function click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const c = view && mine().find(x => x.id === view);
    if (b.dataset.open) { view = b.dataset.open; renaming = false; opened = null; draw(); const k = mine().find(x => x.id === view); if (isAdmin(k)) code(k); load(true).then(() => { if (view === k?.id) { draw(); if (isAdmin(k)) code(k); } }); return; }
    if (b.id === 'ciMake') {
      const n = $('ciName').value.trim(); if (!n) { err('Give it a name first.'); $('ciName').focus(); return; }
      b.disabled = true;
      try { const id = await api('rpc/make_circle', { method: 'POST', body: JSON.stringify({ p_name: n }) }); await load(true); view = id; draw(); const k = mine().find(x => x.id === id); if (k) code(k); toast(`${n} is ready. Share the code to invite people.`, 2600); }
      catch { err('Couldn’t make it. You can run up to 10 circles.'); }
      b.disabled = false; return;
    }
    if (b.id === 'ciJoin') return join($('ciCode').value);
    if (!c) return;
    if (b.id === 'ciRen') { renaming = true; draw(); $('ciNew')?.focus(); return; }
    if (b.id === 'ciRenGo') {
      const n = $('ciNew').value.trim(); if (!n) return;
      try { await api('circles?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name: n }) }); c.name = n; renaming = false; save(); toast('Renamed', 1200); }
      catch { toast('Couldn’t rename it. Check your connection.', 2200); }
      draw(); if (isAdmin(c)) code(c); return;
    }
    if (b.dataset.yes || b.dataset.no) { const p = b.dataset.yes || b.dataset.no, ok = !!b.dataset.yes; b.disabled = true;
      try { if (!await api('rpc/circle_decide', { method: 'POST', body: JSON.stringify({ c: c.id, p, ok }) })) throw 0; toast(ok ? `${nm(p)} is in ${c.name}` : 'Declined', 1800); if (ok) sfx('good'); }
      catch { toast('Couldn’t do that. Check your connection.', 2200); }
      await load(true); draw(); if (isAdmin(c)) code(c); return; }
    if (b.id === 'ciApp') { try { await api('rpc/circle_set', { method: 'POST', body: JSON.stringify({ c: c.id, p_approve: !c.approve }) }); toast(!c.approve ? 'New people will need an admin to let them in' : 'Anyone with the code joins straight away', 2200); } catch { toast('Couldn’t change that. Check your connection.', 2200); }
      await load(true); draw(); if (isAdmin(c)) code(c); return; }
    if (b.id === 'ciAddGo') { const n = $('ciAdd').value.trim(); if (!n) return $('ciAdd').focus(); b.disabled = true;
      try { const r = await api('rpc/circle_add', { method: 'POST', body: JSON.stringify({ c: c.id, p_name: n }) });
        if (r?.ok) { await load(true); draw(); if (isAdmin(c)) code(c); toast(`${nm(r.id)} is in ${c.name}`, 2000); sfx('good'); return; }
        err({ name: 'No player has that name. Check the spelling: it must match exactly.', in: 'They’re in this circle already.', full: 'This circle is full (50 people).', many: 'They’re in 20 circles already.' }[r?.why] || 'That didn’t work.'); }
      catch { err('Couldn’t reach the server. Check your connection.'); }
      b.disabled = false; return; }
    if (b.dataset.who) { opened = opened === b.dataset.who ? null : b.dataset.who; draw(); if (isAdmin(c)) code(c); return; }
    if (b.dataset.role) { const p = b.dataset.p, on = b.getAttribute('aria-pressed') !== 'true';
      return role(c, b.dataset.role === 'admin' ? { p, p_admin: on } : { p, p_add: on }, b.dataset.role === 'admin' ? (on ? `${nm(p)} is an admin` : `${nm(p)} isn’t an admin now`) : (on ? `${nm(p)} can add chores` : `${nm(p)} can suggest chores`)); }
    if (b.dataset.lead) return twice(b, `Tap again: ${nm(b.dataset.lead)} leads`, async () => {
      try { if (!await api('rpc/circle_lead', { method: 'POST', body: JSON.stringify({ c: c.id, p: b.dataset.lead }) })) throw 0; toast(`${nm(b.dataset.lead)} leads ${c.name} now. You’re still an admin.`, 2600); } catch { toast('Couldn’t hand it over. Check your connection.', 2200); }
      opened = null; await load(true); draw(); });
    if (b.id === 'ciListGo') {
      const n = $('ciList').value.trim(); if (!n) return $('ciList').focus();
      b.disabled = true;
      try { const g = await api('rpc/make_list', { method: 'POST', body: JSON.stringify({ c: c.id, p_name: n }) }); S().inGroup = true; save(); toast(`${n} is ready for everyone in ${c.name}`, 2200); await load(true); draw();
        if (g) { if (confirmOpen()) location.href = K().ROOT + 'games/tasks/#g=' + g; else { D().close(); location.hash = '#g=' + g; } } }
      catch { toast('Couldn’t make it. A circle can have up to 10 lists.', 2400); b.disabled = false; }
      return;
    }
    if (b.id === 'ciShare') {
      const k = c.code || await code(c); if (!k) return;
      const link = new URL(K().ROOT + '#circle=' + k, location.href).href;
      return shareOut(`Join my circle “${c.name}” on ${K().BRAND} for the daily puzzles: ${link}\nOr open ${K().BRAND}, tap ••• › Circles and enter ${k}.`);
    }
    if (b.id === 'ciFresh') return twice(b, 'Tap again: the old code stops', async () => { await code(c, true); toast('New code made. The old one no longer works.', 2400); b.classList.remove('sure'); b.textContent = 'New code'; });
    if (b.dataset.rmm) return twice(b, 'Tap again to remove', async () => {
      try { await api(`circle_members?circle_id=eq.${c.id}&player_id=eq.${b.dataset.rmm}`, { method: 'DELETE' }); toast(`${nm(b.dataset.rmm)} removed`, 1600); } catch { toast('Couldn’t remove them. Check your connection.', 2200); }
      opened = null; await load(true); draw(); });
    if (b.id === 'ciLeave') return twice(b, 'Tap again to leave', async () => {
      try { await api(`circle_members?circle_id=eq.${c.id}&player_id=eq.${me()}`, { method: 'DELETE' }); toast(`You’ve left ${c.name}`, 1800); } catch { toast('Couldn’t leave. Check your connection.', 2200); }
      view = null; await load(true); draw(); });
    if (b.id === 'ciDel') return twice(b, `Tap again to delete ${c.name} for everyone`, async () => {
      try { await api('circles?id=eq.' + c.id, { method: 'DELETE' }); toast(`${c.name} deleted`, 1800); } catch { toast('Couldn’t delete it. Check your connection.', 2200); }
      view = null; await load(true); draw(); });
  }
  function wire() {
    const d = D(); if (!d || d.dataset.wired) return; d.dataset.wired = 1;
    $('ciBody').onclick = click;
    $('ciBody').onkeydown = e => { if (e.key !== 'Enter') return; if (e.target.id === 'ciName') $('ciMake').click(); if (e.target.id === 'ciCode') $('ciJoin').click(); if (e.target.id === 'ciNew') $('ciRenGo').click(); if (e.target.id === 'ciList') $('ciListGo').click(); if (e.target.id === 'ciAdd') $('ciAddGo').click(); };
    $('ciBack').onclick = () => { if (view) { view = null; renaming = false; draw(); } else d.close(); };
  }
  // after the page has started: an invite link (#circle=CODE) opens the page and joins; then any new cheers
  async function link() {
    const m = /^#circle=([A-Za-z0-9]{6})$/.exec(location.hash);
    if (!m || !S()?.profile) return;
    history.replaceState(null, '', location.pathname + location.search); await open(); const i = $('ciCode'); if (i) i.value = m[1].toUpperCase(); await join(m[1]);
  }
  addEventListener('hashchange', () => { if (window.Core && S()) link(); });
  async function boot() {
    wire();
    await link();
    load().then(() => { if ($('dBoard')?.open) window.Core?.openBoard?.(); });
    setTimeout(inbox, 900);
  }
  const confirmOpen = () => !/\/games\/tasks\//.test(location.pathname);   // from elsewhere, go to the new list
  return { isAdmin, load, mine, mates, filter, chips, wireChips, boardCheers, clap, send, wireClaps, inbox, open, boot, names: needNames, P };
})();
window.Circles = Circles;
