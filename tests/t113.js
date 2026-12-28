// v112: shared links land on games/share/ (never a puzzle); in a browser, today's puzzles need a saved name (else
// Practice only), and a browser that handed over to the Home Screen app gets Practice only. The app is never gated.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  // 1. a stranger who skips the name: today's Fivefold is locked, Practice is open
  const c1 = await b.newContext({ ...IPHONE }), m = await c1.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U + 'games/fivefold/'); await m.waitForTimeout(4500);
  check(await m.locator('#dName').evaluate(d => d.open), 'a stranger is asked for a name first');
  await m.evaluate(() => document.getElementById('dName').close()); await m.waitForTimeout(800);   // skipped
  await m.evaluate(() => document.querySelectorAll('dialog[open]:not(#dGate)').forEach(d => d.close())); await m.waitForTimeout(600);
  check(await m.locator('#dGate').evaluate(d => d.open) && (await m.locator('#gtH').textContent()).includes('Pick a name'), 'no saved name: today’s puzzle asks for one');
  await m.screenshot({ path: 'gate-name.png' });
  await m.keyboard.type('crane'); await m.waitForTimeout(200);
  check(!(await m.locator('#board').textContent()).toLowerCase().includes('c'), 'typing does nothing behind it');
  await m.mouse.click(5, 400); await m.waitForTimeout(300);
  check(await m.locator('#dGate').evaluate(d => d.open), 'a stray tap doesn’t get past it');
  await m.click('#gtPrac'); await m.waitForTimeout(600);
  check(!(await m.locator('#dGate').evaluate(d => d.open)) && (await m.locator('#modeTxt').textContent()) !== 'Practice', 'Play practice: practice opens');
  await m.click('#bMore'); await m.waitForTimeout(300); await m.click('#more [data-go="mode"]'); await m.waitForTimeout(600);
  check(await m.locator('#dGate').evaluate(d => d.open), 'back to today’s: locked again');
  await m.click('#gtMain'); await m.waitForTimeout(600);
  check(await m.locator('#dName').evaluate(d => d.open), 'Pick a name opens the name screen');
  await m.fill('#nmReal', 'Gate Tester'); await m.click('#nmGo'); await m.waitForTimeout(2500);
  check(!(await m.locator('#dGate').evaluate(d => d.open)) && (await m.locator('#modeTxt').textContent()) === 'Practice', 'name saved: today’s puzzle is open');
  // 2. leaderboard shares link to the landing page
  const link = await m.evaluate(() => Core.boardText('x', [{ id: 'a', rank: 1 }], 'a', () => 'A 1'));
  check(/games\/share\/\?g=fivefold&ref=/.test(link), 'a shared leaderboard links to the landing page: ' + link.split('· ')[1]);
  // 3. this browser hands over to the app: today's is locked, practice open, and it can be undone
  await m.evaluate(() => { const s = Core.store(); s.keptAt = Date.now(); Core.save(); }); await m.reload(); await m.waitForTimeout(4500);
  await m.evaluate(() => document.querySelectorAll('dialog[open]:not(#dGate)').forEach(d => d.close())); await m.waitForTimeout(400);
  check(await m.locator('#dGate').evaluate(d => d.open) && (await m.locator('#gtH').textContent()) === 'Today’s puzzles are in your app' && await m.locator('#gtPrac').isHidden(), 'moved to the app: today’s puzzles are locked here');
  await m.screenshot({ path: 'gate-app.png' });
  await m.click('#gtGone'); await m.waitForTimeout(600);
  check(!(await m.locator('#dGate').evaluate(d => d.open)), '“I don’t use the app any more” opens it again');
  await m.evaluate(() => { const s = Core.store(); delete s.notApp; Core.save(); });
  // 4. the landing page: in the browser, never a puzzle
  await m.goto(U + 'games/share/?g=fivefold'); await m.waitForTimeout(1200);
  check(await m.locator('#shApp').isVisible() && await m.locator('#shNew').isHidden() && (await m.locator('#shApp b').first().textContent()).includes('Home Screen app'), 'landing, moved to the app: open your Home Screen app');
  const c2 = await b.newContext({ ...IPHONE }), n = await c2.newPage(); n.on('pageerror', e => errs.push(e.message));
  await n.goto(U + 'games/share/?g=logic&ref=00000000-0000-4000-8000-000000000001'); await n.waitForTimeout(1200);
  check(await n.locator('#shNew').isVisible() && (await n.locator('#shSub').textContent()).startsWith('Logic') && (await n.getAttribute('#shGo', 'href')).endsWith('?ref=00000000-0000-4000-8000-000000000001'), 'landing, a stranger: Start playing, keeping the invite');
  check(await n.locator('#board, .board, #grid').count() === 0, 'no puzzle on the landing page');
  await n.screenshot({ path: 'share-landing.png' });
  // 5. the installed app: the landing goes straight on, and nothing is locked
  const c3 = await b.newContext({ ...IPHONE }), a = await c3.newPage(); a.on('pageerror', e => errs.push(e.message));
  await a.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  await a.goto(U + 'games/share/?g=fivefold'); await a.waitForTimeout(4500);
  check(/\/games\/fivefold\/$/.test(new URL(a.url()).pathname), 'in the app, a shared link goes straight to the puzzle');
  await a.evaluate(() => { const s = Core.store(); s.keptAt = Date.now(); Core.save(); }); await a.evaluate(() => Core.gate()); await a.waitForTimeout(300);
  check(!(await a.locator('#dGate').evaluate(d => d.open)), 'the app itself is never locked');
  check(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
} catch (e) { out.push('FAIL threw: ' + e.message.split('\n').slice(0, 6).join(' / ')); } finally { if (b) await b.close(); console.log(out.join('\n')); } })();
