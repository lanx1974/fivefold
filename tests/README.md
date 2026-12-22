# Tests

Browser tests for the whole suite, run against the built site served locally and a mock of the database. They
never touch the live site or the real database.

## Run them

```
tests/run.sh             # everything, about 25 minutes
tests/run.sh t80 t94     # just these
```

`run.sh` builds the site (`node build.js`), copies it to `tests/.web/` pointed at the mock, starts the mock
(`tests/mock/server.js`, port 8811) and a static server (port 8812), and runs each test with the clock fixed at
**Sunday 20 December 2026, 12:30 UK** (so days, streaks and windows are the same every run). Each test gets a fresh
mock. Screenshots land in `tests/.out/` (not committed). It ends with a total and the failing tests' names, and
exits non-zero if any failed.

Needs: node, Playwright with Chromium (`require('playwright')` must work), python3 and **faketime**
(`apt-get install -y faketime`).

## What's here

- `tNN.js`: one file per feature, named after the version it arrived in roughly. Each prints `PASS …`/`FAIL …`
  lines. A test that can't go on prints `STOPPED` (or a Playwright timeout), which counts as a failure.
- `mock/server.js`: a stand-in for the Supabase REST endpoints the app uses, enforcing the same access rules as
  `supabase.sql` (who can see and change what). When `supabase.sql` changes, change the mock to match.
  `GET /mock/dump` returns everything; `POST /mock/push` adds or patches rows; `/mock/admin?name=` makes an admin.
- `compat.js`: loaded before every test. It lets older tests reach things that have since moved (into a ••• menu,
  or renamed by a redesign) without rewriting each one. New tests should use the current ids directly.
- `everyone.js`: starts older tests' phones on the full list, as the app used to.
- `badserver.py`: a server that errors or hangs on cue, for the offline test (t91, port 8813).
- `live-check.js`: after a push, waits for the live site to serve this checkout's version, then loads it
  read-only (anything but GET to the database is blocked). Run `node tests/live-check.js`.

## Rules

- Run the whole suite before pushing; it must pass.
- A new feature gets a test (a new `tNN.js`, added to `ALL` in `run.sh`), in the same commit.
- A redesign that changes what a test expects: update the test in the same commit, and say so in the message.
- Players in tests have made-up names. No real names, no secrets, no live data.
