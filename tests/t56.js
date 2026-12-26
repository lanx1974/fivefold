// The front page for group members: Puzzles and Groups, and the way back from each.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async real => { const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.tap('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Sam Example'), E = await mk('Robin Example'), F = await mk('Kit Example');
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.tap('#bManage'); await m.waitForTimeout(700);
  for (const g of ['Dog care', 'House']) { await m.fill('#mgGName', g); await m.tap('#mgGAdd'); await m.waitForTimeout(1000);
    for (const n of g === 'House' ? ['Load the dishwasher', 'Bins out'] : ['Morning Food', 'Morning steroids']) { await m.fill('#mgTName', n); await m.tap('#mgTAdd'); await m.waitForTimeout(500); }
    await m.tap(`[data-mem="${E.id}"]`); await m.waitForTimeout(600); }
  await m.tap('#dManage [data-close]'); await m.waitForTimeout(600);
  const e = E.p, h = async p => { await p.goto(U); await p.waitForTimeout(3600); };
  // Robin: the front page
  await h(e); await e.reload(); await e.waitForTimeout(3600);   // second launch: membership is known
  check(await e.locator('#tPuzzles').count() === 1 && await e.locator('#tGroups').count() === 1, 'member opens on Puzzles and Groups');
  check(await e.locator('#hubBk:visible').count() === 0 && (await e.locator('#hubT').textContent()) === 'Elevenses', 'front page: no back arrow, Elevenses');
  console.log('groups tile:', (await e.locator('#tGroups .ds').textContent()));
  await e.screenshot({ path: 'front.png' });
  await e.tap('#tPuzzles'); await e.waitForTimeout(700);
  check(await e.locator('a[href="games/fivefold/"]').count() === 1 && (await e.locator('#hubT').textContent()) === 'Puzzles' && await e.locator('#hubBk:visible').count() === 1, 'Puzzles: the games, titled Puzzles, with a back arrow');
  await e.screenshot({ path: 'front-puzzles.png' });
  await e.tap('#hubBk'); await e.waitForTimeout(700);
  check(await e.locator('#tGroups').count() === 1, 'back arrow returns to the front page');
  await e.tap('#tPuzzles'); await e.waitForTimeout(500); await e.goBack(); await e.waitForTimeout(700);
  check(await e.locator('#tGroups').count() === 1, 'phone back does too');
  // a game's back arrow goes to the puzzles list
  await e.tap('#tPuzzles'); await e.waitForTimeout(500); await e.tap('a[href="games/path/"]'); await e.waitForTimeout(3000);
  await e.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await e.tap('#bk'); await e.waitForTimeout(3000);
  check(await e.locator('a[href="games/fivefold/"]').count() === 1 && (await e.locator('#hubT').textContent()) === 'Puzzles', 'a game’s back arrow goes to Puzzles');
  await e.tap('#hubBk'); await e.waitForTimeout(700); check(await e.locator('#tGroups').count() === 1, 'and from there back to the front');
  // Groups: the list, a group, back
  await e.tap('#tGroups'); await e.waitForTimeout(3600);
  const cards = await e.locator('.gcard .gt b').allTextContents();
  check(cards.join(',') === 'Dog care,House' && (await e.locator('#fTitle').textContent()) === 'Today', 'Groups homepage lists both groups: ' + cards);
  await e.screenshot({ path: 'groups-home.png' });
  await e.tap('.gcard:has-text("House")'); await e.waitForTimeout(1500);
  check((await e.locator('#fTitle').textContent()) === 'House' && (await e.locator('.chore .ct b').allTextContents()).join(',') === 'Load the dishwasher,Bins out', 'opens House’s chores');
  await e.tap('.chore:has-text("Bins out") .ct'); await e.waitForTimeout(900); await e.goBack(); await e.waitForTimeout(600);
  check((await e.locator('#fTitle').textContent()) === 'House', 'closing a chore with phone back stays in the group');
  await e.tap('#bk'); await e.waitForTimeout(1200);
  check(await e.locator('.gcard').count() === 2, 'back arrow returns to the list');
  await e.tap('#bk'); await e.waitForTimeout(3600);
  check(await e.locator('#tGroups').count() === 1, 'and the list’s back arrow to the front page');
  // a friend in no group: since v110 the same front page (Puzzles, Today, Circles), not straight to the games
  const f = F.p; await h(f); await f.reload(); await f.waitForTimeout(3600);
  check(await f.locator('#tGroups').count() === 1 && await f.locator('#tCircles').count() === 1 && await f.locator('#tPuzzles').count() === 1 && (await f.locator('#hubT').textContent()) === 'Elevenses', 'non-member: the front page too, with Circles (v110)');
  await f.goto(U + 'games/tasks/'); await f.waitForTimeout(3600);
  check((await f.locator('.fempty').textContent()).includes('invite'), 'non-member at the Groups address sees nothing');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
