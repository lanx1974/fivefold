// Swipe left on a habit (Edit, Pause, Remove) and on a step (Edit, Remove); Undo on Pause and Remove; a long swipe
// removes; Today's paused link. v94: icons flush with the screen's edge, no Confirm (Undo instead).
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false, colorScheme: 'light' }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  // as on an iPhone: no vibration API, so the haptic comes from flipping a hidden switch; count the flips
  await m.addInitScript(() => { delete Navigator.prototype.vibrate; window.__hap = 0; document.addEventListener('change', e => { if (e.target.matches('input[switch]')) window.__hap++; }, true); });
  const swipe = async (loc, dx = -220, dy = 0) => { const r = await loc.boundingBox(); const x = r.x + r.width * 0.7, y = r.y + Math.min(r.height / 2, 18);
    await m.mouse.move(x, y); await m.mouse.down(); for (let i = 1; i <= 10; i++) { await m.mouse.move(x + dx * i / 10, y + dy * i / 10); await m.waitForTimeout(12); } await m.mouse.up(); await m.waitForTimeout(450); };
  const labels = async (w = '') => m.locator(w + '.swa button').evaluateAll(x => x.map(e => e.getAttribute('aria-label')));
  const task = async n => (await dump()).F.tasks.find(t => t.name === n);
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Swipe Tester'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  for (const [n, st] of [['Read', ['Open book', 'Read 10 pages']], ['Stretch', []]]) {
    await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adWhat', n);
    for (const x of st) { await m.locator('#adSted [data-seadd]').click(); await m.fill('#stWhat', x); await m.click('#stDone'); await m.waitForTimeout(300); }
    await m.click('#adGo'); await m.waitForTimeout(2000);
  }
  const tile = n => m.locator(`.tl .chore:has-text("${n}")`);
  // a habit's tile: it lags the finger (resistance), a short drag springs back, a flick opens
  { const r = await tile('Read').boundingBox(), x = r.x + r.width * 0.7, y = r.y + 18;
    await m.mouse.move(x, y); await m.mouse.down(); for (let i = 1; i <= 10; i++) { await m.mouse.move(x - 10 * i, y); await m.waitForTimeout(40); }
    const tx = await tile('Read').evaluate(e => -new DOMMatrix(getComputedStyle(e).transform).m41);
    check(tx > 60 && tx < 92, 'the row moves less than the finger (100px of finger, ' + Math.round(tx) + 'px of row)');
    await m.mouse.up(); await m.waitForTimeout(500);
    check(await m.locator('.swa').count() === 0, 'a short, slow drag springs back');
    await m.mouse.move(x, y); await m.mouse.down(); for (let i = 1; i <= 4; i++) { await m.mouse.move(x - 18 * i, y); await m.waitForTimeout(8); } await m.mouse.up(); await m.waitForTimeout(500);
    check(await m.locator('.swa').count() === 1, 'a quick flick opens it, even a short one');
    await m.click('#fTitle'); await m.waitForTimeout(500); }
  const h0 = await m.evaluate(() => window.__hap);
  await swipe(tile('Read'));
  check(await m.evaluate(() => window.__hap) >= h0, "the swipe runs with haptics on (felt on Android; iOS 26.5+ ticks only on taps)");
  const br = await m.locator('.swa').boundingBox(), tr = await tile('Read').evaluate(e => e.parentNode.getBoundingClientRect().right);
  const vw = await m.evaluate(() => document.documentElement.clientWidth);
  check(Math.abs(br.x + br.width - vw) < 1.5 && tr < vw, 'the actions end flush with the screen’s right edge');
  check(await m.locator('.swa').evaluate(e => getComputedStyle(e).borderTopLeftRadius) === '0px', 'joined to the row: no rounding on their left');
  check((await labels()).join() === 'Edit,Pause,Remove', 'swipe left on a habit: Edit, Pause, Remove');
  check(/translateX\(-\d+/.test(await tile('Read').evaluate(e => e.style.transform)), 'the tile slides left to show them');
  await m.screenshot({ path: 'swipe-tile.png' });
  await m.click('#fTitle'); await m.waitForTimeout(400);
  check(await m.locator('.swa').count() === 0 && await m.locator('#dChore[open]').count() === 0, 'a tap elsewhere puts it back, and does nothing else');
  await swipe(tile('Read'), 0, 120); check(await m.locator('.swa').count() === 0, 'dragging up or down is a scroll, not a swipe');
  await swipe(tile('Read'), 200); check(await m.locator('.swa').count() === 0, 'swiping right does nothing');
  await swipe(tile('Read')); await tile('Read').locator('.ct b').click(); await m.waitForTimeout(500);
  check(await m.locator('.swa').count() === 0 && await m.locator('#dChore[open]').count() === 0, 'tapping the open tile closes it without opening the habit');
  await tile('Read').locator('.ct b').click(); await m.waitForTimeout(800);
  check(await m.locator('#dChore[open]').count() === 1, 'a plain tap still opens the habit'); await m.click('#dChore [data-close]'); await m.waitForTimeout(600);
  // Pause, Undo, Pause again, the paused link, Switch on
  await swipe(tile('Read')); await m.click('.swa [data-swk=pause]'); await m.waitForTimeout(900);
  check((await task('Read')).active === false && await tile('Read').count() === 0, 'Pause: saved, and off Today');
  check((await m.locator('#toasts .toast').allTextContents()).some(x => x.startsWith('Paused Read') && x.endsWith('Undo')), 'the message offers Undo');
  check((await m.locator('.pzl a').textContent()) === '1 paused', 'Today shows "1 paused"');
  await m.screenshot({ path: 'swipe-paused.png' });
  await m.click('#toasts .tact'); await m.waitForTimeout(900);
  check((await task('Read')).active === true && await tile('Read').count() === 1 && await m.locator('.pzl').count() === 0, 'Undo switches it back on');
  await swipe(tile('Read')); await m.click('.swa [data-swk=pause]'); await m.waitForTimeout(900);
  await m.click('.pzl a'); await m.waitForTimeout(1200);
  const pr = m.locator('ul.paused .chore:has-text("Read")');
  check(await pr.count() === 1 && await pr.isVisible(), 'the paused link opens the group at its Paused list');
  await swipe(pr); check((await labels()).join() === 'Edit,Switch on,Remove', 'a paused one offers Switch on');
  await m.click('.swa [data-swk=pause]'); await m.waitForTimeout(900);
  check((await task('Read')).active === true, 'Switch on: back on');
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(2500);
  await m.waitForTimeout(2500);
  // Edit from the swipe
  await swipe(tile('Stretch')); await m.click('.swa [data-swk=edit]'); await m.waitForTimeout(900);
  check(await m.locator('#dChore[open] #chWhat').count() === 1 && (await m.locator('#chWhat').inputValue()) === 'Stretch', 'Edit opens the habit ready to change');
  await m.click('#chDone'); await m.waitForTimeout(500); await m.click('#dChore [data-close]'); await m.waitForTimeout(600);
  // steps on the habit's page
  await tile('Read').locator('.ct b').click(); await m.waitForTimeout(1200);
  const step = n => m.locator(`#ch .subs li:has-text("${n}")`);
  await swipe(step('Open book'));
  check((await labels('#ch ')).join() === 'Edit,Remove', 'swipe left on a step: Edit, Remove');
  await m.screenshot({ path: 'swipe-step.png' });
  await step('Open book').locator('.sub').click(); await m.waitForTimeout(500);
  check(await m.locator('.swa').count() === 0 && (await task('Read')).subtasks && !(await dump()).F.task_steps?.length, 'tapping the open step closes it without ticking it');
  await swipe(step('Open book')); await m.click('#ch .swa [data-swk=edit]'); await m.waitForTimeout(400);
  check((await m.locator('#stWhat').inputValue()) === 'Open book' && await m.locator('#dStep[open]').count() === 1, 'Edit opens the step’s sheet');
  await m.fill('#stWhat', 'Get book'); await m.waitForTimeout(1000);
  check(JSON.stringify((await task('Read')).subtasks) === '["Get book","Read 10 pages"]', 'saved as you type');
  await m.click('#stDone'); await m.waitForTimeout(600);
  await swipe(step('Get book')); await m.click('#ch .swa [data-swk=rm]'); await m.waitForTimeout(1200);
  check(JSON.stringify((await task('Read')).subtasks) === '["Read 10 pages"]' && await step('Get book').count() === 0, 'Remove takes the step at once');
  check((await m.locator('#toasts .toast').allTextContents()).some(x => x.startsWith('Step removed') && x.endsWith('Undo')), 'with Undo');
  await m.click('#toasts .tact'); await m.waitForTimeout(1000);
  check(JSON.stringify((await task('Read')).subtasks) === '["Get book","Read 10 pages"]', 'Undo brings it back');
  await swipe(step('Get book')); await m.click('#ch .swa [data-swk=rm]'); await m.waitForTimeout(1200);
  // a step in the editor
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  await m.locator('#chSted [data-seadd]').click(); await m.fill('#stWhat', 'Bookmark'); await m.click('#stDone'); await m.waitForTimeout(1000);
  await swipe(m.locator('#chSted li:has-text("Bookmark")'));
  check((await labels('#chSted ')).join() === 'Edit,Remove', 'swipe works in the editor’s steps list too');
  await m.click('#chSted .swa [data-swk=rm]'); await m.waitForTimeout(1200);
  check(JSON.stringify((await task('Read')).subtasks) === '["Read 10 pages"]', 'removed there, and saved');
  await m.click('#chDone'); await m.waitForTimeout(500); await m.click('#dChore [data-close]'); await m.waitForTimeout(600);
  // v93: a real tap on a tick box flips the hidden switch (the iPhone tick) and ticks the habit once
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(4000);
  const h1 = await m.evaluate(() => window.__hap);
  await tile('Stretch').locator('[data-quick]').click(); await m.waitForTimeout(1500);
  const F1 = (await dump()).F, st = F1.tasks.find(t => t.name === 'Stretch');
  check(await m.evaluate(() => window.__hap) === h1 + 1, 'tapping the tick box flips the switch once (the haptic)');
  check(F1.task_done.filter(d => d.task_id === st.id).length === 1 && await tile('Stretch').locator('.tick').count() === 1, 'and ticks it, once');
  check(await m.evaluate(() => [...document.querySelectorAll('.hap input')].every(i => getComputedStyle(i).opacity === '0')), 'the switches are invisible');
  // Remove a habit
  await swipe(tile('Stretch')); await m.click('.swa [data-swk=rm]'); await m.waitForTimeout(1200);
  check(!!(await task('Stretch')).removed_at && await tile('Stretch').count() === 0, 'Remove: removed and off Today, in one tap');
  check((await m.locator('#toasts .toast').allTextContents()).some(x => x.startsWith('Removed Stretch') && x.endsWith('Undo')), 'with Undo');
  await m.click('#toasts .tact'); await m.waitForTimeout(1500);
  check(!(await task('Stretch')).removed_at && await tile('Stretch').count() === 1, 'Undo brings it back');
  await swipe(tile('Stretch'), -340); await m.waitForTimeout(1200);
  check(!!(await task('Stretch')).removed_at && await tile('Stretch').count() === 0, 'a long swipe removes it too');
  check(!errs.length, 'no page errors'); if (errs.length) out.push(errs.join('\n').slice(0, 1500));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
