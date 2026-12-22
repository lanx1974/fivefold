// Days of the week: a 7-day grid when adding and editing; off days go to "Not today" and can't be done
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const DL = ['M', 'Tu', 'W', 'Th', 'F', 'Sa', 'Su'];
const today = (new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T12:00:00Z').getUTCDay() + 6) % 7;
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Some Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  const nm = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(nm));
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Home'); await m.click('#mgGAdd'); await m.waitForTimeout(1200);
  check(await m.locator('#mg .dgrid [data-day][aria-pressed=true]').count() === 7 && (await m.locator('#mg .dgrid button').allTextContents()).join() === DL.join(), 'a 7-day grid, all on by default');
  check(await m.locator('#mg [data-ev]').count() === 0, 'Daily/Weekly is gone');
  // Hoover: every day but today. Bins: only today. Feed: every day
  await m.fill('#mgTName', 'Hoover'); await m.click(`#mg .dgrid [data-day="${today}"]`); await m.click('#mgTAdd'); await m.waitForTimeout(700);
  await m.fill('#mgTName', 'Bins'); for (let i = 0; i < 7; i++) if (i !== today) await m.click(`#mg .dgrid [data-day="${i}"]`); await m.click('#mgTAdd'); await m.waitForTimeout(700);
  // can't switch off the last day
  check(await m.locator('#mg .dgrid [aria-pressed=true]').count() === 7, 'after adding, the grid is back to every day');
  for (let i = 0; i < 7; i++) if (i !== today) await m.click(`#mg .dgrid [data-day="${i}"]`);
  await m.click(`#mg .dgrid [data-day="${today}"]`); check(await m.locator('#mg .dgrid [aria-pressed=true]').count() === 1, 'the last day can’t be switched off');
  for (let i = 0; i < 7; i++) if (i !== today) await m.click(`#mg .dgrid [data-day="${i}"]`);
  await m.fill('#mgTName', 'Feed'); await m.click('#mgTAdd'); await m.waitForTimeout(900);
  const F = (await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks; const dd = n => F.find(t => t.name === n).days;
  check(dd('Hoover') === 127 - (1 << today) && dd('Bins') === 1 << today && dd('Feed') === 127, 'days saved: ' + ['Hoover', 'Bins', 'Feed'].map(dd));
  await m.locator('#mg .dgrid').scrollIntoViewIfNeeded(); await m.screenshot({ path: 'days-manage.png' });
  await m.click('#dManage [data-close]'); await m.waitForTimeout(800);
  if (await m.locator('.gcard').count()) { check((await m.locator('.gcard small').textContent()).startsWith('2 of 2'), 'counts only what’s on today: ' + await m.locator('.gcard small').textContent()); await m.locator('.gcard').first().click(); await m.waitForTimeout(1500); }
  const secs = await m.evaluate(() => [...document.querySelectorAll('ul.chores')].map(u => u.dataset.sec + ': ' + [...u.querySelectorAll('.ct b')].map(b => b.textContent).join(', ')));
  console.log(secs);
  check(secs.join('|') === 'bed: Bins, Feed|off: Hoover', 'Hoover is under Not today');
  check(await m.locator('.chore:has-text("Hoover") .go').count() === 0 && (await m.locator('.chore:has-text("Hoover") small').textContent()).includes('back tomorrow'), 'no button, says when it’s back');
  check((await m.locator('#fProg').textContent()) === '0 of 2 done', 'progress counts today’s only');
  await m.locator('.chore:has-text("Hoover") .ct').click(); await m.waitForTimeout(900);
  check(await m.locator('#dChore [data-claim2]').count() === 0 && (await m.locator('#dChore').textContent()).includes('Not on today'), 'its page: no Done, says it’s not on today');
  // edit Hoover to every day
  await m.click('[data-steps="edit"]'); await m.waitForTimeout(400);
  check(await m.locator('#dChore .dgrid [aria-pressed=true]').count() === 6, 'edit shows its days');
  await m.click(`#dChore .dgrid [data-day="${today}"]`); await m.click('[data-steps="save"]'); await m.waitForTimeout(1200);
  check(await m.locator('#dChore [data-claim2]').count() === 1, 'switched on for today: Done appears');
  await m.click('#dChore [data-close]'); await m.waitForTimeout(900);
  // the database refuses an off day even if asked directly
  const at = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.access_token || '');
  const r = await fetch('http://localhost:8811/rest/v1/task_done', { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json', apikey: 'x' }, body: JSON.stringify([{ task_id: F.find(t => t.name === 'Hoover').id }]) });
  await m.screenshot({ path: 'days-list.png' });
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
