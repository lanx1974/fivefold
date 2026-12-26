// v77: the top bar on every page: round back, •••, the same four-item menu
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Pip Puzzle'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  // not in a group: the puzzles are the homepage, no back there
  await m.goto(U); await m.waitForTimeout(2500);
  check((await m.locator('#hubT').textContent()) === 'Elevenses' && await m.locator('#hubBk').isHidden() && await m.locator('#bMore').isVisible() && await m.locator('#bMe').isHidden(), 'not in a group: the puzzles homepage, ••• only, no back');
  await m.screenshot({ path: 'bar-hub.png' });
  await m.click('#bMore'); await m.waitForTimeout(300);
  check((await m.locator('#more .mi').count()) === 4 && await m.locator('#more [data-circ]').count() === 1 && await m.locator('#more [data-manage]').count() === 0, 'menu: profile, settings, circles (joining is there, v111), guide (no Manage for a player)');
  await m.click('#more [data-set]'); await m.waitForTimeout(400); check(await m.locator('#dSet').evaluate(d => d.open), 'Settings opens from it'); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  for (const g of ['fivefold', 'groups', 'search', 'logic', 'path']) {
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await m.waitForTimeout(200);
    const ok = await m.locator('#bk').isVisible() && await m.locator('#bMore').isVisible() && await m.locator('#bMe').isHidden();
    if (g === 'fivefold') await m.screenshot({ path: 'bar-game.png' });
    await m.click('#bk'); await m.waitForTimeout(1500);
    check(ok && new URL(m.url()).pathname === '/fivefold/' && (await m.locator('#hubT').textContent()) === 'Puzzles', `${g}: round back and •••; back goes to the puzzles page (v110: titled Puzzles for everyone)`);
  }
  // in a group: back from a puzzle goes to Puzzles, and Puzzles goes back to the front page
  await m.evaluate(async () => { await Core.api('rpc/start_own', { method: 'POST', body: JSON.stringify({ p_name: 'Me' }) }); const s = Core.store(); s.inGroup = true; Core.save(); });
  await m.goto(U + 'games/search/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await m.click('#bk'); await m.waitForTimeout(1500);
  check((await m.locator('#hubT').textContent()) === 'Puzzles' && await m.locator('#hubBk').isVisible(), 'in a group: a puzzle’s back goes to Puzzles, which has its own back');
  await m.screenshot({ path: 'bar-puzzles.png' });
  await m.click('#hubBk'); await m.waitForTimeout(1200);
  check((await m.locator('#hubT').textContent()) === 'Elevenses' && await m.locator('#hubBk').isHidden(), 'and that goes back to the main homepage');
  await m.emulateMedia({ colorScheme: 'dark' }); await m.goto(U + 'games/fivefold/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await m.click('#bMore'); await m.waitForTimeout(300); await m.screenshot({ path: 'bar-game-dark.png' });
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
