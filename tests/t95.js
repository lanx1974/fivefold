// v94: puzzle results share without a link or blank line; leaderboards (each puzzle's and the overall one) share with the link
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const mk = async name => { const c = await b.newContext({ ...devices['iPhone 13'] }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
    await m.addInitScript(() => { window.__shared = []; navigator.share = async d => { window.__shared.push(d.text); }; });
    await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', name); await m.click('#nmGo'); await m.waitForTimeout(1500); return m; };
  const answer = m => m.evaluate(() => { const find = o => { if (!o || typeof o !== 'object') return null; if (o.daily?.answer) return o.daily.answer; for (const v of Object.values(o)) { const r = find(v); if (r) return r; } return null; };
    return find(JSON.parse(localStorage.getItem('fivefold.v1'))); });
  const type = async (m, w) => { for (const ch of w) await m.click(`[data-k="${ch}"]`); await m.click('[data-k="Enter"]'); await m.waitForTimeout(2200); };
  const last = m => m.evaluate(() => window.__shared.at(-1));
  const play = async (m, wrong) => { await m.goto(U + 'games/fivefold/'); await m.waitForTimeout(2500); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    const a = await answer(m); for (const w of wrong) await type(m, w); await type(m, a); await m.waitForTimeout(3000); };
  const A = await mk('Alice Example'); await play(A, []);
  const B = await mk('Bob Example'); await play(B, ['crane']);
  await B.click('#bShare'); await B.waitForTimeout(400);
  const r = await last(B);
  check(/^Fivefold #\d+ 2\/6\n[🟩🟨⬛]{5}\n[🟩🟨⬛]{5}$/u.test(r), 'the result: title, then the grid straight under it: ' + JSON.stringify(r));
  check(!/http|github/.test(r) && !r.includes('\n\n'), 'no link and no blank line');
  // the puzzle's leaderboard
  await B.click('#bLb'); await B.waitForTimeout(1800);
  check(await B.locator('#lbShare').isVisible(), 'the leaderboard has a Share button');
  await B.click('#lbShare'); await B.waitForTimeout(400);
  const lb = await last(B), L = lb.split('\n');
  check(L[0] === 'Fivefold leaderboard · today' && L[1].startsWith('🥇 ') && L[2].startsWith('🥈 ') && L[2].endsWith('(me)'), 'it shares the table, medals first, with you marked: ' + JSON.stringify(lb));
  check(/^2 playing · https:\/\/lanx1974\.github\.io\/fivefold\/(\?ref=[0-9a-f-]{36})?$/.test(L.at(-1)), 'and ends with the link (with your invite): ' + L.at(-1));
  await B.screenshot({ path: 'lb-share.png' });
  await B.click('[data-lb="all"]'); await B.waitForTimeout(1500); await B.click('#lbShare'); await B.waitForTimeout(400);
  check((await last(B)).startsWith('Fivefold leaderboard · all time\n🥇 '), 'All time shares too');
  // the overall Leaderboard on the front page
  await B.goto(U + '#puzzles'); await B.waitForTimeout(3000);
  await B.click('#bStand'); await B.waitForTimeout(2500);
  await B.click('#stShare'); await B.waitForTimeout(400);
  const st = await last(B);
  check(st.startsWith('Elevenses leaderboard · today (average place)\n🥇 ') && /\(me\)/.test(st) && /· https:\/\/lanx1974\.github\.io\/fivefold\//.test(st), 'the overall Leaderboard shares, with the link: ' + JSON.stringify(st));
  await B.screenshot({ path: 'st-share.png' });
  check(!errs.length, 'no page errors'); if (errs.length) out.push(errs.join('\n').slice(0, 1500));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
