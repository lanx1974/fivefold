// Logic: fill squares from the number clues to reveal a hidden picture.
{
const C = window.Core, $ = C.$, esc = C.esc, dayIndex = C.dayIndex;
const LP = LogicPuzzles;
const blankStats = () => ({ played: 0, streak: 0, best: null, total: 0, last: null });
let gs;            // this game's saved state: daily, free, stats, mode
let mode, game;    // game: { day?, id, cells: '0'/'1'/'2' per square (empty, filled, marked), status, t0, t1 }
let P, K;          // the picture { name, n, rows } and its clues { rows, cols }
let cells = [];    // the squares as numbers, while playing
let fill = true;   // what a tap does: fill, or mark empty

// ---------- puzzles ----------
const fresh = (id, extra) => ({ id, cells: '', status: 'play', ...extra });
function games() {
  const today = dayIndex();
  if (!gs.daily || gs.daily.day !== today) gs.daily = fresh(LP.daily(today).id, { day: today });
  if (!gs.free) newFree();
}
function newFree() {
  const all = [...LP.small.map((_, i) => 'S' + i), ...LP.large.map((_, i) => 'L' + i)].filter(id => id !== gs.daily?.id && id !== gs.free?.id);
  gs.free = fresh(all[Math.floor(Math.random() * all.length)], { n: (gs.free?.n || 0) + 1 });
}
function load() {
  P = LP.byId(game.id); K = LP.clues(P);
  const n = P.n * P.n;
  cells = game.cells.length === n ? [...game.cells].map(Number) : Array(n).fill(0);
}
const keep = () => { game.cells = cells.join(''); };
const line = (r, c, dr, dc) => Array.from({ length: P.n }, (_, i) => cells[(r + dr * i) * P.n + c + dc * i] === 1 ? '#' : '.').join('');
const rowOk = r => LP.runs(line(r, 0, 0, 1)).join() === K.rows[r].join();
const colOk = c => LP.runs(line(0, c, 1, 0)).join() === K.cols[c].join();
function summary() {   // what the hub shows on Logic's card
  const d = gs.daily, p = LP.byId(d.id), n = p.n, k = LP.clues(p);
  let rows = 0; const real = k.rows.filter(x => x.length).length;   // rows with nothing to fill don't count
  if (d.status === 'play' && d.cells) for (let r = 0; r < n; r++) if (k.rows[r].length && LP.runs(d.cells.slice(r * n, r * n + n).replace(/[02]/g, '.').replace(/1/g, '#')).join() === k.rows[r].join()) rows++;
  gs.today = { day: d.day, done: d.status === 'won', result: d.status === 'won' ? C.fmtTime(d.t1 - d.t0) : '',
    progress: d.status === 'play' && /1/.test(d.cells || '') ? `${rows} of ${real} rows` : '' }; C.keepToday(gs);
}

// ---------- drawing ----------
const lb = $('lb');
function boardSVG(p, k, cs, { hot = [], won = false } = {}) {
  const n = p.n, LM = Math.max(...k.rows.map(r => r.length || 1)) * .42 + .38, TM = Math.max(...k.cols.map(c => c.length || 1)) * .46 + .35;
  let s = `<rect class="bg" x="0" y="0" width="${n}" height="${n}"/>`;
  for (let i = 0; i < n * n; i++) { const x = i % n, y = i / n | 0;
    if (cs[i] === 1) s += `<rect class="f" data-i="${i}" x="${x + .06}" y="${y + .06}" width=".88" height=".88" rx=".12"${won ? ` style="animation-delay:${(x + y) * 40}ms"` : ''}/>`;
    else if (cs[i] === 2) s += `<path class="x" data-i="${i}" d="M${x + .32} ${y + .32}l.36 .36M${x + .68} ${y + .32}l-.36 .36"/>`; }
  const thick = i => i === 0 || i === n || i % (n === 10 ? 5 : 4) === 0;
  for (let i = 0; i <= n; i++) s += `<line class="gl${thick(i) ? ' thick' : ''}" x1="${i}" y1="0" x2="${i}" y2="${n}"/><line class="gl${thick(i) ? ' thick' : ''}" x1="0" y1="${i}" x2="${n}" y2="${i}"/>`;
  const ok = (runs, clue) => runs.join() === clue.join();
  k.rows.forEach((clue, r) => { const done = ok(LP.runs(Array.from({ length: n }, (_, c) => cs[r * n + c] === 1 ? '#' : '.').join('')), clue);
    s += `<text class="cl${done ? ' done' : ''}${hot[0] === r ? ' hot' : ''}" x="-.2" y="${r + .52}" text-anchor="end" dominant-baseline="central">${(clue.length ? clue : [0]).join('\u2009 ')}</text>`; });
  k.cols.forEach((clue, c) => { const done = ok(LP.runs(Array.from({ length: n }, (_, r) => cs[r * n + c] === 1 ? '#' : '.').join('')), clue);
    const list = clue.length ? clue : [0];
    s += `<text class="cl${done ? ' done' : ''}${hot[1] === c ? ' hot' : ''}" text-anchor="middle">${list.map((v, i) => `<tspan x="${c + .5}" y="${-.2 - (list.length - 1 - i) * .46}">${v}</tspan>`).join('')}</text>`; });
  return { s, box: `${-LM} ${-TM} ${n + 2 * LM} ${n + TM + .06}` };   // as much room right of the grid as the clues take on the left, so the grid sits centred
}
let hot = [], shown = null, popAt = {};   // v106: squares that just changed pop in; popAt keeps the pop going across redraws mid-drag
function draw(won) {
  const { s, box } = boardSVG(P, K, cells, { hot, won });
  lb.setAttribute('viewBox', box); lb.innerHTML = s;
  const now = performance.now(); if (won) popAt = {};
  if (shown && shown.length === cells.length && !won) cells.forEach((v, i) => { if (v && v !== shown[i]) popAt[i] = now; });
  shown = cells.slice();
  for (const i in popAt) { const age = now - popAt[i]; if (age > 320) { delete popAt[i]; continue; }
    const e = lb.querySelector(`[data-i="${i}"]`); if (e) { e.classList.add('pop'); e.style.animationDelay = -age + 'ms'; } }
  lb.classList.toggle('won', game.status === 'won');
  const doneRows = K.rows.filter((_, r) => rowOk(r)).length;
  lb.setAttribute('aria-label', `${P.n} by ${P.n} picture grid. ${doneRows} of ${P.n} rows match their clues.`);
  $('lcap').innerHTML = game.status === 'won' ? `<b>${esc(P.name)}</b> · solved in ${esc(C.fmtTime(game.t1 - game.t0))}` : `Hidden picture · ${P.n} × ${P.n}`;
  $('lfoot').hidden = game.status !== 'play';
}
const subText = () => mode === 'daily' ? `${new Date().toLocaleDateString(undefined, { weekday: 'long' })}, No. ${LP.number(game.day)}` : `Practice · ${P.n} × ${P.n}`;
function paintSub() {   // once today's picture is done, the date line opens the results again
  const s = $('sub');
  if (game.status === 'play') { s.textContent = subText(); return; }
  s.innerHTML = `<button class="sublink" id="seeWord"><span>${esc(subText())}</span><span aria-hidden="true">·</span><b>Solved in ${esc(C.fmtTime(game.t1 - game.t0))}</b><span aria-hidden="true">›</span></button>`;
}
function render() {
  load(); hot = []; draw();
  if (!C.isGreeting()) paintSub();
  $('modeTxt').textContent = mode === 'daily' ? 'Practice' : 'Today’s picture';
}
function setFill(f) { fill = f; $('mFill').setAttribute('aria-checked', f); $('mMark').setAttribute('aria-checked', !f); }
$('mFill').onclick = () => setFill(true);
$('mMark').onclick = () => setFill(false);

// ---------- marking ----------
function cellAt(e) {
  const m = lb.getScreenCTM(); if (!m) return -1;
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  if (pt.x < 0 || pt.y < 0 || pt.x >= P.n || pt.y >= P.n) return -1;
  return (pt.y | 0) * P.n + (pt.x | 0);
}
let drag = null;   // { start, before, kind, target, axis }
lb.addEventListener('pointerdown', e => {
  if (game.status !== 'play' || document.querySelector('dialog[open]')) return;
  const c = cellAt(e); if (c < 0) return;
  if (!game.t0) game.t0 = Date.now();
  const kind = fill ? 1 : 2;
  drag = { start: c, before: cells.slice(), kind, target: cells[c] === kind ? 0 : kind, axis: null };
  lb.setPointerCapture(e.pointerId); C.sfx('tap');
  paint([c]);
});
lb.addEventListener('pointermove', e => {
  if (!drag) return;
  const c = cellAt(e); if (c < 0) return;
  const n = P.n, sr = drag.start / n | 0, sc = drag.start % n, r = c / n | 0, cc = c % n;
  if (!drag.axis && c !== drag.start) drag.axis = Math.abs(r - sr) > Math.abs(cc - sc) ? 'col' : 'row';
  if (!drag.axis) return;
  const span = []; 
  if (drag.axis === 'row') for (let x = Math.min(sc, cc); x <= Math.max(sc, cc); x++) span.push(sr * n + x);
  else for (let y = Math.min(sr, r); y <= Math.max(sr, r); y++) span.push(y * n + sc);
  paint(span);
});
function paint(span) {   // the drag's action on these squares, starting again from how the grid was
  cells = drag.before.slice();
  for (const i of span) {
    if (drag.target === 0) { if (cells[i] === drag.kind) cells[i] = 0; }
    else if (cells[i] === 0 || i === drag.start) cells[i] = drag.target;
  }
  const last = span[span.length - 1] ?? drag.start;
  hot = [last / P.n | 0, last % P.n];
  draw();
}
const endDrag = () => {
  if (!drag) return; drag = null; hot = [];
  keep(); if (mode === 'daily') summary(); C.save();
  if (K.rows.every((_, r) => rowOk(r)) && K.cols.every((_, c) => colOk(c))) solved(); else draw();
};
lb.addEventListener('pointerup', endDrag); lb.addEventListener('pointercancel', endDrag);

// ---------- finishing ----------
function solved() {
  game.status = 'won'; game.t1 = Date.now(); game.t0 ||= game.t1;
  cells = cells.map(v => v === 1 ? 1 : 0); keep();   // the crosses go; only the picture stays
  const ms0 = game.t1 - game.t0, old = gs.stats?.best ?? null, lvl = C.timeLevel(ms0, gs.stats);
  const fk = () => C.finished({ key: finKey(), won: true, level: lvl, tag: '', board: $('lb'), delay: 200, daily: mode === 'daily', day: game.day, streak: gs.stats?.streak, ms: ms0, old });
  if (mode === 'daily') {
    const s = gs.stats ||= blankStats(), ms = game.t1 - game.t0;
    s.played++; s.total += ms; s.best = s.best == null ? ms : Math.min(s.best, ms);
    s.streak = s.last === game.day - 1 ? s.streak + 1 : 1; s.last = game.day;
    C.markPlayed(game.day); summary();
  }
  fk();
  C.save(); draw(true); paintSub();
  $('sr').textContent = `Solved: ${P.name}`;
  if (mode === 'daily') sendResult();
  setTimeout(openStats, 1700);
}
const finKey = () => mode === 'daily' ? 'd' + game.day : 'f' + game.n;
async function sendResult() {
  const d = gs.daily;
  if (!C.online() || !C.store().profile || d.status !== 'won' || d.sent === d.day) return;
  try { if (await C.postResult({ day: d.day, guesses: 0, won: true, ms: Math.max(0, d.t1 - d.t0) })) { d.sent = d.day; C.save(); } } catch {}
}
function syncResults(rs) {   // your results as the server knows them, after a restore or a move
  if (rs.length > (gs.stats?.played || 0)) {
    const s = blankStats();
    for (const r of [...rs].sort((a, b) => a.day - b.day)) { s.played++; if (r.ms != null) { s.total += r.ms; s.best = s.best == null ? r.ms : Math.min(s.best, r.ms); }
      s.streak = s.last === r.day - 1 ? s.streak + 1 : 1; s.last = r.day; C.markPlayed(r.day); }
    gs.stats = s; C.save();
  }
  if (rs.some(r => r.day === gs.daily.day)) { gs.daily.sent = gs.daily.day; C.save(); }
}

// ---------- results ----------
function shareText() {
  return `${mode === 'daily' ? `Logic #${LP.number(game.day)}` : 'Logic practice'} · ${P.n} × ${P.n} · ${C.fmtTime(game.t1 - game.t0)}`;   // no link: in Messages its preview card can push the text box out of sight (v94)
}
const share = () => C.shareResult(shareText());   // v106: with a picture of the result where the phone can
const cardArt = () => { const a = 'var(--a-logic)';   // the daily picture stays a surprise: a plain mark instead
  return { cap: mode === 'daily' ? `No. ${LP.number(game.day)}` : 'Practice', big: C.fmtTime(game.t1 - game.t0), sub: `${P.n} × ${P.n} picture`,
    grid: mode === 'daily' ? [[null, a, null], [a, a, a], [null, a, null]] : P.rows.map(r => [...r].map(ch => ch === '#' ? a : null)) }; };
let tick;
function openStats() {
  const s = gs.stats || blankStats(), today = dayIndex();
  const streak = s.last >= today - 1 ? s.streak : 0;
  $('stNums').innerHTML = [[s.played, 'Played'], [streak, 'Streak'], [s.best == null ? '–' : C.fmtTime(s.best), 'Best'], [s.played ? C.fmtTime(s.total / s.played) : '–', 'Average']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const done = game.status === 'won';
  $('stCap').textContent = done ? [mode === 'daily' ? `No. ${LP.number(game.day)}` : 'Practice', `${P.n} × ${P.n}`].join(' · ') : '';
  $('stTitle').hidden = done;
  $('stWord').hidden = !done; C.moment(done && finKey()); if (done) C.prepCard(shareText(), cardArt());
  if (done) {
    $('wcThumb').setAttribute('viewBox', `0 0 ${P.n} ${P.n}`);
    $('wcThumb').innerHTML = P.rows.map((row, y) => [...row].map((ch, x) => ch === '#' ? `<rect class="f" x="${x + .04}" y="${y + .04}" width=".92" height=".92" rx=".14"/>` : '').join('')).join('');
    $('wcWord').textContent = C.fmtTime(game.t1 - game.t0);
    $('wcSub').textContent = P.name;
  }
  $('stCopy').hidden = true;
  $('stEnd').innerHTML = done ? `<div class="end"><button class="btn" id="bShare">Share</button>${mode === 'daily'
    ? `<button class="link" id="bLb"><span id="rkTxt">${esc(C.store().profile?.name || 'You')} on today’s board</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><p class="cd">Next picture in <span id="cd">--:--:--</span></p>`
    : '<button class="btn alt" id="bNext">Another picture</button>'}</div>` : '';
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
// How to play: a small diamond, mostly worked out
$('hpEx').innerHTML = (() => {
  const p = { n: 5, rows: ['..#..', '.###.', '#####', '.###.', '..#..'] }, k = LP.clues(p);
  const cs = [2, 2, 1, 2, 2, 2, 1, 1, 1, 2, 1, 1, 1, 1, 1, 2, 0, 1, 0, 2, 2, 2, 0, 2, 2];
  const { s, box } = boardSVG(p, k, cs);
  return `<svg viewBox="${box}" role="img" aria-label="Example: a five by five grid, mostly filled in">${s}</svg>`;
})();

C.start({
  id: 'logic',
  invite: 'Play today’s Logic with me: fill the grid from the clues and find the picture.',
  menu: [{ go: 'mode', id: 'bMode', label: '<span id="modeTxt">Practice</span>' }, { go: 'help', label: 'How to play' }],
  onMenu: go => ({ help: () => C.show($('dHelp')), mode: () => setMode(mode === 'daily' ? 'free' : 'daily') })[go]?.(),
  boot() {
    gs = C.gstate('logic');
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
    order: (a, b) => (b.won - a.won) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
    todayScore: r => C.fmtTime(r.ms),
    allOrder: (a, b) => (b.wins - a.wins) || ((a.avgMs ?? 9e15) - (b.avgMs ?? 9e15)),
    allScore: r => `${r.wins} solved`,
    allSub: r => r.avgMs != null ? `avg ${C.fmtTime(r.avgMs)}` : '',
    localRows: (tab, id) => {
      const d = gs.daily, s = gs.stats || blankStats(), me = C.store().profile || { name: 'You' };
      if (tab === 'today') return d.status !== 'won' ? [] : [{ id, name: me.name, avatar: me.avatar, won: true, ms: d.t1 - d.t0 }];
      return s.played ? [{ id, name: me.name, avatar: me.avatar, played: s.played, wins: s.played, avgMs: s.total / s.played }] : [];
    },
    unfinished: () => gs.daily.status !== 'won',
    joinMsg: 'Finish today’s picture to join the board.',
    addMsg: 'Finish today’s picture to add your time.',
    todayNote: 'Fastest from first square to the finished picture. ',
    allNote: 'Most pictures solved, then fastest on average. ',
  },
});
}
