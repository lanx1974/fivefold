// v107: a puzzle left in Practice yesterday opens on today's puzzle the next day (Search kept showing yesterday's
// finished practice puzzle as if it were today's). Later the same day, Practice is still remembered.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const GAMES = ['fivefold', 'groups', 'search', 'logic', 'path'];
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'] }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', 'Practice Tester'); await m.click('#nmGo'); await m.waitForTimeout(2000);
  for (const g of GAMES) {   // play each once so it has a saved state, then pretend it's tomorrow with Practice left open
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(2600);
    await m.evaluate(() => { const s = Core.store(), id = location.pathname.split('/').filter(Boolean).pop(), gs = s.g[id];
      gs.mode = 'free'; gs.free.status = 'won'; gs.free.t0 = Date.now() - 50000; gs.free.t1 = Date.now(); gs.daily.day -= 1; gs.daily.status = 'won'; Core.save(); });
    await m.reload(); await m.waitForTimeout(2600);
    const st = await m.evaluate(() => { const id = location.pathname.split('/').filter(Boolean).pop(), gs = Core.store().g[id];
      return { mode: gs.mode, day: gs.daily.day, status: gs.daily.status, today: Core.dayIndex(), stats: document.getElementById('dStats').open }; });
    check(st.mode === 'daily' && st.day === st.today && st.status === 'play' && !st.stats, `${g}: next day, it opens on today’s puzzle, not yesterday’s practice (${JSON.stringify(st)})`);
    await m.evaluate(() => { const s = Core.store(), id = location.pathname.split('/').filter(Boolean).pop(); s.g[id].mode = 'free'; Core.save(); });
    await m.reload(); await m.waitForTimeout(2600);
    check(await m.evaluate(() => Core.store().g[location.pathname.split('/').filter(Boolean).pop()].mode) === 'free', `${g}: later the same day, Practice is still where you left it`);
  }
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
} catch (e) { out.push('FAIL stopped: ' + e.message.split('\n')[0]); }
  console.log(out.join('\n')); if (b) await b.close();
})();
