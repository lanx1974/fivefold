// v104: finishing flourishes. A win's celebration grows with how well it went, rare moments (a streak milestone, a
// personal best, first to finish today) get a banner, the results' numbers count up, and a line reacts to the result.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
const st = m => m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')));
const setG = (m, id, fn) => m.evaluate(([id, f]) => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); (s.g ||= {})[id] ||= {}; new Function('g', 's', f)(s.g[id], s); localStorage.setItem('fivefold.v1', JSON.stringify(s)); }, [id, fn]);
const waitOpen = async (m, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await m.evaluate(() => document.getElementById('dStats').open)) return true; await m.waitForTimeout(40); } return false; };
const bits = m => m.evaluate(() => document.querySelectorAll('.cheer i').length);
const QUIPS = ['Barely broke a sweat.', 'That was showing off.', 'Clean as a whistle.', 'Somebody’s had their coffee.', 'Textbook.', 'Effortless. Or it looked it.'];
const LOST = ['Even the best miss one.', 'Shake it off. New puzzle at midnight.', 'Tomorrow’s won’t know what hit it.', 'That one was mean.', 'A rare off day.'];
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...IPHONE }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Flourish Tester'); await m.click('#nmGo'); await m.waitForTimeout(2500);
  const day = await m.evaluate(() => Core.dayIndex());

  // 1. Four, solved without a mistake: the biggest celebration, the numbers count up, a line, and first to finish today
  await m.goto(U + 'games/groups/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const groups = await m.evaluate(d => GroupsPuzzles.daily(d).groups.map(g => g.words), day);
  let most = 0;
  for (const g of groups) {
    for (const w of g) await m.evaluate(w => [...document.querySelectorAll('#gb .tile')].find(e => e.dataset.w === w).click(), w);
    await m.click('#bSub'); await m.waitForTimeout(900);
  }
  await m.screenshot({ path: 'flourish-burst.png' });
  for (let k = 0; k < 10; k++) { most = Math.max(most, await bits(m)); await m.waitForTimeout(60); }
  check(most >= 30, `Four, perfect: a big burst of confetti (${most} pieces)`);
  check(await waitOpen(m), 'the results open');
  const rolling = await m.evaluate(() => document.querySelectorAll('#stNums b.rolling').length);
  check(rolling >= 1, `the results' numbers count up (${rolling} rolling)`);
  await m.waitForTimeout(2000);
  const nums = await m.evaluate(() => [...document.querySelectorAll('#stNums b')].map(x => x.textContent).join(','));
  check(nums === '1,100,1,1', 'and land on the real numbers: ' + nums);
  const quip = await m.locator('#stQuip').textContent().catch(() => '');
  check(QUIPS.includes(quip), 'a line that fits a perfect solve: ' + quip);
  const mom = await m.locator('#stWord .moment').textContent().catch(() => '');
  check(mom.includes("First to finish today"), 'first result of the day: a banner says so: ' + mom);
  await m.screenshot({ path: 'flourish-four.png' });
  await m.locator('#dStats [data-close]').click(); await m.waitForTimeout(300);
  await m.reload(); await m.waitForTimeout(2600);
  check(await m.locator('#dStats').evaluate(d => d.open) && (await m.locator('#stQuip').textContent()) === quip && (await m.locator('#stWord .moment').count()) === 1, 'reopened later: the same line and banner');
  check(await m.evaluate(() => document.querySelectorAll('#stNums b.rolling').length) === 0, 'and the numbers don’t count up again');

  // 2. Four practice, out of mistakes: no confetti, a kind line, no banner
  await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  await m.evaluate(() => { const s = JSON.parse(localStorage.getItem('fivefold.v1')); s.g.groups.mode = 'free'; localStorage.setItem('fivefold.v1', JSON.stringify(s)); });
  await m.reload(); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const fk = (await st(m)).g.groups.free.k, fg = await m.evaluate(k => GroupsPuzzles.LIST[k % GroupsPuzzles.LIST.length].map(g => g.words), fk);
  most = 0;
  for (let t = 0; t < 4; t++) {   // two words from each of two groups: always wrong, and never "one away"
    if (await m.locator('#bDesel').isEnabled().catch(() => false)) await m.click('#bDesel');
    for (const w of [fg[0][t], fg[0][(t + 1) % 4], fg[1][t], fg[1][(t + 1) % 4]]) await m.evaluate(w => [...document.querySelectorAll('#gb .tile')].find(e => e.dataset.w === w).click(), w);
    await m.click('#bSub'); await m.waitForTimeout(1100); most = Math.max(most, await bits(m));
  }
  await waitOpen(m, 8000); most = Math.max(most, await bits(m));
  const lq = await m.locator('#stQuip').textContent().catch(() => '');
  check(most === 0 && LOST.includes(lq) && (await m.locator('#stWord .moment').count()) === 0, `out of mistakes: no confetti (${most}), a kind line: ${lq}`);

  // 3. Fivefold in one guess on a 7-day streak: the streak banner and the "first try" line
  await setG(m, 'fivefold', `g.stats = { played: 6, wins: 6, streak: 6, best: 6, last: ${day - 1}, lastWon: true, dist: [0, 0, 6, 0, 0, 0] };`);
  await m.goto(U + 'games/fivefold/'); await m.waitForTimeout(2500); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const ans = (await st(m)).g.fivefold.daily.answer;
  await m.keyboard.type(ans); await m.keyboard.press('Enter');
  most = 0; for (let k = 0; k < 40; k++) { most = Math.max(most, await bits(m)); await m.waitForTimeout(60); }
  check(most >= 30, `Fivefold in one: a big burst once the tiles turn (${most})`);
  await waitOpen(m); await m.waitForTimeout(1200);
  const fm = await m.locator('#stWord .moment').textContent().catch(() => '');
  check(fm.includes('7 days in a row'), 'a 7-day streak gets its banner: ' + fm);
  const fq = await m.locator('#stQuip').textContent().catch(() => '');
  check(['First try. Did you peek?', 'One guess. Unreal.'].includes(fq), 'and the one-guess line: ' + fq);
  await m.screenshot({ path: 'flourish-fivefold.png' });
  await c.close();

  // 4. Logic, a new personal best, with reduced motion: the banner shows, still, with no confetti or counting
  const r = await b.newContext({ ...IPHONE, reducedMotion: 'reduce' }); const n = await r.newPage(); n.on('pageerror', e => errs.push(e.message));
  await n.goto(U); await n.waitForTimeout(3000); await n.fill('#nmReal', 'Calm Tester'); await n.click('#nmGo'); await n.waitForTimeout(2500);
  await n.goto(U + 'games/logic/'); await n.waitForTimeout(2200);
  const L = await n.evaluate(d => { const p = LogicPuzzles.byId(LogicPuzzles.daily(d).id); return { n: p.n, rows: p.rows }; }, day);
  const sol = L.rows.join('').split('').map(x => x === '#' ? 1 : 0), last = sol.lastIndexOf(1);
  const cells = sol.map((v, i) => i === last ? 0 : v).join('');
  await setG(n, 'logic', `g.daily.cells = '${cells}'; g.daily.t0 = Date.now() - 20000; g.stats = { played: 3, streak: 0, best: 95000, total: 400000, last: ${day - 3} }; g.mode = 'daily';`);
  await n.reload(); await n.waitForTimeout(2200); await n.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const pt = await n.evaluate(([c, k]) => { const p = new DOMPoint(c % k + .5, (c / k | 0) + .5).matrixTransform(document.getElementById('lb').getScreenCTM()); return [p.x, p.y]; }, [last, L.n]);
  await n.mouse.click(pt[0], pt[1]);
  most = 0; for (let k = 0; k < 10; k++) { most = Math.max(most, await bits(n)); await n.waitForTimeout(60); }
  await waitOpen(n);
  const lm = await n.locator('#stWord .moment').textContent().catch(() => '');
  check(/New personal best.*faster than your old best/.test(lm), 'Logic, faster than ever: a personal-best banner: ' + lm);
  check(most === 0 && await n.evaluate(() => !document.querySelector('.moment.reveal') && !document.querySelector('#stNums b.rolling')), 'reduced motion: no confetti, no counting, the banner just sits there');
  check(!!(await n.locator('#stQuip').textContent().catch(() => '')), 'and still a line');
  await n.screenshot({ path: 'flourish-logic.png' });
  await r.close();
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
} catch (e) { out.push('FAIL stopped: ' + e.message.split('\n')[0]); }
  console.log(out.join('\n')); if (b) await b.close();
})();
