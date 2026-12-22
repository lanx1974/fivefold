// v81: the habit page and solved-puzzle page: round back top left, ••• for the habit's actions
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const addStep = async (m, n, o) => { await m.locator('dialog[open] [data-seadd]').last().click(); await m.waitForTimeout(250); await m.fill('#stName', n); if (o) await m.fill('#stOpen', o); await m.click('#stGo'); await m.waitForTimeout(300); };
const dropStep = async (m, i) => { await m.click(`[data-sei="${i}"]`); await m.waitForTimeout(250); await m.click('#stDel'); await m.click('#stDel'); await m.waitForTimeout(300); };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Hal Habit'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500);
  await m.fill('#adName', 'Morning routine'); for (const x of ['Water', 'Stretch', 'Shower']) await addStep(m, x); await m.click('#adGo'); await m.waitForTimeout(2000);
  const pageBk = await m.locator('#bk').boundingBox();
  await m.locator('.tl .chore:has-text("Morning routine") .nm, .tl .chore:has-text("Morning routine") .ct').first().click(); await m.waitForTimeout(1200);
  check(await m.locator('#dChore').evaluate(d => d.open), 'the habit page opens');
  const bk = await m.locator('#dChore [data-close]').boundingBox(), mo = await m.locator('#chMore').boundingBox(), h = await m.locator('#chH').boundingBox();
  check(Math.abs(bk.x - pageBk.x) <= 2 && Math.abs(bk.y - pageBk.y) <= 4 && bk.width === 44, `back sits where the page's back does (${bk.x},${bk.y} vs ${pageBk.x},${pageBk.y})`);
  check(mo && mo.x + mo.width > 370 && Math.abs(mo.y - bk.y) < 2, '••• top right, level with back');
  check(h.y > bk.y + bk.height && (await m.locator('#chH').textContent()) === 'Morning routine', 'the title sits below the bar');
  check(await m.locator('#dChore .ib').count() === 0 && await m.locator('#ch [data-steps=edit]').count() === 0, 'no ✕ and no Edit link on the page');
  await m.screenshot({ path: 'habit-bar.png' });
  await m.locator('#chMore').click(); await m.waitForTimeout(300);
  check((await m.locator('#chMenu .mi').first().textContent()).startsWith('Edit habit') && (await m.locator('#chMenu [data-chpause]').textContent()).startsWith('Pause habit'), 'the ••• menu: Edit habit, then Pause habit');
  await m.screenshot({ path: 'habit-menu.png' });
  await m.locator('#chMenu [data-chedit]').click(); await m.waitForTimeout(400);
  check(await m.locator('#chName').isVisible() && await m.locator('#chMore').isHidden(), 'Edit opens the editor; ••• steps aside');
  await m.locator('[data-steps=cancel]').click(); await m.waitForTimeout(300);
  await m.locator('#chMore').click(); await m.waitForTimeout(200); await m.mouse.click(200, 500); await m.waitForTimeout(200);
  check(await m.locator('#chMenu').isHidden(), 'tapping elsewhere closes the menu');
  await m.locator('#dChore [data-close]').click(); await m.waitForTimeout(500);
  check(!(await m.locator('#dChore').evaluate(d => d.open)), 'back closes the habit page');
  await m.emulateMedia({ colorScheme: 'dark' });
  for (const g of ['fivefold', 'groups', 'search', 'logic', 'path']) {
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const gb = await m.locator('#bk').boundingBox();
    await m.evaluate(() => { document.getElementById('stCap').textContent = 'Solved · Sunday 20 December'; document.getElementById('dStats').showModal(); }); await m.waitForTimeout(300);
    const sb = await m.locator('#dStats [data-close]').boundingBox();
    const ok = await m.locator('#dStats .ib[data-close]').count() === 0 && Math.abs(sb.x - gb.x) <= 2 && Math.abs(sb.y - gb.y) <= 4;
    if (g === 'fivefold') await m.screenshot({ path: 'solved-bar.png' }); if (!ok) console.log(g, JSON.stringify(sb), JSON.stringify(gb), await m.locator('#dStats .ib[data-close]').count());
    await m.locator('#dStats [data-close]').click(); await m.waitForTimeout(300);
    check(ok && !(await m.locator('#dStats').evaluate(d => d.open)), `${g}: results page has a round back where the page's back is, no ✕, and it closes`);
  }
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
