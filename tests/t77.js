// v64: Today as the app, + for everyone (own group, suggestions), open label, running late, fresh start, points off, owner settings
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => new Date(Date.now() + m * 60000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const day = n => { const d = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const ctx = async (name) => { const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const p = await c.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.stack));
    await p.goto(U); await p.waitForTimeout(3000); await p.fill('#nmReal', name); await p.click('#nmGo'); await p.waitForTimeout(1500);
    const nm = await p.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name); const id = Object.values((await dump()).players).find(x => x.name === nm).id; return { p, nm, id }; };
  const P = await ctx('Pat Person'), m = P.p;
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  check((await m.locator('#fTitle').textContent()) === 'Today', 'the page is called Today');
  check((await m.locator('.fempty').textContent()).includes('Tap + to add your first habit') && await m.locator('#bAdd').isVisible(), 'a newcomer is told to tap +, and + is there');
  check(await m.locator('#bManage').count() === 0 && await m.locator('#fFoot').isHidden(), 'no Manage for a member, no bar at the foot');
  // + : the first one starts your own group
  await m.click('#bAdd'); await m.waitForTimeout(500);
  check((await m.locator('#adIn').inputValue()) === 'new' && (await m.locator('#adWhy').textContent()).includes('Only you see it'), 'the first + offers a group of your own');
  await m.fill('#adName', 'Read 10 pages'); await m.click('#adGo'); await m.waitForTimeout(2000);
  let F = (await dump()).F;
  const own = F.groups.find(g => g.owner === P.id);
  check(own && own.points === false && F.tasks.some(t => t.name === 'Read 10 pages' && t.group_id === own.id && t.active), 'it made the group and the habit');
  check((await m.locator('.tl .chore .ct b').allTextContents()).join() === 'Read 10 pages' && (await m.locator('.tl .chore small').first().textContent()) === 'any time before midnight', 'it’s on Today, no points: ' + await m.locator('.tl .chore small').first().textContent());
  check((await m.locator('.gcard small').textContent()).startsWith('Just you'), 'the group says it’s just you');
  await m.click('#bAdd'); await m.waitForTimeout(500);
  const W = { o: uk(-30), c: uk(40) };
  check((await m.locator('#adIn option').count()) === 1 && (await m.locator('#adIn').inputValue()) === own.id, 'the next + goes into it');
  await m.fill('#adName', 'Walk'); await m.fill('#adOpens', W.o); await m.fill('#adCloses', W.c); await m.click('#adGo'); await m.waitForTimeout(2000);
  check((await m.locator('.chore:has-text("Walk") .tm').textContent()) === 'open', 'an open one says open on the left');
  check((await m.locator('.chore:has-text("Walk") small').textContent()).includes('closes in'), 'and when it closes under it');
  // running late
  await m.click('#bLate'); await m.waitForTimeout(300);
  check(await m.locator('.latep').count() === 1 && await m.locator('#lateGo[disabled]').count() === 1, 'Running late opens a panel');
  await m.click('[data-late="60"]'); await m.waitForTimeout(300);
  check((await m.locator('.latel').textContent()).includes(`Walk ${W.o}–${W.c} →`), 'with a preview: ' + await m.locator('.latel').textContent());
  await m.screenshot({ path: 'late.png' });
  await m.click('#lateGo'); await m.waitForTimeout(1800);
  F = (await dump()).F;
  check(F.task_shift.length === 1 && F.task_shift[0].minutes === 60, 'it moves it an hour, for today');
  check((await m.locator('.chore:has-text("Walk") small').textContent()).includes('moved 1 h later') && await m.locator('.chore.later:has-text("Walk")').count() === 1, 'the row says so, and it now opens later');
  // owner settings and editing their own
  await m.locator('.gcard').click(); await m.waitForTimeout(1800);
  check(await m.locator('#fam #bOwn').count() === 1 && await m.locator('.tabs.view').count() === 0, 'your own group has its settings at its foot');
  await m.click('#bOwn'); await m.waitForTimeout(400); await m.fill('#owName', 'Mornings'); await m.click('#owRen'); await m.waitForTimeout(800);
  await m.click('[data-oword="routines"]'); await m.waitForTimeout(800);
  F = (await dump()).F; check(F.groups.find(g => g.id === own.id).name === 'Mornings' && F.groups.find(g => g.id === own.id).word === 'routines', 'rename it and pick its word');
  await m.click('#dOwn [data-close]'); await m.waitForTimeout(400);
  await m.locator('.chore:has-text("Read 10 pages") .ct').click(); await m.waitForTimeout(900);
  check(await m.locator('#chMore').isVisible() && !(await m.locator('#ch .chmeta').textContent()).includes('points'), 'you edit your own; no points shown');
  await m.click('#dChore [data-steps=edit]'); await m.waitForTimeout(300);
  check(await m.locator('#chPts').count() === 0, 'no points box where there are no points');
  await m.click('[data-steps=remove]'); await m.waitForTimeout(1500);   // v94: one tap, with Undo
  F = (await dump()).F; check(!!F.tasks.find(t => t.name === 'Read 10 pages').removed_at && (await m.locator('#toasts').textContent()).includes('Undo'), 'and remove it (one tap, with Undo)');
  // yesterday and a fresh start
  const T2 = F.tasks.find(t => t.name === 'Walk');
  await fetch('http://localhost:8811/mock/push', { method: 'POST', body: JSON.stringify({ table: 'task_done', rows: [], patch: [[T2.id, { created_at: day(-3) + 'T08:00:00Z' }]] }) });
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  check((await m.locator('.yday').textContent()).includes('1 missed') && await m.locator('[data-fresh]').count() === 1, 'yesterday’s miss, with Fresh start');
  await m.click('[data-fresh]'); await m.waitForTimeout(400);
  // v94: the fresh start is a small card (.ydcard), not a timeline row
  check((await m.locator('.ydcard b').textContent()) === 'Fresh start' && await m.locator('.yday.bad').count() === 0, 'Fresh start puts it behind you');
  await m.reload(); await m.waitForTimeout(3000);
  check((await m.locator('.ydcard b').textContent()) === 'Fresh start', 'for the rest of today');
  // a shared group: the admin runs it; a member suggests
  const A = await ctx('Ada Admin'); await fetch('http://localhost:8811/mock/admin?name=' + encodeURIComponent(A.nm));
  const a = A.p; await a.goto(U + 'games/tasks/'); await a.waitForTimeout(3500);
  await a.click('#bMore'); await a.waitForTimeout(200); check(await a.locator('#more #bManage').count() === 1, 'the admin finds Manage in •••'); await a.click('#bMore');
  await a.click('#bManage'); await a.waitForTimeout(800);
  check(!(await a.locator('#mg').textContent()).includes('Mornings'), 'the admin can’t see Pat’s own group');
  await a.fill('#mgGName', 'Family'); await a.click('#mgGAdd'); await a.waitForTimeout(1200);
  await a.fill('#mgTName', 'Bins'); await a.click('#mgTAdd'); await a.waitForTimeout(800);
  await a.click('#dManage [data-close]');
  F = (await dump()).F; const fam = F.groups.find(g => g.name === 'Family');
  await fetch('http://localhost:8811/mock/push', { method: 'POST', body: JSON.stringify({ table: 'group_members', rows: [{ group_id: fam.id, player_id: P.id, nickname: null }, { group_id: fam.id, player_id: A.id, nickname: null }] }) });
  await m.reload(); await m.waitForTimeout(3000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.selectOption('#adIn', fam.id); await m.waitForTimeout(200);
  check((await m.locator('#adGo').textContent()) === 'Suggest it' && (await m.locator('#adWhy').textContent()).includes('admins'), 'in a shared group, + suggests (to the admins, v111)');
  await m.fill('#adName', 'Pizza night'); await m.click('#adGo'); await m.waitForTimeout(1800);
  F = (await dump()).F; const sg = F.tasks.find(t => t.name === 'Pizza night');
  check(sg && !sg.active && sg.suggested_by === P.id, 'saved off, as Pat’s suggestion');
  await m.locator('.gcard:has-text("Family")').click(); await m.waitForTimeout(1500);
  check((await m.locator('.sugw').textContent()).includes('Pizza night') && (await m.locator('.tl .chore .ct b').allTextContents()).join() === 'Bins', 'Pat sees it waiting, not on the list');
  await a.reload(); await a.waitForTimeout(3000);
  check((await a.locator('#bManage').textContent()).includes('1 suggestion waiting'), 'the admin sees there’s one to look at');
  await a.click('#bManage'); await a.waitForTimeout(800);
  check((await a.locator('#mg').textContent()).includes('From ' + P.nm), 'Manage lists it with who suggested it');
  await a.click('[data-sok]'); await a.waitForTimeout(1200);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Pizza night').active, 'Add it switches it on');
  await a.click('[data-gpts="0"]'); await a.waitForTimeout(1200);
  F = (await dump()).F; check(F.groups.find(g => g.name === 'Family').points === false, 'points can be switched off for a group');
  await a.click('#dManage [data-close]');
  await m.reload(); await m.waitForTimeout(3000);
  check(await m.locator('.tl .chore .ct b').allTextContents().then(x => x.join() === 'Bins,Pizza night') && !(await m.locator('#fam').textContent()).includes('point'), 'Pat sees it added, and no points anywhere: ' + await m.locator('.tl .chore .ct b').allTextContents());
  await m.screenshot({ path: 'v64-group.png' });
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000); await m.screenshot({ path: 'v64-today.png' });
  console.log(out.join('\n')); console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page errors');
  await b.close();
})();
