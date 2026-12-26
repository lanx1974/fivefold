// Search: a themed word search. Trace each theme word through touching letters until every letter is used.
{
const C = window.Core, $ = C.$, esc = C.esc, dayIndex = C.dayIndex;
const SP = SearchPuzzles, W = SP.W, H = SP.H;
const blankStats = () => ({ played: 0, streak: 0, clean: 0, best: null, total: 0, last: null });
let gs;            // this game's saved state: daily, free, stats, mode
let mode, game;    // game: { day?, k, found: [words, in the order found], hinted: [words], spelt: [words], other: [words], meter, hints, status, t0, t1 }
let P;             // the puzzle: { clue, key, words, rows, paths }
let sel = [];      // squares being traced
let cellWord = []; // which word each square belongs to
let fresh1 = null; // the word just found, which fades in once

// ---------- puzzles ----------
const fresh = (k, extra) => ({ k, found: [], hinted: [], hints: 0, status: 'play', ...extra });
function games() {
  const today = dayIndex();
  if (!gs.daily || gs.daily.day !== today) gs.daily = fresh(SP.daily(today).k, { day: today });
  if (!gs.free) newFree();
}
function newFree() {
  const today = SP.daily(dayIndex()).k % SP.LIST.length;
  let k = Date.now() % SP.LIST.length; if (k === today) k = (k + 1) % SP.LIST.length;
  gs.free = fresh(k, { n: (gs.free?.n || 0) + 1 });
}
const allWords = () => [P.key, ...P.words];
// v100: hints are earned. Every real word of 4+ letters that isn't a theme word fills a third of the Hint button;
// three fill it, and it can be used once; using it empties it (extra words while it's full don't bank a second).
// A hint rings a theme word's letters; a hint used while that word is still unfound numbers its letters in order.
const PER = 3;
let BONUS = null;   // this puzzle's other real words (tools/search-bonus.js)
const others = () => BONUS || (BONUS = new Set((SearchBonus[((game.k % SearchBonus.length) + SearchBonus.length) % SearchBonus.length] || '').split(' ')));
function load() {
  P = SP.at(game.k); BONUS = null;
  game.other ||= []; game.spelt ||= []; game.meter ??= 0;
  cellWord = []; for (const w of allWords()) for (const c of P.paths[w]) cellWord[c] = w;
}
function summary() {   // what the hub shows on Search's card
  const d = gs.daily, n = SP.at(d.k).words.length + 1;
  gs.today = { day: d.day, done: d.status === 'won', result: d.status === 'won' ? hintText(d.hints) : '',
    progress: d.status === 'play' && d.found.length ? `${d.found.length} of ${n} words` : '' }; C.keepToday(gs);
}
const hintText = n => n ? `${n} hint${n > 1 ? 's' : ''}` : 'No hints';

// ---------- drawing ----------
const sb = $('sb');
const ctr = c => [c % W + .5, (c / W | 0) + .5];
const letter = c => P.rows[c / W | 0][c % W];
function wordSVG(cells, cls, letters = true) {
  const pts = cells.map(c => ctr(c).join(',')).join(' ');
  return `<g class="${cls}">${cls === 'p' ? `<polyline class="glow" points="${pts}"/>` : ''}<polyline class="ln" points="${pts}"/>${letters ? cells.map((c, i) => { const [x, y] = ctr(c);
    return `<circle class="dot${cls === 'p' && i === cells.length - 1 ? ' last' : ''}" cx="${x}" cy="${y}" r=".4"/><text class="ch" x="${x}" y="${y + .02}">${letter(c)}</text>`; }).join('') : ''}</g>`;
}
function draw() {
  const done = new Set(game.found.flatMap(w => P.paths[w])), picked = new Set(sel);
  let s = '';
  for (let c = 0; c < W * H; c++) if (!done.has(c) && !picked.has(c)) { const [x, y] = ctr(c);
    s += `<circle class="dot" cx="${x}" cy="${y}" r=".4"/><text class="ch" x="${x}" y="${y + .02}">${letter(c)}</text>`; }
  for (const w of game.hinted) if (!game.found.includes(w)) P.paths[w].forEach((c, i) => { const [x, y] = ctr(c); s += `<circle class="ring" cx="${x}" cy="${y}" r=".45"/>`;
    if (game.spelt.includes(w)) s += `<text class="ord" x="${x + .3}" y="${y - .28}">${i + 1}</text>`; });
  for (const w of game.found) s += wordSVG(P.paths[w], (w === P.key ? 'k' : 'w') + (w === fresh1 ? ' new' : ''));
  if (sel.length) s += wordSVG(sel, 'p');
  sb.setAttribute('viewBox', `0 0 ${W} ${H}`);
  sb.innerHTML = s;
  const n = allWords().length;
  $('count').innerHTML = `<b>${game.found.length} of ${n}</b> <span>words found</span>`;
  const m = Math.min(game.meter, PER), b = $('bHint');
  b.disabled = game.status !== 'play'; b.classList.toggle('ready', m >= PER);
  b.style.visibility = game.status === 'play' ? '' : 'hidden';
  b.style.setProperty('--fill', (m / PER).toFixed(3));
  b.querySelectorAll('.hseg i').forEach((e, i) => e.classList.toggle('on', i < m));
  b.setAttribute('aria-label', m >= PER ? 'Hint: ready' : `Hint: ${m} of ${PER} words towards the next hint`);
  sb.setAttribute('aria-label', `Letter grid, ${W} across and ${H} down. ${game.found.length} of ${n} words found${game.found.length ? ': ' + game.found.join(', ') : ''}.`);
}
const subText = () => mode === 'daily' ? `${new Date().toLocaleDateString(undefined, { weekday: 'long' })}, No. ${SP.number(game.day)}` : `Practice · puzzle ${game.k % SP.LIST.length + 1}`;
function paintSub() {   // once today's puzzle is done, the date line opens the results again
  const s = $('sub');
  if (game.status === 'play') { s.textContent = subText(); return; }
  s.innerHTML = `<button class="sublink" id="seeWord"><span>${esc(subText())}</span><span aria-hidden="true">·</span><b>${esc(hintText(game.hints))}</b><span aria-hidden="true">›</span></button>`;
}
function render() {
  load(); sel = []; showTrace('');
  $('clue').textContent = P.clue;
  draw();
  if (!C.isGreeting()) paintSub();
  $('modeTxt').textContent = mode === 'daily' ? 'Practice' : 'Today’s puzzle';
}
let traceT;
function showTrace(t, cls = '') {
  const e = $('trace'); clearTimeout(traceT);
  e.className = 'trace ' + cls; e.textContent = t;
}

// ---------- tracing ----------
const adjacent = (a, b) => Math.abs((a / W | 0) - (b / W | 0)) <= 1 && Math.abs(a % W - b % W) <= 1 && a !== b;
const taken = c => game.found.includes(cellWord[c]);
const cellAt = (e, slack) => {   // the square under the finger; mid-drag only near a letter's middle, so diagonals are easy
  const r = sb.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  if (x < 0 || y < 0 || x >= W || y >= H) return -1;
  const c = (y | 0) * W + (x | 0);
  if (slack) { const [cx, cy] = ctr(c); if (Math.hypot(x - cx, y - cy) > .42) return -1; }
  return c;
};
function extend(c) {
  if (c < 0 || taken(c)) return false;
  const last = sel[sel.length - 1];
  if (sel.length > 1 && c === sel[sel.length - 2]) { sel.pop(); return true; }   // back over the last letter
  if (sel.includes(c) || (sel.length && !adjacent(last, c))) return false;
  sel.push(c); return true;
}
let dragging = false, moved = false;
sb.addEventListener('pointerdown', e => {
  if (game.status !== 'play' || document.querySelector('dialog[open]')) return;
  const c = cellAt(e); if (c < 0 || taken(c)) return;
  fresh1 = null;
  if (!game.t0) { game.t0 = Date.now(); C.save(); }
  if (sel.length && c === sel[sel.length - 1] && sel.length > 1) { check(); return; }   // tap the last letter again to check
  if (!sel.length || !(adjacent(sel[sel.length - 1], c) && !sel.includes(c))) sel = [];
  if (!sel.includes(c)) sel.push(c);
  C.sfx('tap'); dragging = true; moved = false; sb.setPointerCapture(e.pointerId);
  showTrace(sel.map(letter).join('')); draw();
});
sb.addEventListener('pointermove', e => {
  if (!dragging) return;
  const c = cellAt(e, true); if (c < 0 || c === sel[sel.length - 1]) return;
  if (extend(c)) { moved = true; C.sfx('tap'); showTrace(sel.map(letter).join('')); draw(); }
});
const endDrag = () => { if (!dragging) return; dragging = false; if (moved && sel.length > 1) check(); };
sb.addEventListener('pointerup', endDrag); sb.addEventListener('pointercancel', endDrag);
function check() {
  const word = sel.map(letter).join('');
  const hit = allWords().find(w => w === word && !game.found.includes(w) && [...P.paths[w]].sort().join() === [...sel].sort().join());
  if (hit) {
    game.found.push(hit); sel = []; fresh1 = hit; if (game.found.length < allWords().length) C.sfx('good');
    showTrace(hit === P.key ? `${hit} · the theme` : hit);
    $('sr').textContent = `Found ${hit}${hit === P.key ? ', the theme word' : ''}`;
    if (mode === 'daily') summary();
    C.save(); draw();
    if (game.found.length === allWords().length) solved();
    return;
  }
  if (word.length >= 4 && !game.found.includes(word) && others().has(word)) {   // a real word, not a theme word: towards a hint
    sel = [];
    if (game.other.includes(word)) { draw(); showTrace('Already found', 'no'); traceT = setTimeout(() => showTrace(''), 1300); return; }
    game.other.push(word); const full = game.meter < PER && ++game.meter >= PER;
    C.save(); draw(); showTrace(full ? `${word} · hint ready` : `${word} · ${PER - game.meter} more for a hint`, 'ok');
    if (game.meter < PER || full) $('bHint').classList.add('bump'), setTimeout(() => $('bHint').classList.remove('bump'), 450);
    $('sr').textContent = full ? `${word}. A hint is ready` : `${word}. ${game.meter} of ${PER} towards a hint`;
    traceT = setTimeout(() => showTrace(''), 1600); return;
  }
  const was = game.found.includes(word) || game.other.includes(word) ? 'Already found' : word.length < 4 ? 'Too short' : 'Not in the word list';
  sel = []; draw(); showTrace(was, 'no'); C.sfx('bad');
  traceT = setTimeout(() => showTrace(''), 1300);
}
$('bHint').onclick = () => {
  if (game.status !== 'play') return;
  if (game.meter < PER) { const k = PER - game.meter; C.toast(`Find ${k} more word${k > 1 ? 's' : ''} (not theme words) to earn a hint`, 2400); return; }
  const ringed = game.hinted.find(w => !game.found.includes(w));
  if (!game.t0) game.t0 = Date.now();
  if (ringed && !game.spelt.includes(ringed)) {   // a ringed word still to find: this hint spells it out
    game.spelt.push(ringed); game.hints++; game.meter = 0;
    C.save(); sel = []; draw(); showTrace('');
    $('sr').textContent = 'Hint: the numbers show the order of the ringed letters'; return;
  }
  const open = P.words.filter(w => !game.found.includes(w) && !game.hinted.includes(w));
  const next = open[0] || (!game.found.includes(P.key) && !game.hinted.includes(P.key) ? P.key : null);
  if (!next) { C.toast('The rings show the next word'); return; }
  game.hinted.push(next); game.hints++; game.meter = 0;
  C.save(); sel = []; draw(); showTrace('');
  $('sr').textContent = `Hint: the ringed letters spell a theme word`;
};

// ---------- finishing ----------
function solved() {
  game.status = 'won'; game.t1 = Date.now(); game.t0 ||= game.t1;
  const ms0 = game.t1 - game.t0, old = gs.stats?.best ?? null, lvl = [Math.max(2, C.timeLevel(ms0, gs.stats)), 2, 1][game.hints] ?? 0;
  const fk = () => C.finished({ key: finKey(), won: true, level: lvl, tag: game.hints ? '' : 'nohint', board: $('sb'), delay: 200, daily: mode === 'daily', day: game.day, streak: gs.stats?.streak, ms: ms0, old });
  if (mode === 'daily') {
    const s = gs.stats ||= blankStats(), ms = game.t1 - game.t0;
    s.played++; s.total += ms; s.best = s.best == null ? ms : Math.min(s.best, ms); if (!game.hints) s.clean++;
    s.streak = s.last === game.day - 1 ? s.streak + 1 : 1; s.last = game.day;
    C.markPlayed(game.day); summary();
  }
  fk();
  C.save(); draw(); paintSub();
  if (mode === 'daily') sendResult();
  setTimeout(openStats, 1500);
}
const finKey = () => mode === 'daily' ? 'd' + game.day : 'f' + game.n;
async function sendResult() {
  const d = gs.daily;
  if (!C.online() || !C.store().profile || d.status !== 'won' || d.sent === d.day) return;
  try { if (await C.postResult({ day: d.day, guesses: d.hints, won: true, ms: Math.max(0, d.t1 - d.t0) })) { d.sent = d.day; C.save(); } } catch {}
}
function syncResults(rs) {   // your results as the server knows them, after a restore or a move
  if (rs.length > (gs.stats?.played || 0)) {
    const s = blankStats();
    for (const r of [...rs].sort((a, b) => a.day - b.day)) { s.played++; if (!r.guesses) s.clean++;
      if (r.ms != null) { s.total += r.ms; s.best = s.best == null ? r.ms : Math.min(s.best, r.ms); }
      s.streak = s.last === r.day - 1 ? s.streak + 1 : 1; s.last = r.day; C.markPlayed(r.day); }
    gs.stats = s; C.save();
  }
  if (rs.some(r => r.day === gs.daily.day)) { gs.daily.sent = gs.daily.day; C.save(); }
}

// ---------- results ----------
function shareText() {
  const marks = game.found.map(w => (game.hinted.includes(w) ? '💡' : '') + (w === P.key ? '🔷' : '🔵')).join('');
  return `${mode === 'daily' ? `Search #${SP.number(game.day)}` : 'Search practice'} · “${P.clue}”\n${marks}\n${hintText(game.hints)} · ${C.fmtTime(game.t1 - game.t0)}`;   // no link: in Messages its preview card can push the text box out of sight (v94)
}
const share = () => C.shareResult(shareText());   // v106: with a picture of the result where the phone can
const cardArt = () => ({ cap: mode === 'daily' ? `No. ${SP.number(game.day)}` : 'Practice', big: C.fmtTime(game.t1 - game.t0), sub: hintText(game.hints),
  grid: [game.found.map(w => game.hinted.includes(w) ? null : w === P.key ? 'var(--s-key)' : 'var(--s-word)')] });   // one square per word, in the order found
let tick;
function openStats() {
  const s = gs.stats || blankStats(), today = dayIndex();
  const streak = s.last >= today - 1 ? s.streak : 0;
  $('stNums').innerHTML = [[s.played, 'Played'], [streak, 'Streak'], [s.clean, 'No hints'], [s.best == null ? '–' : C.fmtTime(s.best), 'Best']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const done = game.status === 'won';
  $('stCap').textContent = done ? [mode === 'daily' ? `No. ${SP.number(game.day)}` : 'Practice', P.clue].join(' · ') : '';
  $('stTitle').hidden = done;
  $('stWord').hidden = !done; C.moment(done && finKey()); if (done) C.prepCard(shareText(), cardArt());
  if (done) {
    $('wcThumb').setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('wcThumb').innerHTML = allWords().map(w => wordSVG(P.paths[w], w === P.key ? 'k' : 'w', false)).join('');
    $('wcWord').textContent = C.fmtTime(game.t1 - game.t0);
    $('wcSub').textContent = game.hints ? `with ${hintText(game.hints)}` : 'no hints needed';
  }
  $('stCopy').hidden = true;
  $('stEnd').innerHTML = done ? `<div class="end"><button class="btn" id="bShare">Share</button>${mode === 'daily'
    ? `<button class="link" id="bLb"><span id="rkTxt">${esc(C.store().profile?.name || 'You')} on today’s board</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><p class="cd">Next puzzle in <span id="cd">--:--:--</span></p>`
    : '<button class="btn alt" id="bNext">Another puzzle</button>'}</div>` : '';
  $('bLb')?.addEventListener('click', () => { $('dStats').close(); C.openBoard(); });
  if ($('rkTxt')) C.rankLine($('rkTxt'));
  $('bShare')?.addEventListener('click', share);
  $('bNext')?.addEventListener('click', () => { $('dStats').close(); newFree(); setMode('free'); });
  clearInterval(tick);
  const cd = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), t = Math.max(0, m - n) / 1000 | 0;
    const e = $('cd'); if (e) e.textContent = [t / 3600, t / 60 % 60, t % 60].map(x => String(x | 0).padStart(2, '0')).join(':');
    if (dayIndex() !== gs.daily.day) { clearInterval(tick); C.dayTurned(); } };
  cd(); tick = setInterval(cd, 1000);
  C.show($('dStats'));
}
function setMode(m) {
  games(); mode = m; gs.mode = m; game = gs[m]; C.save(); render();
  if (game.status !== 'play') setTimeout(openStats, 300);
}

// ---------- wiring ----------
$('sub').addEventListener('click', e => { if (e.target.closest('#seeWord')) openStats(); });
$('dStats').addEventListener('close', C.maybeTip);
// How to play: a small grid, two words found and a third being traced
$('hpEx').innerHTML = (() => {
  const rows = ['PLKI', 'MUWI', 'FIGS'], at = c => rows[c / 4 | 0][c % 4], cc = c => [c % 4 + .5, (c / 4 | 0) + .5];
  const g = (cells, cls) => `<g class="${cls}"><polyline class="ln" points="${cells.map(c => cc(c).join(',')).join(' ')}"/>${cells.map(c => { const [x, y] = cc(c);
    return `<circle class="dot" cx="${x}" cy="${y}" r=".4"/><text class="ch" x="${x}" y="${y + .02}">${at(c)}</text>`; }).join('')}</g>`;
  return `<svg viewBox="0 0 4 3" role="img" aria-label="Example: PLUM and KIWI found, FIGS being traced">${g([0, 1, 5, 4], 'w')}${g([2, 3, 6, 7], 'w')}${g([8, 9, 10, 11], 'p')}</svg>`;
})();

C.start({
  id: 'search',
  invite: 'Play today’s Search with me: find the theme words hidden in the grid.',
  menu: [{ go: 'mode', id: 'bMode', label: '<span id="modeTxt">Practice</span>' }, { go: 'help', label: 'How to play' }],
  onMenu: go => ({ help: () => C.show($('dHelp')), mode: () => setMode(mode === 'daily' ? 'free' : 'daily') })[go]?.(),
  boot() {
    gs = C.gstate('search');
    if (gs.mode === 'free' && gs.daily && gs.daily.day !== dayIndex()) gs.mode = 'daily';   // v107: a new day opens on today's puzzle, not yesterday's practice
    games(); summary();
    mode = gs.mode === 'free' ? 'free' : 'daily';
    game = gs[mode];
    render();
  },
  render, paintSub, sendResult, syncResults,
  help: () => C.show($('dHelp')),
  resume: () => { if (game.status !== 'play') openStats(); },
  day: () => gs.daily.day,
  staleDay: () => gs?.daily && dayIndex() !== gs.daily.day,
  finishedAny: () => [gs.daily, gs.free].some(g => g?.status === 'won'),
  wonAny: () => [gs.daily, gs.free].some(g => g?.status === 'won'),
  lb: {
    order: (a, b) => (b.won - a.won) || (a.guesses - b.guesses) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
    todayScore: r => r.guesses ? `${hintText(r.guesses)} · ${C.fmtTime(r.ms)}` : C.fmtTime(r.ms),
    allOrder: (a, b) => (b.wins - a.wins) || ((a.avg ?? 99) - (b.avg ?? 99)) || ((a.avgMs ?? 9e15) - (b.avgMs ?? 9e15)),
    allScore: r => `${r.wins} solved`,
    allSub: r => r.avg != null ? `avg ${r.avg.toFixed(1)} hints` : '',
    localRows: (tab, id) => {
      const d = gs.daily, s = gs.stats || blankStats(), me = C.store().profile || { name: 'You' };
      if (tab === 'today') return d.status !== 'won' ? [] : [{ id, name: me.name, avatar: me.avatar, won: true, guesses: d.hints, ms: d.t1 - d.t0 }];
      return s.played ? [{ id, name: me.name, avatar: me.avatar, played: s.played, wins: s.played, avgMs: s.total / s.played }] : [];
    },
    unfinished: () => gs.daily.status !== 'won',
    joinMsg: 'Finish today’s puzzle to join the board.',
    addMsg: 'Finish today’s puzzle to add your result.',
    todayNote: 'Fewest hints, then fastest. ',
    allNote: 'Most puzzles solved, then fewest hints on average. ',
  },
});
}
