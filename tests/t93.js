// v90: a step's app link saves (audible://), errors show on the step page, Save, messages show over sheets, x-callback-url
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false, colorScheme: 'dark' }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'App Links'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adWhat', 'Evening');
  await m.locator('#adSted [data-seadd]').click(); await m.fill('#stWhat', 'Play Audiobook'); await m.click('#stDone'); await m.waitForTimeout(300);
  await m.click('#adGo'); await m.waitForTimeout(2000);
  // as in the recording: open the habit, Edit, tap the step, type audible://, tap the button
  await m.locator('.tl .chore:has-text("Evening") .ct b').click(); await m.waitForTimeout(1500);
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  await m.click('#chSted [data-sei="0"]'); await m.waitForTimeout(300);
  check((await m.locator('#stDone').textContent()) === 'Done' && (await m.locator('#stp').textContent()).includes('Changes save as you type'), 'v94: the step sheet saves as you type and says so; Done closes it');
  await m.fill('#stOpen', 'javascript:alert(1)'); await m.click('#stDone'); await m.waitForTimeout(400);
  check(await m.locator('#stErr').isVisible() && (await m.locator('#stErr').textContent()).includes('can’t be used') && await m.locator('#dStep[open]').count() === 1, 'a refused link says why, right on the step page');
  await m.screenshot({ path: 'step-err.png' });
  await m.fill('#stOpen', 'audible://'); await m.click('#stDone'); await m.waitForTimeout(500);
  const toastNow = { host: await m.evaluate(() => document.getElementById('toasts').closest('dialog')?.id), msgs: await m.locator('#toasts .toast').allTextContents() };
  await m.waitForTimeout(1000);
  let F = (await dump()).F, T = F.tasks.find(t => t.name === 'Evening');
  check(JSON.stringify(T.step_links) === '["audible://"]', 'audible:// saved straight away, without the habit’s Save: ' + JSON.stringify(T.step_links));
  check(await m.locator('#dStep[open]').count() === 0 && (await m.locator('#chSted .sto').textContent()) === 'Audible', 'back on the editor: the step shows Audible');
  check(!toastNow.msgs.includes('Step saved'), 'v94: a quiet save shows no message');
  await m.screenshot({ path: 'step-saved.png' });
  await m.click('#chDone'); await m.waitForTimeout(800);
  const pl = m.locator('#ch .subs li .launchb');
  check((await pl.textContent()) === 'Audible' && (await pl.getAttribute('href')) === 'audible://' && (await pl.getAttribute('target')) === null, 'after Done, the step has an Audible pill, opening the app in place');
  // Shortcuts by x-callback-url, and an x-callback link for another app
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  await m.fill('#chLaunch', 'shortcuts://x-callback-url/run-shortcut?name=Wind%20down&input=text&text=hello'); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; T = F.tasks.find(t => t.name === 'Evening');
  check(T.launch === 'shortcuts://x-callback-url/run-shortcut?name=Wind%20down&input=text&text=hello', 'a Shortcuts x-callback-url link saves as it is');
  check((await m.locator('#ch .launchp a').textContent()) === 'Run “Wind down”', 'its button names the shortcut');
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  check((await m.locator('#chLaunch').inputValue()).startsWith('shortcuts://x-callback-url/'), 'editing shows the whole link, so its details aren’t lost');
  await m.fill('#chLaunch', 'shortcuts://import-shortcut?url=https://evil.example/x'); await m.waitForTimeout(1000);
  check(await m.locator('[data-ferr="Launch"]').isVisible() && (await m.locator('[data-ferr="Launch"]').textContent()).includes('run or open a shortcut') && (await dump()).F.tasks.find(t => t.name === 'Evening').launch.includes('x-callback'), 'a Shortcuts import link is refused, and the message is visible');
  await m.fill('#chLaunch', 'drafts://x-callback-url/create?text=Journal'); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Evening').launch === 'drafts://x-callback-url/create?text=Journal' && (await m.locator('#ch .launchp a').textContent()) === 'Open Drafts', 'another app’s x-callback-url: Open Drafts');
  // messages (here Undo) show over an open sheet, not hidden under it
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(400);
  await m.click('#chSted [data-sei="0"]'); await m.waitForTimeout(300); await m.click('#stDel'); await m.waitForTimeout(400);
  const tn = { host: await m.evaluate(() => document.getElementById('toasts').closest('dialog')?.id), msgs: await m.locator('#toasts .toast').allTextContents() };
  check(tn.host === 'dChore' && tn.msgs.some(x => x.includes('Step removed')), 'the "Step removed" message shows over the page, not hidden under it: ' + JSON.stringify(tn));
  await m.click('#chDone'); await m.waitForTimeout(800);
  await m.click('#dChore [data-close]'); await m.waitForTimeout(600);
  check(await m.evaluate(() => document.getElementById('toasts').parentNode === document.body), 'messages go back to the page when the sheet closes');
  console.log(errs.join('\n') || 'no page errors');
} catch (e) { console.log('STOPPED: ' + e.message.split('\n')[0]); } out.forEach(x => console.log(x)); await b?.close(); })();
