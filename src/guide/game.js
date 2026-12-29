// The guide: how to get the most out of Elevenses, one topic at a time, each with something to try.
// The demos are pretend: nothing here ticks, saves or sends anything real.
// KEEP IT CURRENT: when a feature is added, changed or removed, update its chapter here (see "The guide" in CLAUDE.md).
{
const C = window.Core, $ = C.$, esc = C.esc;
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
const CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const gst = () => C.gstate('guide');

// ---------- the chapters: id, title, a one-line summary for the list, the words, and an optional demo ----------
const CH = [
  { id: 'start', t: 'Welcome', s: 'Puzzles, habits and your circles',
    h: `<p class="lede">Elevenses is three things on one Home Screen icon: five short daily puzzles, <b>Groups</b> for habits and chores, and <b>Circles</b> for family and friends. The home screen has a section for each.</p>
      <ul class="pts"><li><b>Puzzles</b> are new every day at midnight and take a few minutes each.</li>
      <li><b>Groups</b> is your day as a timeline: what's open now, what's next, and what you've done.</li>
      <li><b>Circles</b> is where your family and friends are: a question of the day, a quiz about each other and polls.</li>
      <li>Every page has a round <b>back</b> button top left and a <b>•••</b> menu top right.</li></ul>
      <p>Tip: add it to your Home Screen (••• › Settings › Install, or the <b>Make it an app</b> card) so it opens like an app, works with no signal and can send reminders.</p>
      <p>On iPhone, the Home Screen app starts empty, so <b>Show me</b> first copies your player name and five words. When the app opens, tap <b>Paste my words</b> and you're back, with your scores and streak.</p>
      <p>After that, today's puzzles are played in the app; Safari keeps Practice. Links people share (a leaderboard, an invite) open in your browser, because iPhone can't open a Home Screen app from a link: open Elevenses from your Home Screen instead. In a browser, today's puzzles also need a saved player name.</p>
      <p class="lede">Each topic has a <b>Try it</b> panel. It's pretend: nothing you tap here changes your real puzzles or groups.</p>` },

  { id: 'puzzles', t: 'The daily puzzles', s: 'Five games, a fresh set every day',
    h: `<ul class="pts"><li><b>Fivefold</b>: guess the five-letter word in six tries.</li>
      <li><b>Four</b>: sort sixteen words into four groups of four.</li>
      <li><b>Search</b>: find the theme words hidden in the grid. Other real words you find (four letters or more) earn hints: three fill the Hint button.</li>
      <li><b>Logic</b>: fill the grid from the number clues to reveal a picture.</li>
      <li><b>Path</b>: draw one line through every square. A 3, 2, 1 countdown starts its clock.</li></ul>
      <p>The bars under the title show how many of today's five you've solved, and your streak counts the days in a row you've played. Finish a puzzle to see your result, your place today and that puzzle's own leaderboard.</p>
      <p>Each puzzle greets you with a short opening on the day's first visit (tap to skip it).</p>
      <p>The better you do, the bigger the finish: a perfect solve gets a burst of confetti. Rare moments, like a new personal best, a 7-day streak or being first to finish today, get a gold banner on your results.</p>
      <p>On the puzzles page each card shows how many have played today, then your place once you have. Solve all five for a <b>Clean sweep</b>. On Sundays and Mondays a <b>Your week</b> card sums up your week, ready to share. If midnight passes while your results are open, they stay put and offer the new puzzles.</p>
      <p><b>Share</b> on your results sends a picture of your result card along with the text (today's picture and route stay hidden, so nobody's spoiled). Turn on <b>Sounds</b> in a puzzle's Settings for soft taps and chimes; your phone's silent switch mutes them.</p>
      <p>In any puzzle, the <b>•••</b> menu has <b>How to play</b>, that puzzle's <b>Leaderboard</b>, <b>Practice</b> (more puzzles, just for fun, not on the leaderboard) and <b>Settings</b>. Your profile, the Guide and joining a group are in the home screen's <b>•••</b> menu.</p>` },

  { id: 'board', t: 'The Leaderboard', s: 'Placings across all five, averaged',
    h: `<p>The <b>🏆 Leaderboard</b> button under the puzzles ranks everyone across all five puzzles. Only placings matter, and every puzzle counts the same.</p>
      <ul class="pts"><li>Each puzzle is ranked on its own (ties share a place).</li>
      <li>Skip a puzzle and it counts as <b>last place</b>, the same for everyone and every puzzle.</li>
      <li>Your score is your average place: lower is better.</li>
      <li><b>Today</b>, <b>Week</b> (Monday to today) and <b>Trending</b> (the last 7 days, with ▲▼ for who's moving).</li>
      <li>Tap <b>Share</b> (top right) to send the table: the top five with 🥇🥈🥉, you if you're further down, and a link to play. Each puzzle's own leaderboard has Share too.</li>
      <li>A puzzle's own <b>Share</b> sends just your result, with no link, so it stays short in a group chat.</li></ul>`,
    demo: el => demoBoard(el) },

  { id: 'circles', t: 'Circles: family and friends', s: 'Your people: chores, questions, leaderboard, cheers',
    h: `<p>A <b>circle</b> is your people: the family, the grandparents, friends from work. It's the one shared thing in Elevenses: its chore lists, its questions and polls, and its own leaderboard. Anyone can make one, and you can be in several. The home screen's <b>Circles</b> section takes you there.</p>
      <ul class="pts"><li>Make one in <b>•••</b> › Circles, then <b>Share invite</b>: a link, and a 6-letter code that lasts 30 days. Whoever made it leads it; admins can rename it and remove people (see Chores in a circle).</li>
      <li>Admins can <b>add someone</b> by typing their player name exactly, and can switch on <b>Ask an admin before people join</b>: then the code sends a request, and an admin taps <b>Let in</b> or <b>Decline</b> under Waiting to join.</li>
      <li>Each leaderboard has a button for each of your circles, so you see just your people.</li>
      <li>Tap 👏 on someone’s row to cheer their result. They get a notification (if reminders are on), or a message next time they open the app. Your own row shows how many cheered you.</li>
      <li>On Sunday and Monday, each circle gets its week on the puzzles page: who was top, who solved most, the longest streak, the fastest times and who was cheered most. <b>Share</b> sends it to the family chat.</li>
      <li>Leave a circle any time from its page.</li></ul>`,
    demo: el => demoCircles(el) },

  { id: 'family', t: 'Question, quiz and polls', s: 'Get curious about each other',
    h: `<p>Each circle has a <b>Family</b> page (tap <b>Circles</b> on the home screen, or open a circle in <b>•••</b> › Circles).</p>
      <ul class="pts"><li><b>Question of the day</b>: one a day for the whole circle, from a thousand light, deep, moral and would-you-rather questions. Answer it to see what everyone else said. A question doesn’t come back for nearly three years.</li>
      <li><b>Getting to know you</b>: 20 quick questions about yourself to start (favourite food, colour, film…), then 2 a day. Short answers are best.</li>
      <li><b>Family quiz</b>: once everyone has answered the same question, the quiz can ask it about any of you, up to 3 a day. Sometimes you pick their answer, sometimes you guess who said it. You can’t guess the ones about you, but you can see who knows you best. The same question about the same person waits a year.</li>
      <li><b>Polls</b>: anyone asks, with up to 4 answers and, if you like, room for people’s own. Results show once you’ve voted; it closes when time’s up or everyone has voted.</li>
      <li><b>Most engaged</b>: points for joining in (answers, votes, guesses, cheers), this week and this year. The top spot gets 🏅, and it’s in the Sunday recap.</li></ul>`,
    demo: el => demoFamily(el) },

  { id: 'today', t: 'Today in Groups', s: 'Your day as one timeline',
    h: `<p>Tap <b>Today</b> on the front page (it's also <b>Groups</b> in the ••• menu): everything from every group you're in, in the order it opens. It opens straight away with what this phone saw last, then freshens up.</p>
      <ul class="pts"><li>The red line is <b>now</b>. Above it is what's done or missed; below it is what's left. In <b>By group</b>, the time shows on the first group's line only.</li>
      <li>The left column is when each one opens; under its name, when it closes. In its last hour that turns red.</li>
      <li>Faded with a dashed box: not open yet. <b>By bed</b>: any time before midnight.</li>
      <li>Tap the box to tick it off. Tap the name for its page: instructions, notes, history. Made a mistake? <b>Undo</b>.</li>
      <li>At the top, <b>yesterday</b>: what was missed. Tap that line to put it behind you and start today fresh; the small <b>Fresh start</b> card that follows can be put away with <b>×</b>.</li>
      <li>The list fades out under the <b>+</b> button, which tucks smaller while you scroll down.</li></ul>`,
    demo: el => demoToday(el) },

  { id: 'make', t: 'Making a habit', s: 'The + button, cues and times',
    h: `<p>Tap the blue <b>+</b>. Your first one starts a group just for you (<b>Just me</b>): nobody else sees it. In a shared group, + suggests one to whoever runs it.</p>
      <ul class="pts"><li><b>After</b>: tie it to something you already do, "after morning coffee". A cue beats a vague intention.</li>
      <li><b>Days</b> and an optional <b>time window</b>, when it opens and closes.</li>
      <li><b>Opens</b>: a link, or a Siri Shortcut, to open straight from the habit. See the next topic.</li>
      <li><b>Two-minute version</b> and <b>Steps</b>: see the topics after that.</li></ul>
      <p>Change any of it later from the habit's page: <b>•••</b> › Edit. Editing happens on the page itself: the words turn into fields, every change saves as you make it (a small tick shows by the field), and <b>Done</b> at the top puts it back. Or <b>swipe a habit left</b>, on Today or its group's page, for <b>Edit</b>, <b>Pause</b> and <b>Remove</b>. Remove takes it off at once with a moment to <b>Undo</b>; a long swipe all the way across does the same. The days you ticked stay in your history. Not the right time for one? <b>Pause</b> takes it off Today, with a moment to Undo; it waits under <b>Paused</b> on its group's page until you switch it back on, and Today shows a small <b>paused</b> link to find it. On a group's own page, whoever runs it can press and hold a habit with no set time, then drag it into a new order. A quick tap still opens it, and its tick box is never part of the hold.</p>`,
    demo: el => demoMake(el) },

  { id: 'launch', t: 'Open an app from a habit', s: 'Audiobook, music or a Shortcut in one tap',
    h: `<p>A habit can open the thing you do it with. In <b>Opens</b> (when adding it, or Edit), paste a link or type the name of a Siri Shortcut.</p>
      <ul class="pts"><li><b>A link</b>: an Audible book, an Apple Music or Spotify playlist, a YouTube video, any web page. If the app is on your phone, iPhone usually opens the app itself.</li>
      <li><b>A Shortcut</b>: type its name exactly, e.g. "Play audiobook". It runs from the Shortcuts app, so it can do almost anything.</li>
      <li>On Today it's a small pill by the habit's name (Audible, Music, Run…); on its page, a button. Tapping it opens the app; it doesn't tick the habit, so tick the box when you're done.</li>
      <li><b>An app link</b> works too, like <b>audible://</b> or a <b>x-callback-url</b> link from apps such as Drafts or Things. A Shortcut can be given as a full <b>shortcuts://x-callback-url/run-shortcut?name=…</b> link as well.</li>
      <li>After an app or Shortcut finishes, it can’t jump back into Elevenses on its own: just switch back.</li>
      <li>Plain <b>http://</b> links, and links that could run code or read files, are refused. The little icons are built in, so nothing is looked up about the sites you use.</li></ul>`,
    demo: el => demoLaunch(el) },

  { id: 'steps', t: 'Steps: habit stacking', s: 'A routine, one step at a time',
    h: `<p>Give a habit <b>Steps</b> (up to 12) and it becomes a routine: Morning routine › water, stretch, shower.</p>
      <ul class="pts"><li>When adding a habit, or in Edit, tap <b>+ Add a step</b> for each one. Tap a step to change its words, give it a link, or remove it. Press and hold one to move it. Swipe a step left for <b>Edit</b> and <b>Remove</b>, here, on the habit's page or on Today. Remove has a moment to <b>Undo</b>.</li>
      <li>Whoever runs the group can also tap <b>+ Add a step</b> right on the habit's page; it's saved straight away.</li>
      <li>A step can <b>open</b> something of its own: a playlist, an audiobook, a Siri Shortcut. Its pill sits beside it; opening it is a separate tap from ticking it.</li>
      <li>Tap a step and a small sheet grows out of it: change its words or what it opens and it saves as you type. Tap <b>Done</b>, or anywhere above the sheet, and it shrinks back into the step. A new step is added when you close its sheet.</li>
      <li>Tick steps one at a time; a part-done day is fine. Ticking the last step ticks the habit, and you can tick the habit without every step.</li>
      <li>On Today the row shows a count, <b>1/3</b>; tap it to open the checklist there, links and all.</li>
      <li>On the habit's page, whoever runs the group can press and hold a step's words to move it: it lifts, the others make room, and a faint slot shows where it will land. A quick tap still ticks it.</li></ul>`,
    demo: el => demoSteps(el) },

  { id: 'bad', t: 'Bad days', s: 'The two-minute version, and never missing twice',
    h: `<p>Habits stick because you keep showing up, not because every day is a big one.</p>
      <ul class="pts"><li><b>2 min</b>: if a habit has a two-minute version ("put on running shoes"), tap it on a short day. It counts as done and keeps your chain, marked as the small version, with no points.</li>
      <li><b>Missed yesterday · today counts</b>: a quiet reminder that one miss is fine, two starts a new habit.</li>
      <li><b>Yesterday's line</b>: tap it to put yesterday's misses behind you. Today counts.</li>
      <li><b>Running late?</b> (on the now line) moves today's timed ones later, for today only.</li></ul>`,
    demo: el => demoBad(el) },

  { id: 'chain', t: 'The chain', s: 'See your streak build',
    h: `<p>Each habit's page shows the last 30 days as dots: <b>filled</b> done, <b>lighter</b> the two-minute version, <b>outlined</b> missed, <b>small</b> not one of its days, and today with a blue outline, gently glowing, until it's done. Tap <b>Done</b> and a ripple runs along the chain into today.</p>
      <p>Above them: how many in a row, and how many of its days you've done lately. Days it isn't on don't break a run, and today counts the moment you tick it.</p>`,
    demo: el => demoChain(el) },

  { id: 'week', t: 'Your week', s: 'A short review on Sunday',
    h: `<p>On Sunday (and Monday, if you missed it) a <b>Your week</b> card can appear at the top of Today, for the groups you run. It only shows when there's something worth a look, and each part goes away for the week once you answer it.</p>
      <ul class="pts"><li><b>Slipped most</b>: the habit you missed most in the last 7 days. <b>Change it</b> (make it smaller, fewer days, a different time), <b>Pause it</b>, or <b>Keep it</b>.</li>
      <li><b>When you actually do it</b>: if you keep ticking a habit outside its time, it offers to move the window to when you really do it. Plans are guesses; your ticks are the facts.</li></ul>`,
    demo: el => demoWeek(el) },

  { id: 'together', t: 'Chores in a circle', s: 'Chores, turns, points and who runs them',
    h: `<p>Chores are shared through a <b>circle</b>: a circle can have chore lists (“Kitchen”, “Dog care”), and everyone in the circle is in them. Your own habits stay just yours.</p>
      <ul class="pts"><li>Join with the circle's invite code: <b>•••</b> › Circles.</li>
      <li><b>Admins</b> run the lists: they make new ones on the circle's page, set points and turns, and approve suggestions and rewards. Whoever made the circle is its <b>lead</b>; the lead or any admin can make others admins (tap someone under People).</li>
      <li>Admins choose who can <b>add chores</b> straight onto a list. Everyone else can suggest one with +. Points are always the admins' to set.</li>
      <li>The lead can hand the lead to anyone in the circle (<b>Make lead</b>) and stays an admin. Admins find their lists under <b>•••</b> › Manage chores.</li>
      <li><b>Mine</b> or <b>Everyone</b> on a group's page; <b>By time</b> or <b>By group</b> on Today.</li>
      <li>In By group, tap a group's name to fold it away to one line, the › to open it, and press and hold a group's name until it lifts, then drag it to put your groups in your own order.</li>
      <li><b>I'll do it</b> on a chore's page claims it, so nobody doubles up. Some chores take turns.</li>
      <li>If the group keeps points, done inside its time scores; outside its time it's done but scores nothing.</li>
      <li>Set a nickname for yourself at the foot of a group's page.</li></ul>`,
    demo: el => demoTogether(el) },

  { id: 'rewards', t: 'Rewards, cheers and away', s: 'Spend points, thank people, take a break',
    h: `<ul class="pts"><li><b>Rewards</b>: in a group that keeps points, an admin adds rewards with a price, like “Choose Friday’s film” for 20 points. Members tap <b>Claim</b>; the points are held until an admin approves (spent) or declines (given back). You can take a claim back while it waits.</li>
      <li><b>Cheers</b>: open a chore someone else did and tap 👏 to thank them. They hear about it.</li>
      <li><b>Away</b>: going on holiday? <b>•••</b> › Settings › Away, pick the dates. While you’re away your turns are open to anyone, you get no reminders, and your streaks and chains are kept. <b>I’m back</b> ends it early.</li></ul>`,
    demo: el => demoRewards(el) },

  { id: 'end', t: 'All done, and no signal', s: 'Finishing the day, and ticking offline',
    h: `<p>Clear the last thing on Today and you'll get an <b>All done for today</b> moment, with what's first tomorrow. Ending the day well makes it easier to start the next.</p>
      <p>No signal? Keep ticking. Ticks are saved on your phone and sent when you're back online, counted for the moment you made them.</p>`,
    demo: el => demoEnd(el) },

  { id: 'menu', t: 'The ••• menu and settings', s: 'Profile, theme, reminders, install',
    h: `<p>The <b>•••</b> button top right holds what belongs to the screen you're on. On the home screen: your profile, Settings, Circles (join, invite, roles), Manage chores for admins, and this Guide. On Groups: the same, less the Guide. In a puzzle: How to play, the Leaderboard, Practice and Settings.</p>`,
    demo: el => { el.innerHTML = `<span class="cap">In the menu</span><ul class="dmenu">
      <li><b>Profile</b><span>Your player name and picture, as others see them on leaderboards. <b>Shuffle</b> for a new name, or <b>Make your own</b>: two words, letters only, not your real name, and not one someone already has.</span></li>
      <li><b>Settings</b><span>Light, dark or automatic theme; reminders when a timed habit opens (on Groups); in a puzzle, the <b>Daily puzzle nudge</b>: one notification a day if you haven't played, from 11am once someone has set the first score (or at 5pm); install on your phone.</span></li>
      <li><b>Circles</b><span>Your family and friends: join with a code, invite, chore lists and who does what.</span></li>
      <li><b>Manage chores</b><span>For admins: each list's chores, points, turns and suggestions.</span></li>
      <li><b>Guide</b><span>This page.</span></li></ul>`; } },

  { id: 'why', t: 'Why it works', s: 'The ideas behind it',
    h: `<ul class="pts"><li><b>Make it obvious</b>: a time window or an "after…" cue tells you when.</li>
      <li><b>Make it easy</b>: the two-minute version means a bad day doesn't break you.</li>
      <li><b>Make it satisfying</b>: ticks, the chain and All done for today reward you now, not someday.</li>
      <li><b>Never miss twice</b>: one miss is forgiven; tap yesterday's line and begin again.</li>
      <li><b>Plan from what you really do</b>: the Sunday review moves times to when you actually do things, and lets go of what isn't working.</li>
      <li><b>Every tick is a vote</b> for the person you're becoming.</li></ul>
      <p class="lede">That's the tour. You can come back any time from <b>•••</b> › Guide.</p>` },
];

// ---------- the demos (pretend data only) ----------
function demoBoard(el) {
  const P = ['You', 'Sam', 'Ali'], G = ['Fivefold', 'Four', 'Search', 'Logic', 'Path'];
  const pl = [[1, 2, 1, 3, 2], [2, 1, 3, 1, 0], [3, 3, 2, 2, 1]];   // 0: skipped
  const draw = () => {
    const n = P.length, avg = pl.map(r => r.reduce((s, x) => s + (x || n), 0) / G.length), best = Math.min(...avg);
    el.innerHTML = `<span class="cap">Try it</span><table class="dlb"><tr><th></th>${G.map(g => `<th>${g.slice(0, 2)}</th>`).join('')}<th>Avg</th></tr>`
      + P.map((p, i) => `<tr class="${avg[i] === best ? 'top' : ''}"><td>${p}</td>${pl[i].map((x, j) => `<td><button data-p="${i}" data-g="${j}" class="${x ? '' : 'sk'}" aria-label="${p}, ${G[j]}: ${x ? C.ord(x) : 'skipped'}">${x || '–'}</button></td>`).join('')}<td>${avg[i].toFixed(1)}</td></tr>`).join('')
      + `</table><p class="hint">Tap a place to skip that puzzle (or play it again). A skip counts as ${C.ord(P.length)}, so the averages move.</p>`;
  };
  const orig = pl.map(r => [...r]);
  el.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const i = +b.dataset.p, j = +b.dataset.g; pl[i][j] = pl[i][j] ? 0 : orig[i][j] || 3; draw(); };
  draw();
}
const row = (r, i) => `<li class="drow${r.done ? r.mini ? ' done mini' : ' done' : ''}${r.later ? ' later' : ''}"><span class="tm">${r.tm}</span>`
  + `<button class="bx" data-r="${i}" aria-pressed="${!!r.done}" aria-label="${r.done ? 'Undo' : 'Tick'} ${esc(r.n)}"${r.later ? ' disabled' : ''}>${TICK}</button>`
  + `<span class="ct"><b>${esc(r.n)}</b><small>${r.sub.map(x => `<span>${x}</span>`).join('')}</small></span>${r.act || ''}</li>`;
function demoToday(el) {
  const R = [{ tm: '08:00', n: 'Feed the cat', sub: ['You'], done: true },
    { tm: 'open', n: 'Vitamins', sub: ['<span class="late">closes in 40 min</span>'] },
    { tm: '18:00', n: 'Water the plants', sub: ['closes at 20:00'], later: true },
    { tm: 'by bed', n: 'Read', sub: ['any time before midnight'] }];
  const draw = () => { el.innerHTML = `<span class="cap">Try it</span><ul class="drows">${row(R[0], 0)}</ul><div class="dnow"><span class="tm">now</span><i></i></div><ul class="drows">${R.slice(1).map((r, i) => row(r, i + 1)).join('')}</ul>`
    + `<p class="hint">Tap a box to tick it; tap again to undo. Water the plants isn't open yet.</p>`; };
  el.onclick = e => { const b = e.target.closest('[data-r]'); if (!b || b.disabled) return; const r = R[+b.dataset.r]; r.done = !r.done; navigator.vibrate?.(10); draw(); };
  draw();
}
function demoMake(el) {
  el.innerHTML = `<span class="cap">Try it</span>
    <label class="fld" for="dmN">What</label><input class="inp" id="dmN" maxlength="60" value="Floss" autocomplete="off">
    <label class="fld" for="dmA">After <small>(optional)</small></label><input class="inp" id="dmA" maxlength="60" value="brushing teeth" autocomplete="off">
    <label class="fld" for="dmM">Two-minute version <small>(optional)</small></label><input class="inp" id="dmM" maxlength="60" value="One tooth" autocomplete="off">
    <span class="fld">How it looks on Today</span><ul class="drows" id="dmP"></ul>`;
  const prev = () => { const n = $('dmN').value.trim() || 'Your habit', a = $('dmA').value.trim().replace(/^after\s+/i, ''), m = $('dmM').value.trim();
    $('dmP').innerHTML = row({ tm: a ? 'after' : 'by bed', n, sub: [a ? `<span class="cue">${esc(a)}</span>` : 'any time before midnight'], act: m ? '<button class="act" tabindex="-1">2 min</button>' : '' }, 0); };
  el.oninput = prev; prev();
}
function demoSteps(el) {
  const S = ['Glass of water', 'Stretch', 'Shower'], on = [false, false, false]; let opened = false;
  const PILL = '<a class="dlaunch" href="#" data-open="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>Music</a>';
  const draw = () => { const n = on.filter(Boolean).length, all = n === S.length;
    el.innerHTML = `<span class="cap">Try it</span><ul class="drows">${row({ tm: 'open', n: 'Morning routine', sub: [`${n}/${S.length} steps`], done: all }, 0)}</ul>`
      + `<ul class="dsteps">${S.map((s, i) => `<li><button data-s="${i}" aria-pressed="${on[i]}"><span class="bx">${TICK}</span><span>${esc(s)}</span></button>${i === 1 ? PILL : ''}</li>`).join('')}</ul>`
      + `<p class="hint">${opened ? 'That would open the stretching playlist. It didn’t tick the step: that’s its own tap.' : all ? 'The last step ticked the routine itself.' : 'Tick the steps; the last one ticks the routine. Stretch has a link of its own.'}</p>`; };
  el.onclick = e => { if (e.target.closest('[data-open]')) { e.preventDefault(); opened = true; draw(); return; } opened = false; const b = e.target.closest('[data-s]'); if (b) { on[+b.dataset.s] = !on[+b.dataset.s]; draw(); return; }
    if (e.target.closest('[data-r]')) { const v = !on.every(Boolean); on.fill(v); draw(); } };
  draw();
}
function demoBad(el) {
  let state = 'open', fresh = false;
  const draw = () => {
    const sub = state === 'open' ? ['any time before midnight', ...(fresh ? [] : ['<span class="again">missed yesterday · today counts</span>'])] : ['You', ...(state === 'mini' ? ['<span class="again">two-minute version</span>'] : [])];
    el.innerHTML = `<span class="cap">Try it</span><ul class="drows">${row({ tm: 'by bed', n: 'Run', sub, done: state !== 'open', mini: state === 'mini', act: state === 'open' ? '<button class="act" data-mini="1">2 min</button>' : '' }, 0)}</ul>`
      + `<div class="dchain" style="grid-template-columns:repeat(7,1fr);max-width:220px;margin-top:8px">${['on', 'on', 'on', 'miss', 'on', 'on'].map(k => `<button class="${k}" tabindex="-1" aria-hidden="true"></button>`).join('')}<button class="${state === 'open' ? 'miss' : state === 'mini' ? 'on mini' : 'on'}" tabindex="-1" aria-hidden="true"></button></div>`
      + `<p class="hint">${state === 'mini' ? 'Done the small way: the chain holds, no points.' : state === 'done' ? 'Done in full.' : 'Short on time? Tap 2 min. Or tick the box for the full run.'}</p>`
      + (fresh ? '<p class="dyd"><b>Fresh start</b><small>Yesterday’s miss is behind you. Today counts.</small></p>'
        : `<button class="dyd bad" data-fresh="1"><b>Yesterday: <span class="late">1 missed</span></b><small>Run · 2 of 3 done</small><small class="fresh">Tap to put it behind you</small></button>`);
  };
  el.onclick = e => { if (e.target.closest('[data-mini]')) state = 'mini'; else if (e.target.closest('[data-r]')) state = state === 'open' ? 'done' : 'open'; else if (e.target.closest('[data-fresh]')) fresh = true; else return; draw(); };
  draw();
}
function demoLaunch(el) {
  let tapped = '';
  const L = [['Music', '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', 'Evening music', 'Apple Music'],
    ['Audible', '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>', 'Listen to my book', 'Audible'],
    ['Run', '<path d="M13 3 5 13h6l-1 8 8-10h-6z"/>', 'Wind down', 'the Shortcut “Bedtime”']];
  const draw = () => {
    el.innerHTML = `<span class="cap">Try it</span><ul class="drows">${L.map((x, i) => row({ tm: 'by bed', n: x[2], sub: [`<button class="dlaunch" data-l="${i}"><svg viewBox="0 0 24 24" aria-hidden="true">${x[1]}</svg>${x[0]}</button>`] }, i)).join('')}</ul>`
      + `<p class="hint">${tapped ? `This would open ${tapped}. Come back and tick the box when you’re done.` : 'Tap a pill. (Pretend: nothing opens here.)'}</p>`;
  };
  el.onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; e.stopPropagation(); tapped = L[+b.dataset.l][3]; draw(); };
  draw();
}
function demoWeek(el) {
  let slip = 'ask', move = 'ask';
  const draw = () => {
    const parts = [slip === 'ask' ? `<div class="rvp"><p><b>Evening run</b> slipped most: missed 4 of 6 days. Make it easier, or put it down for now?</p><div class="rva"><button class="btn sm" data-w="change">Change it</button><button class="btn alt sm" data-w="pause">Pause it</button><button class="link" data-w="keep">Keep it</button></div></div>`
        : `<p class="hint">${{ change: 'Its edit page would open: try fewer days, a two-minute version or another time.', pause: 'Paused: off Today, waiting under Paused on its group’s page.', keep: 'Kept. Never miss twice.' }[slip]}</p>`,
      move === 'ask' ? `<div class="rvp"><p>You usually do <b>Stretch</b> around 07:50, outside its 06:30–07:30. Move it to when you actually do it?</p><div class="rva"><button class="btn sm" data-w="move">Move to 07:30–08:30</button><button class="link" data-w="no">Not now</button></div></div>`
        : `<p class="hint">${move === 'move' ? 'Moved: Stretch is now 07:30–08:30.' : 'Left as it is.'}</p>`];
    el.innerHTML = `<span class="cap">Try it</span><section class="dreview"><h4>Your week<small>Sunday review</small></h4>${parts.join('')}</section>`;
  };
  el.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const k = b.dataset.w;
    if (['change', 'pause', 'keep'].includes(k)) slip = k; else move = k; draw(); };
  draw();
}
function demoChain(el) {
  const K = Array.from({ length: 30 }, (_, i) => i === 29 ? 'now' : [3, 10, 17, 24].includes(i) ? 'off' : i < 6 || i === 14 ? 'miss' : 'on');
  const draw = () => {
    let run = 0; for (let i = 29; i >= 0; i--) { const k = K[i]; if (k === 'on' || k === 'mini') run++; else if (k === 'off' || k === 'now') continue; else break; }
    el.innerHTML = `<span class="cap">Try it</span><div class="dchain">${K.map((k, i) => `<button class="${k === 'mini' ? 'on mini' : k}" data-d="${i}" aria-label="Day ${i + 1}: ${k}"${k === 'off' ? ' disabled' : ''}></button>`).join('')}</div>`
      + `<p class="dstreak"><b>${run ? `${run} day${run > 1 ? 's' : ''} in a row` : 'Start a chain today'}</b></p><p class="hint">Tap a dot to change that day: done, the two-minute version, missed. Small dots aren't its days, so they don't break a run.</p>`;
  };
  const next = { on: 'mini', mini: 'miss', miss: 'on', now: 'on' };
  el.onclick = e => { const b = e.target.closest('[data-d]'); if (!b || b.disabled) return; const i = +b.dataset.d; K[i] = i === 29 && K[i] === 'miss' ? 'now' : next[K[i]]; draw(); };
  draw();
}
function demoTogether(el) {
  let mine = false, open = true, by = 'group';
  const draw = () => {
    const chores = [row({ tm: 'by bed', n: 'Bins out', sub: [mine ? '<span class="yours">yours</span>' : 'nobody’s said yet'], act: `<button class="act" data-take="1">${mine ? 'Let go' : 'I’ll do it'}</button>` }, 0),
      row({ tm: '19:00', n: 'Wash up', sub: ['Sam’s turn'] }, 1)];
    el.innerHTML = `<span class="cap">Try it</span><div class="dseg" role="group"><button data-by="time" aria-pressed="${by === 'time'}">By time</button><button data-by="group" aria-pressed="${by === 'group'}">By group</button></div>`
      + (by === 'group' ? `<button class="dfold" data-fold="1" aria-expanded="${open}">${CHEV}<span>Home</span>${open ? '' : '<small>2 left</small>'}</button>${open ? `<ul class="drows">${chores.join('')}</ul>` : ''}`
        : `<ul class="drows">${chores.join('')}</ul>`)
      + `<p class="hint">Claim Bins out with I’ll do it, fold the Home section, or switch to By time.</p>`;
  };
  el.onclick = e => { if (e.target.closest('[data-take]')) mine = !mine; else if (e.target.closest('[data-fold]')) open = !open; else if (e.target.closest('[data-by]')) by = e.target.closest('[data-by]').dataset.by; else return; draw(); };
  draw();
}
function demoCircles(el) {   // pretend people only
  let f = 'all', clap = false;
  const P = [['Quick Otter', '0:58', 1], ['Sunny Badger', '1:12', 0], ['Busy Heron', '1:40', 1]], av = n => n.split(' ').map(w => w[0]).join('');
  const draw = () => {
    const rows = P.filter(p => f === 'all' || p[2]);
    el.innerHTML = `<span class="cap">Try it</span><div class="dseg" role="group"><button data-f="all" aria-pressed="${f === 'all'}">Everyone</button><button data-f="fam" aria-pressed="${f === 'fam'}">The Pandas</button></div>
      <ul class="drows">${rows.map((p, i) => `<li class="drow"><span class="dav">${av(p[0])}</span><span class="dn"><b>${i + 1}. ${p[0]}</b></span>${p[2] ? `<button class="dclap${clap && p[0] === 'Quick Otter' ? ' on' : ''}" data-clap="${p[0]}" aria-label="Cheer ${p[0]}">👏</button>` : ''}<small class="dt">${p[1]}</small></li>`).join('')}</ul>
      <p class="hint">${clap ? 'Cheered: Quick Otter hears about it.' : 'Pick The Pandas to see just your circle, then cheer Quick Otter.'}</p>`;
  };
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.f) f = b.dataset.f; else if (b.dataset.clap === 'Quick Otter') clap = true; else return; draw(); };
  draw();
}
function demoFamily(el) {   // pretend answers only
  let said = false, pick = null;
  const draw = () => {
    el.innerHTML = `<span class="cap">Try it</span><p class="dfk">Question of the day</p><p class="dfq">What’s a small thing that makes your day better?</p>
      ${said ? `<ul class="drows"><li class="drow"><span class="dn"><b>You</b><small>A good cup of tea</small></span></li><li class="drow"><span class="dn"><b>Quick Otter</b><small>The dog being pleased to see me</small></span></li></ul>`
        : `<button class="act" data-say="1">Answer: “A good cup of tea”</button><p class="hint">Quick Otter has answered. Answer to see what they said.</p>`}
      <p class="dfk">Family quiz</p><p class="dfq2">Quick Otter was asked “What’s your favourite food?”</p>
      <div class="dfopts">${['Curry', 'Pizza', 'Roast'].map(o => `<button class="dfo${pick ? (o === 'Curry' ? ' ok' : o === pick ? ' no' : '') : ''}" data-pick="${o}"${pick ? ' disabled' : ''}>${o}</button>`).join('')}</div>
      <p class="hint">${pick ? (pick === 'Curry' ? 'Right! You know Quick Otter well.' : 'Not quite: it was Curry.') : 'Answer the question, then guess.'}</p>`;
  };
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.say) said = true; else if (b.dataset.pick && !pick) pick = b.dataset.pick; else return; draw(); };
  draw();
}
function demoRewards(el) {   // pretend points only
  let st = 'none', away = false;
  const draw = () => {
    const pts = st === 'none' || st === 'no' ? 26 : 6;
    el.innerHTML = `<span class="cap">Try it</span><p class="dbal">You have <b>${pts}</b> points to spend</p>
      <ul class="drows"><li class="drow"><span class="dn"><b>Choose Friday’s film</b><small>20 points</small></span>${st === 'none' ? '<button class="act" data-rw="claim">Claim</button>' : ''}</li></ul>
      ${st === 'wait' ? '<p class="dwait">Waiting for the organiser. <button class="act" data-rw="yes">Approve (as organiser)</button></p>' : st === 'yes' ? '<p class="dwait">Approved: enjoy the film!</p>' : ''}
      <div class="dtoggle"><span>Away this week</span><button class="dsw" role="switch" data-away="1" aria-checked="${away}" aria-label="Away"></button></div>
      <p class="hint">${away ? 'Your turn at the bins is open to anyone, and your streak is kept.' : 'Claim the film, approve it, then try Away.'}</p>`;
  };
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.rw === 'claim') st = 'wait'; else if (b.dataset.rw === 'yes') st = 'yes'; else if (b.dataset.away) away = !away; else return; draw(); };
  draw();
}
function demoEnd(el) {
  let off = false, done = false, sent = false;
  const draw = () => {
    el.innerHTML = `<span class="cap">Try it</span><div class="dtoggle"><span>No signal</span><button class="dsw" role="switch" data-off="1" aria-checked="${off}" aria-label="No signal"></button></div>`
      + (off ? '<div class="dbanner">No signal. Ticks are saved on this phone.</div>' : '')
      + `<ul class="drows">${row({ tm: 'by bed', n: 'Last one today', sub: done ? ['You', ...(sent ? [] : ['<span class="late">not sent yet</span>'])] : ['any time before midnight'], done }, 0)}</ul>`
      + (done ? `<div class="dwin"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg><span><b>All done for today</b><br><small>First tomorrow: Feed the cat at 08:00</small></span></div>` : '')
      + `<p class="hint">${done ? (sent ? 'Sent.' : 'Turn No signal off to send it.') : 'Turn on No signal, then tick it.'}</p>`;
  };
  el.onclick = e => {
    if (e.target.closest('[data-off]')) { off = !off; if (!off && done) sent = true; }
    else if (e.target.closest('[data-r]')) { done = !done; sent = done && !off; }
    else return; draw(); };
  draw();
}

// ---------- the stepper: one topic at a time, or the list of topics ----------
let at = -1;   // -1: the topic list
function draw() {
  const g = gst(), seen = g.seen || (g.seen = []);
  $('gdBar').innerHTML = CH.map((c, i) => `<i class="${i <= at ? 'on' : ''}"></i>`).join('');
  $('gdBar').hidden = at < 0;
  $('gdSub').textContent = at < 0 ? 'Get the most out of Elevenses' : `${at + 1} of ${CH.length}`;
  if (at < 0) {
    $('gdC').innerHTML = `<p class="lede">${seen.length ? `You've seen ${seen.length} of ${CH.length}. Pick up anywhere.` : `${CH.length} short topics, each with something to try. About five minutes.`}</p>`
      + `<ul class="gdtoc">${CH.map((c, i) => `<li><button data-go="${i}"><span class="n${seen.includes(c.id) ? ' seen' : ''}">${seen.includes(c.id) ? '✓' : i + 1}</span><span>${esc(c.t)}<small>${esc(c.s)}</small></span><span class="go" aria-hidden="true">›</span></button></li>`).join('')}</ul>`;
    $('gdPrev').hidden = true; $('gdAll').hidden = true; $('gdNext').textContent = seen.length && seen.length < CH.length ? 'Carry on' : 'Start';
  } else {
    const c = CH[at];
    if (!seen.includes(c.id)) { seen.push(c.id); C.save(); }
    $('gdC').innerHTML = `<h2>${esc(c.t)}</h2>${c.h}${c.demo ? '<div class="try" id="gdTry"></div>' : ''}`;
    if (c.demo) c.demo($('gdTry'));
    $('gdPrev').hidden = false; $('gdAll').hidden = false; $('gdNext').textContent = at === CH.length - 1 ? 'Done' : 'Next';
  }
  g.at = at; C.save();
  $('gdMain').scrollTop = 0;
}
const go = i => { at = Math.max(-1, Math.min(CH.length - 1, i)); history.replaceState(null, '', at < 0 ? location.pathname : '#' + CH[at].id); draw(); };
$('gdNext').onclick = () => {
  if (at === CH.length - 1) return go(-1);
  if (at < 0) { const seen = gst().seen || [], first = CH.findIndex(c => !seen.includes(c.id)); return go(first < 0 ? 0 : first); }
  go(at + 1);
};
$('gdPrev').onclick = () => go(at - 1);
$('gdAll').onclick = () => go(-1);
$('gdC').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
addEventListener('keydown', e => { if (e.target.closest('input,textarea') || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowRight') $('gdNext').click(); else if (e.key === 'ArrowLeft' && at >= 0) $('gdPrev').click(); });
$('gdMain').addEventListener('scroll', () => $('tbar').classList.toggle('scrolled', $('gdMain').scrollTop > 40));
addEventListener('hashchange', () => { const i = CH.findIndex(c => c.id === location.hash.slice(1)); if (i !== at) { at = i; draw(); } });
C.start({ boot() { const h = location.hash.slice(1), i = CH.findIndex(c => c.id === h); at = i; draw(); }, render: draw });
window.GUIDE = CH.map(c => c.id);   // for tests: the chapter ids, in order
}
