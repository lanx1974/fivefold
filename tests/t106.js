// v105: the clean sweep card, live info on the puzzle cards, the weekly recap, and midnight while results are open.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
const LIVE = ['fivefold', 'groups', 'search', 'logic', 'path'];
const edit = (m, f) => m.evaluate(f => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); new Function('s', f)(s); localStorage.setItem('fivefold.v1', JSON.stringify(s)); }, f);
const join = async (b, name, ctx = IPHONE) => { const c = await b.newContext({ ...ctx, permissions: ['clipboard-read', 'clipboard-write'] }), m = await c.newPage();
  await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', name); await m.click('#nmGo'); await m.waitForTimeout(2200); return [c, m]; };
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  // two other players finish Logic and Fivefold today
  for (const [nm, ms] of [['Other One', 61000], ['Other Two', 93000]]) {
    const [c, m] = await join(b, nm); await m.goto(U + 'games/logic/'); await m.waitForTimeout(1500);
    const d = await m.evaluate(() => Core.dayIndex());
    await m.evaluate(([d, ms]) => Core.postResult({ day: d, guesses: 0, won: true, ms }), [d, ms]);
    await m.goto(U + 'games/fivefold/'); await m.waitForTimeout(1500);
    await m.evaluate(d => Core.postResult({ day: d, guesses: 3, won: true, ms: 40000 }), d); await c.close();
  }
  const [c, m] = await join(b, 'Sweep Tester', { viewport: { width: 420, height: 900 } }); m.on('pageerror', e => errs.push(e.message));
  const day = await m.evaluate(() => Core.dayIndex());

  // 1. live info: you finished Logic (2nd fastest of three); Fivefold not played yet
  await m.goto(U + 'games/logic/'); await m.waitForTimeout(1500);
  await m.evaluate(d => Core.postResult({ day: d, guesses: 0, won: true, ms: 70000 }), day);
  await edit(m, `s.g.logic.today = { day: ${day}, done: true, result: '1:10' };`);
  await m.goto(U + '#puzzles'); await m.waitForTimeout(2500);
  const ds = id => m.locator(`a.card[href="games/${id}/"] .ds`).textContent();
  const lg = await ds('logic'), ff = await ds('fivefold');
  check(/^\d+(st|nd|rd|th) of \d+ today$/.test(lg) && !/^1st/.test(lg), 'Logic card, once played: your place today: ' + lg);
  check(/^\d+ played today$/.test(ff) && +ff.split(' ')[0] >= 2, 'Fivefold card, not played yet: how many have: ' + ff);
  check(await m.locator('#sweep').isHidden(), 'no clean sweep with one of five done');

  // 2. the weekly recap (the test clock is a Sunday): your week, counting up, share, close
  check(await m.locator('#recap').isVisible() && (await m.locator('#recap').textContent()).includes('Your week'), 'Sunday: the weekly recap card');
  const nums = await m.evaluate(() => [...document.querySelectorAll('#recap .rc-n b')].map(x => x.textContent));
  check(nums[0] === '1' && nums[1] === '1' && nums.length === 3, 'it counts what you did this week: ' + nums.join(','));
  await m.screenshot({ path: 'recap.png' });
  await m.click('#rcShare'); await m.waitForTimeout(400);
  const clip = await m.evaluate(() => navigator.clipboard.readText());
  check(/my week\n1 of 35 puzzles solved · 1 of 7 days/.test(clip) && clip.includes('Fastest Logic: 1:10'), 'Share my week: ' + JSON.stringify(clip));
  await m.click('#rcX'); await m.waitForTimeout(400);
  check(await m.locator('#recap').isHidden(), 'closing hides it');
  await m.reload(); await m.waitForTimeout(2500);
  check(await m.locator('#recap').isHidden(), 'and it stays closed for this week');

  // 3. the clean sweep: all five done, with yesterday swept too
  await edit(m, `for (const id of ${JSON.stringify(LIVE)}) { s.g[id] ||= {}; s.g[id].today = { day: ${day}, done: true, result: 'Done' }; } s.sweeps = [${day - 1}];`);
  await m.reload(); await m.waitForTimeout(800);
  let bits = 0; for (let k = 0; k < 15; k++) { bits = Math.max(bits, await m.evaluate(() => document.querySelectorAll('.cheer i').length)); await m.waitForTimeout(80); }
  const sw = await m.locator('#sweep').textContent();
  check(await m.locator('#sweep').isVisible() && sw.includes('Clean sweep') && sw.includes('2 days running'), 'all five solved: a Clean sweep card, with the sweep streak: ' + sw);
  check(bits > 20 && await m.evaluate(() => document.getElementById('sweep').classList.contains('in')), `the first time, it arrives with confetti (${bits})`);
  await m.waitForTimeout(1500); await m.screenshot({ path: 'sweep.png' });
  await m.reload(); await m.waitForTimeout(1500);
  check(await m.locator('#sweep').isVisible() && !(await m.evaluate(() => document.getElementById('sweep').classList.contains('in'))), 'coming back later: the card stays, without the show');
  await m.goto(U); await m.waitForTimeout(1500);

  // 4. midnight with the results open: the countdown flips to "New puzzles are here", and Play starts the new day
  await m.goto(U + 'games/logic/'); await m.waitForTimeout(1800);
  await m.evaluate(() => { const s = Core.store(); s.g.logic.daily.status = 'won'; s.g.logic.daily.t0 = Date.now() - 70000; s.g.logic.daily.t1 = Date.now(); Core.save(); });
  await m.reload(); await m.waitForTimeout(1800);
  check(await m.locator('#dStats').evaluate(d => d.open) && await m.locator('#cd').isVisible(), 'results open with the countdown');
  await m.evaluate(() => { Core.store().g.logic.daily.day -= 1; });   // as if the clock passed midnight
  await m.waitForTimeout(1500);
  check(await m.locator('#bNewDay').isVisible() && (await m.locator('#bNewDay').textContent()).includes('New puzzles are here') && await m.locator('#dStats').evaluate(d => d.open), 'at midnight: "New puzzles are here", and the results stay put');
  await m.screenshot({ path: 'newday.png' });
  await m.click('#bNewDay'); await m.waitForTimeout(1200);
  const st = await m.evaluate(() => Core.store().g.logic.daily);
  check(!(await m.locator('#dStats').evaluate(d => d.open)) && st.status === 'play' && st.day === day, 'Play: the new puzzle, ready to go');
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await c.close();
} catch (e) { out.push('FAIL stopped: ' + e.message.split('\n')[0]); }
  console.log(out.join('\n')); if (b) await b.close();
})();
