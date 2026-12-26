// v85: the guide
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Gina Guide'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  // from the menu on the hub and on a puzzle
  await m.click('#bMore'); await m.waitForTimeout(200);
  check(await m.locator('#more a[href$="games/guide/"]').isVisible(), 'the ••• menu has Guide');
  await m.locator('#more a[href$="games/guide/"]').click(); await m.waitForTimeout(2500);
  await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const ids = await m.evaluate(() => window.GUIDE);
  check(await m.locator('.gdtoc li').count() === ids.length && ids.length === 17 && ids.join() === 'start,puzzles,board,circles,family,today,make,launch,steps,bad,chain,week,together,rewards,end,menu,why', `the topic list: ${ids.length} topics`);
  check(await m.locator('#bk').isVisible() && await m.locator('#bMore').isVisible(), 'same bar: back and •••');
  await m.click('#bMore'); await m.waitForTimeout(200); check(await m.locator('#more a[href$="games/guide/"]').count() === 0, 'no Guide item on the guide itself'); await m.click('#bMore');
  await m.screenshot({ path: 'g-list.png' });
  await m.click('#gdNext'); await m.waitForTimeout(300);
  check((await m.locator('#gdC h2').textContent()) === 'Welcome' && (await m.locator('#gdSub').textContent()) === '1 of 17', 'Start: topic 1 of 17');
  // the leaderboard demo
  await m.click('#gdNext'); await m.click('#gdNext'); await m.waitForTimeout(200);
  const avg = () => m.$$eval('.dlb tr td:last-child', x => x.map(e => e.textContent));
  const a1 = await avg(); await m.locator('.dlb button[data-p="0"][data-g="0"]').click(); const a2 = await avg();
  check(a1[0] === '1.8' && a2[0] === '2.2', `leaderboard demo: skipping your 1st place makes it 3rd: ${a1[0]} → ${a2[0]}`);
  await m.screenshot({ path: 'g-board.png' });
  // circles demo (v108)
  await m.click('#gdNext'); await m.waitForTimeout(200);
  check(await m.locator('.try .drow').count() === 3, 'circles demo: Everyone shows three');
  await m.locator('.try [data-f=fam]').click(); check(await m.locator('.try .drow').count() === 2, 'circles demo: The Pandas shows two');
  await m.locator('.try [data-clap="Quick Otter"]').click(); check(await m.locator('.try .dclap.on').count() === 1 && (await m.locator('.try .hint').textContent()).includes('Cheered'), 'circles demo: cheer');
  // family demo (v109)
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-say]').click(); check((await m.locator('.try .drows').textContent()).includes('pleased to see me'), 'family demo: answering shows the others');
  await m.locator('.try [data-pick="Curry"]').click(); check((await m.locator('.try .hint').last().textContent()).includes('Right!'), 'family demo: the quiz');
  // today demo
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-r="1"]').click(); check(await m.locator('.try .drow.done').count() === 2, 'today demo: tick Vitamins');
  check(await m.locator('.try [data-r="2"]').isDisabled(), 'not-open-yet one can\'t be ticked');
  await m.screenshot({ path: 'g-today.png' });
  // make demo
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.fill('#dmA', 'After coffee'); await m.fill('#dmM', ''); await m.fill('#dmN', 'Journal');
  check((await m.locator('#dmP .cue').textContent()) === 'coffee' && await m.locator('#dmP .act').count() === 0 && (await m.locator('#dmP b').textContent()) === 'Journal', 'make demo: the preview follows what you type');
  // launch demo
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-l="1"]').click(); check((await m.locator('.try .hint').textContent()).includes('open Audible') && await m.locator('.try .drow.done').count() === 0, 'launch demo: the pill says what it would open, and doesn’t tick');
  // steps demo
  await m.click('#gdNext'); await m.waitForTimeout(200);
  for (const i of [0, 1, 2]) await m.locator(`[data-s="${i}"]`).click();
  check(await m.locator('.try .drow.done').count() === 1 && (await m.locator('.try .drow small').textContent()).includes('3/3'), 'steps demo: the last step ticks the routine');
  // bad days
  await m.click('#gdNext'); await m.waitForTimeout(200);
  check(await m.locator('.try .again').count() === 1, 'bad days: missed yesterday line');
  await m.locator('.try [data-mini]').click(); check(await m.locator('.try .drow.mini').count() === 1 && await m.locator('.try .dchain .mini').count() === 1, 'bad days: 2 min ticks the small way and the dot is lighter');
  await m.locator('.try [data-fresh]').click(); check((await m.locator('.try .dyd b').textContent()) === 'Fresh start', 'bad days: tap yesterday’s line for a fresh start');
  await m.screenshot({ path: 'g-bad.png' });
  // chain
  await m.click('#gdNext'); await m.waitForTimeout(200);
  const st = () => m.locator('.dstreak b').textContent(); const s1 = await st();
  await m.locator('[data-d="29"]').click(); const s2 = await st();
  check(s1 === '12 days in a row' && s2 === '13 days in a row', `chain: ticking today grows the run: ${s1} → ${s2}`);
  // your week
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-w=move]').click(); await m.locator('.try [data-w=pause]').click();
  check((await m.locator('.try').textContent()).includes('Moved: Stretch is now 07:30–08:30') && (await m.locator('.try').textContent()).includes('Paused: off Today'), 'your week: move and pause');
  await m.screenshot({ path: 'g-week.png' });
  // together
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-take]').click(); check((await m.locator('.try .yours').textContent()) === 'yours', 'together: I\'ll do it');
  await m.locator('.try [data-fold]').click(); check(await m.locator('.try .drow').count() === 0, 'together: fold the section');
  // rewards demo (v108)
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-rw=claim]').click(); check((await m.locator('.try .dbal b').textContent()) === '6' && (await m.locator('.try .dwait').textContent()).includes('Waiting'), 'rewards demo: claim holds the points');
  await m.locator('.try [data-rw=yes]').click(); check((await m.locator('.try .dwait').textContent()).includes('Approved'), 'rewards demo: approved');
  await m.locator('.try [data-away]').click(); check((await m.locator('.try .hint').textContent()).includes('streak is kept'), 'rewards demo: away');
  // end
  await m.click('#gdNext'); await m.waitForTimeout(200);
  await m.locator('.try [data-off]').click(); await m.locator('.try [data-r]').click();
  check(await m.locator('.try .dwin').count() === 1 && (await m.locator('.try .drow small').textContent()).includes('not sent yet'), 'end: offline tick waits, and the day is all done');
  await m.locator('.try [data-off]').click(); check(!(await m.locator('.try .drow small').textContent()).includes('not sent yet'), 'end: back online, sent');
  await m.click('#gdNext'); await m.click('#gdNext'); await m.waitForTimeout(200);
  check((await m.locator('#gdNext').textContent()) === 'Done', 'last topic: Done');
  await m.click('#gdNext'); await m.waitForTimeout(300);
  check(await m.locator('.gdtoc .n.seen').count() === 17, 'back to the list, every topic ticked');
  // deep link and Back
  await m.goto(U + 'games/guide/#chain'); await m.waitForTimeout(2000);
  check((await m.locator('#gdC h2').textContent()) === 'The chain', 'a link straight to a topic');
  await m.click('#gdPrev'); await m.waitForTimeout(200); check((await m.locator('#gdC h2').textContent()) === 'Bad days', 'Back goes to the topic before');
  await m.emulateMedia({ colorScheme: 'dark' }); await m.waitForTimeout(200); await m.screenshot({ path: 'g-dark.png' });
  await m.click('#bk'); await m.waitForTimeout(1500); check(new URL(m.url()).pathname === '/fivefold/', 'round back goes home');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
