// Stand-in for the Supabase endpoints Fivefold uses, enforcing the same access rules as supabase.sql.
const http = require('http'); let n = 0; let players = {}, results = [], priv = {}; const admins = new Set(), tok = {}, rec = {};
const move = (o, nw) => { if (!o || !nw || o === nw) return; delete players[nw]; delete priv[nw]; results = results.filter(x => x.player_id !== nw);
  players[nw] = { ...players[o], id: nw }; delete players[o]; if (priv[o]) { priv[nw] = { ...priv[o], id: nw }; delete priv[o]; }
  results.forEach(x => { if (x.player_id === o) x.player_id = nw; }); if (rec[o]) { rec[nw] = rec[o]; delete rec[o]; } if (admins.delete(o)) admins.add(nw); };
const byName = nm => Object.values(players).find(p => p.name.toLowerCase() === String(nm).trim().toLowerCase());
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const eq = (u, k) => (u.searchParams.get(k) || '').replace(/^eq\./, '');

// ---- groups and family tasks, with supabase.sql's rules ----
const F = { circle_requests: [], groups: [], group_members: [], tasks: [], task_done: [], task_notes: [], task_claims: [], group_invites: [], task_shift: [], task_steps: [], circles: [], circle_members: [], cheers: [], rewards: [], reward_claims: [], away: [], qotd_answers: [], polls: [], poll_votes: [], quiz_facts: [], circle_quiz: [], quiz_guesses: [] }; let fid = 0;
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const monday = () => { const d = new Date(ukDay() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const inG = (g, uid) => F.group_members.some(m => m.group_id === g && m.player_id === uid);
const tG = t => F.tasks.find(x => x.id === t)?.group_id;
const onToday = tk => tk.every === 'week' || !!(((tk.days ?? 127) >> ((new Date(ukDay() + 'T12:00:00Z').getUTCDay() + 6) % 7)) & 1);
const per = t => F.tasks.find(x => x.id === t)?.every === 'week' ? monday() : ukDay();
const shared = g => !F.groups.find(x => x.id === g)?.owner, ownG = (g, u) => !!u && F.groups.find(x => x.id === g)?.owner === u;
const sg = (g, u, a) => (a && shared(g)) || inG(g, u);
// v111: circle roles. CU/CA are the asker and whether they're the site admin, set per request.
let CU = null, CA = false;
const cAdm = (c, u = CU) => !!c && (F.circles.find(x => x.id === c)?.owner === u || F.circle_members.some(m => m.circle_id === c && m.player_id === u && m.admin));
const bossG = g => { const x = F.groups.find(y => y.id === g); return !!x && !x.owner && (CA || (!!x.circle_id && cAdm(x.circle_id))); };
const addG = g => bossG(g) || (() => { const x = F.groups.find(y => y.id === g); return !!x?.circle_id && F.circle_members.some(m => m.circle_id === x.circle_id && m.player_id === CU && m.can_add); })();
const syncIn = (c, p) => F.groups.filter(g => g.circle_id === c).forEach(g => { if (!inG(g.id, p)) F.group_members.push({ group_id: g.id, player_id: p, nickname: null }); });
const syncOut = (c, p) => { F.group_members = F.group_members.filter(m => !(m.player_id === p && F.groups.find(g => g.id === m.group_id)?.circle_id === c)); };
const see = { groups: (r, u, a) => (a && !r.owner) || inG(r.id, u), group_members: (r, u, a) => sg(r.group_id, u, a), tasks: (r, u, a) => sg(r.group_id, u, a), task_done: (r, u, a) => sg(tG(r.task_id), u, a), task_notes: (r, u, a) => sg(tG(r.task_id), u, a), task_claims: (r, u, a) => sg(tG(r.task_id), u, a), task_shift: (r, u, a) => sg(tG(r.task_id), u, a), task_steps: (r, u, a) => sg(tG(r.task_id), u, a), group_invites: (r, u, a) => a && shared(r.group_id) };
const mm = s => +s.slice(0, 2) * 60 + +s.slice(3, 5), hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const shiftOf = t => F.task_shift.find(x => x.task_id === t && x.day === ukDay())?.minutes || 0;
const awayOn = (p, d) => F.away.some(a => a.player_id === p && d >= a.starts && d <= a.ends);   // v108
const owner = (t, p) => { const c = F.task_claims.find(x => x.task_id === t && x.period === p), o = c ? c.player_id : F.tasks.find(x => x.id === t)?.assigned_to; return o && inG(tG(t), o) && !awayOn(o, p) ? o : null; };
const filt = (u, rows) => { for (const [k, v] of u.searchParams) { if (['select', 'order', 'limit', 'on_conflict'].includes(k)) continue;
  const [op, ...rest] = v.split('.'), val = rest.join('.');
  rows = rows.filter(r => op === 'not' && val === 'is.null' ? r[k] != null : op === 'is' && val === 'null' ? r[k] == null : op === 'eq' ? String(r[k]) === val : op === 'gte' ? String(r[k]) >= val : op === 'lte' ? String(r[k]) <= val : op === 'in' ? val.slice(1, -1).split(',').includes(String(r[k])) : true); } return rows; };
// ---- v108: circles, cheers, rewards and away, with supabase.sql's rules ----
const inC = (c, u) => F.circle_members.some(m => m.circle_id === c && m.player_id === u);
const cMate = (a, b) => F.circle_members.some(m => m.player_id === a && inC(m.circle_id, b));
const gMate = (a, b) => F.group_members.some(m => m.player_id === a && inG(m.group_id, b));
const ukIdx = () => Math.round((new Date(ukDay() + 'T12:00:00Z') - new Date('2026-01-01T12:00:00Z')) / 864e5);
const bal = (g, p) => F.task_done.filter(d => d.player_id === p && tG(d.task_id) === g).reduce((a, d) => a + d.points, 0) - F.reward_claims.filter(c => c.group_id === g && c.player_id === p && c.status !== 'no').reduce((a, c) => a + c.cost, 0);
const GAMEN = { fivefold: 'Fivefold', groups: 'Four', search: 'Search', logic: 'Logic', path: 'Path' };
// ---- v109: question of the day, polls, quiz facts, the quiz and engagement, with supabase.sql's rules ----
function fam109(q, u, t, body, uid, send) {
  const M = q.method, now = () => new Date().toISOString(), uk = ukDay();
  const ret = rows => send((q.headers.prefer || '').includes('representation') ? 200 : 204, (q.headers.prefer || '').includes('representation') ? rows : undefined);
  const deny = () => send(403, { message: 'new row violates row-level security policy' });
  const ukOf = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  if (t === 'qotd_answers') {
    const said = (c, d) => F.qotd_answers.some(a => a.circle_id === c && a.day === d && a.player_id === uid);
    const vis = F.qotd_answers.filter(a => inC(a.circle_id, uid) && (a.player_id === uid || said(a.circle_id, a.day)));
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'POST') { for (const x of body) { if (!inC(x.circle_id, uid) || x.day !== uk || (x.player_id && x.player_id !== uid)) return deny();
        if (!String(x.body || '').trim() || x.body.length > 280) return send(400, { message: 'violates check constraint' });
        if (F.qotd_answers.some(a => a.circle_id === x.circle_id && a.day === x.day && a.player_id === uid)) return send(409, { message: 'duplicate key' });
        F.qotd_answers.push({ circle_id: x.circle_id, day: x.day, q: x.q, player_id: uid, body: x.body.trim(), created_at: now() }); } return send(201, body); }
    if (M === 'PATCH') { if (Object.keys(body).some(k => k !== 'body') || !String(body.body || '').trim()) return send(400, { message: 'bad' });
      const rows = filt(u, vis).filter(a => a.player_id === uid && a.day === uk); rows.forEach(a => a.body = body.body.trim()); return ret(rows); }
    if (M === 'DELETE') { const gone = filt(u, vis).filter(a => a.player_id === uid); F.qotd_answers = F.qotd_answers.filter(a => !gone.includes(a)); return ret(gone); }
  }
  if (t === 'polls') { const vis = F.polls.filter(p => inC(p.circle_id, uid));
    if (M === 'GET') { const o = u.searchParams.get('order') || ''; let r = filt(u, vis); if (o.startsWith('created_at.desc')) r = [...r].sort((a, b) => b.created_at.localeCompare(a.created_at)); return send(200, r.slice(0, +(u.searchParams.get('limit') || 1e9))); }
    if (M === 'POST') { const out = []; for (const x of body) {
        if (!inC(x.circle_id, uid)) return deny();
        const o = x.options || [], cl = new Date(x.closes_at) - Date.now();
        if (!String(x.question || '').trim() || x.question.length > 140 || o.length < 2 || o.length > 4 || o.some(s => !String(s).trim() || s.length > 60) || !(cl > 0 && cl <= 7 * 864e5 + 6e4)) return send(400, { message: 'violates check constraint' });
        if (F.polls.filter(p => p.made_by === uid && Date.now() - new Date(p.created_at) < 864e5).length >= 10) return send(400, { message: 'too many polls today' });
        const p = { id: 'p0000000-0000-4000-8000-' + String(++fid).padStart(12, '0'), circle_id: x.circle_id, made_by: uid, question: x.question.trim(), options: o.map(s => s.trim()), other: !!x.other, closes_at: x.closes_at, created_at: now() };
        F.polls.push(p); out.push(p); } return send(201, out); }
    if (M === 'DELETE') { const gone = filt(u, vis).filter(p => p.made_by === uid || F.circles.find(c => c.id === p.circle_id)?.owner === uid);
      F.polls = F.polls.filter(p => !gone.includes(p)); F.poll_votes = F.poll_votes.filter(v => F.polls.some(p => p.id === v.poll_id)); return ret(gone); }
  }
  if (t === 'poll_votes') {
    const pl = id => F.polls.find(p => p.id === id), vis = F.poll_votes.filter(v => pl(v.poll_id) && inC(pl(v.poll_id).circle_id, uid));
    const ok = (id, ch, oth) => { const p = pl(id); return p && inC(p.circle_id, uid) && new Date(p.closes_at) > new Date() && (ch == null || ch < p.options.length) && (oth == null || p.other) && ((ch == null) !== (oth == null)); };
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'POST') { for (const x of body) { if (!ok(x.poll_id, x.choice ?? null, x.other ?? null)) return deny();
        if (F.poll_votes.some(v => v.poll_id === x.poll_id && v.player_id === uid)) return send(409, { message: 'duplicate key' });
        F.poll_votes.push({ poll_id: x.poll_id, player_id: uid, choice: x.choice ?? null, other: x.other ?? null, created_at: now() }); } return send(201, body); }
    if (M === 'PATCH') { const rows = filt(u, vis).filter(v => v.player_id === uid);
      for (const v of rows) { const n = { ...v, ...body }; if (!ok(v.poll_id, n.choice ?? null, n.other ?? null)) return deny(); Object.assign(v, body); } return ret(rows); }
  }
  if (t === 'quiz_facts') { const vis = F.quiz_facts.filter(f => f.player_id === uid);
    if (M === 'GET') return send(200, filt(u, vis).sort((a, b) => a.created_at.localeCompare(b.created_at)));
    if (M === 'POST') { for (const x of body) { if (x.player_id && x.player_id !== uid) return deny(); if (String(x.body).length > 80) return send(400, { message: 'check' });
        if (F.quiz_facts.some(f => f.player_id === uid && f.q === x.q)) return send(409, { message: 'duplicate key' });
        F.quiz_facts.push({ player_id: uid, q: x.q, body: String(x.body), created_at: now() }); } return send(201, body); }
    if (M === 'PATCH') { if (Object.keys(body).some(k => k !== 'body') || String(body.body).length > 80) return send(400, { message: 'bad' });   // v110
      const rows = filt(u, vis); rows.forEach(f => f.body = String(body.body)); return ret(rows); }
  }
  if (t === 'circle_quiz' || t === 'quiz_guesses') return send(401, { message: 'permission denied for table ' + t });
  if (t === 'rpc/quiz_ready') { if (!inC(body.c, uid)) return send(200, null); const o = {};
    F.quiz_facts.filter(f => f.body.trim() && inC(body.c, f.player_id)).forEach(f => o[f.q] = (o[f.q] || 0) + 1); return send(200, o); }
  if (t === 'rpc/quiz_today') { const c = body.c; if (!inC(c, uid)) return send(200, null);
    if (!F.circle_quiz.some(z => z.circle_id === c && z.day === uk)) {
      const mem = F.circle_members.filter(m => m.circle_id === c).map(m => m.player_id), nm = mem.length;
      if (nm >= 2) {
        const fact = (p, qq) => F.quiz_facts.find(f => f.player_id === p && f.q === qq && f.body.trim());
        const qs = [...new Set(F.quiz_facts.map(f => f.q))].filter(qq => mem.every(p => fact(p, qq))).sort((a, b) => a - b);
        const recent = (qq, p) => F.circle_quiz.some(z => z.circle_id === c && z.q === qq && z.about === p && (new Date(uk) - new Date(z.day)) / 864e5 < 364);
        let k = 0;
        // the mock is predictable where the database is random: the lowest question first, about the next person in turn,
        // guess who on every other question when there are three or more
        for (const qq of qs) { if (k >= 3) break;
          const who = mem.filter(p => !recent(qq, p)); if (!who.length) continue;
          const about = who[(qq + k) % who.length], ans = fact(about, qq).body;
          if (nm >= 3 && k % 2 === 1) { F.circle_quiz.push({ circle_id: c, day: uk, n: k, q: qq, about, style: 'who', options: [about, ...mem.filter(p => p !== about).slice(0, 3)].sort(), said: ans, answer: about }); k++; continue; }
          const others = [...new Map(mem.filter(p => p !== about).map(p => fact(p, qq).body).filter(b => b.toLowerCase() !== ans.toLowerCase()).map(b => [b.toLowerCase(), b])).values()].slice(0, 3);
          if (!others.length) continue;
          F.circle_quiz.push({ circle_id: c, day: uk, n: k, q: qq, about, style: 'mc', options: [ans, ...others].sort(), said: null, answer: ans }); k++;
        }
      }
    }
    return send(200, F.circle_quiz.filter(z => z.circle_id === c && z.day === uk).sort((a, b) => a.n - b.n).map(z => {
      const g = F.quiz_guesses.find(x => x.circle_id === c && x.day === uk && x.n === z.n && x.player_id === uid), all = F.quiz_guesses.filter(x => x.circle_id === c && x.day === uk && x.n === z.n);
      return { n: z.n, q: z.q, about: z.about, style: z.style, options: z.options, said: z.said, pick: g ? g.pick : null, right: g ? g.right_ : null, answer: g || z.about === uid ? z.answer : null, guessed: all.length, got: all.filter(x => x.right_).length }; })); }
  if (t === 'rpc/quiz_guess') { const c = body.c, z = F.circle_quiz.find(x => x.circle_id === c && x.day === uk && x.n === body.p_n);
    if (!inC(c, uid) || !z || z.about === uid || !z.options.includes(body.p_pick)) return send(200, { ok: false });
    if (F.quiz_guesses.some(x => x.circle_id === c && x.day === uk && x.n === z.n && x.player_id === uid)) return send(200, { ok: false, why: 'done' });
    const right = z.style === 'who' ? body.p_pick === z.about : body.p_pick.trim().toLowerCase() === z.answer.trim().toLowerCase();
    F.quiz_guesses.push({ circle_id: c, day: uk, n: z.n, player_id: uid, pick: body.p_pick, right_: right, created_at: now() });
    return send(200, { ok: true, right, answer: z.answer }); }
  if (t === 'rpc/circle_engagement') { const c = body.c; if (!inC(c, uid)) return send(200, null);
    const mem = F.circle_members.filter(m => m.circle_id === c).map(m => m.player_id), d0 = new Date(uk + 'T12:00:00Z'), mon = new Date(d0 - ((d0.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    const ev = [...F.qotd_answers.filter(a => a.circle_id === c).map(a => [a.player_id, a.day, 3, 'q']),
      ...F.polls.filter(p => p.circle_id === c).map(p => [p.made_by, ukOf(p.created_at), 2, 'p']),
      ...F.poll_votes.filter(v => F.polls.find(p => p.id === v.poll_id)?.circle_id === c).map(v => [v.player_id, ukOf(v.created_at), 1, 'v']),
      ...F.quiz_guesses.filter(g => g.circle_id === c).map(g => [g.player_id, g.day, g.right_ ? 3 : 1, g.right_ ? 'r' : 'g']),
      ...F.quiz_facts.filter(f => mem.includes(f.player_id) && f.body.trim()).map(f => [f.player_id, ukOf(f.created_at), 1, 'f']),
      ...F.cheers.filter(h => mem.includes(h.from_id) && mem.includes(h.to_id)).map(h => [h.from_id, ukOf(h.created_at), 1, 'c'])];
    return send(200, mem.map(p => { const mine = ev.filter(e => e[0] === p), wk = mine.filter(e => e[1] >= mon);
      return { player_id: p, week: wk.reduce((a, e) => a + e[2], 0), total: mine.reduce((a, e) => a + e[2], 0), right: mine.filter(e => e[3] === 'r').length, days: new Set(wk.map(e => e[1])).size }; })); }
  return false;
}
function circ(q, u, t, body, uid, adm, send) {
  const id = () => 'c0000000-0000-4000-8000-' + String(++fid).padStart(12, '0'), M = q.method;
  const ret = rows => send((q.headers.prefer || '').includes('representation') ? 200 : 204, (q.headers.prefer || '').includes('representation') ? rows : undefined);
  if (t === 'rpc/make_circle') { if (F.circles.filter(c => c.owner === uid).length >= 10) return send(400, { message: 'too many circles' });
    const nm = String(body.p_name || '').trim(); if (!nm || nm.length > 40) return send(400, { message: 'check' });
    const c = { id: id(), name: nm, owner: uid, approve: false, code: null, code_at: null, created_at: new Date().toISOString() }; F.circles.push(c); F.circle_members.push({ circle_id: c.id, player_id: uid, joined_at: c.created_at, admin: false, can_add: false }); return send(200, c.id); }
  if (t === 'rpc/circle_code') { const c = F.circles.find(x => x.id === body.c && cAdm(x.id)); if (!c) return send(200, null);
    if (!c.code || body.fresh || Date.now() - new Date(c.code_at) > 30 * 864e5) { c.code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''); c.code_at = new Date().toISOString(); }
    return send(200, c.code); }
  if (t === 'circle_requests') { const vis = F.circle_requests.filter(r => r.player_id === uid || cAdm(r.circle_id));
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'DELETE') { const gone = filt(u, vis); F.circle_requests = F.circle_requests.filter(r => !gone.includes(r)); return ret(gone); } return send(401, {}); }
  if (t === 'rpc/circle_set') { const c = F.circles.find(x => x.id === body.c); if (!c || !cAdm(c.id)) return send(200, false); c.approve = !!body.p_approve; return send(200, true); }
  if (t === 'rpc/circle_decide') { const i = F.circle_requests.findIndex(r => r.circle_id === body.c && r.player_id === body.p); if (!cAdm(body.c) || i < 0) return send(200, false);
    F.circle_requests.splice(i, 1); if (body.ok && !inC(body.c, body.p)) { F.circle_members.push({ circle_id: body.c, player_id: body.p, joined_at: new Date().toISOString(), admin: false, can_add: false }); syncIn(body.c, body.p); } return send(200, true); }
  if (t === 'rpc/circle_add') { if (!cAdm(body.c)) return send(200, { ok: false, why: 'admin' });
    const pl = Object.values(players).find(x => x.name.toLowerCase() === String(body.p_name || '').trim().toLowerCase()); if (!pl) return send(200, { ok: false, why: 'name' });
    if (inC(body.c, pl.id)) return send(200, { ok: false, why: 'in' });
    F.circle_members.push({ circle_id: body.c, player_id: pl.id, joined_at: new Date().toISOString(), admin: false, can_add: false }); syncIn(body.c, pl.id); F.circle_requests = F.circle_requests.filter(r => !(r.circle_id === body.c && r.player_id === pl.id)); return send(200, { ok: true, id: pl.id }); }
  if (t === 'rpc/make_list') { if (!cAdm(body.c)) return send(403, { message: 'not an admin' }); const nm = String(body.p_name || '').trim().slice(0, 40); if (!nm) return send(400, { message: 'name' });
    if (F.groups.filter(g => g.circle_id === body.c).length >= 10) return send(400, { message: 'too many lists' });
    const g = { id: id(), name: nm, word: 'chores', points: true, owner: null, circle_id: body.c, created_at: new Date().toISOString() }; F.groups.push(g); F.circle_members.filter(m => m.circle_id === body.c).forEach(m => syncIn(body.c, m.player_id)); return send(200, g.id); }
  if (t === 'rpc/circle_role') { const c = F.circles.find(x => x.id === body.c), m = F.circle_members.find(x => x.circle_id === body.c && x.player_id === body.p);
    if (!c || !cAdm(c.id) || !m || (body.p_admin != null && c.owner === body.p)) return send(200, false);
    if (body.p_admin != null) m.admin = !!body.p_admin; if (body.p_add != null) m.can_add = !!body.p_add; return send(200, true); }
  if (t === 'rpc/circle_lead') { const c = F.circles.find(x => x.id === body.c && x.owner === uid);
    if (!c || body.p === uid || !inC(c.id, body.p)) return send(200, false);
    F.circle_members.forEach(m => { if (m.circle_id === c.id && [uid, body.p].includes(m.player_id)) m.admin = true; }); c.owner = body.p; return send(200, true); }
  if (t === 'circles') { const vis = F.circles.filter(c => inC(c.id, uid));
    if (M === 'GET') { if ((u.searchParams.get('select') || '').includes('code')) return send(401, { message: 'permission denied for table circles' }); return send(200, filt(u, vis).map(({ code, code_at, ...r }) => r)); }
    if (M === 'PATCH') { if (Object.keys(body).some(k => k !== 'name') || !String(body.name || '').trim() || body.name.length > 40) return send(400, { message: 'bad' });
      const rows = filt(u, vis).filter(c => cAdm(c.id)); rows.forEach(c => c.name = body.name.trim()); return ret(rows); }
    if (M === 'DELETE') { const gone = filt(u, vis).filter(c => c.owner === uid); F.groups.forEach(g => { if (gone.some(c => c.id === g.circle_id)) g.circle_id = null; }); F.circles = F.circles.filter(c => !gone.includes(c)); F.circle_members = F.circle_members.filter(m => F.circles.some(c => c.id === m.circle_id)); return ret(gone); }
    return send(401, { message: 'permission denied' }); }
  if (t === 'circle_members') { const vis = F.circle_members.filter(m => inC(m.circle_id, uid)), own = c => F.circles.find(x => x.id === c)?.owner === uid;
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'DELETE') { const gone = filt(u, vis).filter(m => F.circles.find(x => x.id === m.circle_id)?.owner !== m.player_id && (m.player_id === uid || cAdm(m.circle_id))); F.circle_members = F.circle_members.filter(m => !gone.includes(m)); gone.forEach(m => syncOut(m.circle_id, m.player_id)); return ret(gone); }
    return send(401, { message: 'permission denied' }); }
  if (t === 'rpc/cheer') { const to = body.p_to, ref = String(body.p_ref || ''); let lab = null;
    if (!to || to === uid) return send(200, { ok: false, why: 'who' });
    if (body.p_kind === 'result') { const [g, d] = ref.split(':'); lab = GAMEN[g];
      if (!lab || Math.abs(+d - ukIdx()) > 1 || !cMate(uid, to) || !results.some(r => r.player_id === to && r.game === g && r.day === +d)) return send(200, { ok: false, why: 'no' }); }
    else if (body.p_kind === 'done') { const [tk, per] = [ref.slice(0, 36), ref.slice(37)], k = F.tasks.find(x => x.id === tk);
      if (!k || !inG(k.group_id, uid) || !F.task_done.some(d => d.task_id === tk && d.period === per && d.player_id === to)) return send(200, { ok: false, why: 'no' }); lab = k.name; }
    else return send(200, { ok: false, why: 'kind' });
    if (!F.cheers.some(c => c.from_id === uid && c.to_id === to && c.kind === body.p_kind && c.ref === ref)) F.cheers.push({ id: ++fid, from_id: uid, to_id: to, kind: body.p_kind, ref, label: lab, seen: false, pushed: false, created_at: new Date().toISOString() });
    return send(200, { ok: true }); }
  if (t === 'rpc/cheers_seen') { F.cheers.forEach(c => { if (c.to_id === uid) c.seen = true; }); return send(200, null); }
  if (t === 'rpc/circle_cheers') { if (!inC(body.c, uid)) return send(200, []);
    return send(200, F.circle_members.filter(m => m.circle_id === body.c).map(m => ({ player_id: m.player_id, n: F.cheers.filter(x => x.to_id === m.player_id && x.created_at >= body.since).length }))); }
  if (t === 'cheers') { if (M !== 'GET') return send(401, { message: 'permission denied' }); return send(200, filt(u, F.cheers.filter(c => c.to_id === uid || c.from_id === uid))); }
  if (t === 'rewards') { const vis = F.rewards.filter(r => inG(r.group_id, uid) || (adm && shared(r.group_id))), may = g => bossG(g);
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'POST') { const out = []; for (const x of body) { if (!may(x.group_id)) return send(403, { message: 'row-level security' }); if (!(x.cost >= 1 && x.cost <= 100000) || !String(x.name || '').trim()) return send(400, { message: 'check' });
      const r = { id: id(), active: true, created_at: new Date().toISOString(), ...x }; F.rewards.push(r); out.push(r); } return send(201, out); }
    if (M === 'PATCH') { if (Object.keys(body).some(k => !['name', 'cost', 'active'].includes(k))) return send(401, { message: 'permission denied' }); const rows = filt(u, vis).filter(r => may(r.group_id)); rows.forEach(r => Object.assign(r, body)); return ret(rows); }
    if (M === 'DELETE') { const gone = filt(u, vis).filter(r => may(r.group_id)); F.rewards = F.rewards.filter(r => !gone.includes(r)); F.reward_claims.forEach(c => { if (gone.some(g => g.id === c.reward_id)) c.reward_id = null; }); return ret(gone); } }
  if (t === 'reward_claims') { const vis = F.reward_claims.filter(r => inG(r.group_id, uid) || (adm && shared(r.group_id)));
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'DELETE') { const gone = filt(u, vis).filter(c => c.player_id === uid && c.status === 'waiting'); F.reward_claims = F.reward_claims.filter(c => !gone.includes(c)); return ret(gone); }
    return send(401, { message: 'permission denied' }); }
  if (t === 'rpc/claim_reward') { const w = F.rewards.find(r => r.id === body.r && r.active), g = w && F.groups.find(x => x.id === w.group_id);
    if (!w || !inG(w.group_id, uid) || !shared(w.group_id) || g.points === false) return send(200, { ok: false, why: 'gone' });
    if (F.reward_claims.filter(c => c.group_id === w.group_id && c.player_id === uid && c.status === 'waiting').length >= 3) return send(200, { ok: false, why: 'many' });
    if (bal(w.group_id, uid) < w.cost) return send(200, { ok: false, why: 'points' });
    F.reward_claims.push({ id: id(), reward_id: w.id, group_id: w.group_id, player_id: uid, name: w.name, cost: w.cost, status: 'waiting', made_at: new Date().toISOString(), decided_at: null });
    return send(200, { ok: true, left: bal(w.group_id, uid) }); }
  if (t === 'rpc/decide_claim') { const c = F.reward_claims.find(x => x.id === body.c && x.status === 'waiting' && bossG(x.group_id)); if (!c) return send(200, false);
    c.status = body.ok ? 'yes' : 'no'; c.decided_at = new Date().toISOString(); return send(200, true); }
  if (t === 'away') { const vis = F.away.filter(a => a.player_id === uid || gMate(uid, a.player_id) || cMate(uid, a.player_id) || (adm && F.group_members.some(m => m.player_id === a.player_id && !F.groups.find(g => g.id === m.group_id)?.owner)));
    if (M === 'GET') return send(200, filt(u, vis));
    if (M === 'POST') { for (const x of body) { if (x.player_id !== uid) return send(403, { message: 'row-level security' }); if (!(x.ends >= x.starts) || (new Date(x.ends) - new Date(x.starts)) / 864e5 > 92) return send(400, { message: 'check' });
      F.away = F.away.filter(a => a.player_id !== uid); F.away.push({ player_id: uid, starts: x.starts, ends: x.ends }); } return send(201, body); }
    if (M === 'DELETE') { const gone = filt(u, vis).filter(a => a.player_id === uid); F.away = F.away.filter(a => !gone.includes(a)); return ret(gone); }
    if (M === 'PATCH') { if (Object.keys(body).some(k => !['starts', 'ends'].includes(k))) return send(401, { message: 'permission denied' });
      const rows = filt(u, vis).filter(a => a.player_id === uid), bad = rows.some(a => { const x = { ...a, ...body }; return !(x.ends >= x.starts) || (new Date(x.ends) - new Date(x.starts)) / 864e5 > 92; });
      if (bad) return send(400, { message: 'check' }); rows.forEach(a => Object.assign(a, body)); return ret(rows); }
    return send(401, { message: 'permission denied' }); }
  return false;
}
function family(q, u, body, uid, adm, send) {
  const t = u.pathname.slice(9);
  if (t === 'rpc/task_totals') { const mon = monday(), o = {};
    for (const d of F.task_done.filter(d => see.task_done(d, uid, adm) && tG(d.task_id) === body.g)) { const x = o[d.player_id] ||= { player_id: d.player_id, week: 0, total: 0 }; x.total += d.points; if (d.period >= mon) x.week += d.points; }
    return send(200, Object.values(o)); }
  if (t === 'rpc/push_on') { F.push_subs = (F.push_subs || []).filter(x => x.endpoint !== body.e); F.push_subs.push({ endpoint: body.e, player_id: uid, p256dh: body.k, auth: body.a }); return send(200, true); }
  if (t === 'rpc/push_nudge') { F.push_subs = (F.push_subs || []).filter(x => x.endpoint !== body.e); F.push_subs.push({ endpoint: body.e, player_id: uid, p256dh: body.k, auth: body.a, nudge: !!body.want }); return send(200, !!body.want); }
  if (t === 'rpc/push_test') { F.tests = (F.tests || 0) + 1; return send(200, (F.push_subs || []).filter(x => x.player_id === uid).length); }
  if (t === 'rpc/push_off') { F.push_subs = (F.push_subs || []).filter(x => !(x.endpoint === body.e && x.player_id === uid)); return send(200, null); }
  if (t === 'rpc/start_own') { if (F.groups.filter(g => g.owner === uid).length >= 5) return send(400, { message: 'too many groups' });
    const g = { id: 'f0000000-0000-4000-8000-' + String(++fid).padStart(12, '0'), created_at: new Date().toISOString(), name: String(body.p_name || '').trim().slice(0, 40) || 'Just me', word: 'habits', points: false, owner: uid };
    F.groups.push(g); F.group_members.push({ group_id: g.id, player_id: uid, nickname: null }); return send(200, g.id); }
  if (t === 'rpc/run_late') { const today = ukDay(), now = mm(new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false })), p = body.p_minutes;
    if (p === 0) { const n = F.task_shift.length; F.task_shift = F.task_shift.filter(s => !(s.player_id === uid && s.day === today && !F.task_done.some(d => d.task_id === s.task_id && d.period === today))); return send(200, n - F.task_shift.length); }
    if (!(p >= 15 && p <= 240)) return send(400, { message: 'minutes' });
    let n = 0;
    for (const k of F.tasks) { if (!k.active || k.removed_at || k.every === 'week' || !k.opens || !(k.opens.slice(0, 5) < k.closes.slice(0, 5)) || !inG(k.group_id, uid) || !onToday(k)) continue;
      if (!(ownG(k.group_id, uid) || owner(k.id, today) === uid) || F.task_done.some(d => d.task_id === k.id && d.period === today)) continue;
      const had = shiftOf(k.id), want = Math.min(had + p, 1439 - mm(k.closes)); if (mm(k.closes) + had <= now || want <= had) continue;
      F.task_shift = F.task_shift.filter(s => !(s.task_id === k.id && s.day === today)); F.task_shift.push({ task_id: k.id, day: today, minutes: want, player_id: uid }); n++; }
    return send(200, n); }
  if (t === 'rpc/log_done') { const at = new Date(Math.min(Date.now(), new Date(body.p_at || Date.now()))), k = F.tasks.find(x => x.id === body.p_task && x.active && !x.removed_at);
    if (Date.now() - at > 864e5) return send(200, { ok: false, why: 'old' });
    if (!k || !inG(k.group_id, uid)) return send(200, { ok: false, why: 'gone' });
    const d = at.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), p = k.every === 'week' ? monday() : d;
    if (k.every !== 'week' && !(((k.days ?? 127) >> ((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)) & 1)) return send(200, { ok: false, why: 'offday' });
    if (F.task_done.some(x => x.task_id === k.id && x.period === p)) return send(200, { ok: false, why: 'done' });
    if (![null, uid].includes(owner(k.id, p))) return send(200, { ok: false, why: 'theirs' });
    const n = at.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }), sh = F.task_shift.find(x => x.task_id === k.id && x.day === d)?.minutes || 0;
    const o = k.opens ? hhmm(mm(k.opens) + sh) : '', c = k.closes ? hhmm(mm(k.closes) + sh) : '', outside = !!k.opens && !(o < c ? n >= o && n < c : n >= o || n < c);
    const mini = !!body.p_mini && !!k.mini; F.task_done.push({ task_id: k.id, period: p, player_id: uid, points: outside || mini ? 0 : k.points, outside, mini, done_at: at.toISOString(), sent_late: Date.now() - at > 12e4 });
    return send(200, { ok: true, points: outside ? 0 : k.points, outside }); }
  if (t === 'rpc/join_group') { const c = String(body.p_code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), iv = F.group_invites.find(i => i.code === c && Date.now() - new Date(i.made_at) < 14 * 864e5);
    const ci = !iv && F.circles.find(x => x.code === c && Date.now() - new Date(x.code_at) < 30 * 864e5);
    if (ci && ci.approve && !inC(ci.id, uid)) { if (!F.circle_requests.some(r => r.circle_id === ci.id && r.player_id === uid)) F.circle_requests.push({ circle_id: ci.id, player_id: uid, made_at: new Date().toISOString() }); return send(200, { ok: true, pending: true, name: ci.name }); }
    if (ci) { if (!inC(ci.id, uid)) { F.circle_members.push({ circle_id: ci.id, player_id: uid, joined_at: new Date().toISOString(), admin: false, can_add: false }); syncIn(ci.id, uid); } return send(200, { ok: true, circle: ci.id, name: ci.name }); }
    if (!iv) return send(200, { ok: false, why: 'code' });
    if (!inG(iv.group_id, uid)) F.group_members.push({ group_id: iv.group_id, player_id: uid, nickname: null });
    return send(200, { ok: true, group: iv.group_id, name: F.groups.find(g => g.id === iv.group_id)?.name }); }
  const v108 = circ(q, u, t, body, uid, adm, send); if (v108 !== false) return v108;
  const v109 = fam109(q, u, t, body, uid, send); if (v109 !== false) return v109;
  if (!F[t]) return false;
  const vis = F[t].filter(r => see[t](r, uid, adm));
  if (q.method === 'GET') return send(200, filt(u, vis));
  const ret = rows => send((q.headers.prefer || '').includes('representation') ? (q.method === 'POST' ? 201 : 200) : 204, (q.headers.prefer || '').includes('representation') ? rows : undefined);
  if (q.method === 'DELETE' && t === 'tasks') return send(403, { message: 'permission denied for table tasks' });
  if (q.method === 'DELETE' && t === 'task_steps') { const gone = filt(u, vis).filter(r => r.period === per(r.task_id) && inG(tG(r.task_id), uid) && [null, uid].includes(owner(r.task_id, r.period)));
    F.task_steps = F.task_steps.filter(r => !gone.includes(r)); return ret(gone); }
  if (q.method === 'DELETE') { const gone = filt(u, vis).filter(r => t === 'task_notes' || t === 'task_claims' ? bossG(tG(r.task_id)) || r.player_id === uid : t === 'groups' ? bossG(r.id) || r.owner === uid : t !== 'task_done' ? adm : bossG(tG(r.task_id)) || (r.player_id === uid && r.period === per(r.task_id)));
    F[t] = F[t].filter(r => !gone.includes(r));
    if (t === 'groups') { const ts = F.tasks.filter(x => gone.some(g => g.id === x.group_id)).map(x => x.id); F.group_members = F.group_members.filter(m => !gone.some(g => g.id === m.group_id)); F.tasks = F.tasks.filter(x => !ts.includes(x.id)); F.task_done = F.task_done.filter(d => !ts.includes(d.task_id)); }
    if (t === 'tasks') F.task_done = F.task_done.filter(d => !gone.some(x => x.id === d.task_id));
    F.task_claims = F.task_claims.filter(c => F.tasks.some(x => x.id === c.task_id));
    F.task_notes = F.task_notes.filter(n => F.task_done.some(d => d.task_id === n.task_id && d.period === n.period));
    return ret(gone); }
  if (q.method === 'PATCH' && t === 'group_members') { if (Object.keys(body).some(k => k !== 'nickname') || (body.nickname != null && !(body.nickname.length >= 1 && body.nickname.length <= 24))) return send(400, { message: 'bad' });
    const rows = filt(u, vis).filter(r => adm || r.player_id === uid); rows.forEach(r => Object.assign(r, body)); return ret(rows); }
  if (q.method === 'PATCH') { if (t === 'task_done' || 'owner' in body) return ret([]);
    if (t === 'groups' && 'circle_id' in body) return send(403, { message: 'list' });
    const rows = filt(u, vis).filter(r => t === 'groups' ? bossG(r.id) || r.owner === uid : t === 'tasks' ? addG(r.group_id) || (ownG(r.group_id, uid) && !body.suggested_by) : adm);
    rows.forEach(r => { const b2 = { ...body }; if (t === 'tasks' && F.groups.find(g => g.id === r.group_id)?.circle_id && !bossG(r.group_id)) { delete b2.points; delete b2.assigned_to; } Object.assign(r, b2); }); return ret(rows); }
  if (q.method === 'POST') { const out = [];
    for (const x of body) {
      if (t === 'task_done') { if (Object.keys(x).some(k => k !== 'task_id' && k !== 'mini')) return send(401, { message: 'permission denied' });
        const tk = F.tasks.find(y => y.id === x.task_id); if (!tk || !tk.active || !inG(tk.group_id, uid) || !onToday(tk)) return send(403, { message: 'row-level security' });
        const n = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }), sh = shiftOf(tk.id), o = tk.opens ? hhmm(mm(tk.opens) + sh) : '', c = tk.closes ? hhmm(mm(tk.closes) + sh) : '';
        const outside = !!tk.opens && !(o < c ? n >= o && n < c : n >= o || n < c);
        const mini = !!x.mini && !!tk.mini, r = { task_id: x.task_id, period: per(x.task_id), player_id: uid, points: outside || mini ? 0 : tk.points, outside, mini, done_at: new Date().toISOString() };
        if (F.task_done.some(d => d.task_id === r.task_id && d.period === r.period)) return send(409, { message: 'duplicate key' });
        if (![null, uid].includes(owner(r.task_id, r.period))) return send(403, { message: 'row-level security' });
        F.task_done.push(r); out.push(r); continue; }
      if (t === 'task_steps') { if (Object.keys(x).some(k => !['task_id', 'step'].includes(k))) return send(401, { message: 'permission denied' });
        const tk = F.tasks.find(y => y.id === x.task_id), p = per(x.task_id);
        if (!tk || !tk.active || tk.removed_at || !(tk.subtasks || []).includes(x.step) || !inG(tk.group_id, uid) || !onToday(tk) || ![null, uid].includes(owner(tk.id, p))) return send(403, { message: 'row-level security' });
        if (F.task_steps.some(r => r.task_id === tk.id && r.period === p && r.step === x.step)) return send(409, { message: 'duplicate key' });
        const r = { task_id: tk.id, period: p, step: x.step, player_id: uid, done_at: new Date().toISOString() }; F.task_steps.push(r); out.push(r); continue; }
      if (t === 'task_claims') { if (Object.keys(x).some(k => !['task_id', 'player_id'].includes(k))) return send(401, { message: 'permission denied' });
        const tk = F.tasks.find(y => y.id === x.task_id), p = per(x.task_id), pl = adm && x.player_id ? x.player_id : uid;
        if (!tk || !tk.active || tk.removed_at || !onToday(tk) || F.task_done.some(d => d.task_id === tk.id && d.period === p) || !inG(tk.group_id, pl) || (!adm && owner(tk.id, p))) return send(403, { message: 'row-level security' });
        if (F.task_claims.some(c => c.task_id === tk.id && c.period === p)) return send(409, { message: 'duplicate key' });
        const r = { task_id: tk.id, period: p, player_id: pl, claimed_by: uid, claimed_at: new Date().toISOString() }; F.task_claims.push(r); out.push(r); continue; }
      if (t === 'task_notes') { if (Object.keys(x).some(k => !['task_id', 'period', 'body'].includes(k))) return send(401, { message: 'permission denied' });
        if (!inG(tG(x.task_id), uid)) return send(403, { message: 'row-level security' });
        if (!F.task_done.some(d => d.task_id === x.task_id && d.period === x.period)) return send(409, { message: 'foreign key' });
        if (!String(x.body || '').trim() || x.body.length > 280) return send(400, { message: 'check constraint' });
        const r = { id: 'n0000000-0000-4000-8000-' + String(++fid).padStart(12, '0'), ...x, player_id: uid, created_at: new Date().toISOString() }; F.task_notes.push(r); out.push(r); continue; }
      if (t === 'tasks' && addG(x.group_id) && !x.suggested_by) { if (!bossG(x.group_id)) { x.points = 10; delete x.assigned_to; } }   // v111
      else if (t === 'tasks' && !(adm && shared(x.group_id))) {   // the owner adds to their own group; a member suggests in a shared one
        const own = ownG(x.group_id, uid) && !x.suggested_by;
        const sug = inG(x.group_id, uid) && shared(x.group_id) && x.suggested_by === uid && x.active === false && !x.assigned_to && F.tasks.filter(k => k.group_id === x.group_id && k.suggested_by === uid && !k.active && !k.removed_at).length < 5;
        if (!own && !sug) return send(403, { message: 'row-level security' }); }
      else if (!adm || (t === 'groups' && x.owner) || (['group_members', 'group_invites'].includes(t) && !shared(x.group_id))) return send(403, { message: 'row-level security' });
      const r = t === 'group_members' || t === 'group_invites' ? { ...x } : { id: 'f0000000-0000-4000-8000-' + String(++fid).padStart(12, '0'), created_at: new Date().toISOString(), ...(t === 'tasks' ? { every: 'day', days: 127, active: true, sort: 0, suggested_by: null } : t === 'groups' ? { word: 'tasks', points: true, owner: null } : {}), ...x };
      if (t === 'group_invites') { const i = F.group_invites.findIndex(v => v.group_id === r.group_id); if (i >= 0) F.group_invites.splice(i, 1); F.group_invites.push(r); out.push(r); continue; }
      if (t === 'group_members' && F.group_members.some(m => m.group_id === r.group_id && m.player_id === r.player_id)) return send(409, {});
      F[t].push(r); out.push(r); }
    return ret(out); }
  return false;
}
http.createServer((q, r) => {
  let b = ''; q.on('data', c => b += c); q.on('end', () => {
    const u = new URL(q.url, 'http://x'), send = (s, j) => { r.writeHead(s, { ...cors, 'Content-Type': 'application/json' }); r.end(j === undefined ? '' : JSON.stringify(j)); };
    if (q.method === 'OPTIONS') return send(204);
    if (u.pathname === '/mock/admin') { const p = Object.values(players).find(p => p.name === u.searchParams.get('name')); admins.add(p.id); return send(200, { ok: p.id }); }
    if (u.pathname === '/mock/move') { move(byName(u.searchParams.get('old'))?.id, byName(u.searchParams.get('new'))?.id); return send(200, { ok: 1 }); }
    if (u.pathname === '/mock/age') { const t = u.searchParams.get('table'), d = +u.searchParams.get('days') || 1; (F[t] || []).forEach(r => { if (r.created_at) r.created_at = new Date(new Date(r.created_at) - d * 864e5).toISOString(); }); return send(200, { ok: 1 }); }   // v109
    if (u.pathname === '/mock/dump') return send(200, { players, priv, results, rec, F });
    if (u.pathname === '/mock/push') { const j = JSON.parse(b); F[j.table].push(...(j.rows || [])); (j.patch || []).forEach(([id, p]) => Object.assign(F.tasks.find(x => x.id === id), p)); return send(200, {}); }
    if (u.pathname === '/auth/v1/signup') { const id = '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'), at = 'at' + id; tok[at] = id; return send(200, { access_token: at, refresh_token: 'rt' + id, expires_in: 3600, user: { id } }); }
    const uid = tok[(q.headers.authorization || '').slice(7)]; if (!uid) return send(401, {});
    const body = b ? JSON.parse(b) : null, adm = admins.has(uid); CU = uid; CA = adm;
    if (family(q, u, body, uid, adm, send) !== false) return;
    if (u.pathname === '/rest/v1/rpc/admin_rename') { const nm = String(body.p_name || '').trim();   // v113
      if (!adm) return send(200, { ok: false, why: 'admin' }); if (!/^[A-Z][a-z]{2,11} [A-Z][a-z]{2,11}$/.test(nm)) return send(200, { ok: false, why: 'format' });
      if (Object.values(players).some(x => x.id !== body.p && x.name.toLowerCase() === nm.toLowerCase())) return send(200, { ok: false, why: 'taken' });
      if (!players[body.p]) return send(200, { ok: false, why: 'gone' }); players[body.p].name = nm; return send(200, { ok: true }); }
    switch (u.pathname) {
      case '/rest/v1/players':
        if (q.method === 'GET') { const nm = u.searchParams.get('name'), id = eq(u, 'id');
          if (u.searchParams.get('id')?.startsWith('in.')) return send(200, filt(u, Object.values(players)));
          return send(200, Object.values(players).filter(p => (!nm || p.name.toLowerCase() === nm.slice(6).toLowerCase()) && (!id || p.id === id))); }
        if (q.method === 'DELETE') { const id = eq(u, 'id'); if (!adm || admins.has(id) || !players[id]) return send(200, []); const row = players[id]; delete players[id]; delete priv[id]; results = results.filter(x => x.player_id !== id); return send(200, [row]); }
        for (const p of body) { if (p.id !== uid) return send(403, {}); if (Object.values(players).some(x => x.id !== p.id && x.name.toLowerCase() === p.name.toLowerCase())) return send(409, {}); players[p.id] = { ...players[p.id], ...p, created_at: players[p.id]?.created_at || new Date().toISOString() }; }
        return send(201);
      case '/rest/v1/results':
        if (q.method === 'GET') { const dg = u.searchParams.get('day') || ''; if (dg.startsWith('gte.')) { const m = +dg.slice(4), gm = eq(u, 'game'), pin = (u.searchParams.get('player_id') || '').match(/^in\.\((.*)\)$/); return send(200, results.filter(x => x.day >= m && (!gm || x.game === gm) && (!pin || pin[1].split(',').includes(x.player_id)))); } const d = eq(u, 'day'), pid = eq(u, 'player_id'), gm = eq(u, 'game'); return send(200, results.filter(x => (!d || x.day == d) && (!pid || x.player_id === pid) && (!gm || x.game === gm))); }
        if (u.searchParams.get('on_conflict') !== 'game,day,player_id') return send(400, { message: 'no unique constraint matching on_conflict' });
        for (const x of body) { x.game ||= 'fivefold'; if (x.player_id !== uid || !['fivefold', 'groups', 'search', 'logic', 'path'].includes(x.game)) return send(403, {}); if (!results.some(y => y.game === x.game && y.day === x.day && y.player_id === x.player_id)) results.push(x); }
        return send(201);
      case '/rest/v1/private_profiles':
        if (q.method === 'GET') return send(200, adm ? Object.values(priv) : []);   // hidden from non-admins
        for (const x of body) { if (x.id !== uid) return send(403, {}); priv[x.id] = x; }
        return send(201);
      case '/rest/v1/rpc/set_recovery':
        if (!players[uid] || body.code.length < 20) return send(400, {}); rec[uid] = { code: body.code.toLowerCase(), fails: 0, until: 0 }; return send(204);
      case '/rest/v1/rpc/restore_player': {
        const p = byName(body.p_name); if (!p) return send(200, { ok: false, why: 'name' }); if (p.id === uid) return send(200, { ok: false, why: 'same' });
        const x = rec[p.id]; if (!x) return send(200, { ok: false, why: 'nocode' }); if (x.until > Date.now()) return send(200, { ok: false, why: 'locked' });
        if (x.code !== body.p_code.trim().toLowerCase()) { x.fails++; if (x.fails >= 5) x.until = Date.now() + 9e5; return send(200, { ok: false, why: 'code' }); }
        x.fails = 0; move(p.id, uid); return send(200, { ok: true, name: players[uid].name, avatar: players[uid].avatar || null, real_name: priv[uid]?.real_name || null }); }
      case '/rest/v1/admins':
        return send(200, adm ? [...admins].map(id => ({ id })) : []);
    }
    send(404, {});
  });
}).listen(8811);
