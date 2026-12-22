// Instructions on a chore: added with the chore, edited on its page, read by members.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const og = async p => { if (/games\/tasks\/?$/.test(new URL(p.url()).pathname) && !/#g=/.test(p.url()) && await p.locator('#dManage[open], #dChore[open]').count() === 0 && await p.locator('.gcard').count()) { await p.locator('.gcard').first().click(); await p.waitForTimeout(1500); } };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async real => { const c = await b.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.tap('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Sam Example'), E = await mk('Robin Example');
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500); await og(m);
  await m.tap('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.tap('#mgGAdd'); await m.waitForTimeout(1000);
  await m.fill('#mgTName', 'Dog morning routine'); await m.fill('#mgTSteps', 'Breakfast: 1 scoop with warm water\nTop up the water bowl\nShort walk round the block'); await m.tap('#mgTAdd'); await m.waitForTimeout(800);
  await m.fill('#mgTName', 'Morning steroids'); await m.tap('#mgTAdd'); await m.waitForTimeout(800);
  await m.tap(`[data-mem="${E.id}"]`); await m.waitForTimeout(700);
  check((await m.locator('.mgl li:has-text("Dog morning routine") small').textContent()).includes('has instructions'), 'Manage shows it has instructions');
  await m.screenshot({ path: 'steps-manage.png' });
  // open steroids from Manage, add instructions on its page
  await m.tap('.mgl [data-open]:has-text("Morning steroids")'); await m.waitForTimeout(1000);
  check(await m.locator('#dChore[open]').count() === 1, 'tapping a name in Manage opens the chore');
  await m.tap('[data-steps=edit]'); await m.fill('#chSteps', 'One tablet in a little cheese.\nCheck the board before giving it!'); await m.tap('[data-steps=save]'); await m.waitForTimeout(1500);
  check((await m.locator('.stx').textContent()).includes('cheese'), 'admin saved instructions on the page');
  await m.tap('#dChore [data-close]'); await m.waitForTimeout(700);
  check(await m.locator('#dManage[open]').count() === 1 && (await m.locator('.mgl li:has-text("Morning steroids") small').textContent()).includes('has instructions'), 'back in Manage, list updated');
  // member reads, can't edit
  const e = E.p; await e.goto(U + 'games/tasks/'); await e.waitForTimeout(3500); await og(e);
  await e.tap('.chore:has-text("Dog morning routine") .ct'); await e.waitForTimeout(1200);
  const txt = await e.locator('.stx').innerText();
  check(txt.split('\n').length === 3 && txt.includes('warm water'), 'member reads the steps, line by line');
  check(await e.locator('[data-steps]').count() === 0, 'member can’t edit them');
  await e.screenshot({ path: 'steps-member.png' });
  // they stay after the chore is done (unlike notes)
  await e.tap('[data-claim2]'); await e.waitForTimeout(1500);
  check((await e.locator('.stx').textContent()).includes('warm water'), 'instructions still there once done');
  // forced edit by member is refused
  const r = await e.evaluate(async () => { try { const x = await Core.api('tasks?select=id', {}); await Core.api('tasks?id=eq.' + x[0].id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ instructions: 'hacked' }) }); return 'sent'; } catch (z) { return z.status; } });
  const d = await (await fetch('http://localhost:8811/mock/dump')).json(); check(!d.F.tasks.some(t => t.instructions === 'hacked'), 'member edit refused (' + r + ')');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
