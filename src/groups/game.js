// Four (id "groups"): sixteen words, four hidden groups of four. Find them with fewer than four mistakes.
{
const C = window.Core, $ = C.$, esc = C.esc, dayIndex = C.dayIndex;
const G = GroupsPuzzles;
const MAX = 4;
const blankStats = () => ({ played: 0, wins: 0, perfect: 0, streak: 0, best: 0, last: null, lastWon: false });
let gs;            // this game's saved state: daily, free, stats, mode
let mode, game;    // game: { day?, k, order: [words left, in board order], found: [group numbers], tries: [[4 words]], mistakes, status, t0, t1 }
let groups;        // the puzzle's four groups: [{ name, words }], easiest first
let sel = [];      // the words picked, not yet submitted
let busy = false;  // during an animation
let reveal = 4;    // after running out of mistakes: how many of the missed groups are showing

// ---------- puzzles ----------
function fresh(z, extra) { return { k: z.k, order: z.order, found: [], tries: [], mistakes: 0, status: 'play', ...extra }; }
function games() {
  const today = dayIndex();
  if (!gs.daily || gs.daily.day !== today) gs.daily = fresh(G.daily(today), { day: today });
  if (!gs.free) newFree();
}
function newFree() {
  const n = (gs.free?.n || 0) + 1, z = G.practice(Date.now() % 1e9, G.daily(dayIndex()).k);
  gs.free = fresh(z, { n });
}
const groupOf = w => groups.findIndex(g => g.words.includes(w));
function summary() {   // what the hub shows on Four's card
  const d = gs.daily;
  gs.today = { day: d.day, done: d.status !== 'play', won: d.status === 'won',
    result: d.status === 'won' ? (d.mistakes ? `${d.mistakes} mistake${d.mistakes > 1 ? 's' : ''}` : 'Perfect') : d.status === 'lost' ? 'Not solved' : '',
    progress: d.status === 'play' && (d.found.length || d.mistakes) ? `${d.found.length} of 4 groups` : '' }; C.keepToday(gs);
}

// ---------- drawing ----------
const gb = $('gb');
const fit = w => w.length > 10 ? 9 : w.length > 9 ? 10 : w.length > 8 ? 11 : w.length > 7 ? 12 : w.length > 6 ? 13 : 14;
function bandHTML(gi, missed) {
  const g = groups[gi];
  return `<div class="band${missed ? ' missed' : ''}" style="background:var(--g${gi});color:var(--g${gi}i)" role="status"><b>${esc(g.name)}</b><span>${esc(g.words.join(', '))}</span></div>`;
}
function draw() {
  let s = game.found.map(gi => bandHTML(gi)).join('');
  if (game.status === 'lost') s += groups.map((g, gi) => gi).filter(gi => !game.found.includes(gi)).slice(0, reveal).map(gi => bandHTML(gi, true)).join('');
  else s += game.order.map(w => `<button class="tile${sel.includes(w) ? ' sel' : ''}" data-w="${esc(w)}" aria-pressed="${sel.includes(w)}" style="--fs:${fit(w)}px">${esc(w)}</button>`).join('');
  gb.innerHTML = s;
  const left = MAX - game.mistakes;
  $('dots').innerHTML = Array.from({ length: MAX }, (_, i) => `<i class="${i < left ? '' : 'used'}"></i>`).join('');
  $('mist').setAttribute('aria-label', `${left} mistake${left === 1 ? '' : 's'} left`);
  $('mist').style.visibility = game.status === 'play' ? '' : 'hidden';
  $('gfoot').hidden = game.status !== 'play';
  buttons();
}
function buttons() {
  $('bSub').disabled = sel.length !== 4 || busy;
  $('bDesel').disabled = !sel.length || busy;
  $('bShuf').disabled = busy;
}
const subText = () => mode === 'daily' ? `${new Date().toLocaleDateString(undefined, { weekday: 'long' })}, No. ${G.number(game.day)}` : `Practice · puzzle ${game.k + 1}`;
const outcome = () => game.status === 'won' ? (game.mistakes ? `${game.mistakes} mistake${game.mistakes > 1 ? 's' : ''}` : 'Perfect') : 'Not solved';
function paintSub() {   // once today's puzzle is over, the date line opens the results again
  const s = $('sub');
  if (game.status === 'play') { s.textContent = subText(); return; }
  s.innerHTML = `<button class="sublink" id="seeWord"><span>${esc(subText())}</span><span aria-hidden="true">·</span><b>${esc(outcome())}</b><span aria-hidden="true">›</span></button>`;
}
function render() {
  groups = G.LIST[game.k % G.LIST.length]; sel = []; busy = false;
  draw();
  if (!C.isGreeting()) paintSub();
  $('modeTxt').textContent = mode === 'daily' ? 'Practice' : 'Today’s puzzle';
}

// ---------- playing ----------
gb.addEventListener('click', e => {
  const t = e.target.closest('.tile'); if (!t || busy || game.status !== 'play') return;
  const w = t.dataset.w;
  if (sel.includes(w)) sel = sel.filter(x => x !== w);
  else if (sel.length < 4) sel.push(w);
  else return;
  if (!game.t0) { game.t0 = Date.now(); C.save(); }
  t.classList.toggle('sel', sel.includes(w)); t.setAttribute('aria-pressed', sel.includes(w)); C.sfx('tap');
  if (sel.includes(w)) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
  buttons();
});
$('bDesel').onclick = () => { sel = []; draw(); };
$('bShuf').onclick = () => { if (busy) return; game.order = G.shuffle(game.order, Math.random); C.save(); draw(); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const tilesOf = ws => ws.map(w => gb.querySelector(`.tile[data-w="${CSS.escape(w)}"]`)).filter(Boolean);
$('bSub').onclick = async () => {
  if (sel.length !== 4 || busy || game.status !== 'play') return;
  const key = [...sel].sort().join();
  if (game.tries.some(t => [...t].sort().join() === key)) { C.toast('Already tried'); return; }
  busy = true; buttons();
  const pick = [...sel]; game.tries.push(pick);
  // the picked words hop in turn, as in placing them
  for (const [i, t] of tilesOf(pick).entries()) { t.style.animationDelay = i * 70 + 'ms'; t.classList.add('jump'); }
  await wait(560);
  const counts = [0, 0, 0, 0]; pick.forEach(w => counts[groupOf(w)]++);
  const gi = counts.indexOf(4);
  if (gi >= 0) {
    game.found.push(gi); game.order = game.order.filter(w => !pick.includes(w)); sel = []; if (game.found.length < 4) C.sfx('good');
    $('sr').textContent = `Found: ${groups[gi].name}`;
    if (game.found.length === 4) return finish('won');
    if (mode === 'daily') summary(); C.save(); busy = false; draw(); return;
  }
  game.mistakes++; C.sfx('bad');
  tilesOf(pick).forEach(t => { t.classList.remove('jump'); void t.offsetWidth; t.style.animationDelay = '0ms'; t.classList.add('shake'); });
  if (counts.includes(3)) C.toast('One away…');
  $('sr').textContent = `Not a group. ${MAX - game.mistakes} mistakes left.`;
  await wait(450);
  if (game.mistakes >= MAX) return finish('lost');
  if (mode === 'daily') summary(); C.save(); busy = false; draw();
};

// ---------- finishing ----------
async function finish(result) {
  game.status = result; game.t1 = Date.now(); game.t0 ||= game.t1; sel = [];
  if (mode === 'daily') {
    const s = gs.stats ||= blankStats();
    s.played++;
    if (result === 'won') { s.wins++; if (!game.mistakes) s.perfect++; s.streak = s.last === game.day - 1 && s.lastWon ? s.streak + 1 : 1; s.best = Math.max(s.best, s.streak); }
    else s.streak = 0;
    s.last = game.day; s.lastWon = result === 'won';
    C.markPlayed(game.day); summary();
  }
  C.save();
  C.finished({ key: finKey(), won: result === 'won', level: 3 - game.mistakes, board: $('gb'), delay: 250, daily: mode === 'daily', day: game.day, streak: gs.stats?.streak });
  if (result === 'lost') {   // show the groups that were missed, one at a time
    const n = 4 - game.found.length;
    for (reveal = 1; reveal <= n; reveal++) { draw(); await wait(650); }
  }
  reveal = 4; busy = false; draw(); paintSub();
  $('sr').textContent = result === 'won' ? `Solved with ${outcome().toLowerCase()}` : 'Out of mistakes';
  if (mode === 'daily') sendResult();
  setTimeout(openStats, result === 'won' ? 1400 : 900);
}
const finKey = () => mode === 'daily' ? 'd' + game.day : 'f' + game.n;
async function sendResult() {
  const d = gs.daily;
  if (!C.online() || !C.store().profile || d.status === 'play' || d.sent === d.day) return;
  try { if (await C.postResult({ day: d.day, guesses: d.mistakes, won: d.status === 'won', ms: Math.max(0, d.t1 - d.t0) })) { d.sent = d.day; C.save(); } } catch {}
}
function syncResults(rs) {   // your results as the server knows them, after a restore or a move
  if (rs.length > (gs.stats?.played || 0)) {
    const s = blankStats();
    for (const r of [...rs].sort((a, b) => a.day - b.day)) {
      s.played++;
      if (r.won) { s.wins++; if (!r.guesses) s.perfect++; s.streak = s.last === r.day - 1 && s.lastWon ? s.streak + 1 : 1; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
      s.last = r.day; s.lastWon = !!r.won; C.markPlayed(r.day);
    }
    gs.stats = s; C.save();
  }
  if (rs.some(r => r.day === gs.daily.day)) { gs.daily.sent = gs.daily.day; C.save(); }
}

// ---------- results ----------
const triesHTML = (tries, size) => tries.map(t => `<div>${t.map(w => `<i style="background:var(--g${groupOf(w)})${size ? `;width:${size}px;height:${size}px` : ''}"></i>`).join('')}</div>`).join('');
function shareText() {
  const rows = game.tries.map(t => t.map(w => ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][groupOf(w)]).join('')).join('\n');
  return `${mode === 'daily' ? `Four #${G.number(game.day)}` : 'Four practice'} · ${outcome()}\n${rows}`;   // no link: in Messages its preview card can push the text box out of sight (v94)
}
const share = () => C.shareResult(shareText());   // v106: with a picture of the result where the phone can
const cardArt = () => ({ cap: mode === 'daily' ? `No. ${G.number(game.day)}` : 'Practice', big: game.status === 'won' ? (game.mistakes ? 'Solved' : 'Perfect') : 'So close',
  sub: game.status === 'won' ? `${game.mistakes ? outcome() : 'No mistakes'} · ${C.fmtTime(game.t1 - game.t0)}` : `${game.found.length} of 4 groups`, grid: game.tries.map(t => t.map(w => `var(--g${groupOf(w)})`)) });
let tick;
function openStats() {
  const s = gs.stats || blankStats(), today = dayIndex();
  const streak = s.last >= today - 1 && s.lastWon ? s.streak : 0;
  $('stNums').innerHTML = [[s.played, 'Played'], [s.played ? Math.round(s.wins / s.played * 100) : 0, 'Solved %'], [streak, 'Streak'], [s.perfect, 'Perfect']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const done = game.status !== 'play';
  $('stCap').textContent = done ? [mode === 'daily' ? `No. ${G.number(game.day)}` : 'Practice', C.fmtTime(game.t1 - game.t0)].join(' · ') : '';
  $('stTitle').hidden = done;
  $('stWord').hidden = !done;
  if (done) {
    $('wcTries').innerHTML = triesHTML(game.tries);
    $('wcWord').textContent = game.status === 'won' ? (game.mistakes ? 'Solved' : 'Perfect') : 'So close';
    $('wcSub').textContent = game.status === 'won' ? (game.mistakes ? `with ${outcome()}` : 'not a single mistake') : `${game.found.length} of 4 groups found`;
  }
  C.moment(done && finKey()); if (done) C.prepCard(shareText(), cardArt());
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
// How to play: one found group above three unsolved rows, two words picked
$('hpEx').innerHTML = `<div class="board"><div class="band" style="background:var(--g0);color:var(--g0i)"><b>Weather</b><span>Squall, drizzle, gale, hail</span></div>${
  ['Knight', 'Robin', 'Sword', 'Bishop', 'Crow', 'Star', 'Rook', 'Cat'].map(w => `<span class="tile${w === 'Rook' || w === 'Crow' ? ' sel' : ''}">${w}</span>`).join('')}</div>`;

C.start({
  id: 'groups',
  invite: 'Play today’s Four with me: sixteen words, four hidden groups.',
  menu: [{ go: 'mode', id: 'bMode', label: '<span id="modeTxt">Practice</span>' }, { go: 'help', label: 'How to play' }],
  onMenu: go => ({ help: () => C.show($('dHelp')), mode: () => setMode(mode === 'daily' ? 'free' : 'daily') })[go]?.(),
  boot() {
    gs = C.gstate('groups');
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
  finishedAny: () => [gs.daily, gs.free].some(g => g && g.status !== 'play'),
  wonAny: () => [gs.daily, gs.free].some(g => g?.status === 'won'),
  lb: {
    order: (a, b) => (b.won - a.won) || (a.guesses - b.guesses) || ((a.ms ?? 9e15) - (b.ms ?? 9e15)),
    todayScore: r => !r.won ? 'Not solved' : r.guesses ? `${r.guesses} mistake${r.guesses > 1 ? 's' : ''}` : 'Perfect',
    allOrder: (a, b) => (b.wins - a.wins) || ((a.avg ?? 9) - (b.avg ?? 9)) || ((a.avgMs ?? 9e15) - (b.avgMs ?? 9e15)),
    allScore: r => `${r.wins} solved`,
    allSub: r => r.avg != null ? `avg ${r.avg.toFixed(1)} mistakes` : '',
    localRows: (tab, id) => {
      const d = gs.daily, s = gs.stats || blankStats(), me = C.store().profile || { name: 'You' };
      if (tab === 'today') return d.status === 'play' ? [] : [{ id, name: me.name, avatar: me.avatar, won: d.status === 'won', guesses: d.mistakes, ms: d.t1 - d.t0 }];
      return s.played ? [{ id, name: me.name, avatar: me.avatar, played: s.played, wins: s.wins }] : [];
    },
    unfinished: () => gs.daily.status === 'play',
    joinMsg: 'Finish today’s puzzle to join the board.',
    addMsg: 'Finish today’s puzzle to add your result.',
    todayNote: 'Solved first, then fewest mistakes, then fastest. ',
    allNote: 'Most puzzles solved, then fewest mistakes on average. ',
  },
});
}
