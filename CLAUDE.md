# Notes for working on this repo

## How we work (read first; one shared understanding for every session)

The user works from their iPhone, mostly through one long-running Claude Code thread. Anything a session learns that
another session would need belongs in this file or the README, not only in a chat.
- **Shipping.** Pushing to `main` deploys to https://lanx1974.github.io/fivefold/ (GitHub Pages). Push only tested
  work. Before pushing: `git fetch` and rebase onto `origin/main` (another session may have pushed), rebuild
  (`node build.js`), bump `version` in `src/shared/suite.js` past whatever is live, and re-test. After pushing, wait
  for `sw.js` on the live site to show the new version, then run a read-only live check (GET requests only).
- **Version numbers** are one sequence across sessions: always one more than the highest in `origin/main`.
- **Tests** live in `tests/` (see `tests/README.md`): `tests/run.sh` builds, serves the site against a mock of the
  database at a fixed date, and runs every browser test. The whole suite must pass before a push. A new feature
  gets a test in the same commit; a redesign updates the tests it changes in the same commit. A screen recording
  or screenshot from the user is the bug report: reproduce it in a test when possible. After a push, run
  `node tests/live-check.js` (read-only). The database security tests are kept out of the repo.
- **Device-only things** can't be checked in the container: haptics, real iOS share sheets, Home Screen app
  behaviour, rotation. Say so, and ask the user to try them.
- **Database (Supabase project `jrrmmempewnjsjhdmvjl`).** Schema lives in `supabase.sql`. To change production,
  apply only the Groups section, inside one transaction, through the Supabase Management API, and check read-only
  row counts before and after. Apply a database change before pushing app code that needs it. Never write test
  or junk rows to production, and never run attack tests against it.
- **Secrets.** The app uses only the publishable key. Never use, ask for or print the service-role key, the
  Management API token (the environment's proxy supplies it), the VAPID private key or the push cron secret; never
  commit them. Never ask for secrets in chat.
- **Privacy.** Players are shown by nickname. Real names and referrals are for admins only; organisers never see
  the full player list; personal groups are invisible to the admin. Shared text (results, leaderboards) uses
  nicknames only. The user's own details stay out of commits, requests and shared text.
- **Not to build** unless asked: the paywall, leaderboard anti-abuse. Puzzles past March 2027 can wait. (Several admins
  per circle was asked for and built in v111.)
- **Future features** wait in `FUTURE.md` with their design notes and open questions. Don't build one until the
  user says so; when they do, ask its open questions first.
- **Third-party code.** Don't run third-party build tools; read any vendored library before adding it.
- **Commits** end with the session's Co-Authored-By and Claude-Session lines; never put model names in commits.
- **Writing for the user:** plain words, short, what changed and what to try on the phone.

## Solved: the empty band at the bottom of the iPhone Home Screen app (v72, confirmed on device)

Symptom: on an iPhone 15 Pro Max Home Screen app (iOS 26), an empty band about 59pt tall (the status bar's
height) sat at the bottom of every page; the list was cut off above it and the + button got clipped.

Cause: WebKit bug 301994 (re-regressed in later iOS 26 releases). iOS gives a Home Screen app a window one
status bar shorter than the screen, clips anything `position: fixed` to that short window, and can misreport
the window's height while the app starts.

What did NOT work:
- Padding changes (v65): the band isn't padding.
- Stretching the pinned body (`position: fixed; bottom: -gap`, v69): fixed things are clipped to the short
  window, so the extra height is never drawn.
- Unpinning only when `screen.height - innerHeight > 0` (v70/71): at launch iOS can report the full height,
  so the measurement found no gap and the fix never switched on.

What works (v72), `fitScreen()` in `src/shared/core.js`:
- On an iPhone Home Screen app (`isStandalone()` and iPhone user agent), always, without measuring: add class
  `fit` to `<html>` and set `--appH` to the screen's height (`screen` dimensions, by orientation).
- `html.fit` and `html.fit body` get `height: var(--appH)`; the body is `position: relative` (not fixed), so
  it is ordinary content, which iOS does draw at full screen height. `html.fit{overflow:hidden}`.
- Anything that must sit at the screen's foot goes on the page, not the window: `html.fit .fab{position:absolute}`.
- Pages with their own pinned body need the same override (Fivefold: `src/fivefold/game.css`).
- Keep the document at scrollY 0, but not while a field is focused (iOS scrolls fields above the keyboard).
- Re-run on resize, visualViewport resize, pageshow and orientation change.
- To check on a device, a temporary line in Settings showing screen, innerWidth/innerHeight, visualViewport
  height, body height and whether `fit` is on helped (v72; removed in v73 once confirmed).

Rule from this: on iOS 26 Home Screen apps, don't trust `innerHeight` at launch and don't rely on
`position: fixed` reaching the screen's edges.

Follow-up (v98): coming back from another app that had the keyboard up (a Shortcut asking for a number), iOS gave
the app a window far shorter than the screen for a moment. The page (sized to the screen) was fine, but full-screen
dialogs and sheets (pinned to the window) covered only the top, with Today showing underneath ("screen split"),
then jumped when iOS caught up. Fix in `fitScreen()`: while the window is more than 80px short of the screen and no
field is focused, `html.short` lays `dialog.full` out like the page (`position:absolute`, `height:var(--appH)`) and
puts sheets on the screen's foot (`bottom: -var(--gap)`). Re-checked on visibilitychange and focusout too. While
typing it's left alone, so the keyboard behaves as before. Test: t98 (pins `screen.height`; Playwright otherwise
shrinks the screen with the window).

## Solved: GitHub's "We're having a really bad day" page inside the app (v87)

Symptom: the Home Screen app showed GitHub's unicorn error page instead of the app.
Cause: GitHub Pages briefly answered with a 5xx error page. The service worker fetched pages network-first and
only fell back to its saved copy when the network threw, so an error *answer* went straight to the screen.
Fix (`sw.js`): pages fall back to the saved copy on a network failure, on any 5xx answer, or when no answer comes
within 6 s (a late answer is still saved for next time). Only a phone with nothing saved yet can see GitHub's page.
Test: t91 with `tests/badserver.py` (a local server switched to 503 or a 15 s hang); it fails on v86.
Rule: never let a server error replace a page we already have saved.

## The guide: keep it current with every feature change

`src/guide/game.js` (served at `games/guide/`, linked from Guide in the ••• menu) teaches the whole app, one topic per
feature area, each with a pretend-data demo. Whenever a feature is added, changed or removed, in the same commit:
- Update the topic's text (`h`), and its demo if the feature has one (demos use pretend data only, never the API).
- New feature area with no home: add a topic to `CH` (id, title `t`, subtitle `s`, `h`, optional `demo`).
- Removed feature: delete its lines and demo; don't leave instructions for things that no longer exist.
- Update the README's feature section and "The guide (v…)" topic list, and the guide's test (t88: chapter ids, demo checks).

Where things live:
- `start`: what Elevenses is, putting it on the Home Screen. `puzzles`: the five puzzles, daily reset. `board`: leaderboards and the
  overall Leaderboard (standings). `today`: the timeline, ticking, Undo, yesterday line (tap = fresh start), By time / By group, folding.
- `make`: the + button, after… cues, days, time windows, Opens, editing, Pause / Paused (and Today's paused link), swipe left
  (Edit, Pause, Remove), press-and-hold reorder on a group page.
  `launch`: opening a link or Siri Shortcut from a tile. `steps`: steps (habit stacking), the steps list and step page,
  links on steps, + Add a step on the habit page, press-and-hold step order, swipe a step left (Edit, Remove).
  `bad`: the two-minute version, missed yesterday, fresh start, Running late. `chain`: the chain of dots, streaks.
  `week`: the Sunday review card (slipped most, move to when you actually do it).
- `together` (v111: Chores in a circle): circle lists, admins and the lead, who can add chores, turns, points, claims, notes, group order (press and hold). `end`: All done for today, ticking offline.
- `circles` (v108): circles, their leaderboard buttons, cheers on results, the Sunday circle recap. `family` (v109): the
  Family page: question of the day, getting to know you, the quiz, polls, most engaged. `rewards` (v108): rewards,
  cheers on chores, away mode.
- `menu`: the ••• menu (v102: a puzzle's holds How to play, Leaderboard, Practice, Settings; the home screen's holds
  Profile, Settings, Manage groups (admins), Join a group, Guide; Groups' the same less Guide), Settings, reminders, players. `why`: the ideas behind it (the books below).

## Solved: a step's link "didn't save" (v90)

Symptom: typing `audible://` into a step's Opens and pressing Done seemed to do nothing.
Causes: app links were refused, and the error toast was shown *under* the open sheet (a modal `<dialog>` hides
everything outside it). Fix: `C.toast` moves `#toasts` into the topmost open dialog; app links are allowed with a
denylist (app and `private.launch_ok`); the step page shows errors inline and saves at once for an existing habit
(v94: it's a sheet that saves as you type, with no Save button). Keep any new message UI inside the top dialog too.
v96: a dialog's `close` event arrives a moment after `close()`. A handler that clears state must check the dialog
is still closed, or a sheet reopened in that gap loses its state (a step's edit was lost when steps were tapped quickly).

## Haptics on iPhone (v92, v93)

`navigator.vibrate` does nothing on iPhone. From iOS 26.5, a switch flipped by script is silent too: only a real tap on a
switch or its label ticks (confirmed by the user on device: v92's scripted switch gave nothing).
- A button that should tick gets `${C.HAP}` inside it (an invisible label over it, with a switch in it). Core stops the
  switch's own click/change, so the button's handler runs once. The button needs `position: relative`.
- Anything that ignores presses on part of a button (like a step's tick square for press and hold) must test by
  position now, since the target is the label.
- `C.buzz(ms)`: Android, and iOS 18 to 26.4. Drags and holds can't tick on iOS 26.5+.

## View transitions (v97)

- Any element with its own `display` (`.prog{display:flex}`) beats the `hidden` attribute: give it `[hidden]{display:none}`.
  The Puzzles strip stayed on the front page after Back because of this.
- A travelling title's two snapshots must keep their shape (`height:100%;width:auto`) and only the new one shows, or
  the text doubles mid-move. A named part that's only on one screen needs a fade (`:only-child`) or it pops.
- Check motion by slowing it: CDP `Animation.setPlaybackRate` 0.1, then screenshot frames.

## Search's earned hints (v100)

`src/search/bonus.js` lists, per puzzle (same order as `puzzles.js`), the other real words traceable in its grid.
Whenever the puzzles change (`tools/search-gen.js`), rerun `tools/search-bonus.js` with SCOWL's `data/scowl-pre.txt`
(clone github.com/en-wl/wordlist, read only as data), or new grids will have the wrong words and hints can't be
earned. Words SCOWL marks offensive or vulgar are excluded, plus the tool's BLOCK list; add to BLOCK if one slips through.

## Puzzle openings (v103)

Fivefold (`shared/splash.html`), Four, Search and Logic (`<game>/intro.html`, using `shared/intro.js`) play a short
opening once a day, on the day's first open (localStorage `fivefold.splash` / `elevenses.intro.<game>`); Path counts
down before each new puzzle instead. Openings set `window.splashDone`; core holds first-visit dialogs until it
resolves. Keep openings under about 2.5 s (tap skips, 3.6 s cap): tests open these pages and wait it out.

## Finishing flourishes (v104)

`finished()` in `src/shared/core.js` is called by each puzzle when it ends (daily and practice) with a level 0–3 (how
well it went), the board element and, for daily puzzles, streak and time against the old best; `moment(key)` is called
by each results screen and adds the gold banner (rare moments), the reaction line (`#stQuip`) and, once, the count-up.
The day's finish is kept in localStorage `elevenses.fin.<game>` so reopening shows the same line and banner. "First to
finish today" is found by `rankLine` (yours is the only result). Banners stay gold: each puzzle's colour is its own.
Test: t105.

v105 on the puzzles page (`src/hub/hub.js`): `liveLine` (today's results from the server: count, then your place by
the game's leaderboard order), `drawSweep` (all five done; `store.sweeps` for the sweep streak, `sweepSeen` so the show
plays once a day), `drawRecap` (Sunday/Monday, `store.recapShut` per week). `C.dayTurned()` replaces the old reload at
midnight in each game's countdown. Test: t106.

v106: `C.sfx(name)` (tap, good, bad, win, rare; silent unless `store.sound`; `Core.sfxLog` lets tests see them).
Share pictures: each results screen calls `C.prepCard(text, cardArt())` as it opens, because iPhone only allows
`navigator.share` straight after a tap, so the PNG must already exist; `C.shareResult(text)` shares it with the text.
Never put today's answer in the picture (Logic's picture, Path's route): use the game's mark. Test: t107.

## Solved: Search showed a finished puzzle the next morning (v107)

Each puzzle remembers Daily or Practice (`gs.mode`). Leaving one in Practice meant it reopened the next day on that
finished practice puzzle, looking as if today's hadn't reset (reported for Search). Fix in each game's `boot()`: if
`gs.mode` is 'free' and the saved daily is from an earlier day, open on today's puzzle. Later the same day Practice is
still remembered. Test: t108.

## Home Screen hand-over and the puzzle nudge (v103)

- iPhone gives a Home Screen app its own storage: someone who played in Safari starts as a new player there. The install
  sheet copies `Elevenses player: NAME\nWords: five words` first (`keepText`); the fresh app's welcome screen offers
  Paste my words (`readKeep`, `restoreWith`). Words must be saved to the server before copying (`syncRecovery`).
- The puzzle nudge is `private.nudge_due()`, called by the 5-minute push job with the reminders; `push_subs.nudge` per phone.
  The service worker opens the puzzles for a tag starting `nudge-`. Push can't be tested for real here: t104 fakes PushManager.

## Family features (v108)

Circles (`src/shared/circles.js`): named people groups, many per person. v111: circles are the only shared thing (the
user: "Circles not groups"); a circle's chore lists are groups with `circle_id`, members kept in step by triggers. Lead
(maker) + admins; admins set points and who can add chores; the lead hands the lead on. Say "list" and "admin" in the
UI, not "group" and "organiser". The site admin keeps oversight of all shared lists (the user asked to keep it for now). `circles.js` is a classic script loaded before `core.js`; core keeps its helpers private, so circles reach
them through `window.Core` at call time (never top-level `store`, `$`, `api`). Note `Core.cheer` is the confetti, not
cheers. Away mode must be honoured everywhere a turn, reminder or streak is worked out (`private.away_on` in SQL;
`awayOn`/`ownerOf` in Groups). The admin sees `away` rows of shared-group members (they run groups without being in
them). An invite link only changes the hash in an open app: `Circles` listens for `hashchange`.

v109 Family page (`src/family/`): the question bank's LENGTH fixes every circle's order (`qotdIndex`, also copied in
`famQ` in `src/hub/hub.js`): never add or remove questions in `qotd.js`, only replace lines. `quiz.js` is append-only
(answers are stored by position). The daily 2 questions about yourself start the day after the first 20. Answers to
today's question are hidden by the database until you've answered, so the app can't show "3 have answered" before that.
v110: the home screen's front page (Puzzles, Today, Circles) shows for everyone, not only group members. Keep circle
content off the puzzles page (v109's question card there collided with the clean sweep card; the user called it
questions bleeding into puzzles). The Sunday circle recap, being puzzle results, is the one exception.

## Shared links and the browser lock (v112)

iPhone can't open a Home Screen app from a link; links open in Safari as a stranger. So: every link we share goes to
`games/share/` (never a puzzle), and in a browser today's puzzles are locked (`gate()`, `#dGate`) for a player who moved
to the app or has no saved name: Practice stays open. Never gate the installed app. A new puzzle page needs the `mode`
menu item and `#modeTxt` ("Practice" while today's shows) for the lock to work. Tests that play today's puzzle in a
browser must pick a name first.

## Names (v113)

Player names are two capitalised words (the database's `players_name_format`; unique ignoring case). Shuffle picks from
`ADJ` × `ANI` in `core.js`; Make your own and the admin's Rename go through `nameProblem()` (shape, rude words, the real
name). Only the site admin renames others (`admin_rename`).

## Phones on their side (v95)

iPhone ignores the manifest's portrait lock for Home Screen apps. Any wide-screen layout must also require height
(`min-height:600px`), or a sideways phone gets the tablet/computer layout. Mind `env(safe-area-inset-left/right)`.

## Retired, don't bring back by accident

- Weekly tasks (v86): every task is daily on its chosen days; the database refuses `every <> 'day'` (`tasks_every`).
- The separate Fresh start button (v86): yesterday's line itself is the button.
- Points in groups of one (v86): This week shows full days instead.
- Drag grips (v85): everything moves by press and hold.
- The steps text box (v89): steps are added one at a time (+ Add a step, a page per step), so each can carry a link.

## Product principles for Groups (the habit and task side)

Summarised in our own words from three books the user pointed to, to guide design choices. Not quotes.

**Atomic Habits (James Clear)**
- Four laws: make it obvious (cue), attractive (craving), easy (response), satisfying (reward). Inverse to break a habit.
- Implementation intentions: "I will [habit] at [time] in [place]". Habit stacking: "After [current habit], I will [new habit]".
  Our time windows and Steps already follow this.
- Two-minute rule: scale a habit down to a version that takes two minutes; showing up matters more than the size.
- Never miss twice: one miss is an accident, two starts a new pattern. Our Fresh start fits; avoid guilt and red overload.
- Habit tracking ("don't break the chain") is itself satisfying; immediate reward beats delayed reward.
- Identity: each repetition is a vote for the kind of person you want to be. Systems over goals.
- Reduce friction for good habits, add it for bad ones; environment design beats willpower.

**Getting Things Done (David Allen)**
- Capture everything into a trusted inbox so the mind is free; then clarify: is it actionable? What's the next action?
- Two-minute rule (GTD's): if it takes under two minutes, do it now.
- Organise by context (where or with what you can do it), plus projects, waiting-for, someday/maybe.
- Weekly review keeps the system trusted: empty inboxes, look at every list, decide next actions.
- Next actions are concrete physical steps, not vague outcomes.

**Thinking, Fast and Slow (Daniel Kahneman)**
- System 1 (fast, automatic) runs most of life; System 2 (slow, effortful) is lazy and tires. Design for System 1:
  defaults, cognitive ease, few choices, clear single next thing.
- Planning fallacy: people underestimate how long things take; use real past data (the outside view).
- Loss aversion: losses loom about twice as large as gains (streaks use this; handle a broken streak kindly).
- Peak-end rule: an experience is remembered by its peak and its end; make finishing the day feel good.
- Anchoring, framing and defaults strongly steer choices; what's shown first matters.
