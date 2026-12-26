// v108: circles (make, invite, join, rename, remove, leave), a circle's leaderboard, cheers and its Sunday recap.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
const join = async (b, name) => { const c = await b.newContext({ ...IPHONE, permissions: ['clipboard-read', 'clipboard-write'] }), m = await c.newPage();
  await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', name); await m.click('#nmGo'); await m.waitForTimeout(2200); return [c, m]; };
const post = (m, game, ms, guesses = 0) => m.evaluate(([g, ms, gu]) => Core.api('results?on_conflict=game,day,player_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' },
  body: JSON.stringify([{ player_id: Core.myId(), game: g, day: Core.dayIndex(), guesses: gu, won: true, ms }]) }), [game, ms, guesses]);
const nameOf = m => m.evaluate(() => Core.store().profile.name);
const openCircles = async m => { await m.click('#bMore'); await m.waitForTimeout(300); await m.click('#more [data-circ]'); await m.waitForTimeout(900); };
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const [ca, a] = await join(b, 'Circle Maker'), [cb, bb] = await join(b, 'Circle Friend'), [cx, x] = await join(b, 'Not In It');
  for (const m of [a, bb, x]) m.on('pageerror', e => errs.push(e.message));
  const A = await nameOf(a), B = await nameOf(bb), X = await nameOf(x);

  // 1. the ••• menu on the home screen has Circles; with none yet, it explains and offers Make and Join
  await openCircles(a);
  check(await a.locator('#dCirc').isVisible(), '••• › Circles opens the Circles page');
  check((await a.locator('#ciBody').textContent()).includes('Make a circle for your family'), 'with none yet, it says what a circle is for');
  await a.click('#ciMake'); await a.waitForTimeout(300);
  check((await a.locator('#ciErr').textContent()).includes('name'), 'Make with no name asks for one');
  await a.fill('#ciName', 'The Pandas'); await a.click('#ciMake'); await a.waitForTimeout(1500);
  check((await a.locator('#ciH').textContent()) === 'The Pandas' && (await a.locator('#ciSub').textContent()).includes('you lead it'), 'Make: the new circle opens, and you lead it (v111)');
  const code = (await a.locator('#ciCodeShow').textContent()).trim();
  check(/^[A-HJ-NP-Z2-9]{6}$/.test(code), 'its invite code shows: ' + code);
  await a.click('#ciShare'); await a.waitForTimeout(400);
  const inv = await a.evaluate(() => navigator.clipboard.readText());
  check(inv.includes('“The Pandas”') && inv.includes('#circle=' + code) && inv.includes(code), 'Share invite: a link and the code');
  await a.screenshot({ path: 'circle-made.png' });

  // 2. a friend joins with the code typed in
  await openCircles(bb);
  await bb.fill('#ciCode', 'zzzzzz'); await bb.click('#ciJoin'); await bb.waitForTimeout(700);
  check((await bb.locator('#ciErr').textContent()).includes('didn’t work'), 'a wrong code is refused kindly');
  await bb.fill('#ciCode', code.toLowerCase()); await bb.click('#ciJoin'); await bb.waitForTimeout(1500);
  check((await bb.locator('#ciH').textContent()) === 'The Pandas' && (await bb.locator('#ciSub').textContent()).includes('2 people · led by ' + A), 'joined: the circle opens, led by its maker');
  check(await bb.locator('#ciRen').count() === 0 && await bb.locator('#ciCodeShow').count() === 0 && await bb.locator('#ciLeave').count() === 1, 'a member can’t rename or see the code, and can leave');
  check(await bb.locator('[data-rmm]').count() === 0, 'a member can’t remove anyone');
  // a second circle: someone can be in several
  await bb.click('#ciBack'); await bb.fill('#ciName', 'Work Friends'); await bb.click('#ciMake'); await bb.waitForTimeout(1300);
  await bb.click('#ciBack'); await bb.waitForTimeout(300);
  check(await bb.locator('.cicard').count() === 2, 'in two circles at once: both listed');
  await bb.keyboard.press('Escape'); await bb.waitForTimeout(300);

  // 3. results today: the friend and the outsider finish Logic; the maker finishes Path
  await post(bb, 'logic', 65000); await post(x, 'logic', 50000); await post(a, 'path', 80000); await post(bb, 'path', 90000);
  await a.goto(U + 'games/logic/'); await a.waitForTimeout(4200);
  await a.evaluate(() => Core.openBoard()); await a.waitForTimeout(1800);
  const chips = await a.locator('#lbCirc button').allTextContents();
  check(chips.join('|') === 'Everyone|The Pandas', 'the leaderboard offers Everyone and your circle: ' + chips.join('|'));
  let names = await a.locator('#lbList .nm').allTextContents();
  check(names.includes(X) && names.includes(B), 'Everyone: all of today’s results');
  await a.click('#lbCirc [data-circ]:not([data-circ=""])'); await a.waitForTimeout(1500);
  names = await a.locator('#lbList .nm').allTextContents();
  check(names.length === 1 && names[0] === B, 'The Pandas: only its people: ' + names.join(','));
  check(await a.locator('#lbList .clap').count() === 1, 'a cheer button on a circle-mate’s row');
  await a.screenshot({ path: 'circle-board.png' });
  await a.click('#lbList .clap'); await a.waitForTimeout(900);
  check(await a.locator('#lbList .clap.done').count() === 1, 'tapped: the cheer shows as sent');
  let dump = await (await fetch('http://localhost:8811/mock/dump')).json();
  check(dump.F.cheers.length === 1 && dump.F.cheers[0].ref.startsWith('logic:'), 'the cheer is saved for that puzzle today');
  await a.click('#lbList .clap'); await a.waitForTimeout(500);
  dump = await (await fetch('http://localhost:8811/mock/dump')).json();
  check(dump.F.cheers.length === 1, 'a second tap sends nothing more');
  await a.click('#lbCirc [data-circ=""]'); await a.waitForTimeout(1500);
  check(await a.locator(`#lbList li:has-text("${X}") .clap`).count() === 0, 'no cheer button for someone outside your circles');
  check((await a.evaluate(() => Core.store().lbCirc)) === '', 'the choice is remembered');

  // 4. the friend sees the cheer next time they open the app, once
  await bb.goto(U + 'games/fivefold/'); await bb.waitForTimeout(500); await bb.goto(U + '#puzzles'); let t1 = '';
  for (let i = 0; i < 24 && !t1.includes('cheered'); i++) { await bb.waitForTimeout(400); t1 = await bb.locator('#toasts').textContent(); }
  check(t1.includes(`${A} cheered your Logic`), 'the cheer arrives as a message: ' + t1.trim());
  await bb.waitForTimeout(800); await bb.reload(); let t2 = '';
  for (let i = 0; i < 20; i++) { await bb.waitForTimeout(400); t2 += await bb.locator('#toasts').textContent(); }
  check(!t2.includes('cheered'), 'only once');
  // their own row shows how many cheered them
  await bb.goto(U + 'games/logic/'); await bb.waitForTimeout(4200); await bb.evaluate(() => Core.openBoard()); await bb.waitForTimeout(1800);
  check((await bb.locator('#lbList li.me .claps').textContent()).includes('1'), 'your own row shows your cheers');

  // 5. the home screen's Leaderboard filters by circle too
  await bb.goto(U + '#puzzles'); await bb.waitForTimeout(3000);
  await bb.click('#bStand'); await bb.waitForTimeout(2000);
  check(await bb.locator('#stCirc button').count() === 3, 'the overall Leaderboard offers Everyone and both circles');
  await bb.click('#stCirc button:has-text("The Pandas")'); await bb.waitForTimeout(600);
  names = await bb.locator('#stList .nm').evaluateAll(els => els.map(e => e.firstChild.textContent));
  check(names.length === 2 && !names.includes(X), 'filtered to The Pandas: ' + names.join(','));
  await bb.keyboard.press('Escape'); await bb.waitForTimeout(300);

  // 6. Sunday (the test clock): the circle's week on the puzzles page
  await bb.goto(U + '#puzzles'); await bb.waitForTimeout(5200);
  const rc = bb.locator('.crc[data-c]');
  check(await rc.count() === 1, 'Sunday: a recap card for The Pandas (Work Friends has one person, so none)');
  const txt = await rc.first().textContent();
  check(txt.includes('The Pandas') && txt.includes('2 of 2 played') && txt.includes('Most puzzles solved') && txt.includes(`${B} · 2 of 35`) && txt.includes('Most cheered') && txt.includes('Logic: ' + B), 'it shows the week’s highlights: ' + txt.replace(/\s+/g, ' ').slice(0, 220));
  await bb.screenshot({ path: 'circle-recap.png' });
  await rc.locator('[data-crs]').click(); await bb.waitForTimeout(400);
  const sh = await bb.evaluate(() => navigator.clipboard.readText());
  check(sh.startsWith('The Pandas · this week') && sh.includes('Most cheered: ' + B), 'Share: the highlights as text, nicknames only');
  await rc.locator('.rc-x').click(); await bb.waitForTimeout(500);
  check(await bb.locator('.crc').count() === 0, '× closes it for the week');

  // 7. an invite link joins straight away; the organiser renames and removes; a member leaves
  await x.goto(U + '#circle=' + code); await x.waitForTimeout(5000);
  check(await x.locator('#dCirc').isVisible() && (await x.locator('#ciH').textContent()) === 'The Pandas', 'opening the invite link joins the circle');
  await a.goto(U + '#puzzles'); await a.waitForTimeout(3000);
  await a.click('#bMore'); await a.waitForTimeout(300);
  check(await a.locator('#more [data-circ]').count() === 1, 'Circles is in the home screen’s ••• menu');
  await a.keyboard.press('Escape'); await a.waitForTimeout(200);
  await openCircles(a); await a.click('.cicard'); await a.waitForTimeout(900);
  check(await a.locator('.cimem li').count() === 3, 'the organiser sees the new member');
  await a.click('#ciRen'); await a.fill('#ciNew', 'Pandas & Co'); await a.click('#ciRenGo'); await a.waitForTimeout(900);
  check((await a.locator('#ciH').textContent()) === 'Pandas & Co', 'the organiser renames it');
  await a.click(`.cip[data-who]:has-text("${X}")`); await a.waitForTimeout(300);   // v111: tap someone, then Remove
  const rm = a.locator(`.cimem li:has-text("${X}") [data-rmm]`); await rm.click(); await a.waitForTimeout(200); await rm.click(); await a.waitForTimeout(1200);
  check(await a.locator('.cimem li').count() === 2, 'remove takes two taps, then they’re gone');
  await openCircles(bb); await bb.click('.cicard:has-text("Pandas & Co")'); await bb.waitForTimeout(700);
  await bb.click('#ciLeave'); await bb.waitForTimeout(200); await bb.click('#ciLeave'); await bb.waitForTimeout(1300);
  check(await bb.locator('.cicard').count() === 1 && (await bb.locator('.cicard').textContent()).includes('Work Friends'), 'leaving: only their own circle is left');
  check(await a.locator('#ciDel').count() === 1 && await a.locator('#ciLeave').count() === 0, 'the organiser deletes instead of leaving');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ca.close(); await cb.close(); await cx.close();
} catch (e) { out.push('STOPPED: ' + e.message.split('\n')[0]); } finally { await b?.close(); console.log(out.join('\n')); } })();
