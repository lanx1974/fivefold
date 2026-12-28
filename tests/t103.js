// v103: Four, Search and Logic open with their own short animation, once a day on the day's first open; a tap skips it;
// it's gone within 3.6 s; reduced motion shows the last frame; How to play waits for it.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'] }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  for (const [g, sel, fin] of [['groups', '#i4 b', 4], ['search', '#isr g.on', 6], ['logic', '#ilg i.hot', 34]]) {
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(300);
    check(await m.locator('#splash').count() === 1 && await m.locator('dialog[open]').count() === 0, `${g}: the opening plays on the day’s first open; the first dialog waits`);
    await m.waitForTimeout(2100);
    check(await m.locator(sel).count() === fin, `${g}: it reaches its last frame (${await m.locator(sel).count()} of ${fin})`);
    await m.waitForTimeout(1300);
    check(await m.locator('#splash').count() === 0, `${g}: gone by 3.7 s`);
    check(await m.locator('dialog[open]').count() >= 1, `${g}: then the first-visit dialog opens (and, with no saved name, the v112 lock)`); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(300);
    check(await m.locator('#splash').count() === 0, `${g}: not again the same day`);
    await m.evaluate(k => localStorage.removeItem('elevenses.intro.' + k), g); await m.goto(U + `games/${g}/`); await m.waitForTimeout(500);
    await m.mouse.click(195, 420); await m.waitForTimeout(500);
    check(await m.locator('#splash').count() === 0, `${g}: a tap skips it`);
  }
  const r = await b.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const q = await r.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto(U + 'games/logic/'); await q.waitForTimeout(250);
  check(await q.locator('#ilg i.hot').count() === 34 && await q.locator('#ilg.tight').count() === 1, 'reduced motion: straight to the last frame');
  await q.waitForTimeout(1300); check(await q.locator('#splash').count() === 0, 'reduced motion: gone soon after');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
