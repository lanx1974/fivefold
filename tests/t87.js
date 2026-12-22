// v84: the two-minute version
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Mini Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500);
  await m.fill('#adName', 'Run'); await m.fill('#adMini', '  Put on   running shoes '); await m.click('#adGo'); await m.waitForTimeout(2000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adName', 'Read'); await m.fill('#adMini', 'One page'); await m.click('#adGo'); await m.waitForTimeout(2000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adName', 'Water'); await m.click('#adGo'); await m.waitForTimeout(2000);
  let F = (await dump()).F; const R = F.tasks.find(t => t.name === 'Run');
  check(R.mini === 'Put on running shoes', 'saved tidy: ' + JSON.stringify(R.mini));
  const row = n => m.locator(`.tl .chore:has-text("${n}")`);
  check(await row('Run').locator('.minib').count() === 1 && await row('Water').locator('.minib').count() === 0, 'a "2 min" button only where there is a two-minute version');
  await m.screenshot({ path: 'mini-row.png' });
  // from the row
  await row('Run').locator('.minib').click(); await m.waitForTimeout(1500);
  F = (await dump()).F; const d = F.task_done.find(x => x.task_id === R.id);
  check(d && d.mini === true && d.points === 0, 'the row\'s 2 min: done as the two-minute version, no points');
  check(await row('Run').locator('.tick.mini').count() === 1 && (await row('Run').locator('.minid').textContent()) === 'two-minute version', 'the row shows it was the two-minute version');
  // from the habit page
  const Rd = F.tasks.find(t => t.name === 'Read');
  await row('Read').locator('.ct b').click(); await m.waitForTimeout(1500);
  check((await m.locator('#ch .minic').textContent()).includes('Just the two-minute version: One page'), 'the habit page offers it under Done');
  await m.screenshot({ path: 'mini-page.png' });
  await m.locator('#ch .minic').click(); await m.waitForTimeout(1800);
  F = (await dump()).F; check(F.task_done.find(x => x.task_id === Rd.id)?.mini === true, 'done from the page as the two-minute version');
  check((await m.locator('#ch .chcard').textContent()).includes('the two-minute version') && await m.locator('#ch .cdots i.on.mini').count() === 1, 'the card says so and today\'s dot is the lighter one');
  await m.screenshot({ path: 'mini-done.png' });
  // edit it away
  await m.locator('#chMore').click(); await m.locator('[data-chedit]').click(); await m.waitForTimeout(300);
  check((await m.locator('#chMini').inputValue()) === 'One page', 'the editor shows it');
  await m.fill('#chMini', ''); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.tasks.find(t => t.id === Rd.id).mini === null, 'emptied: no two-minute version');
  await m.locator('#dChore [data-close]').click(); await m.waitForTimeout(500);
  // offline: queued with the flag, sent as the two-minute version
  await m.locator('.tl .chore:has-text("Run") [data-undo]').click(); await m.waitForTimeout(300); await m.locator('.tl .chore:has-text("Run") [data-undo]').click().catch(() => {}); await m.waitForTimeout(1500);
  await c.setOffline(true); await m.waitForTimeout(300);
  await row('Run').locator('.minib').click(); await m.waitForTimeout(800);
  const q = await m.evaluate(() => JSON.parse(localStorage.getItem('ff.groups.queue') || '[]'));
  check(q.length === 1 && q[0].mini === true && await row('Run').locator('.tick.mini').count() === 1, 'no signal: saved on the phone as the two-minute version');
  await c.setOffline(false); await m.evaluate(() => dispatchEvent(new Event('online'))); await m.waitForTimeout(3000);
  F = (await dump()).F; const d2 = F.task_done.find(x => x.task_id === R.id);
  check(d2 && d2.mini === true && d2.points === 0, 'back online: sent as the two-minute version');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
