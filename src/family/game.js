// Family (v109): for each circle, the question of the day, polls, a quiz about each other, and who's joining in most.
// The questions live in family/qotd.js and family/quiz.js. Everything is per circle; the circle is in the address (#c=id).
{
const C = window.Core, $ = C.$, esc = C.esc;
const me = () => C.myId();
const UK = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const EPOCH = Date.UTC(2026, 0, 1), ukIdx = () => Math.round((Date.parse(UK() + 'T00:00:00Z') - EPOCH) / 864e5);
// each circle walks the bank in its own order: a fixed start from its id, then a step that visits every question once
const qotdIndex = (cid, d = ukIdx()) => (parseInt(String(cid).replace(/-/g, '').slice(0, 8), 16) % QOTD.length + d * 389) % QOTD.length;
const qotdOf = cid => { const i = qotdIndex(cid), [k, t] = QOTD[i].split('|'); return { i, k, t }; };
const KIND = { l: 'Just for fun', d: 'Getting to know you', m: 'What would you do?', w: 'Would you rather', h: 'What if…', r: 'Remember when' };
const FIRST = 20, DAILY = 2;   // questions about yourself: 20 to start, then 2 a day

let cs = [], cid = null, S = {}, busy = false, flow = null, pollForm = null, lbAll = false, mineOn = false;
const circle = () => cs.find(c => c.id === cid);
const P = id => window.Circles?.P?.[id];
const name = id => id === me() ? 'You' : P(id)?.name || 'Someone';
const av = id => C.avatarHTML(P(id)?.name || '?', P(id)?.avatar);

// ---------- loading ----------
async function load() {
  if (!C.online() || !C.store().profile) { $('fmC').innerHTML = '<p class="fmempty">Family needs the internet and a player name.</p>'; return; }
  cs = await window.Circles.load(true) || [];
  const h = /#c=([0-9a-f-]{36})/.exec(location.hash)?.[1];
  cid = cs.some(c => c.id === h) ? h : cs.some(c => c.id === C.store().famC) ? C.store().famC : cs[0]?.id || null;
  if (!cid) return draw();
  C.store().famC = cid; C.save();
  const d = UK(), c = cid;
  try {
    const [qa, polls, votes, facts, quiz, ready, eng] = await Promise.all([
      C.api(`qotd_answers?select=player_id,body,created_at&circle_id=eq.${c}&day=eq.${d}&order=created_at`),
      C.api(`polls?select=id,made_by,question,options,other,closes_at,created_at&circle_id=eq.${c}&order=created_at.desc&limit=20`),
      C.api(`poll_votes?select=poll_id,player_id,choice,other`),
      C.api('quiz_facts?select=q,body,created_at&order=created_at'),
      C.api('rpc/quiz_today', { method: 'POST', body: JSON.stringify({ c }) }),
      C.api('rpc/quiz_ready', { method: 'POST', body: JSON.stringify({ c }) }),
      C.api('rpc/circle_engagement', { method: 'POST', body: JSON.stringify({ c }) })]);
    if (c !== cid) return;
    S = { qa: qa || [], polls: polls || [], votes: votes || [], facts: facts || [], quiz: quiz || [], ready: ready || {}, eng: eng || [] };
  } catch { S = { err: true }; }
  draw();
}

// ---------- questions about yourself: how many are waiting ----------
function factsDue() {
  const f = S.facts || [], n = f.length, today = UK();
  if (n < FIRST) return { n, due: FIRST - n, first: true };
  const ukOf = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  if (ukOf(f[FIRST - 1].created_at) === today) return { n, due: 0, first: false };   // the 2 a day start the day after the first 20
  const newToday = f.slice(FIRST).filter(x => new Date(x.created_at).toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) === today).length;
  return { n, due: Math.max(0, Math.min(DAILY - newToday, QUIZ.length - n)), first: false };
}
const nextQ = () => { const have = new Set((S.facts || []).map(x => x.q)); for (let i = 0; i < QUIZ.length; i++) if (!have.has(i)) return i; return -1; };

// ---------- drawing ----------
function draw() {
  const box = $('fmC'), c = circle();
  $('fmT').textContent = c ? c.name : 'Family'; $('tbT').textContent = c ? c.name : 'Family';
  if (!c) { $('fmSub').textContent = ''; box.innerHTML = `<div class="fmempty"><b>No circle yet</b>Make a circle for your family or friends, or join one with a code. Then you’ll get a question of the day, polls and a quiz about each other.<button class="btn" id="fmCirc">Circles</button></div>`; return; }
  $('fmSub').textContent = `${c.members.length} ${c.members.length === 1 ? 'person' : 'people'} · question, quiz and polls`;
  if (flow) return drawFlow(box);
  if (mineOn) return drawMine(box);
  if (S.err) { box.innerHTML = '<p class="fmempty">Couldn’t load. Check your connection.</p>'; return; }
  box.innerHTML = (cs.length > 1 ? `<div class="cchips" role="group" aria-label="Circle">${cs.map(x => `<button data-fc="${esc(x.id)}" aria-pressed="${x.id === cid}">${esc(x.name)}</button>`).join('')}</div>` : '')
    + factsCard() + qotdCard(c) + quizCard(c) + pollsCard(c) + engCard(c);
}
function factsCard() {
  const f = factsDue();
  if (!f.due) return '';
  return f.first
    ? `<section class="fmcard fmyou"><h2>Get to know you</h2><p>Answer ${FIRST} quick questions about yourself, so the family quiz can ask the others about you. Short answers are best.</p>
        <div class="fmbar" aria-hidden="true"><i style="width:${Math.round(f.n / FIRST * 100)}%"></i></div><p class="fmsm">${f.n} of ${FIRST} done</p><button class="btn" data-flow="1">${f.n ? 'Carry on' : 'Start'}</button></section>`
    : `<section class="fmcard fmyou"><h2>${f.due} new question${f.due > 1 ? 's' : ''} about you</h2><p>Two a day keep the quiz full.</p><button class="btn alt" data-flow="1">Answer</button></section>`;
}
function qotdCard(c) {
  const q = qotdOf(c.id), mine = S.qa.find(a => a.player_id === me()), waiting = c.members.filter(id => !S.qa.some(a => a.player_id === id));
  return `<section class="fmcard fmq"><p class="fmk">Question of the day · ${esc(KIND[q.k] || '')}</p><h2 class="fmqt">${esc(q.t)}</h2>`
    + (!mine || S.editQ
      ? `<textarea class="inp" id="fmAns" rows="2" maxlength="280" placeholder="Your answer">${esc(mine?.body || '')}</textarea><p class="fmsm">${S.qa.length && !mine ? `${S.qa.length} ${S.qa.length === 1 ? 'person has' : 'people have'} answered. Answer to see what they said.` : 'Everyone sees the answers once they’ve given theirs.'}</p><button class="btn" id="fmSay">${mine ? 'Save' : 'Answer'}</button>`
      : `<ul class="fmans">${S.qa.map(a => `<li><span class="av">${av(a.player_id)}</span><span><b>${esc(name(a.player_id))}</b>${esc(a.body)}</span></li>`).join('')}</ul>
        <p class="fmsm">${waiting.length ? `Waiting for ${waiting.map(name).map(esc).join(', ')}.` : 'Everyone has answered.'} <button class="link" id="fmEdit">Change mine</button></p>`)
    + '</section>';
}
const asked = (q, who) => `<span class="fmpr">${esc(name(who))} ${who === me() ? 'were' : 'was'} asked</span> “${esc(QUIZ[q] || '')}”`;
function quizCard(c) {
  const z = S.quiz || [], f = factsDue();
  let body;
  if (c.members.length < 2) body = '<p>The quiz starts when someone else joins the circle.</p>';
  else if (!z.length) {
    const r = S.ready || {}, full = Object.values(r).filter(n => n >= c.members.length).length;
    body = `<p>The quiz asks about each other once everyone has answered the same questions about themselves.</p><p class="fmsm">${full ? `${full} question${full > 1 ? 's are' : ' is'} ready; more tomorrow.` : `${Math.max(...Object.values(r), 0)} of ${c.members.length} people have started.`}${f.due ? ' Answer yours above.' : ''}</p>`;
  } else body = `<ol class="fmquiz">${z.map(x => {
    const mineQ = x.about === me(), done = x.pick != null;
    const opts = x.options.map(o => {
      const label = x.style === 'who' ? `<span class="av">${av(o)}</span>${esc(name(o))}` : esc(o);
      const cls = done || mineQ ? (o === (x.style === 'who' ? x.about : x.answer) ? ' ok' : o === x.pick ? ' no' : '') : '';
      return `<button class="fmopt${cls}" data-qn="${x.n}" data-pick="${esc(o)}"${done || mineQ ? ' disabled' : ''}>${label}</button>`;
    }).join('');
    const whoHead = x.style === 'who' ? `Who answered “${esc(QUIZ[x.q] || '')}” with <b>${esc(x.said || '')}</b>?` : asked(x.q, x.about);
    const foot = mineQ ? `This one’s about you. ${x.guessed ? `${x.got} of ${x.guessed} got it right.` : 'Nobody has guessed yet.'}`
      : done ? `${x.right ? 'Right!' : 'Not quite.'} ${x.got} of ${x.guessed} got it right.` : '';
    return `<li class="fmqi${done ? (x.right ? ' right' : ' wrong') : ''}"><p class="fmqh">${whoHead}</p><div class="fmopts${x.style === 'who' ? ' who' : ''}">${opts}</div>${foot ? `<p class="fmsm">${foot}</p>` : ''}</li>`;
  }).join('')}</ol>`;
  const mine = (S.facts || []).length ? `<p class="fmsm fmmy"><button class="link" id="fmMine">Your answers about you (${S.facts.filter(x => x.body.trim()).length})</button></p>` : '';
  return `<section class="fmcard"><p class="fmk">Family quiz</p><h2>How well do you know each other?</h2>${body}${mine}</section>`;
}
const pollOpen = p => new Date(p.closes_at) > new Date();
function pollsCard(c) {
  const polls = S.polls || [];
  const form = pollForm ? `<div class="fmpf"><input class="inp" id="pfQ" maxlength="140" placeholder="Ask the family…" value="${esc(pollForm.q)}">
      ${pollForm.o.map((o, i) => `<input class="inp pfo" data-oi="${i}" maxlength="60" placeholder="Answer ${i + 1}" value="${esc(o)}">`).join('')}
      ${pollForm.o.length < 4 ? '<button class="link" id="pfMore">+ Add an answer</button>' : ''}
      <label class="pfchk"><input type="checkbox" id="pfOther"${pollForm.other ? ' checked' : ''}> Let people write their own answer</label>
      <label class="pfsel">Closes after <select class="inp" id="pfFor">${[['1', '1 hour'], ['24', '1 day'], ['72', '3 days'], ['168', '1 week']].map(([v, t]) => `<option value="${v}"${String(pollForm.h) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="fmerr" id="pfErr" role="alert"></p><div class="pfgo"><button class="btn alt" id="pfX">Cancel</button><button class="btn" id="pfGo">Ask</button></div></div>`
    : `<button class="btn alt" id="pfNew">Ask a poll</button>`;
  return `<section class="fmcard"><p class="fmk">Polls</p><h2>Ask the family</h2>${form}${polls.length ? `<ul class="fmpolls">${polls.map(p => pollHTML(p, c)).join('')}</ul>` : pollForm ? '' : '<p class="fmsm">Pizza or curry tonight? Where for the summer? Up to 4 answers, and the family can add their own.</p>'}</section>`;
}
function pollHTML(p, c) {
  const vs = (S.votes || []).filter(v => v.poll_id === p.id), my = vs.find(v => v.player_id === me());
  const all = c.members.every(id => vs.some(v => v.player_id === id)), open = pollOpen(p) && !all, show = !!my || !open;
  const rows = p.options.map((o, i) => ({ t: o, n: vs.filter(v => v.choice === i).length, i }));
  const others = vs.filter(v => v.other).map(v => ({ t: v.other, n: 1, who: v.player_id }));
  const max = Math.max(1, ...rows.map(r => r.n)), tot = vs.length;
  const left = open ? untilText(p.closes_at) : all ? 'Everyone has voted' : 'Closed';
  return `<li class="fmpoll" data-poll="${esc(p.id)}"><p class="fmph"><b>${esc(p.question)}</b><small>${esc(name(p.made_by))} · ${tot} vote${tot === 1 ? '' : 's'} · ${left}</small></p>
    <div class="fmpo">${rows.map(r => `<button class="fmvo${my?.choice === r.i ? ' me' : ''}${show ? ' shown' : ''}" data-vote="${r.i}"${open ? '' : ' disabled'}><span class="fmvb" style="width:${show ? Math.round(r.n / max * 100) : 0}%"></span><span class="fmvt">${esc(r.t)}</span>${show ? `<span class="fmvn">${r.n}</span>` : ''}</button>`).join('')}
    ${show ? others.map(o => `<p class="fmvother"><b>${esc(name(o.who))}:</b> ${esc(o.t)}</p>`).join('') : ''}
    ${p.other && open ? `<div class="fmown"><input class="inp" data-own="${esc(p.id)}" maxlength="60" placeholder="Or your own answer" value="${esc(my?.other || '')}"><button class="btn sm alt" data-ownb="${esc(p.id)}">Vote</button></div>` : ''}</div>
    ${p.made_by === me() || c.owner === me() ? `<button class="link fmrm" data-prm="${esc(p.id)}">Remove poll</button>` : ''}</li>`;
}
function untilText(iso) {
  const m = Math.round((new Date(iso) - Date.now()) / 60000);
  return m < 60 ? `${Math.max(1, m)} min left` : m < 48 * 60 ? `${Math.round(m / 60)} h left` : `${Math.round(m / 1440)} days left`;
}
function engCard(c) {
  const k = lbAll ? 'total' : 'week';
  const rows = [...(S.eng || [])].sort((a, b) => b[k] - a[k] || name(a.player_id).localeCompare(name(b.player_id)));
  if (!rows.length) return '';
  const top = rows[0][k];
  return `<section class="fmcard"><p class="fmk">Who’s joining in</p><h2>Most engaged</h2>
    <div class="dseg fmseg" role="group"><button data-lb="w" aria-pressed="${!lbAll}">This week</button><button data-lb="a" aria-pressed="${lbAll}">This year</button></div>
    <ol class="fmlb">${rows.map((r, i) => `<li${r.player_id === me() ? ' class="me"' : ''}><span class="fmn">${i + 1}</span><span class="av">${av(r.player_id)}</span><span class="fmnm">${esc(name(r.player_id))}${top && r[k] === top ? ' <span aria-label="most engaged">🏅</span>' : ''}<small>${r.right} quiz answer${r.right === 1 ? '' : 's'} right${!lbAll ? ` · ${r.days} day${r.days === 1 ? '' : 's'} this week` : ''}</small></span><b>${r[k]}</b></li>`).join('')}</ol>
    <p class="fmsm">Points for joining in: today’s question 3, a poll 2, a vote 1, a quiz guess 1 (3 if right), a question about yourself 1, a cheer 1.</p></section>`;
}

// ---------- answering questions about yourself, one at a time ----------
function drawFlow(box) {
  const q = flow.q, f = factsDue(), back = flow.back != null;   // back: changing an answer given earlier in this go
  if (!back && (q < 0 || !f.due)) { flow = null; C.toast('All done. Thank you! You can change any answer under Your answers.', 2400); return draw(); }
  const done = f.first ? f.n : (S.facts.length - FIRST) % DAILY, of = f.first ? FIRST : DAILY;
  const qq = back ? flow.back : q, had = back ? S.facts.find(x => x.q === qq)?.body || '' : '';
  box.innerHTML = `<section class="fmcard fmflow"><div class="fmbar" aria-hidden="true"><i style="width:${Math.round(done / of * 100)}%"></i></div><p class="fmsm">${back ? 'Changing an earlier answer' : `${done + 1} of ${of}`}</p>
    <h2 class="fmqt">${esc(QUIZ[qq])}</h2><input class="inp" id="flA" maxlength="80" placeholder="A word or two" autocomplete="off" enterkeyhint="next" value="${esc(had)}">
    <p class="fmsm">The family will try to guess this, so keep it short.</p>
    <div class="pfgo">${flow.hist.length && !(back && flow.hist.indexOf(qq) === 0) ? '<button class="btn alt" id="flBack" aria-label="Back to the question before">Back</button>' : ''}<button class="btn alt" id="flSkip">Skip</button><button class="btn" id="flNext">${back ? 'Save' : 'Next'}</button></div>
    <button class="link" id="flStop">Stop for now</button></section>`;
  setTimeout(() => { const i = $('flA'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 50);
}
function flowBack() {   // one step further back through the answers given in this go
  const i = flow.back != null ? flow.hist.indexOf(flow.back) - 1 : flow.hist.length - 1;
  if (i < 0) return; flow.back = flow.hist[i]; draw();
}
async function changeFact(q, body) {   // an answer already saved: spelling, or a change of mind
  await C.api(`quiz_facts?player_id=eq.${me()}&q=eq.${q}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ body }) });
  const f = S.facts.find(x => x.q === q); if (f) f.body = body;
}
// ---------- your answers: see and change any of them ----------
function drawMine(box) {
  const fs = [...(S.facts || [])].sort((a, b) => a.q - b.q);
  box.innerHTML = `<section class="fmcard fmmine"><h2>Your answers</h2><p class="fmsm">Fix a spelling or change your mind: it saves as you go. Changes count from the next quiz.</p>
    <ol class="fmed">${fs.map(f => `<li><label for="fq${f.q}">${esc(QUIZ[f.q] || '')}</label><input class="inp" id="fq${f.q}" data-fq="${f.q}" maxlength="80" value="${esc(f.body)}" placeholder="Skipped: add an answer" autocomplete="off"></li>`).join('')}</ol>
    <button class="btn" id="mineDone">Done</button></section>`;
}
async function saveFact(skip) {
  const body = skip ? '' : ($('flA').value || '').trim();
  if (!skip && !body) { C.toast('Type an answer, or Skip', 1400); return $('flA').focus(); }
  const b = $('flNext'); b.disabled = true;
  try {
    if (flow.back != null) { await changeFact(flow.back, body); flow.back = null; return draw(); }   // back to where you were
    await C.api('quiz_facts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ q: flow.q, body }]) });
    S.facts.push({ q: flow.q, body, created_at: new Date().toISOString() });
    flow.hist.push(flow.q); flow.q = nextQ(); draw();
  } catch { b.disabled = false; C.toast('Couldn’t save. Check your connection.', 2000); }
}

// ---------- actions ----------
const rpc = (f, body) => C.api('rpc/' + f, { method: 'POST', body: JSON.stringify(body) });
$('fmC').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'flA') { e.preventDefault(); saveFact(false); } });
$('fmC').addEventListener('input', e => {
  if (!pollForm) return;
  if (e.target.id === 'pfQ') pollForm.q = e.target.value;
  else if (e.target.dataset.oi) pollForm.o[+e.target.dataset.oi] = e.target.value;
});
$('fmC').addEventListener('change', async e => {
  const q = e.target.dataset?.fq; if (q == null) return;
  const body = e.target.value.trim(), f = S.facts.find(x => x.q === +q); if (!f || f.body === body) return;
  try { await changeFact(+q, body); C.toast(body ? 'Saved' : 'Saved as skipped', 1200); } catch { C.toast('Couldn’t save. Check your connection.', 2000); }
});
$('fmC').addEventListener('change', e => { if (!pollForm) return; if (e.target.id === 'pfOther') pollForm.other = e.target.checked; if (e.target.id === 'pfFor') pollForm.h = +e.target.value; });
$('fmC').onclick = async e => {
  const b = e.target.closest('button'); if (!b || busy) return;
  if (b.id === 'fmCirc') return window.Circles?.open();
  if (b.dataset.fc) { cid = b.dataset.fc; history.replaceState(null, '', '#c=' + cid); S = {}; flow = null; pollForm = null; mineOn = false; return load(); }
  if (b.dataset.flow) { flow = { q: nextQ(), hist: [] }; mineOn = false; return draw(); }
  if (b.id === 'flBack') return flowBack();
  if (b.id === 'fmMine') { mineOn = true; draw(); return $('fmMain').scrollTo?.(0, 0); }
  if (b.id === 'mineDone') { mineOn = false; return load(); }
  if (b.id === 'flNext') return saveFact(false);
  if (b.id === 'flSkip') return saveFact(true);
  if (b.id === 'flStop') { flow = null; return load(); }
  if (b.id === 'fmEdit') { S.editQ = true; draw(); return $('fmAns')?.focus(); }
  if (b.id === 'fmSay') {
    const body = ($('fmAns').value || '').trim(); if (!body) { C.toast('Type your answer first', 1400); return $('fmAns').focus(); }
    busy = b.disabled = true; const had = S.qa.some(a => a.player_id === me());
    try {
      if (had) await C.api(`qotd_answers?circle_id=eq.${cid}&day=eq.${UK()}&player_id=eq.${me()}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ body }) });
      else await C.api('qotd_answers', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ circle_id: cid, day: UK(), q: qotdOf(cid).i, body }]) });
      C.sfx?.('good'); S.editQ = false;
    } catch { C.toast('Couldn’t save. Check your connection.', 2000); }
    busy = false; return load();
  }
  if (b.dataset.qn != null && b.dataset.pick != null) {
    busy = true; b.closest('.fmopts').querySelectorAll('button').forEach(x => x.disabled = true);
    try { const r = await rpc('quiz_guess', { c: cid, p_n: +b.dataset.qn, p_pick: b.dataset.pick });
      if (r?.ok) { C.sfx?.(r.right ? 'good' : 'bad'); if (r.right) C.buzz?.(20); } }
    catch { C.toast('Couldn’t send that. Check your connection.', 2000); }
    busy = false; return load();
  }
  if (b.dataset.vote != null) return vote(b.closest('[data-poll]').dataset.poll, { choice: +b.dataset.vote, other: null }, b);
  if (b.dataset.ownb) { const t = (document.querySelector(`[data-own="${b.dataset.ownb}"]`).value || '').trim(); if (!t) return C.toast('Type your answer first', 1400); return vote(b.dataset.ownb, { choice: null, other: t }, b); }
  if (b.dataset.prm) { if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Tap again to remove'; return; }
    try { await C.api('polls?id=eq.' + b.dataset.prm, { method: 'DELETE' }); } catch {} return load(); }
  if (b.id === 'pfNew') { pollForm = { q: '', o: ['', ''], other: false, h: 24 }; draw(); return $('pfQ').focus(); }
  if (b.id === 'pfX') { pollForm = null; return draw(); }
  if (b.id === 'pfMore') { pollForm.o.push(''); draw(); return document.querySelector(`[data-oi="${pollForm.o.length - 1}"]`)?.focus(); }
  if (b.id === 'pfGo') {
    const q = pollForm.q.trim(), o = pollForm.o.map(x => x.trim()).filter(Boolean);
    if (!q) { $('pfErr').textContent = 'What’s the question?'; return $('pfQ').focus(); }
    if (o.length < 2) { $('pfErr').textContent = 'Give at least two answers.'; return; }
    if (new Set(o.map(x => x.toLowerCase())).size < o.length) { $('pfErr').textContent = 'Two answers are the same.'; return; }
    busy = b.disabled = true;
    try { await C.api('polls', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ circle_id: cid, question: q, options: o, other: pollForm.other, closes_at: new Date(Date.now() + pollForm.h * 3600e3).toISOString() }]) });
      pollForm = null; C.toast('Poll sent to the circle', 1600); }
    catch { $('pfErr').textContent = 'Couldn’t send it. You can ask up to 10 polls a day.'; b.disabled = false; }
    busy = false; return load();
  }
  if (b.dataset.lb) { lbAll = b.dataset.lb === 'a'; return draw(); }
};
async function vote(poll, v, b) {
  busy = true; b.disabled = true;
  const had = (S.votes || []).some(x => x.poll_id === poll && x.player_id === me());
  try {
    if (had) await C.api(`poll_votes?poll_id=eq.${poll}&player_id=eq.${me()}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(v) });
    else await C.api('poll_votes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ poll_id: poll, ...v }]) });
    C.sfx?.('tap');
  } catch { C.toast('That poll has closed.', 1800); }
  busy = false; return load();
}
addEventListener('hashchange', () => { const h = /#c=([0-9a-f-]{36})/.exec(location.hash)?.[1]; if (h && h !== cid) { cid = h; S = {}; flow = null; load(); } });
$('dCirc')?.addEventListener('close', () => setTimeout(() => { if (!$('dCirc').open) load(); }, 50));   // a circle made or joined from here shows at once (v110)
window.Family = { qotdIndex, qotdOf, reload: load };
C.start({ boot() { load(); }, render: draw });
}
