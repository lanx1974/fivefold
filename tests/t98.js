// v98: back from another app (a Shortcut with the keyboard up), iOS can give a Home Screen app a window far shorter
// than the screen for a moment. Full-screen pages and sheets must still reach the screen's foot, not stop short with
// the page showing underneath. Simulated: an iPhone Home Screen app whose window is 300px shorter than its screen.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } });
  await c.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true });
    for (const k of ['height', 'availHeight']) Object.defineProperty(Screen.prototype, k, { get: () => 844 }); });   // a phone's screen doesn't shrink with its window
  const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Short Window'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adWhat', 'Morning'); await m.locator('#adSted [data-seadd]').click(); await m.fill('#stWhat', 'Log weight'); await m.click('#stDone'); await m.waitForTimeout(300);
  await m.click('#adGo'); await m.waitForTimeout(2000);
  check(await m.evaluate(() => document.documentElement.classList.contains('fit')), 'runs as an iPhone Home Screen app (fit)');
  await m.locator('.tl .chore:has-text("Morning") .ct b').click(); await m.waitForTimeout(1200);
  const rect = () => m.locator('#dChore').evaluate(d => { const r = d.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
  check((await rect()).bottom >= 843, 'normal window: the habit page fills the screen');
  check(!(await m.evaluate(() => document.documentElement.classList.contains('short'))), 'and nothing changes when the window is whole');
  // back from Shortcuts: the window is suddenly 300px short
  await m.setViewportSize({ width: 390, height: 544 }); await m.waitForTimeout(400);
  check(await m.evaluate(() => document.documentElement.classList.contains('short')), 'a short window is noticed');
  const r = await rect();
  check(r.top === 0 && r.bottom >= 843, 'the habit page still reaches the screen’s foot: ' + JSON.stringify(r));
  await m.screenshot({ path: 'short-window.png', fullPage: true });
  // a sheet too: the step sheet sits on the screen's foot, not mid-screen
  await m.locator('#ch .subs li').first().evaluate(li => li.querySelector('.stt, .sub span')?.closest('li'));
  await m.evaluate(() => document.getElementById('dStep').showModal()); await m.waitForTimeout(400);
  const s = await m.locator('#dStep').evaluate(d => d.getBoundingClientRect().bottom);
  check(Math.abs(s - 844) < 2, 'a sheet sits on the screen’s foot: ' + Math.round(s));
  await m.evaluate(() => document.getElementById('dStep').close());
  // window whole again: back to normal
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(400);
  check(!(await m.evaluate(() => document.documentElement.classList.contains('short'))) && (await rect()).bottom >= 843, 'window whole again: back to normal');
  // typing: left alone, so the keyboard behaves as before
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(600); await m.focus('#chWhat');
  await m.setViewportSize({ width: 390, height: 544 }); await m.waitForTimeout(400);
  check(!(await m.evaluate(() => document.documentElement.classList.contains('short'))), 'while typing (keyboard up), it’s left alone');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
