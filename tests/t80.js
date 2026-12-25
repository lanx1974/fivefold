// v70: steps inside a task (habit stacking)
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
const addStep = async (m, n, o) => { await m.locator('dialog[open] [data-seadd]').last().click(); await m.waitForTimeout(250); await m.fill('#stWhat', n); if (o) await m.fill('#stOpen', o); await m.click('#stDone'); await m.waitForTimeout(300); };
const dropStep = async (m, i) => { await m.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'), null, { timeout: 5000 }).catch(() => {}); await m.locator(`[data-sei="${i}"]`).scrollIntoViewIfNeeded(); await m.waitForTimeout(350); await m.click(`[data-sei="${i}"]`, { timeout: 6000 }).catch(() => m.locator(`[data-sei="${i}"]`).evaluate(e => e.click()));   // headless Chromium sometimes hit-tests a scrolled full-screen dialog in the wrong place: then tap it directly   // scroll first, let it settle (the steps sit below the fold)
  await m.waitForTimeout(250); await m.click('#stDel', { timeout: 6000 }).catch(() => m.locator('#stDel').evaluate(e => e.click())); await m.waitForTimeout(300); await m.waitForFunction(() => !document.querySelector('#dStep[open]'), null, { timeout: 5000 }).catch(() => {}); await m.waitForTimeout(250); };   // the sheet can still be closing on a busy machine   // v94: one tap, with Undo
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Sam Steps'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500);
  await m.fill('#adWhat', 'Morning routine'); for (const x of ['Steroids', 'Food', 'Walk']) await addStep(m, x);
  await addStep(m, 'Food'); check(await m.locator('#dStep[open]').count() === 1 && (await m.locator('#stErr').textContent()).includes('already'), 'a repeated step is refused, and says why');
  await m.fill('#stWhat', ''); await m.click('#stDone'); await m.waitForTimeout(400);   // left empty, it adds nothing
  check((await m.locator('#adSted .stt').allTextContents()).join() === 'Steroids,Food,Walk', 'the + sheet lists the steps as they’re added');
  await m.click('#adGo'); await m.waitForTimeout(2000);
  let F = (await dump()).F; const T = F.tasks.find(t => t.name === 'Morning routine');
  check(JSON.stringify(T?.subtasks) === '["Steroids","Food","Walk"]', 'saved its steps: ' + JSON.stringify(T?.subtasks));
  const row = m.locator('.tl .chore:has-text("Morning routine")');
  check(await row.locator('.subs').count() === 0 && (await row.locator('[data-tfold]').textContent()) === '0/3', 'steps start folded, with a count and icon: 0/3');
  await row.locator('[data-tfold]').click(); await m.waitForTimeout(400);
  check((await row.locator('.subs.inl .sub').allTextContents()).join() === 'Steroids,Food,Walk' && !(await m.locator('#dChore').evaluate(d => d.open)), 'tap it: the checklist opens under it, not its page');
  await m.screenshot({ path: 'steps-today.png' });
  await row.locator('.sub', { hasText: 'Food' }).click(); await m.waitForTimeout(1200);
  F = (await dump()).F;
  check(F.task_steps.length === 1 && F.task_steps[0].step === 'Food', 'one step ticked');
  check(!F.task_done.some(d => d.task_id === T.id), 'part-done: the task isn’t');
  check(await m.locator('.dChore[open]').count() === 0 && !(await m.locator('#dChore').evaluate(d => d.open)), 'ticking a step doesn’t open the page');
  await m.reload(); await m.waitForTimeout(3500);
  check((await row.locator('.sub[aria-pressed=true]').allTextContents()).join() === 'Food', 'still ticked after a reload');
  check((await row.locator('[data-tfold]').getAttribute('aria-expanded')) === 'true', 'and still open: remembered');
  // its page
  await row.locator('.ct b').click(); await m.waitForTimeout(1500);
  check((await m.locator('#ch .mgsec:has-text("Steps")').textContent()).includes('1 of 3'), 'its page: Steps 1 of 3');
  await m.locator('#ch .sub', { hasText: 'Steroids' }).click(); await m.waitForTimeout(1200);
  check((await m.locator('#ch .mgsec:has-text("Steps")').textContent()).includes('2 of 3'), 'tick one there: 2 of 3');
  await m.screenshot({ path: 'steps-page.png' });
  // press and hold Walk's words, then drag it to the top (no grips anywhere)
  check(await m.locator('#ch .grip').count() === 0 && await m.locator('#ch .subs li[data-drag]').count() === 3, 'steps: no grips, each can be held');
  { const sq = await m.locator('#ch .subs li:has-text("Walk") i').boundingBox();   // holding the tick square doesn't lift it
    await m.mouse.move(sq.x + 5, sq.y + 5); await m.mouse.down(); await m.waitForTimeout(600);
    check(await m.locator('#ch li.lift').count() === 0, 'holding a step’s tick square doesn’t lift it'); await m.mouse.move(sq.x + 5, sq.y + 60); await m.mouse.up(); await m.waitForTimeout(1200); }
  F = (await dump()).F; check(JSON.stringify(F.tasks.find(t => t.id === T.id).subtasks) === '["Steroids","Food","Walk"]', 'still in the old order');
  if (await m.locator('#ch .sub[aria-pressed=true]', { hasText: 'Walk' }).count()) { await m.locator('#ch .sub', { hasText: 'Walk' }).click(); await m.waitForTimeout(1200); }   // the square's tap ticked it: put it back
  { const g = await m.locator('#ch .subs li:has-text("Walk") .sub > span').boundingBox(), top = await m.locator('#ch .subs li').first().boundingBox();
    await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await m.mouse.down(); await m.waitForTimeout(600);
    check(await m.locator('#ch li.lift').count() === 1, 'holding the words lifts it'); await m.mouse.move(g.x + g.width / 2, top.y + 4, { steps: 8 }); await m.mouse.up(); await m.waitForTimeout(1200); }
  F = (await dump()).F; check(JSON.stringify(F.tasks.find(t => t.id === T.id).subtasks) === '["Walk","Steroids","Food"]', 'hold and drag a step: saved in its new order: ' + JSON.stringify(F.tasks.find(t => t.id === T.id).subtasks));
  check((await m.locator('#ch .sub').allTextContents()).join() === 'Walk,Steroids,Food' && (await m.locator('#ch .sub[aria-pressed=true]').allTextContents()).join() === 'Steroids,Food', 'and today’s ticks go with their steps');
  await m.screenshot({ path: 'steps-drag.png' });
  await m.locator('#ch .sub', { hasText: 'Food' }).click(); await m.waitForTimeout(1200);
  F = (await dump()).F; check(F.task_steps.map(r => r.step).join() === 'Steroids', 'untick one: ' + F.task_steps.map(r => r.step).join());
  // the task itself, without every step
  await m.click('[data-claim2]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.task_done.some(d => d.task_id === T.id), 'Done works with steps left');
  await m.keyboard.press('Escape'); await m.waitForTimeout(800);
  check((await row.locator('small').first().textContent()).includes('1/3') && await row.locator('.stepsn .li').count() === 1 && await row.locator('.subs').count() === 0, 'done part-way: Today says 1/3 with the icon: ' + await row.locator('small').first().textContent());
  // undo, then finish the steps: the task goes done by itself
  await row.locator('[data-undo]').click(); await m.waitForTimeout(200); await row.locator('[data-undo]').click(); await m.waitForTimeout(2000);
  check(!(await dump()).F.task_done.some(d => d.task_id === T.id), 'undone');
  await row.locator('.sub', { hasText: 'Food' }).click(); await m.waitForTimeout(1200);
  await row.locator('.sub', { hasText: 'Walk' }).click(); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.task_done.some(d => d.task_id === T.id && d.player_id), 'the last step ticks the task too');
  check(await row.locator('.tick').count() === 1, 'and Today shows it done');
  // edit the steps: ticks on steps that stay, stay
  await row.locator('.ct b').click(); await m.waitForTimeout(1500);
  await m.click('[data-steps=edit]'); await m.waitForTimeout(400);
  check((await m.locator('#chSted .stt').allTextContents()).join() === 'Walk,Steroids,Food' && await m.locator('#chSubs').count() === 0, 'Edit lists the steps (no text box)');
  await m.click('[data-sei="2"]'); await m.waitForTimeout(250); check((await m.locator('#stWhat').inputValue()) === 'Food' && (await m.locator('#stpH').textContent()) === 'Step 3 of 3', 'tap a step: its own sheet');
  await m.fill('#stWhat', 'Swim'); await m.waitForTimeout(900);   // v94: saves as you type
  F = (await dump()).F; check(JSON.stringify(F.tasks.find(t => t.id === T.id).subtasks) === '["Walk","Steroids","Swim"]', 'the step saves as you type');
  await m.click('#stDone'); await m.waitForTimeout(500); await m.click('#chDone'); await m.waitForTimeout(2000);
  F = (await dump()).F; check(JSON.stringify(F.tasks.find(t => t.id === T.id).subtasks) === '["Walk","Steroids","Swim"]', 'saved new steps');
  check((await m.locator('#ch .sub[data-on=true], #ch .sub[aria-pressed=true]').allTextContents()).join() === 'Walk,Steroids', 'reordered ones keep today’s ticks');
  await m.click('[data-steps=edit]'); await m.waitForTimeout(400); for (let k = 0; k < 3; k++) await dropStep(m, 0); await m.click('#chDone'); await m.waitForTimeout(2000);
  F = (await dump()).F; check(F.tasks.find(t => t.id === T.id).subtasks === null && await m.locator('#ch .subs').count() === 0, 'emptied: no steps');
  await m.click('[data-steps=edit]'); await m.waitForTimeout(400); await addStep(m, 'A'); await addStep(m, 'B'); await m.click('#chDone'); await m.waitForTimeout(2000);
  await m.keyboard.press('Escape'); await m.waitForTimeout(800);
  // By group: sections fold to a summary
  await m.evaluate(async () => { const g = await Core.api('rpc/start_own', { method: 'POST', body: JSON.stringify({ p_name: 'Second' }) });
    await Core.api('tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify([{ group_id: g, name: 'Stretch', points: 10 }, { group_id: g, name: 'Read', points: 10 }]) }); });
  await m.reload(); await m.waitForTimeout(3500); await m.click('[data-nowby=group]'); await m.waitForTimeout(500);
  check(await m.locator('[data-gfold]').count() === 2, 'By group: each group has a fold button');
  await m.locator('[data-gfold]', { hasText: 'Second' }).click(); await m.waitForTimeout(400);
  check(await m.locator('.chore:has-text("Stretch")').count() === 0 && (await m.locator('[data-gfold]', { hasText: 'Second' }).textContent()).includes('2 left'), 'folded: its tasks hide, summary shows: ' + await m.locator('[data-gfold]', { hasText: 'Second' }).textContent());
  check(await m.locator('.chore:has-text("Morning routine")').count() === 1, 'the other group stays open');
  check(await m.locator('.glist').count() === 0 && await m.locator('.fh', { hasText: 'groups' }).count() === 0, 'By group: no repeated list of groups underneath');
  check(await m.locator('.nowg .gopen').count() === 2, 'each section has Open instead');
  await m.click('[data-nowby=time]'); await m.waitForTimeout(400);
  check(await m.locator('.glist .gcard').count() === 2, 'By time keeps the list');
  await m.click('[data-nowby=group]'); await m.waitForTimeout(400);
  await m.locator('.nowg .gopen').last().click(); await m.waitForTimeout(1500);
  check(m.url().includes('#g='), 'Open goes into the group');
  await m.goBack(); await m.waitForTimeout(1500);
  await m.screenshot({ path: 'fold.png' });
  await m.reload(); await m.waitForTimeout(3500);
  check(await m.locator('.chore:has-text("Stretch")').count() === 0, 'remembered after a reload');
  // your own order: press and hold Second's heading, drag it above Just me
  const order = () => m.$$eval('.gsec [data-gfold] > span', x => x.map(e => e.textContent));
  const o1 = await order(); check(await m.locator('.grip').count() === 0 && await m.locator('.gsec[data-drag]').count() === 2, 'no grips; each section can be held: ' + o1.join(', '));
  const g = await m.locator('.gsec', { hasText: o1[1] }).locator('[data-gfold] > span').boundingBox(), top = await m.locator('.gsec').first().boundingBox();
  await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await m.mouse.down(); await m.waitForTimeout(150);
  check(await m.locator('#fam.gdrag').count() === 0, 'a short press hasn’t lifted it yet'); await m.waitForTimeout(450);
  check(await m.locator('#fam.gdrag').count() === 1, 'while dragging, sections fold to their headings');
  for (let i = 1; i <= 8; i++) { await m.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - (g.y - top.y + 30) * i / 8); await m.waitForTimeout(30); }
  await m.mouse.up(); await m.waitForTimeout(500);
  check(await m.locator('#fam.gdrag').count() === 0 && await m.locator('.chore:has-text("Stretch")').count() === 0, 'letting go doesn’t also fold or open it');
  const o2 = await order(); check(o2[0] === o1[1] && o2[1] === o1[0], 'dropped: the order is swapped: ' + o2.join(', '));
  await m.reload(); await m.waitForTimeout(3500);
  check((await order()).join() === o2.join() && await m.locator('.chore:has-text("Stretch")').count() === 0, 'the order stays after a reload, folds too');
  await m.screenshot({ path: 'gorder.png' });
  await m.locator('[data-gfold]', { hasText: 'Second' }).click(); await m.waitForTimeout(400);
  check(await m.locator('.chore:has-text("Stretch")').count() === 1, 'and opens again');
  await m.click('[data-nowby=time]'); await m.waitForTimeout(400);
  // no signal
  await row.locator('[data-undo]').click(); await m.waitForTimeout(200); await row.locator('[data-undo]').click(); await m.waitForTimeout(2000);
  await c.setOffline(true); await m.waitForTimeout(500);
  await row.locator('.sub', { hasText: 'A' }).click(); await m.waitForTimeout(600);
  check((await m.locator('#toasts').textContent()).includes('Steps need a signal'), 'no signal: steps say so');
  await c.setOffline(false);
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
