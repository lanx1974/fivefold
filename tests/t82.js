// v74: top bar with round back and ••• menu; the page keeps only content
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Mo Menu'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  await m.evaluate(async () => { for (const [n, ts] of [['Home', ['Feed the cat', 'Water plants', 'Bins out']], ['Health', ['Stretch', 'Vitamins']]]) {
    const g = await Core.api('rpc/start_own', { method: 'POST', body: JSON.stringify({ p_name: n }) });
    await Core.api('groups?id=eq.' + g, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name: n }) });
    await Core.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(ts.map((x, i) => ({ group_id: g, name: x, points: 10, sort: i, ...(x === 'Stretch' ? { subtasks: ['Neck', 'Back', 'Legs'] } : {}) }))) }); } });
  await m.reload(); await m.waitForTimeout(3500);
  check(await m.locator('#bMe').isHidden() && await m.locator('#bMore').isVisible() && (await m.locator('#fTitle').textContent()) === 'Today', 'the bar has ••• and the big title says Today');
  check(await m.locator('#fam .remind, #fam a[href="#join"], #fam #bManage').count() === 0 && await m.locator('#fam [data-nowby]').count() === 2, 'no reminders, join link or Manage on the page; By time / By group are back on it');
  await m.screenshot({ path: 'tb-list.png' });
  await m.click('#bMore'); await m.waitForTimeout(300);
  check(await m.locator('#more').isVisible() && (await m.locator('#more .mi').allTextContents()).some(x => x.startsWith('Join a group')), '••• opens the menu, with Join a group');
  check((await m.locator('#more .mi').allTextContents()).map(x => x.replace(/[A-Z][a-z]+ [A-Z][a-z]+Profile/, 'Profile')).map(x => x.split(/(?=[A-Z])/)[0]).join() === 'Profile,Settings,Join a group,Guide' || (await m.locator('#more .mi').count()) === 4, 'the menu: profile, settings, join, guide (no Manage for a member): ' + (await m.locator('#more .mi').allTextContents()).join(' | '));
  check(await m.locator('#more [data-nowby], #more #pushOn, #more #bOwn, #more [data-nick]').count() === 0, 'and nothing else');
  await m.screenshot({ path: 'tb-menu.png' });
  await m.mouse.click(8, 240); await m.waitForTimeout(300);
  check(await m.locator('#more').isHidden(), 'tapping outside closes it');
  await m.click('#fam [data-nowby=group]'); await m.waitForTimeout(400);
  check(await m.locator('.nowg').count() === 2, 'By group on the page');
  await m.click('#bMore'); await m.click('#more [data-set]'); await m.waitForTimeout(500);
  check(await m.locator('#dSet').evaluate(d => d.open) && (await m.locator('#setGame').textContent()).includes('Reminders'), 'Settings opens, with Reminders in it: ' + await m.locator('#setGame').textContent());
  await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  await m.click('#bMore'); await m.locator('#more a[href$="#join"]').click(); await m.waitForTimeout(800);
  check((await m.locator('#fTitle').textContent()) === 'Join a group' && await m.locator('#more').isHidden(), 'Join a group opens the join page');
  await m.click('#bk'); await m.waitForTimeout(1200);
  await m.click('#bMore'); await m.click('#more [data-me]'); await m.waitForTimeout(500);
  check(await m.locator('#dMenu').evaluate(d => d.open), 'Profile opens the profile sheet'); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  // group page
  await m.locator('.nowg .gopen').first().click(); await m.waitForTimeout(1500);
  check(await m.locator('#bk').isVisible(), 'a group has the round back button');
  check(await m.locator('#fam #bOwn').count() === 1, 'your own group’s settings are back at its foot');
  await m.click('#fam #bOwn'); await m.waitForTimeout(600);
  check(await m.locator('#dOwn').evaluate(d => d.open), 'which open'); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  await m.setViewportSize({ width: 390, height: 420 }); await m.waitForTimeout(300);
  const st = await m.locator('main.fam').evaluate(x => { x.scrollTop = 200; return x.scrollTop; }); await m.waitForTimeout(300);
  check(st > 56 && await m.locator('#tbar.scrolled').count() === 1 && (await m.locator('#tbT').textContent()) === 'Home', 'scrolled: the bar shows the title small (' + st + ')');
  await m.setViewportSize({ width: 390, height: 664 });
  await m.emulateMedia({ colorScheme: 'dark' }); await m.locator('main.fam').evaluate(x => x.scrollTop = 0); await m.waitForTimeout(300);
  await m.click('#bk'); await m.waitForTimeout(1200); await m.click('#bMore'); await m.waitForTimeout(300); await m.screenshot({ path: 'tb-dark.png' });
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
