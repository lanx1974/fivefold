# Fivefold, and the Elevenses suite

A daily five-letter word puzzle that you can install on your phone as a web app (PWA), and the start of
**Elevenses**: a suite of daily games under one home-screen app, sharing one player name, one menu and one leaderboard.

## Put it on your phone
1. Host this folder on any HTTPS static host, for example GitHub Pages, Netlify Drop or Cloudflare Pages.
   The files you need are: index.html, the games/ folder, manifest.webmanifest, sw.js, fonts/ and the four PNG icons.
2. Open the URL on your phone.
   - iPhone (Safari): Share → Add to Home Screen
   - Android (Chrome): ⋮ menu → Install app (or use Settings → Install app inside the game)
3. It opens full screen with its own icon and works offline after the first visit.

## How it's built
Edit the files in `src/`, then run `node build.js`. It assembles each page as one self-contained HTML file:

| Source | Becomes | What it is |
|---|---|---|
| `src/shared/` | part of every page | styles, your player (name, picture, recovery words), sign-in, menu, settings, install help, leaderboard, admin |
| `src/shared/suite.js` | | the list of games, which are live, the brand name, whether the hub is on, and the version number |
| `src/hub/` | `index.html` | the Elevenses hub: one card per game |
| `src/fivefold/` | `games/fivefold/index.html` | Fivefold itself |
| `src/groups/` | `games/groups/index.html` | Four: sixteen words, four hidden groups of four, four mistakes allowed. It was called Groups until Version 36; its id, folder and saved scores are still `groups`, so nothing was lost in the rename. The daily puzzles are written by hand in `puzzles.js` (puzzle 1 is 18 December 2026); each group lists its decoys, the words from other groups that also fit it. Add new ones to the end of `RAW` and run `node tools/groups-check.js`, which proves every puzzle still has only one answer. After the last puzzle the list starts again from the top |
| `src/hub/hub.js` (`homeTip`), `src/shared/core.js` (`paintKeep`, `readKeep`, `restoreWith`) | home screen, install sheet, welcome screen | Home Screen hand-over (v103): in a phone's browser, from the second day, a **Make it an app** card (Not now = a week; stops after three). On iPhone the Home Screen app has its own storage, so **Show me** first shows your player name and five recovery words with **Copy my name and words** (or screenshot). A fresh Home Screen app's welcome screen leads with **Paste my words**, which reads the clipboard and restores the player; pasting the copied block into either restore box fills both. Android's installed app shares Chrome's storage, so it skips this. |
| `supabase.sql` (`nudge_due`), puzzle Settings | push | Daily puzzle nudge (v103): a switch in each puzzle's Settings. One notification a day to phones with it on, if the player hasn't finished any of today's puzzles: from 11am UK once someone has set the day's first score (it names them), or at 5pm if nobody has; nothing after 9pm. Shares the phone's push address with Groups' reminders (`push_subs.nudge`). |
| `src/shared/intro.js` | in Four, Search and Logic | Openings (v103): once a day, on the day's first open, each puzzle opens with a short animation made from its own game (Four: tiles shuffle and sort into coloured rows that spell FOUR; Search: a line traces SEARCH and the word gathers into a row; Logic: a grid solves itself into a pixel heart). A tap skips it; reduced motion shows the last frame. Each game's is in its `intro.html`; Fivefold has its departure board (`shared/splash.html`) and Path its 3, 2, 1 countdown. |
| `src/shared/core.js` (`finished`, `moment`, `cheer`) | each puzzle's finish and results | Finishing flourishes (v104): a win's confetti grows with how well it went (Fivefold by guesses, Four by mistakes, Search by hints, Logic and Path by time against your own best and average; a scrape gets none). Rare moments get a gold banner on the results: a streak milestone (7, 14, 30, 50, 100… days), a new personal best time, or first to finish today. The results' numbers count up the first time they show, and a short line reacts to how it went (the same line if you come back to it). Reduced motion: no confetti or counting. |
| `src/hub/hub.js` (`liveLine`, `drawSweep`, `drawRecap`), `core.js` (`dayTurned`) | puzzles page, results | v105: each puzzle card shows how many have played today, then your place once you have ("2nd of 3 today"). All five solved: a gold **Clean sweep** card (confetti the first time) with the sweep streak (`store.sweeps`). Sunday (this week so far) and Monday (last week): a **Your week** card from your server results: solved, days played, clean sweeps, weekly standings place, bests; numbers count up; Share my week; × hides it for that week. Midnight with results open: the countdown flips to "New puzzles are here · Play" instead of reloading. |
| `src/shared/core.js` (`sfx`, `prepCard`, `cardBlob`, `shareResult`), each game's `cardArt` and CSS | puzzles | v106: **Sounds** (off by default; a switch in a puzzle's Settings, `store.sound`): soft taps, right/wrong, a win chord and a brighter one for rare moments, made with Web Audio (no files). **Touch:** Four's tiles press down and lift with a spring when picked; Logic's squares pop in as you fill or cross them; Search's traced line glows and each new letter pops. **Share as a picture:** the results draw a 1080×1350 card (game, number, a picture of the result, the big result, any rare-moment badge) when they open, and Share sends it with the text where the phone can. The daily Logic picture and Path route are replaced by each game's mark so nobody is spoiled. |
| `src/search/` | `games/search/index.html` | Search: a themed word search. Hints are earned (v100): every real British word of 4+ letters that isn't a theme word fills a third of the Hint button; three fill it, a full bar doesn't bank a second, a hint rings a theme word and the next one (before it's found) numbers its letters. Each grid's other words are in `src/search/bonus.js`, written by `SCOWL=…/scowl-pre.txt node tools/search-bonus.js` (SCOWL size 50, less words marked offensive or vulgar and a blocklist): rerun it whenever `search-gen.js` changes the puzzles. Trace the theme's words through touching letters until all 48 are used; one word names the theme and runs edge to edge. Themes are written by hand in `tools/search-themes.js`; `node tools/search-gen.js` lays them out (a few minutes) and writes `src/search/puzzles.js`, keeping the grids of themes that have not changed, so add new themes to the end. Puzzle 1 is 18 December 2026 |
| `src/logic/` | `games/logic/index.html` | Logic: a picture puzzle from number clues. Pictures are drawn by hand in `puzzles.js`, 8 × 8 Monday to Thursday and 10 × 10 Friday to Sunday; `node tools/logic-check.js` confirms each can be solved from its clues alone, a line at a time. Puzzle 1 is 18 December 2026 |
| `src/path/` | `games/path/index.html` | Path: one line from 1 through every number, filling every square. A new puzzle opens with a 3, 2, 1 countdown on a split-flap tile over the grid; the clock starts as it lifts, not at the first move (v99), and it waits for an open dialog. `puzzle.js` makes each day's puzzle from the day number, so everyone gets the same one with exactly one answer: 5 × 5 to 7 × 7 through the week (`WEEK` sets size and how many numbers show) |

Each game is a folder in `src/` with `page.html`, `game.css` and `game.js`; `build.js` finds it automatically.
A game hands the shared code an object (`Core.start({...})`) describing its menu rows, settings, results and
leaderboard. Fivefold's `src/fivefold/game.js` is the model for new games.

Bump `version` in `src/shared/suite.js` whenever you change anything: the build writes it into the
settings screen and into `sw.js`, so installed copies update.

**The hub is live** (`hubLive: true`, brand Elevenses): the suite's address opens the hub, and each game
shows a back arrow to it. To launch another game, set its `live: true`. Setting `hubLive: false` would send
the suite's address straight to Fivefold again (add `?hub` to preview the hub).

Tests: `tests/run.sh` runs every browser test against the built site and a mock of the database (see `tests/README.md`). Run it before every push.

The home-screen icon (`icon-*.png`, `apple-touch-icon.png`) is the Elevenses mark: five tiles, one per game.

Word lists come from SCOWL; see WORDLIST-LICENSE.txt. Fivefold uses British spelling: answers and accepted guesses follow British English (SCOWL en-GB up to size 70, the "large" list, less slurs and American-only spellings), so MOULD, ODOUR and FIBRE are words and COLOR, ODORS and FIBER are not. Definitions and example sentences use British spelling too.

## Shared leaderboard (Supabase, free)
1. Create a free project at supabase.com.
2. Authentication → Sign In / Providers → turn on **Allow anonymous sign-ins**.
3. SQL Editor → New query → paste `supabase.sql` → Run.
4. Project Settings → API: copy the Project URL and the publishable key into `CLOUD` in
   `src/shared/core.js`, bump `version` in `src/shared/suite.js`, run `node build.js`, and push.

5. Make yourself admin: pick your player name in the app, then run the last line of `supabase.sql`
   (the `insert into public.admins …` line) with your player name. Settings then shows **Admin**.

Real names and referrals live in `private_profiles`, which only admins can read. As project owner you
can also see and edit every table in the Supabase dashboard (Table Editor).

Results are kept per game (`results.game`). A new game's id must be added to the `results_game_check`
line in `supabase.sql`, and run again, before its results can be saved.

Without these, the leaderboard shows this device only. Scores are reported by each phone, so it's
meant for friends rather than competitions. Free Supabase projects pause after a week without use.

### Overall standings (v78)

On the Puzzles page, under the list and below "New puzzles in…", a rounded **🏆 Leaderboard** button (v80) opens the overall **Leaderboard**, with three tabs: **Today**, **Week** (Monday to today) and **Trending** (the last 7 days, each player marked ▲/▼ by how many places they moved against the 7 days before, or "new"). Every live puzzle counts the same. Each puzzle on each day is ranked with that puzzle's own leaderboard order (ties share a place). Everyone who finished at least one puzzle in the period is in the table; a puzzle-day someone skipped counts as last place (the number of players in the table), the same for every puzzle. A player's score is the average place over every puzzle-day in the period, lowest first; ties go to more puzzles played, then the best single place, and still-equal players share a rank. Today shows a chip per puzzle in its colour (a dash for a skip); Week and Trending show how many puzzles were played. It reads 14 days of results in pages of 1000 and needs a connection (`src/hub/hub.js`, `standings()`).

### Habits that stick (v82)

From the principles in `CLAUDE.md` (Atomic Habits, Thinking, Fast and Slow):
- **After… cues.** A habit can hang off something you already do: "After (optional)" in the Add sheet and in Edit (`tasks.cue`, 1–60 characters, stored without the word "after"). With no clock time the row's left column says **after** and the cue sits under the name; with a time it adds "after …". The habit page's schedule line says it too.
- **Missed yesterday · today counts.** A daily habit that was on yesterday, existed then and wasn't done gets a quiet grey line on today's row, never red. Tapping yesterday's line (a fresh start) hides it.
- **The chain.** The habit page shows the last 30 days as dots: done, missed (an outline), not on that day (small), today still open (a blue outline), plus "N days in a row" and "x of y in the last 30 days". Days it isn't on don't break a run, today counts as soon as it's ticked, and the day it was made can't be missed. In a shared group it's the group's chain.
- **All done for today.** The moment your own tick clears the last thing on Today, a sheet: a tick, "All done for today", how many, and what's first tomorrow (its time or cue). Once a day (`allDone` on the phone).

### The two-minute version (v84)

From Atomic Habits' two-minute rule: a habit can have a scaled-down version for bad days ("Put on running shoes" for Run, "One page" for Read), set in the Add sheet or in Edit (`tasks.mini`, 1–60 characters). Doing it counts as done for the day and keeps the chain, marked as the small version, and scores no points (the database sets this, `task_done.mini`; a task with no two-minute version can't be ticked as one).
- On Today a small **2 min** button sits on the row while the habit is open; the full tick still works as before.
- On the habit page, under Done: "Short on time? Just the two-minute version: …".
- Once done: an outlined tick and "two-minute version" on the row, the same on the habit page's card and in Recently, and a lighter dot in the chain.
- With no signal it's saved on the phone like any tick and sent as the two-minute version (`log_done` takes `p_mini`; the older two-argument call still works).

### Press and hold to move (v85)

Nothing shows a drag grip. Anything that can be reordered (a group's untimed habits on its own page, for whoever runs it; steps on the habit page, likewise; and your own order of the sections in By group) is moved by pressing and holding it for a moment (about 0.4 s, `LD.HOLD` in `src/tasks/game.js`). It settles slightly while held, then lifts with a shadow and a short buzz; drag it and let go. Moving the finger more than a few pixels before then is a scroll, a quick tap keeps its usual job, and the click that follows letting go is swallowed. Only the tile's body takes the hold, never its tick box, its buttons (2 min, steps, Undo), the › link or a step's tick square, so ticking and opening never clash with moving. One engine, `holdToMove(root, {pick, start, drop})`, drives all three; draggable items carry `data-drag` (`t` tile, `s` step, `g` group section).

### A phone on its side (v95)

iPhone ignores the manifest's `"orientation": "portrait"` for Home Screen web apps, and a web page can't lock rotation, so the app has to look right sideways. Full pages turn into centred cards only on screens that are wide **and** tall (`@media (min-width:600px) and (min-height:600px)`, tablets and computers); a sideways phone (about 844 × 390) keeps full-screen pages, with side padding clear of the camera (`env(safe-area-inset-left/right)`). Before, the width alone switched it, so a sideways phone showed the Leaderboard as a small card over the page.

### Sharing results and leaderboards (v94)

- **A puzzle's result** shares as plain text with no link and no blank line ("Fivefold #356 4/6", then the grid). In a group chat, iOS 26's Messages share sheet shows the conversation, and a link's preview card loading in a tall message could push the text box out of sight behind the keyboard (seen on device). Inviting with a link is Share the app in the menu.
- **Leaderboards share with the link.** Each puzzle's leaderboard (`#lbShare`) and the overall Leaderboard (`#stShare`) have a Share button top right, mirroring Back, shown once there are rows. They share the tab on screen: a heading ("Fivefold leaderboard · today", "Elevenses leaderboard · this week (average place)"), the top five with 🥇🥈🥉 then "4." and "5.", your own line marked "(me)" if you're further down, then "N playing · " and the page's link with your invite (`ref`). `boardText` and `shareOut` in `src/shared/core.js`; `appLink()` is the same link Share the app uses. Only nicknames are shared, as on the board.

### Your week (v86)

On Sunday, and on Monday for anyone who missed it, Today can open with a **Your week** card for the groups you run (your own, or the shared ones if you're the admin). It looks at the last 14 days of ticks (`reviewHTML`, `revFind` in `src/tasks/game.js`) and shows up to two things, only when there's something worth saying:
- **Slipped most**: the habit missed on the largest share of its days in the last 7 (at least 2 misses out of at least 3 days, made before those days). **Change it** opens its editor, **Pause it** switches it off, **Keep it** puts the question away.
- **When you actually do it**: a timed habit (not overnight) ticked at least 4 times in 14 days, mostly outside its window, gets an offer to move the window, same length, centred on the middle tick time and rounded to 15 minutes. **Move to 07:30–08:30** saves it; **Not now** puts it away.
Each part, once answered, stays away until next Sunday (`gstate.rev`, on this phone). The card fetches the ticks once a review day; nothing is computed on the server.

### Pause (v86)

A habit's ••• menu (for whoever runs the group) has **Pause** (switch it off: it leaves Today and the reminders) and, on a paused one, **Switch back on**. Paused habits wait under **Paused**, faded, at the foot of their group's page for whoever runs it, so a group of one's owner can always get them back. (Admins can still switch them in Manage too.) Since v91 a swipe left on the tile does the same, with Undo, and Today links to the Paused list (below).

### Swipe left: Edit, Pause, Remove (v91)

Whoever runs a group can swipe a habit's tile left (on Today or the group's page, Paused list included) for **Edit**, **Pause** (or **Switch on**) and **Remove**, and swipe a step left (on Today's checklist, the habit's page, or the steps list in Edit and the + sheet) for **Edit** and **Remove**. `swipeRows(root, {pick, acts, act})` in `src/tasks/game.js`.
- Left only, and only once the finger is clearly moving sideways (14px, mostly horizontal), so scrolling, ticking, the Opens pill and press and hold keep working. Rows have `touch-action: pan-y`. The actions are a `.swa` box just past the row's right edge; the row slides by its width, and its list clips sideways (`.swc`) while it's open.
- A tap on the open row or anywhere else puts it back and does nothing else; a redraw closes it. One open at a time.
- **Remove** (v94: no Confirm; Undo instead, see Motion and feel). A habit's removal is the same as Remove in Edit (`removed_at`): off every list, history and points kept. A step's removal and edits save at once.
- **Pause** shows "Paused …" with **Undo** (`C.toast(msg, ms, {label, fn})`, a button in the message).
- Today shows a quiet **"2 paused"** line (per group when you're in several) for the groups you run; it opens the group's page at its Paused list.
- No archive state beyond Pause: Pause is the archive (kept, can come back), Remove is delete (history kept).
- **The feel (v92, after Spark's mail swipe):** the row is a solid strip (the page's colour, a line above and below) that runs to the screen's left edge and slides as one piece; the actions are joined to its right side (square on the left, rounded on the right, no gap), slide in from the screen edge, and come to rest in line with the page's right edge (the ••• button and the cards). The row follows the finger at 0.8 of its movement, then drags heavily once its actions are all showing (they stretch to fill). Past halfway there's a haptic tick; letting go there, or a quick flick either way, decides open or shut, and it settles with a soft spring (`swPos`, `SWK` in `src/tasks/game.js`).
- **Haptics (v92, v93):** iOS 26.5 closed the old trick (a switch flipped by script); now only a real finger tap on a switch, or its label, ticks. So the buttons that should tick carry `C.HAP` (`src/shared/core.js`): an invisible label over the button with a switch inside. The tap lands on the label, flips the switch (the tick) and reaches the button as its own click; the switch's forwarded click and change stop at the switch, so the button acts once. On: the tick box, a step, 2 min, Done and the short-on-time button on the habit's page, and the swipe buttons (Edit, Pause, Remove, Confirm). `C.buzz(ms)` covers Android (vibration API) and iOS 18 to 26.4 (the old trick), and stays quiet right after a HAP tap so nothing ticks twice. Drags and holds can't tick on iOS 26.5+ (no tap): the swipe's halfway detent and a tile lifting are felt on Android only.

### Motion and feel (v94)

One motion system for the whole suite: three springs in `base.css` (`--spr-snappy`/`--dur-snappy` for swipes, toggles and small controls; `--spr-smooth` for sheets, pages and rows reflowing; `--spr-play` only for rewards), made as CSS `linear()` easings from real spring maths. Script uses the same ones (`SPR(k)`, `DUR(k)` in `src/tasks/game.js`). Reduced motion turns them to an instant.
- **Swipe (reworked):** the actions are icons, 54 px each, and when open the last one ends flush with the screen's right edge: the row moves only as far as that needs (`A − gap`), so its tick box and most of its words stay in view. The row is clipped at its own left edge (`clip-path`), so it never slides into the page's margin. The actions share whatever's uncovered and each icon grows in (`--swf`); the row's own pills fade away. A long swipe past about half the row stretches Remove across it (a tick) and removes on release. **Remove no longer asks twice:** the row folds away (`swGone`) and the message offers **Undo** (habits: `removed_at` cleared; steps: the old list put back).
- **Saving as you change:** a habit's Edit is a mode of its own page (`editMode`): the fields come in, the Today card, notes and history step aside, and ••• becomes **Done**. Each field saves half a second after typing stops (days at once) with a small tick by its label (`savedTick`); a field that isn't right says why underneath (`.ferr`) and waits. Done, Back and closing the page save anything still waiting (`flushEdits`). There's no Save or Cancel. The step page is now a sheet (`dStep.stsheet`) that grows out of the tapped row and shrinks back into it; an existing step saves as it's typed, a new one is added when the sheet closes with words in it. Name fields avoid iOS's contact AutoFill (no "name" in their ids, `name="hz-…"`).
- **Messages** sit at the foot of the screen, above the + button, and rise and sink on the smooth spring. They're kept for Undo and errors; quiet saves show in the field instead.
- **Press and hold:** the lifted row is an opaque card at 1.03×; the others slide apart on the snappy spring (FLIP) with a tick per place on Android; a faint slot (`.dph`) shows where it will land; on release it settles on the playful spring, and in the editor the step numbers count over.
- **Today:** paints at once from the copy on this phone (`ff.groups.copy.<player>`, today's only), then freshens; a breathing skeleton shows only on a phone's very first visit. In By group the now line's time shows once, on the first open section. Yesterday's line has no day name; the Fresh start is a small card put away with ×. Your own done rows say Done. No extra room at the foot: the list fades out under the + button (a mask), and the + tucks smaller while scrolling down.
- **Habit page:** the chain reads "Done 2 of the last 3 days"; missed days and days before it began are easier to see; today's square glows until done. Tapping Done runs a ripple along the chain into today.
- **Hub:** the front page's second tile is called **Today**, matching the page it opens (the ••• menu still says Groups). Cards sit under the date rather than mid-screen. Pages move with view transitions where the browser has them: Puzzles' tile title and dots become the Puzzles title and progress strip; the Today tile grows into Today, its title travelling (`@view-transition`, `view-transition-name`).

- **Transitions (v97):** the old screen fades out before the new one fades in, so no frame shows both; travelling titles keep their shape (one copy, no doubled text); a part that's only on one screen fades instead of popping. The Puzzles progress strip no longer stays on the front page after Back.

### Open an app or page from a tile (v86)

A habit can carry one thing to open (`tasks.launch`), set in **Opens** when adding or editing it: an `https://` link (an Audible book, an Apple Music or Spotify playlist, a YouTube video, any page; iOS opens the app itself through its universal link when it's installed) or the name of a Siri Shortcut, saved as `shortcuts://run-shortcut?name=…`. Since v90 it can also be an app link (`audible://`, `spotify:…` style `scheme://…`, including x-callback-url links such as `drafts://x-callback-url/create?…` or `things:///add?…`) or a full Shortcuts link (`shortcuts://[x-callback-url/]run-shortcut|open-shortcut?name=…`). The app (`readLaunch`) and the database (`private.launch_ok`, `tasks_launch`, `tasks_step_links`) both refuse `http:`, any scheme that can run code or reach files (`javascript`, `vbscript`, `data`, `file`, `blob`, `about`, `intent`, `filesystem`, `view-source`, `chrome`, `ftp`, `ws`), and Shortcuts import or gallery links. There's no "c-url" standard; x-callback-url is the convention. Its `x-success` can't return to a Home Screen web app, so we don't add one: people switch back themselves. App links open without a new tab and are labelled by app (Audible, Spotify, Music, Overcast…, otherwise the scheme's name).
- On Today it's a small pill in the row's meta line, beside **2 min** (`.launchb`), shown while the habit is on today and not done. It's a link with its own tap: it never opens the habit page, ticks it or starts a press-and-hold. On the habit page it's a button under the schedule ("Open Audible", "Run "Play audiobook"").
- Icons are our own generic ones picked by the link's site (music for Apple Music and Spotify, headphones for Audible and Podcasts, play for YouTube and the BBC, a bolt for a Shortcut, an arrow for anything else). Nothing is fetched to draw them, so no outside service learns which sites people use. No brand logos.
- Opening it doesn't tick the habit, and doesn't ask to afterwards: the tick box is right there.
- Not done (on purpose, for now): fetched favicons.
- Messages (toasts) show over open sheets (v90): `#toasts` moves into the topmost open `<dialog>`, since a modal dialog hides everything outside it, and back when it closes.

### The guide (v85)

`games/guide/` (source `src/guide/`) is a step-by-step tutorial with a small, working, pretend-data demo in each topic: try a tick, fold a group, see a chain. It opens from **Guide** in every page's ••• menu, remembers which topics you've seen (`gstate('guide').seen`), and takes deep links such as `games/guide/#steps`. Topics, in order (`CH` in `src/guide/game.js`): `start`, `puzzles`, `board`, `circles`, `family`, `today`, `make`, `launch`, `steps`, `bad`, `chain`, `week`, `together`, `rewards`, `end`, `menu`, `why`. **Keep it current:** when a feature is added, changed or removed, change its topic in the same commit (see "The guide" in `CLAUDE.md`), and its test in `t88`.

### Family features (v108)

- **Circles** (`src/shared/circles.js`, loaded before `core.js` on every page; `window.Circles`): named groups of people
  for the puzzles. Anyone makes one (••• › Circles on the home and Groups screens; up to 10 run, 20 joined); the maker is
  its only organiser (rename, remove people, new code, delete). Invite: a 6-letter code valid 30 days, shared as
  `ROOT#circle=CODE`; `join_group` takes circle codes too, so Groups' Join a group works for them. The code column isn't
  readable through the API; only `circle_code()` (organiser) gives it out.
- **Circle leaderboards:** every leaderboard and the overall Leaderboard get Everyone plus a button per circle
  (`store.lbCirc`).
- **Cheers:** 👏 on a circle-mate's leaderboard row (result) or on a chore someone else did (done). `rpc/cheer` checks the
  result or tick exists. Delivered by push (`private.cheer_due()`, tags `cheer-p-…` open the puzzles, `cheer-d-…` open
  Groups) and as a message next open (`Circles.inbox`, then `cheers_seen`).
- **Sunday recap per circle** (`pullCRecap` in `src/hub/hub.js`): Sunday and Monday, for circles of two or more: top of the
  week, most solved, longest streak, fastest Logic and Path, most jobs done, most cheered; Share and × (per week).
- **Rewards** (Groups, shared groups with points): the admin adds rewards with a price; members claim (`claim_reward`, up
  to 3 waiting, points held), the admin approves or declines (`decide_claim`); declined points come back. Balance =
  points earned in the group minus claims not declined (`private.balance`). Push to admins on a claim and to the member
  on the answer (`private.claim_due()`).
- **Away** (`public.away`, one range per player, up to 92 days): set in Settings in Groups. Turns that would be theirs are
  anyone's (`task_owner`), no reminders or puzzle nudge, and their own chains and streaks skip those days. I'm back
  shortens it to yesterday (or removes it if it started today).
- Tests: t109 (circles, filter, cheers, recap, invite link) and t110 (rewards, away, chore cheers).

### Choose your own name; the admin renames (v113)
- The name screen (first visit and Profile) has **Make your own** beside Shuffle: two boxes, filled with the current
  name, tidied as you type (letters only, capitalised, 12 at most). `nameProblem()` in `core.js` refuses: anything
  but two words of 3 to 12 letters, rude words (`NOPE` whole words, `NOPE_IN` inside), and any word of the real
  name typed below (nicknames stay nicknames). It says live whether the name is free.
- The admin's Players list has **Rename** per player: same checks against that player's real name, saved by
  `public.admin_rename(p, p_name)` (site admin only; refuses the wrong shape or a taken name). The name changes
  everywhere at once; scores and streaks follow the player, not the name.
- Test: t114.

### Shared links and fair play in a browser (v112)
iPhone can't open a Home Screen web app from a link, and Safari starts as a new player with its own storage, so a
shared link could be used to pre-solve today's puzzle in Safari and then solve it "first time" in the app.
- **Landing page** `games/share/` (`src/share/`, no core, no puzzle): every link we share (`appLink()`: leaderboards,
  invites) points there, with `?g=<game>` and the inviter's `ref`. In a browser: "Already play? Open Elevenses from
  your Home Screen" and, for new people, Start playing (the home screen, keeping `ref`). Opened inside the installed
  app (Android can capture links): straight on to the puzzle. Results themselves carry no link (v94).
- **Lock** (`gate()` in `core.js`, dialog `#dGate`): in a browser only, never in the installed app, on a puzzle
  showing today's puzzle. Moved to the app (`store.keptAt` from copying the hand-over words, or `movedToApp` from
  `appinstalled`): Practice only, with "I don't use the Home Screen app any more" (`store.notApp`). No saved player
  name (`!profileSynced`): Pick a name, or Practice. Every puzzle already ignores input while a dialog is open, and
  Path's timer waits. Re-checked after the mode changes and after the name screen closes.
- Limits: a stranger can still make a new browser player and name it. Fully stopping that needs sign-in to play.
- Test: t113.

### Circles run their own chores (v111)
Groups and circles were two lists of the same people, so circles became the only shared thing.
- A circle's **chore lists** are `groups` rows with `circle_id`. Their members are always the circle's members: triggers
  (`private.circle_sync`) add you to its lists when you join and take you off when you leave or are removed. The chore
  rules (turns, ticks, claims, notes, rewards) are unchanged. Your own habit lists stay personal (`owner` set).
- **Roles.** The circle's maker (`circles.owner`) is the **lead** admin. The lead or any admin makes others admins
  (`circle_members.admin`, `circle_role`); nobody can demote the lead. Only the lead hands the lead to another member
  (`circle_lead`), staying an admin. The lead can't leave (hand it on first) and is the only one who deletes the circle;
  deleting it keeps its lists (circle_id cleared) for the site admin.
- **Admins** (`private.circle_admin`, and `private.boss(list)` = site admin or the list's circle admin) make lists
  (`make_list`, up to 10), rename and delete them, set points and turns, approve suggestions and reward claims, invite
  and remove people. They choose who may **add chores** directly (`circle_members.can_add`, `private.can_add`); everyone
  else suggests with +. Points are the admins' only: `private.points_lock` gives anyone else's new chore 10 points and
  ignores their point changes; `private.assign_lock` does the same for turns. A personal list can't be moved into a
  circle (`private.list_ok`).
- **People.** Admins add someone by exact player name (`circle_add`; nobody browses the player list), remove members,
  and can switch on approval (`circles.approve`, `circle_set`): a code then makes a `circle_requests` row (seen by the
  asker and the circle's admins) that an admin lets in or declines (`circle_decide`). `join_group` returns `pending`.
- **The site admin keeps oversight** of every shared list (owner null), in or out of a circle, as before. Circle admins
  never get the full player list or real names: their Manage chores shows only their circles' lists, and people are
  managed on the circle's page.
- App: the circle's page (`circles.js`) has Chores (its lists, + a new one for admins) and People (tap someone: Admin,
  Can add chores, Make lead, Remove). Groups (`src/tasks/game.js`): `boss(g)`, `runs(g)` (own, boss, or allowed to add),
  `anyBoss()`; ••• › **Manage chores** for site and circle admins; Join a group became Join a circle (one code box).
- Production move (v111): the family's Dog care and Kitchen care became Family Circle's lists (its two other members
  joined the circle); Personal Fulfilment and Daily Routine (one person) became that person's own lists.
- Tests: t112 (browser), plus database rule checks kept out of the repo.

### Question of the day, quiz and polls (v109)

`games/family/` (source `src/family/`), one page per circle (`#c=<circle id>`), linked from each circle's page and from
the **Circles** section of the home screen (v110: the front page has three sections, Puzzles, Today and Circles,
for everyone, in a group or not; circle content stays off the puzzles page, apart from the Sunday circle recap of puzzle results).
- **Question of the day:** `src/family/qotd.js` holds 1,025 questions (light, deep, moral, would you rather, what if,
  memories). Each circle walks them in its own order (`qotdIndex`: a start from the circle's id, then a step of 389, which
  visits every question once), so a question returns only after 1,025 days. Keep the bank's length; replace lines in
  place to refresh. Answers (`qotd_answers`) are readable by others in the circle only once you've answered that day's.
- **Getting to know you:** `src/family/quiz.js` holds 764 short questions about yourself. Everyone answers them in order:
  20 to start, then 2 a day from the next day (`quiz_facts`, readable only by you; an empty answer is a skip). Add new
  questions at the end only (answers are stored by position).
- **Family quiz:** `quiz_today(c)` picks up to 3 a day per circle, the same for everyone, from questions everyone now in
  the circle has answered: multiple choice (their answer plus up to 3 different answers from the others) or, with 3 or
  more people, guess who said it. The same question about the same person waits 364 days. `quiz_guess` marks a guess;
  you can't guess about yourself. The answers stay in `circle_quiz`, which isn't readable directly.
- **Polls:** anyone in the circle; 2 to 4 answers, optionally the voter's own; open 1 hour to 1 week, closes early when
  everyone has voted; results show once you've voted. Up to 10 polls a day each. The asker or the organiser removes one.
- **Most engaged:** `circle_engagement(c)`: today's question 3, a poll 2, a vote 1, a quiz guess 1 (3 if right), a question
  about yourself 1, a cheer between circle-mates 1; this week and the last 365 days. 🏅 for the top, and a line in the
  Sunday circle recap.
- v110: Back while answering the questions about yourself, and **Your answers** (in the quiz card) to change any answer
  or fill in a skipped one. From question 21 each day's pair is one deeper question (195 written for v110) and one lighter
  one.
- Test: t111.

### Page bars inside full pages (v81)

The habit page and each puzzle's solved/results page open with the same bar as the pages behind them: a round **back** button top left (it closes the page, in the same place as the page's own back) instead of a ✕. The habit page puts its title below the bar as a big title, with its schedule under it, and a round **•••** top right (for whoever runs the group) whose menu holds **Edit habit** (or the group's own word); the Edit link beside the schedule is gone. The results page puts its caption (e.g. "Solved · Sunday 20 December") in the middle of the bar. These back buttons show no focus ring when the page opens (v82), so they look exactly like the page's own. From v83 every full-screen page does the same (Leaderboard, the puzzle leaderboards, Settings, How to play, Players, Add, Manage groups, your own group's settings, the name and restore pages): round back top left, the title below it as a big title, any line about it under that (the overall Leaderboard's "Today · 5 puzzles…"), then tabs. No ✕ is left on a full page. Shared styles: `.dbar`, `.dbcap`, `.rbsp` in `base.css`.

Spacing (v88): every big title sits 20 points further below the round back button than before (`.ttl`, `.dttl`, `.hubttl`, `.gdttl`), and the Groups bar's small title appears 20 points later in the scroll to match.

### Colours (v78)

Dark mode is a blue-black (background `#171a21`, cards `#20242c`) rather than near-black, and its text is a soft grey (`#d8dbe1`, white text on coloured buttons `#e6e8ec`) rather than pure white, to take the contrast down. Light mode does the same the other way: its text is `#272a30`, about as far from black as the dark text is from white (v79). Groups is a mid blue (`--a-tasks`), not pink.

## Getting a player back after the app is deleted

Every player gets five **recovery words** (Menu → Recovery words; also shown once after their first game).
On a fresh install, *Played before? Restore your name* on the name screen takes the player name and those
words and brings back the name, picture, results, streak and admin rights. Words are stored only as a
bcrypt hash; five wrong tries lock that name for 15 minutes.

Someone who never saved their words: ask them to open Fivefold, pick any name, and tell you it. Then in
Supabase → SQL Editor run `select public.move_player('Their Old Name', 'The New Name');` and ask them to
close and reopen the app.

## Groups: chores and points

The app opens on a front page with three tiles, for everyone (v110): **Puzzles** (the games hub, at `#puzzles`, with a back arrow), **Today** (Groups) and **Circles**. `games/tasks/` is the Groups homepage, a list of your groups; each opens its chores (`#g=<id>`). It is for members of a group only. Members can also open it from **Groups** in the menu (behind their picture), which appears only for people in a group; there is never a card on the games hub. The admin also opens it from Settings → Groups (shown only to admins), then **Manage groups and chores**: make a group (any name: Family, Flatmates, Team…), switch on who is in it, and add chores with points and the days they're on. Chores are listed in sections: **Missed for today** (its window has closed), **Active** (points now: no time window, or inside it), **Up next** (its window opens later), joined by a timeline line down the left, then **Done**; the list moves chores between sections as windows open and close. A group opens on **Mine**: the chores that are yours or anyone's, and what you did; **Everyone** shows the whole group (the choice is remembered). A chore with no instructions or links, inside its window, has an empty ring on the list: one tap marks it done. Any other chore has an open button that opens its page, with **Done** only there, so the instructions are seen first; the first to do a chore that day (or week, from Monday, UK time) gets its points, and can undo it until the day or week ends. Scores show this week and all time. Switching a chore off hides it until you switch it back on; removing it takes it off the list for good. Either way the points already earned stay in the scores: chores are never deleted, only hidden (`removed_at`), and the database refuses to delete one. The admin presses and holds a tile to move chores into order (v85); everyone sees that order. Tap a chore for its own page: who did it and exactly when, notes from the group (any member can add one once it's done; a small notepad on the tile shows there are notes), and the last two weeks. The admin edits a chore from its page (**Edit chore**: name, points, daily or weekly, instructions) and renames a group in Manage. Each chore can have **instructions** (steps or tips, like "1 scoop with warm water"), added with the chore or edited on its page by the admin; everyone sees them on the chore's page every day, unlike notes, which belong to one day. A chore can belong to one person every day (the admin sets this on its page), or anyone can tap **I'll do it** to claim today's (or this week's) chore in advance; the admin can also hand today's turn to someone. While a chore is someone's, only they can log it, and the database enforces that. A claim lasts for the day (or week); hand it back to open it up again. A chore can also have a **time window** (UK time, for example 07:00 to 09:00; one that ends before it starts runs past midnight): outside it, the chore can still be marked done, so the group knows, but it scores 0 points, and the database decides that, not the app. And it can have up to 5 **links** (a label and a web address each), shown on its page and opened in the browser. Both are set when adding a chore or with Edit chore. Undo takes two presses: the first says what will come off, the second does it. Undoing a chore removes its notes too.

**Today: the timeline.** The Groups homepage opens on **Today**, and each group's page shows the same thing for that group: one line down the day. At the top, **yesterday**, closed: a red ✕ with how many were missed and which, and how many of how many were done (or a tick if nothing was missed). Above the red **now** line is the day so far: what's done, at the time it was done (a blue box if you did it, grey if someone else did), and what was missed (a red ✕, at its opening time, with when it closed). Below the line is what's left, in **opening order**: the left column is when each opens, and under its name it says when it closes; in its last hour that turns red, "closes in 40 min". Ones not open yet are faded with a dashed box. Tasks with no set time are **due by bed**: they come last, with "any time before midnight", and count down in red in the last hour. A blue-edged box is one tap to done; a grey box opens the task's page (it has instructions or links). Rows say their group on the homepage when you're in more than one; **By time** or **By group** (a line for each group) is remembered. The admin can press and hold the untimed ones to move them into an order; everything else goes by the clock. Days a task isn't on are under **Not today**. Colour follows 60/30/10: background, ink and greys, and the Groups blue for done, yours and group names; red only means something (now, the last hour, missed). Dark mode follows the phone.

**The top bar (v77, every page).** Every page has a round back button on the left and one round **•••** button on the right. A puzzle's back goes to the puzzles page; the puzzles page has its own back to the front page above it (v110: for everyone). A puzzle shows its name in the middle of the bar; the puzzles page, the front page and Groups show a big title under it (on Groups it scrolls with the page, and the bar then shows it small). **•••** (`drawMore` in `core.js`) opens the same short menu everywhere: your picture and name (**Profile**: the sheet with the leaderboard, how to play, sharing and recovery words), **Settings**, **Manage groups** (the admin only; on Groups it opens Manage there, elsewhere `games/tasks/#manage`) and **Join a group**. Reminders are in Settings when it's opened from Groups (the page adds its row through `settingsOpen`). On Groups, **By time** or **By group** stays on Today and **Mine** or **Everyone** on a group's page; your name in a group and your own group's settings are at the foot of its page.

**v64: Today is the app.** The Groups homepage is called **Today**, with one count under it ("3 to do"). Manage is in the **•••** menu (only the admin has it; it says how many suggestions are waiting), not a bar under your thumb. Tasks already open say **open** in the time column and when they close under the name; ones still to come show when they open.

**+ for everyone.** The blue **+** adds a task. Your first one starts **a group of your own** (`start_own`, up to 5 each): only you are in it and only you see it, not even the admin; it starts as Habits with no points. You run it yourself: **settings** (rename, what it calls them, delete) at the end of its page, and Edit and Remove on each task's page. In a shared group, + **suggests**: it's saved switched off as yours (`suggested_by`, at most 5 waiting each), you see it "waiting for the organiser", and the admin approves (**Add it**) or declines it in Manage.

**Running late.** On the now line, **Running late?** moves your own timed tasks later (+30 min, +1 hour or +2 hours) for today only, with a preview first. Yours means in your own group, or claimed by or assigned to you. Only ones not done and not yet closed move, so a miss stays a miss; a window never runs past midnight and overnight ones don't move. **Put today's times back** undoes it. The database does the moving (`run_late`, `task_shift`), scores by the moved window, and reminds at the moved time. Moved rows say "moved 1 h later".

**Fresh start.** Tap yesterday's line ("Yesterday: 2 missed … Tap to put them behind you") and the misses are behind you for the rest of today ("Fresh start … Today counts"), on this phone. Nothing is deleted. Until v86 this was a separate Fresh start button under the line; the line itself is the button now.

**Points on or off.** In Manage, **Keep score** or **No points** per shared group. With no points, rows, the task page, toasts, the scoreboard and reminders don't mention them. Groups of one never show points. Reminders only show once you have a timed task.

**Steps (habit stacking).** A task can have up to 12 steps, in order ("Morning routine": Steroids, Food, Walk), added one at a time (v89): in the + sheet and in Edit, steps are a list with **+ Add a step**; tapping a step opens its own small page (its words, what it **opens**, Remove step; its button says **Add step** or **Save**, and problems show on the page itself). In Edit for a habit that already exists, each step change and each move is saved at once ("Step saved", "Order saved"); in the + sheet they wait for the habit to be added, and press and hold moves one. Whoever runs the group can also **+ Add a step** straight from the habit's page, saved at once. Each step can open a link or Siri Shortcut of its own, stored beside the steps in `tasks.step_links` (one entry per step, same order; checked like the habit's own Opens by `private.launch_ok`), and shown as a pill beside the step on Today's checklist and the habit's page: a separate tap from ticking it. Steps used to be typed one per line in a text box. On Today the task shows a checklist icon and how many are ticked ("1/3"); while it's open, tapping that opens the checklist under it (folded until you do, remembered on the phone); its page has them too, where whoever runs the group presses and holds a step's words to move it into a new order (v85). Each is ticked on its own and a day can be left part-done ("1 of 3 steps"). The task itself can still be ticked without them all, in case one can't be done; ticking the last step while it's open ticks the task too. The same people who can tick the task can tick its steps, and the database enforces that (`task_steps`, kept by each step's words, so reordering them keeps today's ticks). Steps give no points of their own, and need a signal; the task's own tick still waits for one.

**Folding.** In **By group**, tap a group's name (a down chevron when folded, up when open) to fold its section away to one line ("2 left · 1 missed"); tap again to open it. Remembered on the phone. Each person can also **press and hold a group's name** and drag the section to put the groups in their own order (v80, press and hold from v85; kept on that phone in `gorder`, and while one moves every section shows only its heading). Every group you're in has a section there, with a **›** to go into it, so the list of groups isn't repeated underneath (By time keeps it).

**Home Screen app on iOS 26.** iOS can give a Home Screen app a window one status bar shorter than the screen (WebKit bug 301994), clips anything `position: fixed` to it, and can misreport the window's height while starting, leaving an empty band at the bottom. So on an iPhone Home Screen app the page is always laid out at the screen's full height as ordinary content, not pinned (`fitScreen` in `core.js`, class `fit`; Fivefold's own pinned layout follows it), and the + button sits on the page, not the window.

**No signal.** Groups keeps a copy of what it last loaded on the phone. With no signal it shows that copy under a banner ("No signal. Showing what was here at 08:14…"), and ticks are saved on the phone ("not sent yet", with how many are waiting); undo takes one back off the list. When the phone is back online they're sent (`log_done`) and the database counts each at the moment it was ticked, not when it arrived: inside the window it scores, outside it doesn't, by the window as it was then (moved ones included). A tick sent more than 2 minutes late is marked `sent_late`; one more than 24 hours old isn't counted, nor one for a task that's gone, someone else's, already done, or not on that day, and the app says which. Only ticks wait for a signal: notes, claims, adds and settings need one. The copy needs one visit online first.

**When GitHub has a bad day (v87).** The site is served by GitHub Pages. If it answers with an error (its "We're having a really bad day" page) or doesn't answer within 6 seconds, the app opens from the copy saved on the phone instead, the same as with no signal; the next good answer is saved as usual. Only a phone that has never opened the app can see GitHub's page.

**Reminders.** In **Settings** (from **•••** on Groups), **Turn on** asks the phone for permission and sends a notification when a timed task opens, to each member who could do it and hasn't, once per task per day. Tasks with no time window don't remind. **Send a test** (once reminders are on) sends one to each of your phones now, at most every 30 seconds (`push_test`); the function reports each push service's answer, kept in `net._http_response`, for checking delivery. On iPhone this needs iOS 16.4 or later and the app added to the Home Screen and opened from there; in Safari it says so. How it works: the phone's push address is saved with `push_on` (only for real push services: Apple, Google, Mozilla, Microsoft). Every 5 minutes the database (pg_cron) runs `private.push_run`, which finds what's just opened (`private.push_due`) and posts those messages to the `push` function (`supabase/functions/push/`), which encrypts each one for its phone (RFC 8291) and signs the request (VAPID, RFC 8292) with no libraries, and reports push addresses that have gone so the next run forgets them. The function only accepts calls carrying the shared secret, kept in the database vault (`push_cron`) and the function's secrets (`PUSH_CRON`); its signing key is the `VAPID_JWK` secret, and the matching public key is in `src/tasks/game.js`. Deploy the function with `supabase functions deploy push --no-verify-jwt`.

**Days.** Each task has a 7-day grid (M Tu W Th F Sa Su), all on unless you switch some off: weekdays, weekends, or just bin day. It replaces Daily and Weekly. On its other days a task sits under **Not today** at the foot of the list, greyed, saying when it's back; it can't be done or claimed, the database refuses it (`days`, one bit a day, and `task_today`), and it isn't counted in "x of n done". A streak only counts the days each task is on. Set the days when adding a task, or with its Edit button. Weekly tasks were retired in v86 (none were in use): every task is daily on its chosen days, and the database only accepts `every = 'day'` (`tasks_every`).

**What a group calls them.** Each group picks its word in Manage: **Tasks** (the default), Chores, Jobs, Habits or Routines. The whole group's pages follow ("Add a habit", "3 of 4 habits left"); pages that cover every group say "to do".

**A group of one.** Someone on their own (a group with just them in it, for accountability) doesn't get Mine/Everyone, whose turn, the scoreboard or a name in the group. Instead: **Your streak** (days in a row with every daily one done; a day with nothing set doesn't break it, and today only counts once it's finished) and **This week**, a square a day that fills as you go, with how many full days so far (no points: on your own they mean nothing, v86). Add someone and it turns back into a shared group.

**Joining.** In Manage, each group has an invite: a 6-character code (no I, O, 0 or 1) that lasts 14 days, a QR code to scan with the phone camera, and **Share invite**, which sends a link (`games/tasks/#join=CODE`). Opening the link on a phone asks for a player name if it hasn't one, then joins the group. The code can also be typed in at Settings → Join a group, or **Join a group** in the **•••** menu on Today. **New code** stops the old one working. The database checks the code (`join_group`) and stops a phone after 10 wrong codes in an hour. The admin can still add people with the switches.

**Names in a group.** Anyone can set a name for themselves in a group (**Your name in …** at the foot of the group), such as Mum or Sam, and the admin can set anyone's in Manage. It shows instead of the player name in that group only; the puzzles still use the player name.

Nobody outside a group sees the page, the chores or the scores. The database enforces this (the "Groups and tasks" section of `supabase.sql`), and it records who did a chore, when and for how many points, so the app can't claim for someone else or pick its own points.

## Later
- **More puzzles:** Four, Search and Logic all run to 9 March 2027, then start again from the top.

## Planned features
Not built yet; agreed ideas to come back to. Fuller build notes for some are in [FUTURE.md](FUTURE.md).
- **"What you're becoming"** (on hold): an optional identity line per group ("Someone who looks after their health · 42 days").
- **One-off and repeating jobs** (once, every N weeks, monthly, yearly; on hold until the user says): design and open questions in [FUTURE.md](FUTURE.md). An inbox is still out.
- **"I'm OK today" check-in** for older relatives (shelved in v108): notes in [FUTURE.md](FUTURE.md).
- **Leaderboard anti-abuse** (parked while the players know each other). **Paywall** (parked).
- **Puzzles past 9 March 2027** (not urgent yet): Four, Search and Logic start again from the top after that.
- Launching from a tile is built (v86, above); app links and x-callback-url added in v90.
