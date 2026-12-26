# Future features

Build notes for things agreed in principle but **not to be built until the user says so**. Each entry says why,
the design so far, what it touches and the open questions. When one is built, move its notes into the README's
feature sections and delete it here.

---

## "I'm OK today" check-in for older relatives

**Status:** shelved by the user on 26 December 2026 ("build the family features 1-5, shelve 6").

### Idea
A relative who lives alone taps one big button each day ("I'm OK"); their circle sees it, and if it hasn't been tapped
by a chosen time, the people who opted in get a gentle notification. Builds on circles (v108) and push.

### Open questions
- Who opts in to be checked on, and who gets told; can the relative pause it (away mode)?
- What time counts as late, and how insistent should the follow-up be (one push, or a second later)?
- Wording that reassures without alarming; what happens on a phone with no signal.
- Is a puzzle played or a habit ticked enough to count as "OK"?

---

## One-off and repeating jobs (once, every N weeks, monthly, yearly)

**Status:** not started. Discussed 22 December 2026; the user said "don't build anything just yet".
Replaces the old "one-off tasks and an inbox: decided against" note.

### Why
Groups only does habits on chosen days of the week. A household's real jobs often aren't like that: bins every
other week, flea treatment monthly, car service or vet jabs yearly, "fix the gate" once. These are exactly what
delegation in a shared group is for. Without them a family keeps a second app (Reminders, a shared list), that
app becomes the one they check, and Elevenses gets opened less. Solo habit users lose less: their one-offs
already live in their calendar.

### The risk: diluting the habit focus
Only if jobs are treated like habits. A yearly job can't have a chain or streak; red "missed" suits a habit but
not a job that's simply late (it piles up guilt, against "never miss twice" and kindness after a miss); dozens of
one-offs on Today would bury the habits. The design below keeps them apart.

### Design so far
- **One + button, one question.** After *What*, a *How often* choice: **On these days** (a habit, as now),
  **Once on…** (a date), **Every N weeks** (from a start date), **Every month on the…** (a day of the month;
  the 31st means the last day), **Every year on…** (a date).
- **Jobs show only when due:** on Today on their day, or a few days before if asked ("show 3 days early").
  Otherwise out of sight; the group's page lists them under **Coming up**, soonest first.
- **No chain, streak or red "missed" for jobs.** An undone job stays on Today, marked "due Tuesday", until
  someone does it. A one-off is finished once ticked (kept in history). A repeat moves to its next date.
- **Delegation works as now:** give it to someone, turns and claims, points as the group's settings say.
- **The habit page, chain, weekly review card and "yesterday" line stay habits only.**
- Steps, Opens (links and Shortcuts) and notes work on jobs too, as on habits.
- Reminders: a push on the due morning (and on the early-show day if set), using the existing push set-up.

### What it touches
- **Database first** (applied to production before the app, as usual): `tasks.every` is refused unless it's
  `'day'` (`tasks_every`, since v86 retired weekly tasks). Needs new values and fields (e.g. `every` in
  `day | once | weeks | month | year`, an interval, a due date / anchor, `lead_days`), the row-level rules, the
  done/claims logic for a job done once per due date, and the mock in `tests/mock/server.js` to match.
- The + sheet and Edit; Today (due and overdue jobs, placed by due time if any); the group page (Coming up);
  push reminders; the guide (`make` topic, maybe a new one) and README; new tests.
- About the size of steps (v89–v90).

### Open questions for the user
1. A repeat counts from its **due date** (bins every 2 weeks, whenever you did them) or from **when it was last
   done** (descale the kettle 4 weeks after the last time)? Suggested: due date first; "after it's done" later
   if wanted.
2. Do jobs earn points in shared groups like habits do?
3. Should overdue jobs ever drop off by themselves (e.g. a one-off nobody did in 30 days), or wait for a person?
4. Can members (not just whoever runs the group) add jobs, or only suggest them, as with habits now?

---
