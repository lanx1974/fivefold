// time window slips: overnight needs a second Save, same times refused, a plain line says what the window is
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Some Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  const nm = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(nm));
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Me'); await m.click('#mgGAdd'); await m.waitForTimeout(1200);
  await m.fill('#mgTName', 'Steps'); await m.fill('#mgTOpens', '11:38'); await m.fill('#mgTCloses', '11:46'); await m.click('#mgTAdd'); await m.waitForTimeout(900);
  await m.click('#dManage [data-close]'); await m.waitForTimeout(1200);
  if (await m.locator('.gcard').count()) { await m.locator('.gcard').first().click(); await m.waitForTimeout(1500); }
  await m.locator('.chore:has-text("Steps") .ct').click(); await m.waitForTimeout(900); await m.click('[data-steps="edit"]'); await m.waitForTimeout(500);
  check((await m.locator('#chHint').textContent()) === '11:38 to 11:46 (8 minutes).', 'the window in plain words: ' + await m.locator('#chHint').textContent());
  // v94: times save as they change; a window that isn't whole (one time, or both the same) waits, with the hint saying why
  const saved = async () => (await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks[0];
  await m.fill('#chOpens', '11:46'); await m.waitForTimeout(900);
  check((await m.locator('#chHint').textContent()) === 'Start and end can’t be the same.', 'same times: said plainly');
  check((await saved()).opens.startsWith('11:38'), 'and not saved');
  await m.fill('#chOpens', '11:50'); await m.waitForTimeout(900);
  check((await m.locator('#chHint').textContent()).startsWith('Runs overnight: 11:50 to 11:46 the next morning (23 hours 56 minutes)') && await m.locator('#chHint.warn').count() === 1, 'start moved past the end: warned as it’s chosen');
  await m.screenshot({ path: 'win-overnight.png' });
  await m.fill('#chOpens', '23:00'); await m.fill('#chCloses', '07:00'); await m.waitForTimeout(900);
  let F = await saved();
  check(F.opens.startsWith('23:00') && F.closes.startsWith('07:00'), 'a real overnight window saves');
  await m.click('#chDone'); await m.waitForTimeout(1200);
  check((await m.locator('#dChore .chmeta').textContent()).includes('23:00–07:00'), 'the page shows it after Done');
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
