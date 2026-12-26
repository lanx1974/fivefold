// Path: draw one line from 1 through every number in order, filling every square.
{
const C = window.Core, $ = C.$, esc = C.esc, dayIndex = C.dayIndex;
const blankStats = () => ({ played: 0, streak: 0, best: null, total: 0, last: null });
let gs;            // this game's saved state: daily, free, stats, mode, seenHelp
let mode, game;    // game: { day?, n, clues, count, path: [cells], status, t0, t1, n (practice number) }
let P;             // the puzzle being played: { n, clues, count, first, last }
let strokes = [];  // the line before each drag, for Undo

// ---------- puzzles ----------
function games() {
  const today = dayIndex();
  if (!gs.daily || gs.daily.day !== today) {
    const z = PathPuzzle.daily(today, new Date());
    gs.daily = { day: today, n: z.n, clues: z.clues, count: z.count, path: [], status: 'play' };
  }
  if (!gs.free) newFree();
}
function newFree() {
  const z = PathPuzzle.makePuzzle(Date.now() % 1e9, 6, 9);
  gs.free = { n: z.n, clues: z.clues, count: z.count, sol: z.path, path: [], status: 'play', k: (gs.free?.k || 0) + 1 };
}
function load() {
  const n = game.n, cl = {}; for (const c in game.clues) cl[c] = game.clues[c];
  const first = +Object.keys(cl).find(c => cl[c] === 1), last = +Object.keys(cl).find(c => cl[c] === game.count);
  P = { n, T: n * n, clues: cl, count: game.count, first, last, N: PathPuzzle.nbrs(n) };
  if (!game.path.length) game.path = [first];
  if (game.status === 'won' && new Set(game.path).size !== P.T) repair();
  strokes = [];
}
function repair() {   // a solved puzzle has exactly one answer: redraw it in full
  try {
    const z = game.sol ? { path: game.sol } : game === gs.daily ? PathPuzzle.daily(game.day, new Date(2026, 0, 1 + game.day)) : null;
    if (z && z.path.length === P.T) { game.path = z.path.slice(); C.save(); }
  } catch {}
}
const nextNum = () => 1 + game.path.filter(c => P.clues[c]).length;
function canStep(c) {   // may the line move into square c next?
  if (game.path.includes(c)) return false;
  const k = P.clues[c];
  if (k && k !== nextNum()) return false;
  if (c === P.last && game.path.length !== P.T - 1) return false;
  return P.N[game.path[game.path.length - 1]].includes(c);
}
function summary() {   // what the hub shows on Path's card
  const d = gs.daily;
  gs.today = { day: d.day, done: d.status === 'won', result: d.status === 'won' ? C.fmtTime(d.t1 - d.t0) : '',
    progress: d.status === 'play' && d.path.length > 1 ? `${Math.round(d.path.length / (d.n * d.n) * 100)}% filled` : '' }; C.keepToday(gs);
}

// ---------- drawing ----------
const pb = $('pb');
const ctr = c => [c % P.n + .5, (c / P.n | 0) + .5];
// The line's two end colours, resolved for the current light or dark scheme. Mixed here rather than in CSS:
// Safari can drop a colour built from color-mix() of light-dark() values, which hid most of the line.
let probe;
function ends() {
  if (!probe) { probe = document.createElement('i'); probe.hidden = true; document.body.append(probe); }
  return ['--p0', '--p1'].map(v => { probe.style.color = `var(${v})`; return (getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number); });
}
function lineSVG(path, T, w = .44) {   // the line deepens in colour as it grows
  const [a, b] = ends(); let s = '';
  for (let i = 1; i < path.length; i++) {
    const [x1, y1] = ctr(path[i - 1]), [x2, y2] = ctr(path[i]), t = i / (T - 1);
    const col = `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * t)).join(' ')})`;
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return s;
}
function draw(win) {
  const on = new Set(game.path), head = game.path[game.path.length - 1];
  let s = '';
  for (let c = 0; c < P.T; c++) s += `<rect class="cell${on.has(c) ? ' on' : ''}${win ? ' win' : ''}" x="${c % P.n + .05}" y="${(c / P.n | 0) + .05}" width=".9" height=".9" rx=".16"${win ? ` style="animation-delay:${game.path.indexOf(c) * 18}ms"` : ''}/>`;
  s += lineSVG(game.path, P.T);
  for (const c in P.clues) { const [x, y] = ctr(+c); s += `<circle class="dot${on.has(+c) ? ' hit' : ''}" cx="${x}" cy="${y}" r=".3"/><text class="num" x="${x}" y="${y + .01}">${P.clues[c]}</text>`; }
  if (game.status === 'play' && game.path.length > 1 && !P.clues[head]) { const [x, y] = ctr(head); s += `<circle class="head" cx="${x}" cy="${y}" r=".19"/>`; }
  pb.setAttribute('viewBox', `0 0 ${P.n} ${P.n}`);
  pb.innerHTML = s;
  pb.setAttribute('aria-label', `${P.n} by ${P.n} grid. Line covers ${game.path.length} of ${P.T} squares, next number ${Math.min(nextNum(), P.count)}.`);
  document.querySelector('.pfoot').style.visibility = game.status === 'play' ? '' : 'hidden';   // a solved puzzle needs no clock or buttons; its time is in the line above
  $('hint').textContent = game.status === 'play' ? `Join 1 to ${P.count} in order and fill every square` : `Solved in ${C.fmtTime(game.t1 - game.t0)}`;
  clock();
}
const subText = () => mode === 'daily' ? `${new Date().toLocaleDateString(undefined, { weekday: 'long' })}, No. ${game.day + 1}` : `Practice · puzzle ${game.k || 1}`;
function paintSub() {   // once today's puzzle is solved, the date line opens the results again
  const s = $('sub');
  if (game.status === 'play') { s.textContent = subText(); return; }
  s.innerHTML = `<button class="sublink" id="seeWord"><span>${esc(subText())}</span><span aria-hidden="true">·</span><b>Solved in ${esc(C.fmtTime(game.t1 - game.t0))}</b><span aria-hidden="true">›</span></button>`;
}
function render() {
  load(); draw(); countdown();
  if (!C.isGreeting()) paintSub();
  $('modeTxt').textContent = mode === 'daily' ? 'Practice' : 'Today’s puzzle';
}
// ---------- the countdown (v99) ----------
// A new puzzle (today's, or a practice one) starts with 3, 2, 1 on a split-flap tile over the grid, so nobody
// studies it before the clock runs; the clock starts as the tile lifts. It waits while a dialog is open (How to play,
// the name screen) or the app is out of sight. With reduced motion it starts at once.
let counting = null;
const waiting = () => document.hidden || !!document.querySelector('dialog[open]');
function countdown() {
  const box = $('cdown');
  if (game.status !== 'play' || game.t0) { if (!counting) box.hidden = true; return; }
  if (counting === game) return;
  box.hidden = false; box.classList.remove('out');
  if (waiting()) { setTimeout(() => game && countdown(), 400); return; }
  const g = counting = game;
  const go = () => { if (counting !== g) return; counting = null; g.t0 = Date.now(); C.save(); if (game === g) { if (mode === 'daily') summary(); clock(); }
    box.classList.add('out'); setTimeout(() => { if (game !== g || g.t0) { box.hidden = true; box.classList.remove('out'); } }, 320); };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !box.animate) return go();
  const t = $('cdFl'), [a, b, fa, fb] = t.children, set = (h, ch) => { h.firstChild.textContent = ch; };
  [a, b, fa, fb].forEach(h => set(h, '')); fb.style.transform = 'rotateX(90deg)';
  const flip = ch => new Promise(r => {   // the old top half falls away, revealing the new one
    set(fa, a.firstChild.textContent); set(a, ch); set(fb, ch);
    fa.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: 90, easing: 'ease-in', fill: 'forwards' });
    fb.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: 90, delay: 90, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { set(b, ch); r(); };
  });
  const nap = ms => new Promise(r => setTimeout(r, ms));
  (async () => {   // a dialog opening (How to play arrives a moment after the page) or the app leaving sight pauses it; it starts again from 3
    await nap(500);
    for (let i = 0; i < 3; i++) {
      if (counting !== g) return;
      if (waiting()) { while (waiting()) { await nap(300); if (counting !== g) return; } i = -1; set(a, ''); set(b, ''); await nap(300); continue; }
      await flip(String(3 - i)); C.buzz?.(8); await nap(700);
      if (waiting()) i = -1;
    }
    if (counting !== g) return;
    if (waiting()) { counting = null; return countdown(); }
    go(); })();
}
let clockTick;
function clock() {
  const e = game.status === 'won' ? game.t1 - game.t0 : game.t0 ? Date.now() - game.t0 : 0;
  $('clock').textContent = C.fmtTime(e);
}
clockTick = setInterval(() => game && game.status === 'play' && game.t0 && clock(), 500);

// ---------- moving the line ----------
function changed() {
  if (mode === 'daily') summary();
  C.save(); draw();
  if (game.path.length === P.T && new Set(game.path).size === P.T && game.path.every(c => c >= 0 && c < P.T)) solved();
}
function step(c) {   // move the head into c: backwards undoes, forwards extends
  if (game.status !== 'play') return false;
  const p = game.path;
  if (p.length > 1 && c === p[p.length - 2]) { p.pop(); return true; }
  if (!canStep(c)) return false;
  if (!game.t0) return false;   // v99: the clock (and play) starts after the countdown
  p.push(c); C.sfx('tap');
  if (P.clues[c]) { $('sr').textContent = `Reached ${P.clues[c]}`; }
  return true;
}
function towards(c) {   // a fast finger can skip squares: walk there one square at a time, along rows and columns
  for (let guard = 0; guard < 2 * P.n; guard++) {
    const h = game.path[game.path.length - 1];
    if (h === c) return;
    const hr = h / P.n | 0, hc = h % P.n, tr = c / P.n | 0, tc = c % P.n;
    const dr = Math.sign(tr - hr), dc = Math.sign(tc - hc);
    const tries = Math.abs(tr - hr) >= Math.abs(tc - hc) ? [[dr, 0], [0, dc]] : [[0, dc], [dr, 0]];
    let moved = false;
    for (const [a, b] of tries) if ((a || b) && step((hr + a) * P.n + hc + b)) { moved = true; break; }
    if (!moved) return;
  }
}
const cellAt = e => {
  const r = pb.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * P.n, y = (e.clientY - r.top) / r.height * P.n;
  if (x < 0 || y < 0 || x >= P.n || y >= P.n) return -1;
  return (y | 0) * P.n + (x | 0);
};
let dragging = false;
pb.addEventListener('pointerdown', e => {
  if (game.status !== 'play' || document.querySelector('dialog[open]')) return;
  const c = cellAt(e); if (c < 0) return;
  const i = game.path.indexOf(c);
  if (i < 0 && !P.N[game.path[game.path.length - 1]].includes(c)) return;
  strokes.push(game.path.slice());
  if (i >= 0) game.path.length = i + 1;   // pick the line up from any square on it
  else step(c);
  dragging = true; pb.setPointerCapture(e.pointerId); changed();
});
pb.addEventListener('pointermove', e => {
  if (!dragging) return;
  const c = cellAt(e); if (c < 0 || c === game.path[game.path.length - 1]) return;
  const i = game.path.indexOf(c);
  if (i >= 0 && i < game.path.length - 2) game.path.length = i + 1;   // dragged back over the line
  else towards(c);
  changed();
});
const endDrag = () => { if (!dragging) return; dragging = false; if (strokes.length && strokes[strokes.length - 1].join() === game.path.join()) strokes.pop(); };
pb.addEventListener('pointerup', endDrag); pb.addEventListener('pointercancel', endDrag);
$('bUndo').onclick = () => { if (game.status !== 'play') return; if (strokes.length) game.path = strokes.pop(); else game.path.length = Math.max(1, game.path.length - 1); changed(); };
$('bClear').onclick = () => { if (game.status !== 'play' || game.path.length < 2) return; strokes.push(game.path.slice()); game.path.length = 1; changed(); };
addEventListener('keydown', e => {   // arrow keys move the line too
  if (!game || game.status !== 'play' || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const d = { ArrowUp: -P.n, ArrowDown: P.n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (d) {
    e.preventDefault();
    const h = game.path[game.path.length - 1], c = h + d;
    if ((d === 1 && h % P.n === P.n - 1) || (d === -1 && h % P.n === 0) || c < 0 || c >= P.T) return;
    if (step(c)) changed();
  } else if (e.key === 'Backspace') { e.preventDefault(); $('bUndo').click(); }
});

// ---------- finishing ----------
function solved() {
  game.status = 'won'; game.t1 = Date.now();
  const ms0 = game.t1 - game.t0, old = gs.stats?.best ?? null, lvl = C.timeLevel(ms0, gs.stats);
  const fk = () => C.finished({ key: finKey(), won: true, level: lvl, tag: '', board: $('pb'), delay: 200, daily: mode === 'daily', day: game.day, streak: gs.stats?.streak, ms: ms0, old });
  if (mode === 'daily') {
    const s = gs.stats ||= blankStats(), ms = game.t1 - game.t0;
    s.played++; s.total += ms; s.best = s.best == null ? ms : Math.min(s.best, ms);
    s.streak = s.last === game.day - 1 ? s.streak + 1 : 1; s.last = game.day;
    C.markPlayed(game.day); summary();
  }
  fk();
  C.save(); draw(true); paintSub();
  $('sr').textContent = `Solved in ${C.fmtTime(game.t1 - game.t0)}`;
  if (mode === 'daily') sendResult();
  setTimeout(openStats, 1600);
}
const finKey = () => mode === 'daily' ? 'd' + game.day : 'f' + game.k;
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
  const t = C.fmtTime(game.t1 - game.t0);
  return `${mode === 'daily' ? `Path #${game.day + 1}` : 'Path practice'} · ${t}\n${P.n} × ${P.n}, ${P.count} numbers`;   // no link: in Messages its preview card can push the text box out of sight (v94)
}
const share = () => C.shareResult(shareText());   // v106: with a picture of the result where the phone can
const cardArt = () => ({ cap: mode === 'daily' ? `No. ${game.day + 1}` : 'Practice', big: C.fmtTime(game.t1 - game.t0), sub: `${P.n} × ${P.n}, ${P.count} numbers`,
  lines: mode === 'daily' ? { w: 3, h: 3, list: [{ cells: [0, 1, 2, 5, 4, 3, 6, 7, 8], color: 'var(--a-path)' }] } : { w: P.n, h: P.n, list: [{ cells: game.path, color: 'var(--a-path)' }] } });   // the daily route stays a surprise
let tick;
function openStats() {
  const s = gs.stats || blankStats(), today = dayIndex();
  const streak = s.last >= today - 1 ? s.streak : 0;
  $('stNums').innerHTML = [[s.played, 'Played'], [streak, 'Streak'], [s.best == null ? '–' : C.fmtTime(s.best), 'Best'], [s.played ? C.fmtTime(s.total / s.played) : '–', 'Average']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const done = game.status === 'won';
  $('stCap').textContent = done ? [mode === 'daily' ? `No. ${game.day + 1}` : 'Practice', `${P.n} × ${P.n}`, `${P.count} numbers`].join(' · ') : '';
  $('stTitle').hidden = done;
  $('stWord').hidden = !done; C.moment(done && finKey()); if (done) C.prepCard(shareText(), cardArt());
  if (done) {
    $('wcThumb').setAttribute('viewBox', `0 0 ${P.n} ${P.n}`);
    $('wcThumb').innerHTML = lineSVG(game.path, P.T, .5);
    $('wcWord').textContent = C.fmtTime(game.t1 - game.t0);
  }
  $('stCopy').hidden = true;
  $('stEnd').innerHTML = done ? `<div class="end"><button class="btn" id="bShare">Share</button>${mode === 'daily'
    ? `<button class="link" id="bLb"><span id="rkTxt">${esc(C.store().profile?.name || 'You')} on today’s board</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><p class="cd">Next puzzle in <span id="cd">--:--:--</span></p>`
    : '<button class="btn alt" id="bNext">New puzzle</button>'}</div>` : '';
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
// How to play: a small example, drawn the same way as the game
const drawEx = () => $('hpEx').innerHTML = (() => { const n = 3, path = [0, 1, 2, 5, 4, 3, 6, 7, 8], cl = { 0: 1, 4: 2, 8: 3 }; const saveP = P;
  P = { n, T: 9 }; let s = '';
  for (let c = 0; c < 9; c++) s += `<rect class="cell on" x="${c % n + .05}" y="${(c / n | 0) + .05}" width=".9" height=".9" rx=".16"/>`;
  s += lineSVG(path, 9);
  for (const c in cl) { const [x, y] = ctr(+c); s += `<circle class="dot hit" cx="${x}" cy="${y}" r=".3"/><text class="num" x="${x}" y="${y + .01}">${cl[c]}</text>`; }
  P = saveP; return `<svg id="pbEx" viewBox="0 0 3 3" role="img" aria-label="A solved 3 by 3 example">${s}</svg>`; })();
drawEx();
// the line's colours are fixed when drawn, so draw again when light or dark changes
const reTheme = () => { drawEx(); if (game && P) draw(); if ($('dStats').open && game?.status === 'won') $('wcThumb').innerHTML = lineSVG(game.path, P.T, .5); };
new MutationObserver(reTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', reTheme);

C.start({
  id: 'path',
  invite: 'Play today’s Path with me: one line through every square.',
  menu: [{ go: 'mode', id: 'bMode', label: '<span id="modeTxt">Practice</span>' }, { go: 'help', label: 'How to play' }],
  onMenu: go => ({ help: () => C.show($('dHelp')), mode: () => setMode(mode === 'daily' ? 'free' : 'daily') })[go]?.(),
  boot() {
    gs = C.gstate('path');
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
    joinMsg: 'Finish today’s puzzle to join the board.',
    addMsg: 'Finish today’s puzzle to add your time.',
    todayNote: 'Fastest from the countdown to the last square. ',
    allNote: 'Most puzzles solved, then fastest on average. ',
  },
});
}
