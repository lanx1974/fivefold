// Tiles: green tick for yours, grey tick for someone else's, greyed out outside the time window (still doable).
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => new Date(Date.now() + m * 60000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async (real, scheme) => { const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, colorScheme: scheme || 'light' }); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.tap('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Sam Example'), E = await mk('Robin Example');
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.tap('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.tap('#mgGAdd'); await m.waitForTimeout(1000);
  for (const [n, o, c] of [['Morning Steroids', uk(-180), uk(-120)], ['Morning Food'], ['Morning Walk - 10mins+'], ['Evening food']]) {
    await m.fill('#mgTName', n); if (o) { await m.fill('#mgTOpens', o); await m.fill('#mgTCloses', c); } await m.tap('#mgTAdd'); await m.waitForTimeout(600); }
  await m.tap(`[data-mem="${E.id}"]`); await m.waitForTimeout(500); await m.tap('#dManage [data-close]'); await m.waitForTimeout(800);
  const open = async (p, name) => { if (await p.locator('.gcard').count()) { await p.locator('.gcard').first().click(); await p.waitForTimeout(1500); } };
  const doIt = async (p, name) => { await p.locator(`.chore:has-text("${name}") .ct`).tap(); await p.waitForTimeout(900); await p.tap('#dChore [data-claim2]'); await p.waitForTimeout(1200); await p.tap('#dChore [data-close]'); await p.waitForTimeout(900); };
  const e = E.p; await e.goto(U + 'games/tasks/'); await e.waitForTimeout(3500); await open(e); await doIt(e, 'Morning Food');
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500); await open(m);
  check(await m.locator('.chore:has-text("Morning Steroids")').evaluate(x => x.classList.contains('miss')), 'outside its time: missed');
  check(await m.locator('.chore:has-text("Morning Steroids")[tabindex]').count() === 1, 'and it can still be opened');
  await doIt(m, 'Morning Walk - 10mins+');
  check(await m.locator('.chore:has-text("Morning Walk") .tick.me').count() === 1 && await m.locator('.chore:has-text("Morning Walk") .go').count() === 0, 'mine: green tick instead of the chevron');
  check(await m.locator('.chore:has-text("Morning Food") .tick:not(.me)').count() === 1, 'someone else’s: grey tick');
  check(await m.locator('.chore:has-text("Morning Walk") .tick').evaluate(x => getComputedStyle(x).backgroundColor) === 'rgb(47, 127, 224)', 'the blue is solid, with a white tick');
  await m.screenshot({ path: 'ticks-light.png' });
  await doIt(m, 'Morning Steroids');
  check((await (await fetch('http://localhost:8811/mock/dump')).json()).F.task_done.find(d => d.outside)?.points === 0, 'the greyed-out one can still be done, for 0 points');
  check(await m.locator('.chore:has-text("Morning Steroids")').evaluate(x => !x.classList.contains('shut') && x.classList.contains('got')), 'once done it shows as done, not greyed');
  const D = await mk('Dark Person', 'dark'); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(D.name));
  await D.p.goto(U + 'games/tasks/'); await D.p.waitForTimeout(3500); await open(D.p); await D.p.screenshot({ path: 'ticks-dark.png' });
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
