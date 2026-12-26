// Trunk: one-tap Done, Mine/Everyone, new section names, invites (code, QR, #join link), nicknames
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const ctx = async () => { const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.stack));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', 'Some Person'); await p.click('#nmGo'); await p.waitForTimeout(1500);
    return [p, await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name)]; };
  const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json()).F;
  const [m, nm] = await ctx(); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(nm));
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.click('#mgGAdd'); await m.waitForTimeout(1200);
  await m.fill('#mgTName', 'Feed'); await m.click('#mgTAdd'); await m.waitForTimeout(600);
  await m.fill('#mgTName', 'Walk'); await m.fill('#mgTSteps', 'Lead on by the road'); await m.click('#mgTAdd'); await m.waitForTimeout(600);
  await m.fill('#mgTName', 'Brush'); await m.click('#mgTAdd'); await m.waitForTimeout(1200);
  const code = (await m.locator('#mgInv .code').textContent()).trim();
  check(/^[A-HJ-NP-Z2-9]{6}$/.test(code), 'Manage shows a 6-character invite code: ' + code);
  check(await m.locator('#mgInv svg.qr path').count() === 1, 'and a QR code');
  await m.locator('#mgInv').scrollIntoViewIfNeeded(); await m.screenshot({ path: 'inv-manage.png' });
  await m.click('#dManage [data-close]'); await m.waitForTimeout(800);
  if (await m.locator('.gcard').count()) { await m.locator('.gcard').first().click(); await m.waitForTimeout(1500); }
  check(await m.locator('.chore:has-text("Feed") .go.do').count() === 1, 'a chore with nothing to read gets the one-tap ring');
  check(await m.locator('.chore:has-text("Walk") .go:not(.do)').count() === 1, 'a chore with instructions keeps the open chevron');
  await m.locator('.chore:has-text("Feed") .go.do').click(); await m.waitForTimeout(1500);
  check((await dump()).task_done.length === 1 && await m.locator('.chore:has-text("Feed") .tick.me').count() === 1, 'one tap logs it and shows the green tick');
  const hs = (await m.locator('h2.fh').allTextContents()).join('|'); console.log(hs);
  check(hs.startsWith('Your streak'), 'no section headings in the timeline');
  await m.screenshot({ path: 'quick-mine.png' });
  // second phone joins with the link, typed sloppily
  const [k, kn] = await ctx();
  await k.goto(U + 'games/tasks/#join=' + code.toLowerCase().slice(0, 3) + '-' + code.toLowerCase().slice(3)); await k.waitForTimeout(4000);
  check(/^#g=/.test(await k.evaluate(() => location.hash)) && (await k.locator('#fTitle').textContent()) === 'Dog care', 'the invite link joins and opens the group');
  check((await dump()).group_members.length === 2, 'membership saved');
  const ks = await k.locator('ul.chores .ct b').allTextContents(); console.log('mine', ks);
  check(ks.join() === 'Walk,Brush', 'Mine hides what someone else did');
  await k.click('[data-v=all]'); await k.waitForTimeout(400);
  check((await k.locator('ul.chores .ct b').allTextContents()).join() === 'Feed,Walk,Brush', 'Everyone shows the lot');
  await k.click('[data-v=mine]'); await k.waitForTimeout(300);
  await k.click('[data-nick]'); await k.fill('#nkIn', 'Sam'); await k.click('#nkGo'); await k.waitForTimeout(800);
  check((await dump()).group_members.find(x => x.nickname)?.nickname === 'Sam', 'members name themselves in the group');
  await k.locator('.chore:has-text("Brush") .go.do').click(); await k.waitForTimeout(1500);
  await m.reload(); await m.waitForTimeout(3500); await m.click("[data-v=all]"); await m.waitForTimeout(400);
  check(await m.locator('.chore:has-text("Brush") small').textContent().then(t => t.startsWith('Sam')), 'others see the group name');
  await k.screenshot({ path: 'quick-k.png' });
  // a wrong code
  await k.goto(U + 'games/tasks/#join=ZZZZZZ'); await k.waitForTimeout(3000);
  check(/didn’t work/.test(await k.locator('#jnMsg').textContent()), 'a wrong code says so');
  await k.screenshot({ path: 'join-bad.png' });
  await k.goto(U); await k.waitForTimeout(2500);
  check(await k.locator('#dSet a[href$="games/tasks/#join"]').count() === 1, 'Settings has Join a circle (v111)');
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
