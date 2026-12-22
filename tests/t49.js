// Reorder by dragging, the chore page, notes with the notepad icon, and the two-press undo.
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const og = async p => { if (/games\/tasks\/?$/.test(new URL(p.url()).pathname) && !/#g=/.test(p.url()) && await p.locator('#dManage[open], #dChore[open]').count() === 0 && await p.locator('.gcard').count()) { await p.locator('.gcard').first().click(); await p.waitForTimeout(1500); } };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async (real, opts) => { const c = await b.newContext(opts); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.click('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Mum Person', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), K = await mk('Kid Person', { ...devices['iPhone 13'] });
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500); await og(m);
  await m.click('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Family'); await m.click('#mgGAdd'); await m.waitForTimeout(1000);
  for (const [n, pts, wk] of [['Walk the dog', 10, 0], ['Feed the dog', 5, 0], ['Load the dishwasher', 5, 0], ['Wash the car', 30, 1]]) {
    await m.fill('#mgTName', n); await m.fill('#mgTPts', String(pts)); await m.click('#mgTAdd'); await m.waitForTimeout(600); }
  await m.click(`[data-mem="${K.id}"]`); await m.waitForTimeout(700); await m.click('#dManage [data-close]'); await m.waitForTimeout(600); await og(m);
  const names = async p => (await p.locator('.chores').first().locator('.ct b').allTextContents()).join(' > ');
  check((await names(m)) === 'Walk the dog > Feed the dog > Load the dishwasher > Wash the car', 'starting order: ' + await names(m));
  // drag the dishwasher to the top
  const g = await m.locator('.chore:has-text("Load the dishwasher") .ct b').boundingBox(), top = await m.locator('.chore:has-text("Walk the dog")').boundingBox();
  await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await m.mouse.down(); await m.waitForTimeout(600);
  check(await m.locator('.chore.lift').count() === 1, 'press and hold lifts the tile');
  for (let i = 1; i <= 12; i++) { await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - (g.y - top.y + 10) * i / 12); await m.waitForTimeout(30); }
  await m.screenshot({ path: 'chore-drag.png' });
  await m.mouse.up(); await m.waitForTimeout(1200);
  check((await names(m)) === 'Load the dishwasher > Walk the dog > Feed the dog > Wash the car', 'after dragging: ' + await names(m));
  await m.reload(); await m.waitForTimeout(3500); await og(m);
  check((await names(m)) === 'Load the dishwasher > Walk the dog > Feed the dog > Wash the car', 'order kept after reload');
  // the kid sees the same order, no grips
  const k = K.p; await k.goto(U + 'games/tasks/'); await k.waitForTimeout(3500); await og(k);
  check((await names(k)) === 'Load the dishwasher > Walk the dog > Feed the dog > Wash the car' && await k.locator('[data-drag]').count() === 0, 'member sees the order, can’t drag');
  // complete, open, note
  await k.tap('.chore:has-text("Feed the dog") .ct'); await k.waitForTimeout(900); await k.tap('#dChore [data-claim2]'); await k.waitForTimeout(1200); await k.tap('#dChore [data-close]'); await k.waitForTimeout(900); await k.waitForTimeout(1200);
  await k.tap('.chore:has-text("Feed the dog") .ct'); await k.waitForTimeout(1200);
  check(await k.locator('#dChore[open]').count() === 1, 'tapping a tile opens the chore’s page');
  const card = await k.locator('.chcard').textContent(); check(/done by\s*You/.test(card) && / at /.test(card), 'page shows who and when: ' + card.replace(/\s+/g, ' ').trim());
  await k.fill('#chNote', 'The dog didn’t eat the food straight away'); await k.tap('#chAdd'); await k.waitForTimeout(1500);
  check((await k.locator('#dChore .notes').textContent()).includes('didn’t eat'), 'note saved and shown');
  await k.screenshot({ path: 'chore-page.png' });
  await k.goBack(); await k.waitForTimeout(800);
  check(await k.locator('#dChore[open]').count() === 0, 'phone back button closes the chore page');
  check(await k.locator('.chore:has-text("Feed the dog") .nn').count() === 1, 'notepad icon on the tile');
  // mum sees the note too
  await m.reload(); await m.waitForTimeout(3500); await og(m); await m.click('.chore:has-text("Feed the dog") .ct'); await m.waitForTimeout(1200);
  check((await m.locator('#dChore .notes').textContent()).includes('didn’t eat') && (await m.locator('.chcard').textContent()).includes('Swift') === false, 'mum reads the note');
  await m.screenshot({ path: 'chore-page-mum.png' }); await m.click('#dChore [data-close]'); await m.waitForTimeout(500);
  await m.screenshot({ path: 'chore-list.png' });
  // undo: first press warns, second undoes
  await k.tap('.chore:has-text("Feed the dog") .undo'); await k.waitForTimeout(500);
  const toast = await k.locator('.toast').first().textContent().catch(() => '');
  check(await k.locator('.chore:has-text("Feed the dog") .undo.sure').count() === 1 && /Press again to undo/.test(toast), 'first press asks: ' + toast);
  await k.screenshot({ path: 'chore-undo.png' });
  check(await k.locator('.chore:has-text("Feed the dog").got').count() === 1, 'still done after one press');
  await k.tap('.chore:has-text("Feed the dog") .undo'); await k.waitForTimeout(1500);
  check(await k.locator('.chore:has-text("Feed the dog") .go').count() === 1, 'second press undoes it');
  const d = await (await fetch('http://localhost:8811/mock/dump')).json(); check(d.F.task_notes.length === 0, 'its note went with it');
  // the undo arms and then lapses
  await k.tap('.chore:has-text("Walk the dog") .ct'); await k.waitForTimeout(900); await k.tap('#dChore [data-claim2]'); await k.waitForTimeout(1200); await k.tap('#dChore [data-close]'); await k.waitForTimeout(900); await k.waitForTimeout(1200); await k.tap('.chore:has-text("Walk the dog") .undo'); await k.waitForTimeout(4600);
  await k.tap('.chore:has-text("Walk the dog") .undo'); await k.waitForTimeout(800);
  check(await k.locator('.chore:has-text("Walk the dog").got').count() === 1, 'a slow second press only asks again');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
