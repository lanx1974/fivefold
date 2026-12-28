// v103 (with the openings): the Safari → Home Screen hand-over, the "Make it an app" card, and the daily puzzle nudge switch.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
// a pretend push service: getSubscription/subscribe hand back a fixed address (the real one needs Apple's or Google's servers)
const FAKEPUSH = () => { const sub = { endpoint: 'https://web.push.apple.com/fake-endpoint-123', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }; }, unsubscribe: async () => true };
  let on = false; window.PushManager = window.PushManager || function () {};
  PushManager.prototype.getSubscription = async () => on ? sub : null; PushManager.prototype.subscribe = async () => (on = true, sub);
  Object.defineProperty(Notification, 'permission', { get: () => 'granted', configurable: true }); Notification.requestPermission = async () => 'granted'; };
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  // 1. Safari on iPhone: a player, then the card (not on the first day), the copy step and the clipboard text
  const c = await b.newContext({ ...IPHONE, permissions: ['clipboard-read', 'clipboard-write'] }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Card Tester'); await m.click('#nmGo'); await m.waitForTimeout(2500);
  check(await m.locator('#nmHome').isHidden(), 'Safari: no "Played in Safari already?" block on the welcome screen');
  check(await m.locator('#htip').isHidden(), 'the Home Screen card waits until the second day');
  await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); s.firstDay -= 1; localStorage.setItem('fivefold.v1', JSON.stringify(s)); });
  await m.reload(); await m.waitForTimeout(2500);
  check(await m.locator('#htip').isVisible() && (await m.locator('#htip').textContent()).includes('Make it an app'), 'next day, in Safari: the "Make it an app" card');
  await m.screenshot({ path: 'home-tip.png' });
  await m.click('#htGo'); await m.waitForTimeout(600);
  const name = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).profile.name);
  check(await m.locator('#dInst[open] #instKeep').isVisible() && (await m.locator('#instCard').textContent()).includes(name), 'Show me: step 1 is bringing your name and words, shown on a card');
  await m.screenshot({ path: 'install-keep.png' });
  await m.click('#instCopy'); await m.waitForTimeout(500);
  const clip = await m.evaluate(() => navigator.clipboard.readText()), code = await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).recovery.code);
  check(clip === `Elevenses player: ${name}\nWords: ${code}` && (await m.locator('#instCopy').textContent()).includes('Copied'), 'Copy: name and words go to the clipboard: ' + JSON.stringify(clip));
  await m.locator('#dInst [data-close]').click(); await m.waitForTimeout(300);
  await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); s.tipNext = 0; localStorage.setItem('fivefold.v1', JSON.stringify(s)); }); await m.reload(); await m.waitForTimeout(2500);
  for (let k = 0; k < 3; k++) { await m.click('#htNo'); await m.waitForTimeout(400);
    await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); s.tipNext = 0; localStorage.setItem('fivefold.v1', JSON.stringify(s)); }); await m.reload(); await m.waitForTimeout(2200); }
  check(await m.locator('#htip').isHidden(), 'after three "Not now"s the card stops for good');
  // the nudge switch in Safari on iPhone: says add it to the Home Screen first
  await m.evaluate(() => localStorage.setItem('elevenses.nudgeTest', '1'));
  await m.goto(U + 'games/logic/'); await m.waitForTimeout(2000); for (let i = 0; i < 2 && await m.locator('dialog[open]:not(#dGate)').count(); i++) { await m.keyboard.press('Escape'); await m.waitForTimeout(300); }
  check(await m.locator('#dGate').evaluate(d => d.open), 'after copying the words for the app, today’s Logic is locked in Safari (v112)');
  await m.click('#gtMain'); await m.waitForTimeout(500);   // Play practice
  await m.click('#bMore'); await m.click('#more [data-set]'); await m.waitForTimeout(500);
  check((await m.locator('#setNudge').textContent()).includes('add Elevenses to your Home Screen'), 'Safari on iPhone: the nudge row says to use the Home Screen app');
  // 2. the fresh Home Screen app: Paste my words brings the player back
  const h = await b.newContext({ ...IPHONE, permissions: ['clipboard-read', 'clipboard-write'] }); const a = await h.newPage(); a.on('pageerror', e => errs.push(e.message));
  await a.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); });
  await a.goto(U); await a.waitForTimeout(3000);
  check(await a.locator('#dName[open] #nmHome').isVisible(), 'a fresh Home Screen app opens with "Played in Safari already? Paste my words"');
  await a.screenshot({ path: 'home-paste.png' });
  await a.evaluate(t => navigator.clipboard.writeText(t), clip);
  await a.click('#nmPasteGo'); await a.waitForTimeout(1200);
  const st = await a.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')));
  const dl = await a.evaluate(() => [...document.querySelectorAll('dialog[open]')].map(d => d.id).join()), tt = await a.locator('#toasts').textContent();
  check(st.profile?.name === name && !dl && tt.includes('Welcome back'), 'Paste my words: restored as ' + st.profile?.name + ' (open: ' + dl + '; toast: ' + tt + ')');
  check(await a.locator('#htip').isHidden(), 'no "Make it an app" card in the Home Screen app');
  // 3. Paste with nothing useful copied: the restore screen opens; pasting the block into a box fills both
  const h2 = await b.newContext({ ...IPHONE, permissions: ['clipboard-read', 'clipboard-write'] }); const a2 = await h2.newPage(); a2.on('pageerror', e => errs.push(e.message));
  await a2.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); });
  await a2.goto(U); await a2.waitForTimeout(3000); await a2.evaluate(() => navigator.clipboard.writeText('shopping list'));
  await a2.click('#nmPasteGo'); await a2.waitForTimeout(500);
  check(await a2.locator('#dRestore[open]').count() === 1 && (await a2.locator('#rsErr').textContent()).includes('Couldn’t find'), 'nothing usable copied: the restore form opens and says so');
  await a2.evaluate(t => navigator.clipboard.writeText(t), clip); await a2.focus('#rsCode'); await a2.keyboard.press('ControlOrMeta+V'); await a2.waitForTimeout(200);
  check((await a2.inputValue('#rsName')) === name && (await a2.inputValue('#rsCode')) === code, 'pasting the copied block into a box fills the name and the words');
  // 4. the nudge switch (with a pretend push service): on, off, and saved
  const d = await b.newContext({ viewport: { width: 420, height: 860 } }); const n = await d.newPage(); n.on('pageerror', e => errs.push(e.message));
  await n.addInitScript(FAKEPUSH); await n.addInitScript(() => localStorage.setItem('elevenses.nudgeTest', '1'));
  await n.goto(U); await n.waitForTimeout(3000); await n.fill('#nmReal', 'Nudge Tester'); await n.click('#nmGo'); await n.waitForTimeout(1500);
  await n.goto(U + 'games/search/'); await n.waitForTimeout(2000); for (let i = 0; i < 2 && await n.locator('dialog[open]').count(); i++) { await n.keyboard.press('Escape'); await n.waitForTimeout(300); }
  await n.click('#bMore'); await n.click('#more [data-set]'); await n.waitForTimeout(600);
  check(await n.locator('#sNudge').count() === 1 && !(await n.locator('#sNudge').isChecked()), 'a puzzle’s Settings has the Daily puzzle nudge switch, off');
  await n.locator('label:has(#sNudge)').click(); await n.waitForTimeout(800);
  const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
  let subs = (await dump()).F?.push_subs || [];
  check(await n.locator('#sNudge').isChecked() && subs.some(x => x.nudge === true && x.endpoint.includes('fake-endpoint')), 'switched on: the phone is saved with the nudge on');
  await n.keyboard.press('Escape'); await n.waitForTimeout(300); await n.click('#bMore'); await n.click('#more [data-set]'); await n.waitForTimeout(600);
  check(await n.locator('#sNudge').isChecked(), 'it stays on when Settings opens again');
  await n.locator('label:has(#sNudge)').click(); await n.waitForTimeout(800); subs = (await dump()).F?.push_subs || [];
  check(!(await n.locator('#sNudge').isChecked()) && subs.some(x => x.nudge === false && x.endpoint.includes('fake-endpoint')), 'switched off: saved off');
  await n.goto(U + 'games/tasks/'); await n.waitForTimeout(2500); await n.click('#bMore'); await n.click('#more [data-set]'); await n.waitForTimeout(500);
  check(await n.locator('#sNudge').count() === 0, 'Groups’ Settings has no puzzle nudge row');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
