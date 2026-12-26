// v78: the overall standings behind the trophy under the puzzles
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const plays = { Ada: [['fivefold', 1, 3, 9000], ['search', 1, 10, 9000], ['logic', 1, 0, 5000]],
    Ben: [['fivefold', 1, 4, 9000], ['groups', 1, 2, 9000], ['path', 1, 0, 100]], Cal: [['logic', 1, 0, 3000], ['logic', 1, 0, 3000, -9]] };
  plays.Ada.push(['fivefold', 1, 2, 5000, -2]);
  let m;
  for (const [nm, rs] of Object.entries(plays)) {
    const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
    await m.goto(U); await m.waitForTimeout(2500); await m.fill('#nmReal', nm + ' Test'); await m.click('#nmGo'); await m.waitForTimeout(1200);
    for (const [game, won, guesses, ms, dd] of rs) await m.evaluate(async ([game, won, guesses, ms, dd]) => {
      await Core.api('results?on_conflict=game,day,player_id', { method: 'POST', body: JSON.stringify([{ game, day: Core.dayIndex() + (dd || 0), won: !!won, guesses, ms, player_id: Core.store().auth.uid }]) }); }, [game, won, guesses, ms, dd]);
  }
  // Cal (last context) looks (v110: the puzzles are a section of the front page for everyone)
  await m.goto(U + '#puzzles'); await m.waitForTimeout(2000);
  check(await m.locator('#bStand').isVisible(), 'the Leaderboard button shows under the puzzles');
  const bb = await m.locator('#bStand').boundingBox(), cb = await m.locator('main.hub').boundingBox(), vw = m.viewportSize().width;
  check(Math.abs(bb.x + bb.width / 2 - vw / 2) < 2 && bb.y > cb.y + cb.height && bb.height === 44 && bb.y > (await m.locator('#hubCd').boundingBox()).y, 'centred, under the countdown, 44px tall');
  await m.screenshot({ path: 'stand-hub.png' });
  await m.click('#bStand'); await m.waitForTimeout(1200);
  const rows0 = await m.$$eval('#stList li', ls => ls.map(l => [l.querySelector('.rk').textContent, l.querySelector('.nm').firstChild.textContent, l.querySelector('.sc b').textContent, [...l.querySelectorAll('.gp i')].map(i => i.textContent).join('')]));
  console.log(JSON.stringify(rows0)); const rows = rows0;
  check(rows.length === 3, 'three players who played today');
  const by = { Ada: rows.find(r => r[3] === '1–12–'), Ben: rows.find(r => r[3] === '21––1'), Cal: rows.find(r => r[3] === '–––1–') };
  check(by.Ada && by.Ben && by.Cal, 'per-puzzle place chips, – for a skip');
  check(by.Ada[2] === '2.0' && by.Ben[2] === '2.0' && by.Cal[2] === '2.6', 'averages: skips count as last (3rd of 3)');
  check(by.Ada[0] === '1' && by.Ben[0] === '1' && by.Cal[0] === '3', 'a tie shares a place');
  check(by.Ada && by.Ben && by.Cal, 'per-puzzle place chips, – for a skip');
    await m.screenshot({ path: 'stand.png' });
  await m.click('[data-st=week]'); await m.waitForTimeout(400);
  const wk = await m.$$eval('#stList li', ls => ls.map(l => [l.querySelector('.rk').textContent, l.querySelector('.sc b').textContent, l.querySelector('.nm small')?.textContent]));
  console.log(JSON.stringify(wk));
  // week = 7 days x 5 = 35 puzzle-days, 3 players: Ada has 4 places (fivefold d-2 =1, today 1,1,2) -> (1+1+1+2 + 31*3)/35
  check(wk.length === 3 && wk.some(r => r[1] === ((5 + 31 * 3) / 35).toFixed(1) && r[2] === '4 of 35 played'), 'Week: Monday to today, skips as last');
  await m.screenshot({ path: 'stand-week.png' });
  await m.click('[data-st=trend]'); await m.waitForTimeout(400);
  const tr = await m.$$eval('#stList li', ls => ls.map(l => l.querySelector('.nm small')?.textContent));
  console.log(JSON.stringify(tr));
  check(tr.filter(x => /new/.test(x)).length === 2 && tr.some(x => /▼2/.test(x)), 'Trending: new players, and Cal down 2 from the week before');
  await m.screenshot({ path: 'stand-trend.png' }); await m.click('[data-st=today]'); await m.waitForTimeout(300);
  await m.emulateMedia({ colorScheme: 'dark' }); await m.waitForTimeout(300); await m.screenshot({ path: 'stand-dark.png' });
  // a player in a group: no trophy on the front page
  await m.keyboard.press('Escape'); await m.evaluate(async () => { await Core.api('rpc/start_own', { method: 'POST', body: JSON.stringify({ p_name: 'Me' }) }); const s = Core.store(); s.inGroup = true; Core.save(); }); await m.goto(U); await m.waitForTimeout(1800);
  check(await m.locator('#bStand').isHidden(), 'front page: no trophy');
  await m.goto(U + '#puzzles'); await m.waitForTimeout(1500); check(await m.locator('#bStand').isVisible(), 'Puzzles view: trophy');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
