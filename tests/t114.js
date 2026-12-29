// v113: Make your own name (two words, checked: shape, rude words, your real name, already taken) and the admin's Rename
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/', IPHONE = devices['iPhone 13'];
const dump = () => fetch('http://localhost:8811/mock/dump').then(r => r.json());
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const hint = async p => { await p.waitForTimeout(700); return p.locator('#nmOwnMsg').textContent(); };
  const two = async (p, a, c) => { await p.fill('#nmW1', a); await p.fill('#nmW2', c); };
  // a first player keeps the name Gate Keeper, later made admin
  const c0 = await b.newContext({ ...IPHONE }), z = await c0.newPage(); z.on('pageerror', e => errs.push(e.message));
  await z.goto(U); await z.waitForTimeout(3000); const zName = await z.locator('#nmCur').textContent();
  await z.fill('#nmReal', 'Admin Person'); await z.click('#nmGo'); await z.waitForTimeout(2000);
  // a friend makes her own
  const c1 = await b.newContext({ ...IPHONE }), m = await c1.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000);
  check(await m.locator('#nmOwnBox').isHidden() && await m.locator('#nmOwn').isVisible(), 'the name screen offers Make your own beside Shuffle');
  const was = await m.locator('#nmCur').textContent(); await m.click('#nmOwn'); await m.waitForTimeout(300);
  check(await m.locator('#nmOwnBox').isVisible() && (await m.inputValue('#nmW1')) + ' ' + (await m.inputValue('#nmW2')) === was, 'it opens with the current name in two boxes');
  await m.fill('#nmReal', 'Gina Kipper');
  await two(m, 'giddy', 'kipper');
  check((await m.locator('#nmCur').textContent()) === 'Giddy Kipper', 'typing lower case shows Giddy Kipper');
  check((await hint(m)).includes('real name'), 'refuses a word from her real name: ' + await m.locator('#nmOwnMsg').textContent());
  await m.fill('#nmReal', 'Gina Smith'); await m.waitForTimeout(100);
  check((await hint(m)) === 'Giddy Kipper is free.', 'with her real name fixed: Giddy Kipper is free');
  await m.screenshot({ path: 'name-own.png' });
  await two(m, 'Sexy', 'Fox'); check((await hint(m)).includes('another name'), 'a rude word is refused');
  await two(m, 'Al', 'Bo'); check((await hint(m)).includes('3 to 12'), 'too short is refused');
  await two(m, 'Gi55ddy', 'Kip per'); check((await m.inputValue('#nmW1')) === 'Gi55ddy' && (await m.locator('#nmCur').textContent()) === 'Giddy Kipper', 'numbers and spaces are dropped');
  await two(m, zName.split(' ')[0], zName.split(' ')[1]); check((await hint(m)) === 'Someone already has that name.', 'a taken name is caught while typing');
  await m.click('#nmGo'); await m.waitForTimeout(800);
  check((await m.locator('#nmErr').textContent()).includes('already has that name'), 'and on Start playing');
  await two(m, 'Giddy', 'Kipper'); await m.waitForTimeout(500); await m.click('#nmGo'); await m.waitForTimeout(2000);
  let d = await dump(); const me = Object.values(d.players).find(p => p.name === 'Giddy Kipper');
  check(me && !(await m.locator('#dName').evaluate(x => x.open)), 'Start playing saves Giddy Kipper');
  // the admin renames her
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(zName));
  const r0 = await m.evaluate(() => Core.api('rpc/admin_rename', { method: 'POST', body: JSON.stringify({ p: Core.store().auth.uid, p_name: 'Sneaky Name' }) }).catch(e => ({ err: e.status })));
  check(r0 && r0.ok === false, 'a player who isn’t the admin can’t use rename: ' + JSON.stringify(r0));
  await z.reload(); await z.waitForTimeout(2500);
  await z.click('#bMore'); await z.click('#more [data-set]'); await z.waitForTimeout(500); await z.click('#bAdmin'); await z.waitForTimeout(1500);
  const row = z.locator('#adList li', { hasText: 'Giddy Kipper' });
  check(await row.locator('[data-ren]').isVisible(), 'the admin’s Players list has Rename');
  await row.locator('[data-ren]').click(); await z.waitForTimeout(200);
  await row.locator('.renf input').fill(zName.toLowerCase()); await row.locator('[data-rgo]').click(); await z.waitForTimeout(800);
  check((await z.locator('#adNote').textContent()).includes('already has'), 'renaming to a taken name is refused');
  await row.locator('.renf input').fill('giddy smith'); await row.locator('[data-rgo]').click(); await z.waitForTimeout(800);
  check((await z.locator('#adNote').textContent()).includes('real name'), 'renaming to her real name is refused');
  await z.screenshot({ path: 'admin-rename.png' });
  await row.locator('.renf input').fill('giddy  KIPPERS'); await row.locator('[data-rgo]').click(); await z.waitForTimeout(1500);
  d = await dump();
  check(d.players[me.id]?.name === 'Giddy Kippers' && await z.locator('#adList li', { hasText: 'Giddy Kippers' }).count() === 1, 'the admin renames her: Giddy Kippers');
  check(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
} catch (e) { out.push('FAIL threw: ' + e.message.split('\n').slice(0, 4).join(' / ')); } finally { if (b) await b.close(); console.log(out.join('\n')); } })();
