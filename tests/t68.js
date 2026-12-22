// Chores in sections: Active, Pending, Expired, Done. Drag reorders inside a section without moving the others.
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => new Date(Date.now() + m * 60000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Sam Example'); await m.tap?.('#nmGo').catch(() => m.click('#nmGo')); await m.waitForTimeout(1500);
  const nm = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(nm));
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.click('#mgGAdd'); await m.waitForTimeout(1000);
  const add = async (n, o, cl) => { await m.fill('#mgTName', n); if (o) { await m.fill('#mgTOpens', o); await m.fill('#mgTCloses', cl); } await m.click('#mgTAdd'); await m.waitForTimeout(600); if (await m.inputValue('#mgTName')) { await m.click('#mgTAdd'); await m.waitForTimeout(600); } };
  await add('Morning Steroids', uk(-180), uk(-120));   // expired
  await add('Morning Food');                            // active, no window
  await add('Morning Walk', uk(-60), uk(60));           // active, inside
  await add('Evening Walk', uk(60), uk(120));           // pending
  await add('Evening food', uk(120), uk(-240));         // pending: overnight window opens later
  await add('Bowl wash');                               // active, will be done
  await add('Brush');
  await m.click('#dManage [data-close]'); await m.waitForTimeout(800);
  if (await m.locator('.gcard').count()) { await m.locator('.gcard').first().click(); await m.waitForTimeout(1500); }
  await m.locator('.chore:has-text("Bowl wash") .ct').click(); await m.waitForTimeout(900); await m.click('#dChore [data-claim2]'); await m.waitForTimeout(1200); await m.click('#dChore [data-close]'); await m.waitForTimeout(900);
  const secs = await m.evaluate(() => [...document.querySelectorAll('ul.chores')].map(u => u.dataset.sec + ': ' + [...u.querySelectorAll('.ct b')].map(b => b.textContent).join(', ')));
  console.log(secs.join('\n'));
  check(secs[0] === 'past: Morning Steroids, Bowl wash', 'above the line: missed at its closing time, done at its time');
  check(secs[1] === 'soon: Morning Walk, Evening Walk, Evening food', 'below: by opening time, a window past midnight included');
  check(secs[2] === 'bed: Morning Food, Brush', 'then untimed, by bed');
  check((await m.locator('h2.fh').allTextContents()).join('|') === 'Your streakEvery daily task done|This week', 'no section headings, and no points on your own');
  check(await m.locator('.chore.later').count() === 2 && await m.locator('.chore.miss').count() === 1, 'not open yet: faded; closed: missed');
  check(await m.locator('ul[data-sec=soon] [data-drag]').count() === 0 && await m.locator('ul[data-sec=bed] [data-drag]').count() === 2 && await m.locator('.grip').count() === 0, 'only untimed ones can be dragged');
  await m.screenshot({ path: 'timeline.png', fullPage: false }); await m.emulateMedia({ colorScheme: 'dark' }); await m.screenshot({ path: 'timeline-dark.png' }); await m.emulateMedia({ colorScheme: 'light' });
  const g = await m.locator('.chore:has-text("Brush") .ct b').boundingBox(), t = await m.locator('.chore:has-text("Morning Food")').boundingBox();
  await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await m.mouse.down(); await m.waitForTimeout(600); await m.mouse.move(g.x + 5, t.y + 5, { steps: 8 }); await m.mouse.up(); await m.waitForTimeout(1500);
  check(await m.evaluate(() => [...document.querySelectorAll('ul[data-sec=bed] .ct b')].map(b => b.textContent).join()) === 'Brush,Morning Food', 'drag reorders them');
  const sorts = (await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks.map(t => t.sort);
  check(new Set(sorts).size === sorts.length, 'no two chores share a place in the order');
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
