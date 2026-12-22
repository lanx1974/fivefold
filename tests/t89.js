// t89: press and hold with real touches (a phone). Setup from t68. Chores in sections: Active, Pending, Expired, Done. Drag reorders inside a section without moving the others.
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => new Date(Date.now() + m * 60000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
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

  const cdp = await c.newCDPSession(m), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const bed = () => m.evaluate(() => [...document.querySelectorAll('ul[data-sec=bed] .ct b')].map(b => b.textContent).join());
  const sTop = () => m.evaluate(() => document.querySelector('main')?.scrollTop || 0);
  // a quick swipe on a tile is a scroll, not a lift
  { const g = await m.locator('.chore:has-text("Brush") .ct b').boundingBox();
    await T('touchStart', g.x + 10, g.y + 5); for (let i = 1; i <= 6; i++) { await T('touchMove', g.x + 10, g.y + 5 - i * 12); await m.waitForTimeout(16); }
    await m.waitForTimeout(500); check(await m.locator('.lift').count() === 0, 'touch: a quick swipe doesn’t lift a tile'); await T('touchEnd'); await m.waitForTimeout(400); }
  check(await m.locator('#dChore[open]').count() === 0, 'and doesn’t open it');
  // a short tap still opens
  await m.tap('.chore:has-text("Brush") .ct b'); await m.waitForTimeout(900);
  check(await m.locator('#dChore[open]').count() === 1, 'touch: a short tap still opens the habit'); await m.click('#dChore [data-close]'); await m.waitForTimeout(800);
  // hold, then drag Brush above Morning Food
  { const g = await m.locator('.chore:has-text("Brush") .ct b').boundingBox(), t = await m.locator('.chore:has-text("Morning Food")').boundingBox(), s0 = await sTop();
    await T('touchStart', g.x + 10, g.y + 5); await m.waitForTimeout(250);
    check(await m.locator('.chore.press').count() === 1 && await m.locator('.lift').count() === 0, 'touch: held briefly it settles, not lifted yet');
    await m.waitForTimeout(350);
    check(await m.locator('.chore.lift').count() === 1 && await m.evaluate(() => document.documentElement.classList.contains('moving')), 'touch: held, it lifts');
    await m.screenshot({ path: 'hold-lift.png' });
    const steps = 8; for (let i = 1; i <= steps; i++) { await T('touchMove', g.x + 10, g.y + 5 + (t.y + 4 - g.y - 5) * i / steps); await m.waitForTimeout(30); }
    check(Math.abs(await sTop() - s0) < 12, 'touch: the page doesn’t scroll while moving');
    await T('touchEnd'); await m.waitForTimeout(1500); }
  check(await bed() === 'Brush,Morning Food', 'touch: dropped in its new place: ' + await bed());
  check(await m.locator('#dChore[open]').count() === 0 && await m.locator('.lift,.press').count() === 0, 'touch: letting go doesn’t open it, nothing left lifted');
  const F = (await (await fetch('http://localhost:8811/mock/dump')).json()).F, srt = n => F.tasks.find(x => x.name === n).sort;
  check(srt('Brush') < srt('Morning Food'), 'touch: the new order is saved');
  // holding the tick box doesn't lift
  { const bx = await m.locator('.chore:has-text("Morning Food") .bx').boundingBox();
    if (bx) { await T('touchStart', bx.x + bx.width / 2, bx.y + bx.height / 2); await m.waitForTimeout(650); check(await m.locator('.lift').count() === 0, 'touch: holding the tick box never lifts the tile'); await T('touchMove', bx.x + 200, bx.y + 200); await T('touchEnd'); await m.waitForTimeout(600); } }
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
