// v89: steps one at a time: a link per step, a step page, add from the habit page, moving steps keeps their links
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
const addStep = async (m, n, o) => { await m.locator('dialog[open] [data-seadd], dialog[open] [data-seaddp]').last().click(); await m.waitForTimeout(250); await m.fill('#stWhat', n); if (o) await m.fill('#stOpen', o); await m.click('#stDone'); await m.waitForTimeout(400); };
(async () => { const out = []; try {
  const b = await chromium.launch(), errs = []; global.B = b; const check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Link Steps'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adWhat', 'Wind down');
  await addStep(m, 'Tidy desk'); await addStep(m, 'Listen to my book', 'https://www.audible.co.uk/pd/Some-Book');
  await m.locator('dialog[open] [data-seadd]').click(); await m.fill('#stWhat', 'Bad link'); await m.fill('#stOpen', 'javascript:alert(1)'); await m.click('#stDone'); await m.waitForTimeout(300);
  check(await m.locator('#dStep[open]').count() === 1, 'a bad link keeps the step page open');
  await m.fill('#stWhat', ''); await m.click('#stDone'); await m.waitForTimeout(300);   // v94: a new step left empty adds nothing
  check((await m.locator('#adSted .stt').allTextContents()).join() === 'Tidy desk,Listen to my book' && (await m.locator('#adSted .sto').textContent()) === 'Audible', 'the list shows each step, and Audible on the one with a link');
  await m.screenshot({ path: 'steps-editor.png' });
  await m.click('#adGo'); await m.waitForTimeout(2000);
  let F = (await dump()).F, T = F.tasks.find(t => t.name === 'Wind down');
  check(JSON.stringify(T.subtasks) === '["Tidy desk","Listen to my book"]' && JSON.stringify(T.step_links) === '[null,"https://www.audible.co.uk/pd/Some-Book"]', 'saved: steps and a link for the second: ' + JSON.stringify(T.step_links));
  // the habit page: the link on its step, separate from ticking
  const row = m.locator('.tl .chore:has-text("Wind down")');
  await row.locator('.ct b').click(); await m.waitForTimeout(1500);
  const pill = m.locator('#ch .subs li:has-text("Listen") .launchb');
  check(await pill.count() === 1 && (await pill.textContent()) === 'Audible' && await m.locator('#ch .subs li:has-text("Tidy") .launchb').count() === 0, 'habit page: an Audible pill on that step only');
  const [pop] = await Promise.all([c.waitForEvent('page', { timeout: 4000 }).catch(() => null), pill.click()]); await m.waitForTimeout(800); if (pop) await pop.close();
  F = (await dump()).F; check(!!pop && !(F.task_steps || []).length, 'tapping it opens the link and doesn’t tick the step');
  await m.screenshot({ path: 'steps-links.png' });
  // add one straight from the habit's page, with a Shortcut
  await addStep(m, 'Lights low', 'Bedtime lights');
  F = (await dump()).F; T = F.tasks.find(t => t.name === 'Wind down');
  check(JSON.stringify(T.subtasks) === '["Tidy desk","Listen to my book","Lights low"]' && T.step_links[2] === 'shortcuts://run-shortcut?name=Bedtime%20lights', 'Add a step on the habit page saves straight away, Shortcut and all');
  check((await m.locator('#ch .subs li:has-text("Lights low") .launchb').textContent()) === 'Run', 'its pill: Run');
  // move the Audible step to the top on the page: its link goes with it
  const g = await m.locator('#ch .subs li:has-text("Listen") .sub > span').boundingBox(), top = await m.locator('#ch .subs li').first().boundingBox();
  await m.mouse.move(g.x + 10, g.y + g.height / 2); await m.mouse.down(); await m.waitForTimeout(600); await m.mouse.move(g.x + 10, top.y + 3, { steps: 8 }); await m.mouse.up(); await m.waitForTimeout(1500);
  F = (await dump()).F; T = F.tasks.find(t => t.name === 'Wind down');
  check(T.subtasks[0] === 'Listen to my book' && T.step_links[0] === 'https://www.audible.co.uk/pd/Some-Book' && T.step_links[1] === null, 'moved on the page: the link moves with its step: ' + JSON.stringify(T.step_links));
  // edit: change a step's link, move in the editor, save. Steps tapped quickly one after another (0.3 s): the
  // closing sheet must not shut the next one or lose its change (fixed in v96)
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  check((await m.locator('#chSted .stt').allTextContents()).join() === 'Listen to my book,Tidy desk,Lights low', 'editor lists them in order');
  await m.click('#chSted [data-sei="1"]'); await m.waitForTimeout(250); await m.fill('#stOpen', 'https://open.spotify.com/playlist/abc'); await m.click('#stDone'); await m.waitForTimeout(300);
  await m.click('#chSted [data-sei="0"]'); await m.waitForTimeout(250);
  check((await m.locator('#stOpen').inputValue()) === 'https://www.audible.co.uk/pd/Some-Book', 'the step page shows its link'); await m.fill('#stOpen', ''); await m.click('#stDone'); await m.waitForTimeout(300);
  await m.waitForTimeout(600);   // let the sheet finish shrinking away before pressing and holding
  const e1 = await m.locator('#chSted li[data-se="2"] .stt').boundingBox(), e0 = await m.locator('#chSted li[data-se="0"]').boundingBox();
  await m.mouse.move(e1.x + 10, e1.y + e1.height / 2); await m.mouse.down(); await m.waitForTimeout(600); await m.mouse.move(e1.x + 10, e0.y + 3, { steps: 8 }); await m.mouse.up(); await m.waitForTimeout(500);
  check((await m.locator('#chSted .stt').allTextContents()).join() === 'Lights low,Listen to my book,Tidy desk' && await m.locator('#dStep[open]').count() === 0, 'press and hold moves a step in the editor (and doesn’t open it)');
  await m.click('[data-steps=save]'); await m.waitForTimeout(2000);
  F = (await dump()).F; T = F.tasks.find(t => t.name === 'Wind down');
  check(JSON.stringify(T.subtasks) === '["Lights low","Listen to my book","Tidy desk"]' && JSON.stringify(T.step_links) === '["shortcuts://run-shortcut?name=Bedtime%20lights",null,"https://open.spotify.com/playlist/abc"]', 'saved with the habit: ' + JSON.stringify(T.step_links));
  // on Today: the checklist under the row shows the pills too
  await m.click('#dChore [data-close]'); await m.waitForTimeout(800);
  await row.locator('[data-tfold]').click(); await m.waitForTimeout(400);
  check((await row.locator('.subs.inl .launchb').allTextContents()).join() === 'Run,Spotify', 'Today’s checklist: Run and Spotify pills');
  await m.screenshot({ path: 'steps-today.png' });
  console.log(errs.join('\n') || 'no page errors'); } catch (e) { console.log('STOPPED: ' + e.message.split('\n')[0]); } out.forEach(x => console.log(x)); await global.B?.close();
})();
