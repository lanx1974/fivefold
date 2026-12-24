// v100: Search's hints are earned: every real non-theme word of 4+ letters fills a third of the Hint button; three
// fill it; a full bar doesn't bank a second; a hint rings a theme word, and the next one (before it's found) numbers
// its letters in order. Nonsense says "Not in the word list".
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Word Hunter'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/search/'); await m.waitForTimeout(2000);
  if (await m.locator('#dHelp[open]').count()) {
    check((await m.locator('#dHelp').textContent()).includes('fills a third of the Hint button'), 'How to play explains earning hints');
    await m.locator('#dHelp [data-close]').click(); await m.waitForTimeout(400); }
  // real words in today's grid that aren't theme words, with a path for each; and a 4-letter path that's no word
  const plan = await m.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fivefold.v1')).g.search.daily, L = SearchPuzzles.LIST, k = ((st.k % L.length) + L.length) % L.length, P = L[k];
    const W = SearchPuzzles.W, H = SearchPuzzles.H, g = P.rows.join(''), bonus = SearchBonus[k].split(' '), all = new Set(bonus);
    const nb = c => { const o = []; for (let a = -1; a <= 1; a++) for (let d = -1; d <= 1; d++) { const r = (c / W | 0) + a, q = c % W + d; if ((a || d) && r >= 0 && r < H && q >= 0 && q < W) o.push(r * W + q); } return o; };
    const find = w => { const go = (p) => { if (p.length === w.length) return p; for (const n of nb(p[p.length - 1])) if (!p.includes(n) && g[n] === w[p.length]) { const r = go([...p, n]); if (r) return r; } return null; };
      for (let s = 0; s < g.length; s++) if (g[s] === w[0]) { const r = go([s]); if (r) return r; } return null; };
    const words = bonus.filter(w => w.length >= 4 && w.length <= 6).slice(0, 7).map(w => ({ w, p: find(w) }));
    let junk = null; for (let s = 0; s < g.length && !junk; s++) { const p = [s]; while (p.length < 4) { const n = nb(p[p.length - 1]).find(x => !p.includes(x)); if (n == null) break; p.push(n); }
      const w = p.map(x => g[x]).join(''); if (p.length === 4 && !all.has(w) && ![P.key, ...P.words].includes(w)) junk = { w, p }; }
    return { W, H, words, junk };
  });
  const r = await m.locator('#sb').boundingBox(), at = c => [r.x + (c % plan.W + .5) * r.width / plan.W, r.y + ((c / plan.W | 0) + .5) * r.height / plan.H];
  const trace = async p => { const [x, y] = at(p[0]); await m.mouse.move(x, y); await m.mouse.down();
    for (const c of p.slice(1)) { const [a, bb] = at(c); await m.mouse.move(a, bb, { steps: 4 }); } await m.mouse.up(); await m.waitForTimeout(350); };
  const st = () => m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).g.search.daily);
  const segs = () => m.locator('#bHint .hseg i.on').count();
  check(plan.words.length >= 7 && plan.words.every(x => x.p), 'the grid has other real words to find: ' + plan.words.map(x => x.w).join(' '));
  await m.click('#bHint'); await m.waitForTimeout(300);
  check((await m.locator('#toasts').textContent()).includes('Find 3 more words') && (await st()).hints === 0, 'Hint before any words: says how to earn one, and nothing is used');
  await trace(plan.junk.p); check((await m.locator('#trace').textContent()) === 'Not in the word list', 'a non-word: Not in the word list (' + plan.junk.w + ')');
  await trace(plan.words[0].p); check(await segs() === 1 && (await m.locator('#trace').textContent()).includes('2 more for a hint'), 'one real word: a third of the bar, "2 more for a hint"');
  await trace(plan.words[0].p); check(await segs() === 1 && (await m.locator('#trace').textContent()) === 'Already found', 'the same word again doesn’t count');
  await trace(plan.words[1].p); await trace(plan.words[2].p);
  check(await segs() === 3 && await m.locator('#bHint.ready').count() === 1 && (await st()).meter === 3, 'three words: the bar is full and Hint is ready');
  await m.screenshot({ path: 'search-hint-ready.png' });
  await trace(plan.words[3].p); check((await st()).meter === 3 && (await st()).other.length === 4, 'a fourth word while full doesn’t bank a second hint');
  await m.click('#bHint'); await m.waitForTimeout(400);
  let s = await st();
  check(s.hints === 1 && s.meter === 0 && s.hinted.length === 1 && await m.locator('#sb .ring').count() > 0 && await segs() === 0, 'Hint: rings a theme word, counted, and the bar empties');
  check(await m.locator('#sb .ord').count() === 0, 'no letter order yet');
  for (const x of plan.words.slice(4, 7)) await trace(x.p);
  await m.click('#bHint'); await m.waitForTimeout(400); s = await st();
  check(s.hints === 2 && s.spelt.length === 1 && s.spelt[0] === s.hinted[0] && await m.locator('#sb .ord').count() === (await m.locator('#sb .ring').count()), 'a second hint before finding it numbers its letters in order');
  await m.screenshot({ path: 'search-hint-order.png' });
  await m.reload(); await m.waitForTimeout(2000); s = await st();
  check(s.other.length === 7 && s.meter === 0 && await m.locator('#sb .ord').count() > 0, 'all kept after a reload');
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
