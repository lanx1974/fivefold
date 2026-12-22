// Time windows and links on chores: set up, edit, shown, and outside the window a chore scores 0.
require('./everyone');
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => { const d = new Date(Date.now() + m * 60000); return d.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false }); };
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async real => { const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 }); const p = await c.newPage(); p.on('pageerror', e => errs.push(real + ': ' + e.message));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', real); await p.tap('#nmGo'); await p.waitForTimeout(1500);
    return { p, name: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name), id: await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid) }; };
  const M = await mk('Sam Example'), E = await mk('Robin Example');
  await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(M.name));
  const m = M.p; await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.tap('#bManage'); await m.waitForTimeout(700); await m.fill('#mgGName', 'Dog care'); await m.tap('#mgGAdd'); await m.waitForTimeout(1000);
  check(await m.locator('#mgTOpens').count() === 1 && await m.locator('#mgTLinks').count() === 1, 'the add form has time and links fields');
  // half a window is refused
  await m.fill('#mgTName', 'Morning Steroids'); await m.fill('#mgTOpens', uk(60)); await m.tap('#mgTAdd'); await m.waitForTimeout(600);
  check((await m.evaluate(() => [...document.querySelectorAll('#toasts *')].map(x => x.textContent).join(' '))).includes('both times'), 'half a window asks for both times');
  await m.fill('#mgTCloses', uk(120)); await m.fill('#mgTLinks', 'Dosage chart https://example.com/dose\nvets4pets.com/book'); await m.tap('#mgTAdd'); await m.waitForTimeout(800);
  await m.fill('#mgTName', 'Morning Walk'); await m.fill('#mgTPts', '10'); await m.fill('#mgTOpens', uk(-60)); await m.fill('#mgTCloses', uk(60)); await m.tap('#mgTAdd'); await m.waitForTimeout(800);
  await m.fill('#mgTName', 'Evening food'); await m.tap('#mgTAdd'); await m.waitForTimeout(800);
  const dump = await (await fetch('http://localhost:8811/mock/dump')).json();
  const st = dump.F.tasks.find(t => t.name === 'Morning Steroids');
  check(st.opens === uk(60) && st.closes === uk(120), 'the window is saved');
  check(JSON.stringify(st.links) === JSON.stringify([{ label: 'Dosage chart', url: 'https://example.com/dose' }, { url: 'https://vets4pets.com/book' }]), 'links are saved, a bare address gets https://');
  check((await m.locator('#dManage .mgl').first().textContent()).includes(`${uk(60)}–${uk(120)}`), 'Manage shows the window');
  await m.tap(`[data-mem="${E.id}"]`); await m.waitForTimeout(500); await m.tap('#dManage [data-close]'); await m.waitForTimeout(800);
  const e = E.p; await e.goto(U + 'games/tasks/'); await e.waitForTimeout(3500); if (await e.locator('.gcard').count()) { await e.locator('.gcard').first().click(); await e.waitForTimeout(1500); }
  check(await e.locator('.chore .go').count() === 3, 'each has a box to tap');
  check(await e.locator('.chore.later:has-text("Morning Steroids")').count() === 1, 'a window not open yet is faded');
  check(await e.locator('.chore:has-text("Morning Walk"):not(.miss):not(.later)').count() === 1, 'an open one is not');
  await e.screenshot({ path: 'win-list.png' });
  await e.locator('.chore:has-text("Morning Steroids") .ct').tap(); await e.waitForTimeout(900);
  const ct = await e.locator('#dChore').textContent();
  check(ct.includes('Outside its time') && ct.includes('no points'), 'outside its time, the page says no points');
  check(await e.locator('#dChore .links a').count() === 2 && await e.locator('#dChore .links a').first().getAttribute('target') === '_blank', 'links shown, opening outside the app');
  check(ct.includes('Dosage chart') && ct.includes('vets4pets.com'), 'label, or the site name when there is none');
  await e.screenshot({ path: 'win-chore.png' });
  await e.tap('#dChore [data-claim2]'); await e.waitForTimeout(600);
  check((await e.evaluate(() => [...document.querySelectorAll('#toasts *')].map(x => x.textContent).join(' '))).includes('no points'), 'done outside: the toast says no points');
  await e.waitForTimeout(900);
  check((await e.locator('#dChore .chcard').textContent()).includes('0 points, outside its time'), 'the card says 0 points, outside its time');
  await e.tap('#dChore [data-close]'); await e.waitForTimeout(800);
  await e.locator('.chore:has-text("Morning Walk") .ct').tap(); await e.waitForTimeout(900);
  check((await e.locator('#dChore').textContent()).includes('between'), 'inside its window: first to do it between … gets the points');
  await e.tap('#dChore [data-claim2]'); await e.waitForTimeout(1500);
  const d2 = (await (await fetch('http://localhost:8811/mock/dump')).json()).F.task_done;
  check(d2.find(d => d.task_id === st.id)?.points === 0 && d2.find(d => d.task_id !== st.id)?.points === 10, 'scores: 0 outside, 10 inside');
  // admin edits: window and links in the edit form
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000); if (await m.locator('.gcard').count()) { await m.locator('.gcard').first().click(); await m.waitForTimeout(1500); }
  await m.locator('.chore:has-text("Evening food") .ct').tap(); await m.waitForTimeout(900); await m.tap('[data-steps="edit"]'); await m.waitForTimeout(400);
  check(await m.locator('#chOpens').count() === 1 && await m.locator('#chLinks').count() === 1, 'the edit form has time and links');
  // v94: edits save as you type; a field that isn't right says why underneath and waits
  await m.fill('#chLinks', 'javascript:alert(1)'); await m.waitForTimeout(1000);
  check((await m.locator('[data-ferr="Links"]').textContent()).includes('doesn’t look right'), 'a bad link is refused, under the field');
  check(!(await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks.find(t => t.name === 'Evening food').links?.length, 'and nothing bad is saved');
  await m.fill('#chLinks', 'Feeding guide https://example.com/food'); await m.fill('#chOpens', '17:00'); await m.fill('#chCloses', '19:30'); await m.waitForTimeout(1200);
  await m.screenshot({ path: 'win-edit.png', fullPage: false });
  const ef = (await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks.find(t => t.name === 'Evening food');
  check(ef.opens === '17:00' && ef.closes === '19:30' && ef.links?.[0]?.label === 'Feeding guide', 'edits save the window and links as you go');
  await m.tap('#chDone'); await m.waitForTimeout(1200);
  check((await m.locator('#dChore .chmeta').textContent()).includes('17:00–19:30'), 'the page shows the new window');
  await m.tap('[data-steps="edit"]'); await m.waitForTimeout(600); await m.fill('#chOpens', ''); await m.fill('#chCloses', ''); await m.tap('#chDone'); await m.waitForTimeout(1500);
  check((await (await fetch('http://localhost:8811/mock/dump')).json()).F.tasks.find(t => t.name === 'Evening food').opens === null, 'clearing both times removes the window');
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
