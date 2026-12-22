// v97: moving between the front page and Puzzles. The Puzzles progress strip must not stay on the front page after
// Back (a display rule beat the hidden attribute); travelling titles have both snapshots the same shape.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Motion Tester'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adWhat', 'Walk'); await m.click('#adGo'); await m.waitForTimeout(2000);
  await m.goto(U); await m.waitForTimeout(3000);
  const strip = () => m.locator('#prog').evaluate(e => getComputedStyle(e).display);
  check(await strip() === 'none', 'the front page has no progress strip');
  await m.click('#tPuzzles'); await m.waitForTimeout(1200);
  check(await strip() === 'flex' && (await m.locator('#hubT').textContent()) === 'Puzzles', 'Puzzles shows its strip');
  await m.click('#hubBk'); await m.waitForTimeout(1200);
  check(await strip() === 'none' && (await m.locator('#hubT').textContent()) === 'Elevenses', 'Back: the front page again, without the strip');
  const y = await m.locator('#tPuzzles').boundingBox(); await m.reload(); await m.waitForTimeout(3000);
  check(Math.abs((await m.locator('#tPuzzles').boundingBox()).y - y.y) < 1, 'its tiles sit where they do on a fresh visit');
  check(await m.evaluate(() => [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.cssText.includes('view-transition-old(today-t)') && r.cssText.includes('width: auto')); } catch { return false; } })), 'travelling titles keep their shape (no doubled text)');
  check(!errs.length, 'no page errors');
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
