// Fivefold: find the five-letter word in six tries.
{
const C = window.Core, $ = C.$, esc = C.esc;
const MAXG = 6, LEN = 5;
const answers = ANSWERS.match(/.{5}/g);
const valid = new Set(answers.concat(EXTRA.match(/.{5}/g) || []));
const dayIndex = C.dayIndex;
const blankStats = () => ({ played: 0, wins: 0, streak: 0, best: 0, last: null, dist: [0, 0, 0, 0, 0, 0] });
let gs;   // this game's saved state: daily, free, stats, mode, hard, seenHelp

// ---------- game logic ----------
function score(guess, ans) {
  const res = Array(LEN).fill('miss'), left = {};
  for (let i = 0; i < LEN; i++) guess[i] === ans[i] ? res[i] = 'hit' : left[ans[i]] = (left[ans[i]] || 0) + 1;
  for (let i = 0; i < LEN; i++) if (res[i] !== 'hit' && left[guess[i]] > 0) { res[i] = 'near'; left[guess[i]]--; }
  return res;
}
function hardCheck(g, game) {
  for (const prev of game.guesses) {
    const r = score(prev, game.answer);
    for (let i = 0; i < LEN; i++) if (r[i] === 'hit' && g[i] !== prev[i]) return `Letter ${i + 1} must be ${prev[i].toUpperCase()}`;
    const need = {};
    r.forEach((s, i) => { if (s !== 'miss') need[prev[i]] = (need[prev[i]] || 0) + 1; });
    for (const c in need) if (g.split(c).length - 1 < need[c]) return `Guess must contain ${c.toUpperCase()}`;
  }
  return null;
}

// ---------- state ----------
let mode, game, cur = '', busy = false;
function games() {
  const today = dayIndex();
  if (!gs.daily || gs.daily.day !== today)
    gs.daily = { day: today, answer: answers[((today % answers.length) + answers.length) % answers.length], guesses: [], status: 'play' };
  if (!gs.free) newFree();
}
function newFree() {
  let a; do a = answers[Math.floor(Math.random() * answers.length)]; while (a === gs.daily?.answer);
  gs.free = { answer: a, guesses: [], status: 'play', n: (gs.free?.n || 0) + 1 };
}
function summary() {   // what the hub shows on Fivefold's card
  const d = gs.daily;
  gs.today = { day: d.day, done: d.status !== 'play', won: d.status === 'won', result: d.status === 'won' ? `Solved in ${d.guesses.length}` : d.status === 'lost' ? 'Missed' : '',
    progress: d.status === 'play' && d.guesses.length ? `${d.guesses.length} of 6 guesses` : '' }; C.keepToday(gs);
}

// ---------- rendering ----------
const board = $('board'), kb = $('kb');
board.innerHTML = Array.from({ length: MAXG }, () => `<div class="row" role="row">${'<div class="t" role="gridcell"></div>'.repeat(LEN)}</div>`).join('');
const rows = [...board.children];
const ICON_DEL = '<svg viewBox="0 0 26 24"><path d="M9 5h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7z"/><path d="M13 9l6 6M19 9l-6 6"/></svg>';
const ICON_ENTER = '<svg viewBox="0 0 24 24"><path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="M9 11l-4 4 4 4"/></svg>';
function drawKeys() {
  const L = ['qwertyuiop', 'asdfghjkl', '↵zxcvbnm⌫'];
  kb.innerHTML = L.map((r, i) => `<div class="kr">${i === 1 ? '<span class="sp"></span>' : ''}${[...r].map(c =>
    c === '↵' ? `<button class="k w" data-k="Enter" aria-label="Enter">${ICON_ENTER}</button>` :
    c === '⌫' ? `<button class="k w" data-k="Backspace" aria-label="Delete">${ICON_DEL}</button>` :
    `<button class="k" data-k="${c}">${c}</button>`).join('')}${i === 1 ? '<span class="sp"></span>' : ''}</div>`).join('');
  paintKeys();
}
function paintKeys() {
  const best = {}, rank = { miss: 1, near: 2, hit: 3 };
  for (const g of game.guesses) score(g, game.answer).forEach((s, i) => { if ((rank[s] || 0) > (rank[best[g[i]]] || 0)) best[g[i]] = s; });
  kb.querySelectorAll('[data-k]').forEach(b => { const k = b.dataset.k; b.className = 'k' + (k.length > 1 ? ' w' : '') + (best[k] ? ' ' + best[k] : ''); });
}
function paintRow(r, word, res, anim) {
  [...rows[r].children].forEach((t, i) => {
    const c = word[i] || '';
    t.textContent = c;
    t.className = 't' + (c && !res ? ' f' : '');
    t.removeAttribute('style');
    t.setAttribute('aria-label', c ? c.toUpperCase() + (res ? ', ' + { hit: 'correct', near: 'wrong spot', miss: 'not in word' }[res[i]] : '') : 'empty');
    if (res) {
      if (anim) {
        t.style.animationDelay = i * 300 + 'ms';
        t.classList.add('flip');
        setTimeout(() => t.classList.add(res[i]), i * 300 + 250);
      } else t.classList.add(res[i]);
    }
  });
}
const subText = () => mode === 'daily' ? `${new Date().toLocaleDateString(undefined, { weekday: 'long' })}, No. ${game.day + 1}` : `Practice · word ${game.n || 1}`;
function paintSub() {   // once today's game is over, the date line opens the word again
  const s = $('sub');
  if (game.status === 'play') { s.textContent = subText(); return; }
  s.innerHTML = `<button class="sublink" id="seeWord"><span>${esc(subText())}</span><span aria-hidden="true">·</span><b>${game.status === 'won' ? 'Solved in ' + game.guesses.length : 'The word'}</b><span aria-hidden="true">›</span></button>`;
}
function render() {
  for (let r = 0; r < MAXG; r++) {
    const g = game.guesses[r];
    if (g) paintRow(r, g, score(g, game.answer));
    else paintRow(r, r === game.guesses.length && game.status === 'play' ? cur : '', null);
  }
  paintKeys();
  if (!C.isGreeting()) paintSub();
  $('modeTxt').textContent = mode === 'daily' ? 'Practice' : 'Today’s word';
}

// ---------- input ----------
function press(k) {
  if (busy || game.status !== 'play' || document.querySelector('dialog[open]')) return;
  const r = game.guesses.length;
  if (k === 'Enter') return submit();
  if (k === 'Backspace') { cur = cur.slice(0, -1); paintRow(r, cur, null); return; }
  if (/^[a-z]$/.test(k) && cur.length < LEN) {
    cur += k; paintRow(r, cur, null); C.sfx('tap');
  }
}
function shake(msg, say) {   // the row shakes; only hard-mode rules need words on screen
  const row = rows[game.guesses.length];
  row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); C.sfx('bad');
  if (say) C.toast(msg, 2200);
  $('sr').textContent = ''; setTimeout(() => $('sr').textContent = msg, 50);   // still read out by VoiceOver
}
function submit() {
  if (cur.length < LEN) return shake('Not enough letters');
  if (!valid.has(cur)) return shake('Not in word list');
  if (gs.hard) { const e = hardCheck(cur, game); if (e) return shake(e, true); }
  const r = game.guesses.length, g = cur, res = score(g, game.answer);
  if (!game.t0) game.t0 = Date.now();
  game.guesses.push(g); cur = '';
  const won = g === game.answer, lost = !won && game.guesses.length === MAXG;
  if (won || lost) { game.t1 = Date.now(); finish(won); }
  if (mode === 'daily') summary();
  C.save();
  if ((won || lost) && mode === 'daily') sendResult();
  busy = true;
  paintRow(r, g, res, true);
  setTimeout(() => {
    paintKeys(); busy = false;
    if (won) {
      [...rows[r].children].forEach((t, i) => { t.style.animationDelay = i * 90 + 'ms'; t.classList.remove('flip'); void t.offsetWidth; t.classList.add('win'); });
      setTimeout(() => openStats(), 2300);   // the tiles jump, the board rests a moment, then the word rises
    } else if (lost) setTimeout(() => openStats(), 2200);
    if (won || lost) paintSub();
  }, LEN * 300 + 300);
}
function finish(won) {
  game.status = won ? 'won' : 'lost';
  const n = game.guesses.length, fk = () => C.finished({ key: finKey(), won, level: n <= 2 ? 3 : n === 3 ? 2 : n < 6 ? 1 : 0, tag: n === 1 ? 'ace' : '',
    board: $('board'), delay: LEN * 300 + 300, daily: mode === 'daily', day: game.day, streak: gs.stats?.streak });
  if (mode !== 'daily') return fk();
  const s = gs.stats ||= blankStats();
  s.played++;
  if (won) {
    s.wins++; s.dist[game.guesses.length - 1]++;
    s.streak = s.last === game.day - 1 && s.lastWon ? s.streak + 1 : 1;
    s.best = Math.max(s.best, s.streak);
  } else s.streak = 0;
  s.last = game.day; s.lastWon = won;
  C.markPlayed(game.day); fk();
}
const finKey = () => mode === 'daily' ? 'd' + game.day : 'f' + game.n;

// ---------- the shared board ----------
async function sendResult() {
  const d = gs.daily;
  if (!C.online() || !C.store().profile || d.status === 'play' || d.sent === d.day) return;
  try {
    const ms = d.status === 'won' && d.t0 && d.t1 ? Math.max(0, d.t1 - d.t0) : null;
    if (await C.postResult({ day: d.day, guesses: d.guesses.length, won: d.status === 'won', ms })) { d.sent = d.day; C.save(); }
  } catch (e) { /* offline or blocked: retried on next launch */ }
}
function statsFrom(rs) {
  const s = blankStats(); let run = 0, prev = null;
  for (const r of [...rs].sort((a, b) => a.day - b.day)) {
    s.played++;
    if (r.won) { s.wins++; s.dist[r.guesses - 1]++; run = prev === r.day - 1 && run ? run + 1 : 1; } else run = 0;
    s.best = Math.max(s.best, run); prev = r.day; s.last = r.day; s.lastWon = r.won;
  }
  s.streak = run; return s;
}
function syncResults(rs) {   // your results as the server knows them, after a restore or a move
  if (rs.length > (gs.stats?.played || 0)) { gs.stats = statsFrom(rs); rs.forEach(r => C.markPlayed(r.day)); C.save(); }
  if (rs.some(r => r.day === gs.daily.day)) { gs.daily.sent = gs.daily.day; C.save(); }
}
const todayOrder = (a, b) => (b.won - a.won) || (a.won ? a.guesses - b.guesses : 0) || ((a.ms ?? 9e15) - (b.ms ?? 9e15));
function localRows(tab, id) {
  const d = gs.daily, s = gs.stats || blankStats(), me = C.store().profile || { name: 'You' };
  if (tab === 'today') return d.status === 'play' ? [] : [{ id, name: me.name, avatar: me.avatar, guesses: d.guesses.length, won: d.status === 'won', ms: d.t0 && d.t1 ? d.t1 - d.t0 : null }];
  return s.played ? [{ id, name: me.name, avatar: me.avatar, played: s.played, wins: s.wins, avg: s.wins ? s.dist.reduce((a, v, i) => a + v * (i + 1), 0) / s.wins : null }] : [];
}

// ---------- sharing ----------
function shareText() {
  const n = game.guesses.length, tag = game.status === 'won' ? n : 'X';
  const head = mode === 'daily' ? `Fivefold #${game.day + 1} ${tag}/6${gs.hard ? '*' : ''}` : `Fivefold practice ${tag}/6${gs.hard ? '*' : ''}`;
  const em = { hit: '🟩', near: '🟨', miss: '⬛' };
  const grid = game.guesses.map(g => score(g, game.answer).map(s => em[s]).join('')).join('\n');
  return `${head}\n${grid}`;   // no link: in Messages its preview card can push the text box out of sight (v94)
}
const share = () => C.shareResult(shareText());   // v106: with a picture of the result where the phone can
const cardArt = () => { const won = game.status === 'won', n = game.guesses.length, ms = game.t0 && game.t1 ? game.t1 - game.t0 : null;
  return { cap: mode === 'daily' ? `No. ${game.day + 1}` : 'Practice', big: `${won ? n : 'X'}/6`, sub: won ? (ms != null ? C.fmtTime(ms) : 'Solved') : 'Missed it',
    grid: game.guesses.map(g => score(g, game.answer).map(s => ({ hit: 'var(--hit)', near: 'var(--near)', miss: 'var(--miss)' })[s])) }; };

// ---------- the word: definition + example ----------
let tick;
let DICT = null, dictLoad = null;
const loadDict = () => dictLoad ||= fetch('defs.json').then(r => r.ok ? r.json() : {}).then(j => DICT = j).catch(() => (dictLoad = null, {}));
function markWord(text, forms) {
  let h = esc(text);
  const re = new RegExp('\\b(' + [...forms].sort((a, b) => b.length - a.length).map(f => f.replace(/e$/, 'e?') + '[a-z]*').join('|') + ')\\b', 'gi');
  return h.replace(re, '<b>$1</b>');
}
async function showWord(done) {
  const box = $('stWord'), w = game.answer;
  box.hidden = !done; if (!done) return;
  box.classList.toggle('lost', game.status !== 'won');
  $('wcTiles').innerHTML = [...w].map(c => `<span>${esc(c)}</span>`).join('');
  $('wcWord').textContent = w;
  const e = (DICT || await loadDict())[w];
  if ($('stWord').hidden || game.answer !== w) return;
  if (!e) { $('wcPos').textContent = ''; $('wcLemma').textContent = ''; $('wcDef').textContent = 'Definition unavailable offline.'; $('wcEx').innerHTML = ''; $('wcOther').textContent = ''; return; }
  $('wcPos').textContent = e.p || '';
  $('wcLemma').textContent = e.l ? e.l : '';
  $('wcDef').textContent = e.d.charAt(0).toUpperCase() + e.d.slice(1);
  $('wcEx').innerHTML = markWord(e.e.charAt(0).toUpperCase() + e.e.slice(1), new Set([w, e.l || w]));
  $('wcOther').textContent = e.o ? 'Also: ' + e.o + '.' : '';
}
setTimeout(loadDict, 3000);   // warm the cache so it works offline later

function openStats() {
  const s = gs.stats || blankStats(), today = dayIndex();
  const streak = s.lastWon && s.last >= today - 1 ? s.streak : 0;
  $('stNums').innerHTML = [[s.played, 'Played'], [(s.played ? Math.round(s.wins / s.played * 100) : 0) + '%', 'Won'], [streak, 'Streak'], [s.best, 'Best']]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  const done = game.status !== 'play', won = game.status === 'won', ms = game.t0 && game.t1 ? game.t1 - game.t0 : null;
  $('stCap').textContent = done ? [mode === 'daily' ? `No. ${game.day + 1}` : 'Practice', won ? `Solved in ${game.guesses.length}` : 'Missed', won && ms != null ? C.fmtTime(ms) : ''].filter(Boolean).join(' · ') : '';
  $('stTitle').hidden = done;
  showWord(done); C.moment(done && finKey()); if (done) C.prepCard(shareText(), cardArt());
  $('stCopy').hidden = true;
  $('stEnd').innerHTML = done ? `<div class="end"><button class="btn" id="bShare">Share</button>${mode === 'daily'
    ? `<button class="link" id="bLb"><span id="rkTxt">${esc(C.store().profile?.name || 'You')} on today’s board</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button><p class="cd">Next word in <span id="cd">--:--:--</span></p>`
    : '<button class="btn alt" id="bNext">New word</button>'}</div>` : '';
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
  if (busy) return;
  games(); mode = m; gs.mode = m; game = gs[m]; cur = ''; C.save(); render();
  if (game.status !== 'play') setTimeout(openStats, 300);
}

// ---------- wiring ----------
kb.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { press(b.dataset.k); b.blur(); } });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter' && e.target.closest?.('button')) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'Enter' || k === 'Backspace' || /^[a-z]$/.test(k)) { press(k); if (k === 'Enter') e.preventDefault(); }
});
$('sub').addEventListener('click', e => { if (e.target.closest('#seeWord')) openStats(); });
$('setGame').addEventListener('change', e => {
  if (e.target.id !== 'sHard') return;
  if (e.target.checked && game.guesses.length && game.status === 'play') { e.target.checked = false; C.toast('Hard mode can only be turned on at the start of a round', 2400); return; }
  gs.hard = e.target.checked; C.save();
});
$('dStats').addEventListener('close', C.maybeTip);

C.start({
  id: 'fivefold',
  invite: 'Play today’s five-letter word with me on Fivefold.',
  credits: 'Word lists from SCOWL by Kevin Atkinson et al. Definitions from WordNet, Princeton University.',
  menu: [{ go: 'mode', id: 'bMode', label: '<span id="modeTxt">Practice</span>' }, { go: 'help', label: 'How to play' }],
  settingsHTML: '<label class="set"><span>Hard mode<small>Revealed hints must be used in later guesses</small></span><input type="checkbox" class="sw" id="sHard"></label>',
  onMenu: go => ({ help: () => C.show($('dHelp')), mode: () => setMode(mode === 'daily' ? 'free' : 'daily') })[go]?.(),
  boot() {
    gs = C.gstate('fivefold');
    if (gs.mode === 'free' && gs.daily && gs.daily.day !== dayIndex()) gs.mode = 'daily';   // v107: a new day opens on today's puzzle, not yesterday's practice
    games(); summary();
    mode = gs.mode === 'free' ? 'free' : 'daily';
    game = gs[mode]; cur = '';
    $('sHard').checked = !!gs.hard;
    drawKeys(); render();
  },
  render, paintSub, sendResult, syncResults,
  help: () => C.show($('dHelp')),
  resume: () => { if (game.status !== 'play') openStats(); },
  day: () => gs.daily.day,
  staleDay: () => gs?.daily && dayIndex() !== gs.daily.day,
  finishedAny: () => [gs.daily, gs.free].some(g => g && g.status !== 'play'),
  wonAny: () => [gs.daily, gs.free].some(g => g?.status === 'won'),
  lb: {
    order: todayOrder,
    todayScore: r => r.won ? `${r.guesses} · ${C.fmtTime(r.ms)}` : 'Missed',
    allOrder: (a, b) => (b.wins - a.wins) || ((a.avg ?? 9) - (b.avg ?? 9)) || ((a.avgMs ?? 9e15) - (b.avgMs ?? 9e15)),
    allScore: r => `${r.wins} win${r.wins === 1 ? '' : 's'}`,
    allSub: r => `${r.played} played${r.avg ? ' · avg ' + r.avg.toFixed(1) : ''}`,
    localRows,
    unfinished: () => gs.daily.status === 'play',
    joinMsg: 'Finish today’s word to join the board.',
    addMsg: 'Finish today’s word to add your score.',
    todayNote: 'Fewest guesses, then fastest from first guess to solve. ',
    allNote: 'Most wins, then fewest guesses on average. ',
  },
});
}
