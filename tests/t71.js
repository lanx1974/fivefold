// Words per group (Tasks by default) and a group of one: no Mine/Everyone, no turns, a streak and a week grid
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const day = n => { const x = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Some Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  const nm = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), uid = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid);
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(nm));
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  check((await m.locator('#bManage').textContent()).startsWith('Manage chores'), 'menu: Manage chores (v111)'); await m.click('#bMore');
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Me'); await m.click('#mgGAdd'); await m.waitForTimeout(1200);
  check((await m.locator('#mgTAdd').textContent()) === 'Add task', 'Tasks by default');
  await m.click('[data-word=habits]'); await m.waitForTimeout(1000);
  check((await m.locator('#mgTAdd').textContent()) === 'Add habit' && (await m.locator('#mgTName').getAttribute('placeholder')).includes('Read'), 'Habits: the words and the example follow');
  for (const n of ['Stretch', 'Read', 'Water plants']) { await m.fill('#mgTName', n); if (n === 'Water plants') { const tm = ((new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T12:00:00Z').getUTCDay() + 6) % 7 + 1) % 7; for (let i = 0; i < 7; i++) if (i !== tm) await m.click(`#mg .dgrid [data-day="${i}"]`); } await m.click('#mgTAdd'); await m.waitForTimeout(600); }
  await m.locator('[data-word]').first().scrollIntoViewIfNeeded(); await m.screenshot({ path: 'words-manage.png' });
  await m.click('#dManage [data-close]'); await m.waitForTimeout(800);
  // history: both daily habits existed for a week; done both on each of the last 4 days, one 5 days ago
  const F = (await (await fetch('http://localhost:8811/mock/dump')).json()).F, T = F.tasks.filter(t => t.every !== 'week');
  const rows = []; for (const n of [1, 2, 3, 4]) for (const t of T) rows.push({ task_id: t.id, period: day(-n), player_id: uid, points: 10, done_at: day(-n) + 'T09:00:00Z' });
  rows.push({ task_id: T[0].id, period: day(-5), player_id: uid, points: 10, done_at: day(-5) + 'T09:00:00Z' });
  await fetch('http://localhost:8811/mock/push', { method: 'POST', body: JSON.stringify({ table: 'task_done', rows, patch: T.map(t => [t.id, { created_at: day(-8) + 'T08:00:00Z' }]) }) });
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  check((await m.locator('.gcard small').textContent()).startsWith('2 of 2 habits left'), 'the list speaks in habits: ' + await m.locator('.gcard small').textContent());
  await m.locator('.gcard').click(); await m.waitForTimeout(2000);
  check(await m.locator('.tabs.view').count() === 0, 'on your own: no Mine/Everyone');
  check(await m.locator('#fam ol.lb').count() === 0 && await m.locator('[data-nick]').count() === 0, 'no scoreboard or group name');
  check((await m.locator('.streak b').textContent()) === '4', 'streak: 4 days (today not finished yet doesn’t break it)');
  await m.locator('.chore:has-text("Stretch") .go').click(); await m.waitForTimeout(1200);
  await m.locator('.chore:has-text("Read") .go').click(); await m.waitForTimeout(1500);
  check((await m.locator('.streak b').textContent()) === '5', 'both done today: 5');
  check(await m.locator('.wd.now svg').count() === 1, 'today’s square is full, with a tick');
  await m.locator('.chore:has-text("Stretch") .ct').click(); await m.waitForTimeout(1000);
  check(await m.locator('#dChore .turn, #dChore .alloc').count() === 0 && await m.locator('#chMore').isVisible(), 'chore page: no whose-turn, Edit habit');
  await m.click('#dChore [data-close]'); await m.waitForTimeout(600);
  await m.evaluate(() => document.querySelector('main.fam').scrollTo(0, 9999)); await m.screenshot({ path: 'solo.png' });
  await m.emulateMedia({ colorScheme: 'dark' }); await m.screenshot({ path: 'solo-dark.png' });
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
