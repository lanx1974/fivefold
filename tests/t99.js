// v99: Path's clock starts after a 3, 2, 1 countdown when a new puzzle opens, not at the first move. The grid is
// covered meanwhile and can't be drawn on; it waits for an open dialog (How to play); a started puzzle has none.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Path Timer'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/path/'); await m.waitForTimeout(1200);
  const st = () => m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).g.path.daily);
  const cover = () => m.locator('#cdown').evaluate(e => !e.hidden && !e.classList.contains('out'));
  if (await m.locator('#dHelp[open]').count()) {   // first visit: How to play opens first; the countdown waits for it
    check(await cover() && !(await st()).t0, 'How to play is open: the grid is covered and the clock hasn’t started');
    await m.waitForTimeout(1500); check(!(await st()).t0, 'still waiting while it’s open');
    await m.locator('#dHelp [data-close]').click();
  }
  await m.waitForTimeout(700);
  check(await cover() && /^[321]$/.test((await m.locator('#cdFl .a').textContent()).trim()), 'a 3, 2, 1 countdown covers the grid: ' + (await m.locator('#cdFl .a').textContent()));
  check(!(await st()).t0 && (await m.locator('#clock').textContent()) === '0:00', 'the clock waits for it');
  // try to draw during the countdown
  const drag = async () => { const d = await st(), n = d.n, first = +Object.keys(d.clues).find(k => d.clues[k] === 1), r = await m.locator('#pb').boundingBox(), cs = r.width / n;
    const at = k => [r.x + (k % n + .5) * cs, r.y + ((k / n | 0) + .5) * cs];
    const nb = [first + 1, first - 1, first + n, first - n].find(k => k >= 0 && k < n * n && (Math.abs(k % n - first % n) + Math.abs((k / n | 0) - (first / n | 0))) === 1 && !d.clues[k]);
    const [x0, y0] = at(first), [x1, y1] = at(nb); await m.mouse.move(x0, y0); await m.mouse.down(); await m.mouse.move(x1, y1, { steps: 4 }); await m.mouse.up(); await m.waitForTimeout(300); };
  await drag(); check((await st()).path.length <= 1, 'drawing during the countdown does nothing');
  const t = Date.now(); await m.waitForFunction(() => JSON.parse(localStorage.getItem('fivefold.v1')).g.path.daily.t0, null, { timeout: 6000 });
  const t0 = (await st()).t0; await m.waitForTimeout(500);
  check(!(await cover()), 'then the cover lifts');
  check(Math.abs(t0 - Date.now()) < 4000, 'the clock starts as it lifts, not at the first move');
  await m.waitForTimeout(1800); check((await m.locator('#clock').textContent()) !== '0:00', 'and runs before any move: ' + await m.locator('#clock').textContent());
  await drag(); check((await st()).path.length === 2, 'now the line can be drawn');
  check((await st()).t0 === t0, 'the first move doesn’t restart the clock');
  await m.reload(); await m.waitForTimeout(2500);
  check(await m.locator('#cdown').evaluate(e => e.hidden) && (await st()).t0 === t0, 'back to a started puzzle: no countdown, same clock');
  check((await m.locator('#hpH').evaluate(() => document.querySelector('#dHelp p:nth-of-type(3)').textContent)).includes('countdown'), 'How to play says so');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
