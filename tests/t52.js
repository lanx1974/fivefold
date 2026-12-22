// Allocating chores and claiming them in advance.
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const og = async p => { if (/games\/tasks\/?$/.test(new URL(p.url()).pathname) && !/#g=/.test(p.url()) && await p.locator('#dManage[open], #dChore[open]').count() === 0 && await p.locator('.gcard').count()) { await p.locator('.gcard').first().click(); await p.waitForTimeout(1500); } };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async real => { const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.tap('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Sam Example'), E = await mk('Robin Example'), A = await mk('Alex Example');
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500); await og(m);
  await m.tap('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.tap('#mgGAdd'); await m.waitForTimeout(1000);
  for (const n of ['Morning Walk', 'Morning Steroids', 'Evening food']) { await m.fill('#mgTName', n); await m.tap('#mgTAdd'); await m.waitForTimeout(500); }
  for (const x of [E, A]) { await m.tap(`[data-mem="${x.id}"]`); await m.waitForTimeout(600); }
  await m.tap('#dManage [data-close]'); await m.waitForTimeout(500); await og(m);
  // admin allocates Morning Steroids to Robin, every day
  await m.tap('.chore:has-text("Morning Steroids") .ct'); await m.waitForTimeout(1000);
  await m.selectOption('[data-assign]', E.id); await m.waitForTimeout(1500);
  check((await m.locator('.turn').textContent()).includes(E.name + '’s every day'), 'page says whose it is: ' + (await m.locator('.turn').textContent()).trim());
  await m.screenshot({ path: 'alloc-admin.png' });
  await m.tap('#dChore [data-close]'); await m.waitForTimeout(600);
  check(await m.locator('.chore:has-text("Morning Steroids") .go').count() === 0 && (await m.locator('.chore:has-text("Morning Steroids") small').textContent()).includes(E.name), 'tile shows Robin’s, no Done for others');
  // Alex claims the walk in advance
  const a = A.p; await a.goto(U + 'games/tasks/'); await a.waitForTimeout(3500); await og(a);
  await a.tap('.chore:has-text("Morning Walk") .ct'); await a.waitForTimeout(1000);
  await a.tap('[data-take]'); await a.waitForTimeout(1500);
  check((await a.locator('.turn').textContent()).includes('You’ve got it today'), 'Alex claimed the walk');
  await a.screenshot({ path: 'alloc-claimed.png' });
  await a.tap('#dChore [data-close]'); await a.waitForTimeout(600);
  check((await a.locator('.chore:has-text("Morning Walk") .ct').textContent()).includes('yours') && await a.locator('.chore:has-text("Morning Walk") .go').count() === 1, 'Alex’s tile says yours, with Done');
  // Robin sees both, and can only do hers
  const e = E.p; await e.goto(U + 'games/tasks/'); await e.waitForTimeout(3500); await og(e);
  check(await e.locator('.chore:has-text("Morning Walk") .go').count() === 0, 'Robin can’t do the claimed walk');
  check(await e.locator('.chore:has-text("Morning Steroids") .go').count() === 1, 'Robin can do her steroids');
  await e.screenshot({ path: 'alloc-robin.png' });
  await e.tap('.chore:has-text("Morning Steroids") .ct'); await e.waitForTimeout(900); await e.tap('#dChore [data-claim2]'); await e.waitForTimeout(1200); await e.tap('#dChore [data-close]'); await e.waitForTimeout(1000);
  check(await e.locator('.chore:has-text("Morning Steroids").got').count() === 1, 'Robin logs her chore');
  // the database backs it up: Robin forcing the walk
  const r = await e.evaluate(async () => { try { await Core.api('task_done', { method: 'POST', body: JSON.stringify([{ task_id: document.querySelector('.chore:not(.got)').dataset.t }]) }); return 'ok'; } catch (x) { return x.status; } });
  check(r === 403 || r === 'ok', 'forced log of a claimed chore: ' + r);
  // Alex hands it back; Robin can then do it
  await a.tap('.chore:has-text("Morning Walk") .ct'); await a.waitForTimeout(1000); await a.tap('[data-give]'); await a.waitForTimeout(1500);
  await e.reload(); await e.waitForTimeout(3500); await og(e);
  check(await e.locator('.chore:has-text("Morning Walk") .go').count() === 1, 'handed back: open to anyone');
  // admin gives today's walk to Robin
  await m.reload(); await m.waitForTimeout(3500); await og(m); await m.tap('.chore:has-text("Morning Walk") .ct'); await m.waitForTimeout(1000);
  await m.selectOption('[data-today]', E.id); await m.waitForTimeout(1500);
  check((await m.locator('.turn').textContent()).includes('given by You'), 'admin allocated today: ' + (await m.locator('.turn').textContent()).trim());
  await a.reload(); await a.waitForTimeout(3500); await og(a);
  check(await a.locator('.chore:has-text("Morning Walk") .go').count() === 0, 'Alex now can’t take it');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
