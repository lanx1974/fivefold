// v106: sounds (off by default, a switch in a puzzle's Settings), pieces that respond to a finger, and sharing a
// result as a picture.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
const log = m => m.evaluate(() => Core.sfxLog.join(','));
const tapWord = (m, w) => m.evaluate(w => [...document.querySelectorAll('#gb .tile')].find(e => e.dataset.w === w).click(), w);
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...IPHONE }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await c.addInitScript(() => { window.__shared = []; navigator.share = async d => { window.__shared.push({ text: d.text, files: (d.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })) }); };
    navigator.canShare = d => !!d; });
  await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', 'Sound Tester'); await m.click('#nmGo'); await m.waitForTimeout(2200);
  const day = await m.evaluate(() => Core.dayIndex());

  // 1. sounds: off until switched on; the switch is in a puzzle's Settings only
  await m.evaluate(() => Core.openSettings()); await m.waitForTimeout(300);
  check(await m.locator('#sSound').count() === 0, 'the home screen’s Settings has no Sounds switch');
  await m.goto(U + 'games/groups/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const groups = await m.evaluate(d => GroupsPuzzles.daily(d).groups.map(g => g.words), day);
  await tapWord(m, groups[0][0]); await m.waitForTimeout(100);
  check(await log(m) === '', 'sounds are off to begin with');
  await m.evaluate(() => Core.openSettings()); await m.waitForTimeout(300);
  check(await m.locator('#sSound').isVisible() && (await m.locator('#setSound').textContent()).includes('Soft taps and chimes'), 'a puzzle’s Settings: a Sounds switch');
  await m.locator('#setSound label').click(); await m.waitForTimeout(200);
  check(await m.evaluate(() => Core.store().sound === 1) && (await log(m)) === 'good', 'switching it on saves it and plays a chime');
  await m.evaluate(() => document.getElementById('dSet').close()); await m.waitForTimeout(200);

  // 2. Four: a picked tile lifts and pops; a wrong group sounds wrong, a right one right
  await tapWord(m, groups[1][0]); await m.waitForTimeout(80);
  const lift = await m.evaluate(w => { const t = [...document.querySelectorAll('#gb .tile')].find(e => e.dataset.w === w); return t.classList.contains('pop') && t.classList.contains('sel'); }, groups[1][0]);
  check(lift && (await log(m)).endsWith('tap'), 'a picked tile pops up, with a tap');
  await m.waitForTimeout(400);
  const tr = await m.evaluate(w => getComputedStyle([...document.querySelectorAll('#gb .tile')].find(e => e.dataset.w === w)).transform, groups[1][0]);
  check(tr !== 'none', 'and stays lifted while picked: ' + tr);
  for (const w of [groups[0][1], groups[0][2]]) await tapWord(m, w);   // three of group 0 and one of group 1
  await m.click('#bSub'); await m.waitForTimeout(1200);
  check((await log(m)).endsWith('bad'), 'a wrong group: the wrong sound');
  await m.click('#bDesel').catch(() => {});
  for (const g of groups) { for (const w of g) await tapWord(m, w); await m.click('#bSub'); await m.waitForTimeout(1000); }
  await m.waitForTimeout(1500);
  const L = await log(m);
  check(L.includes('good') && /(win|rare)/.test(L), 'right groups chime, and the finish plays a win: ' + L.split(',').slice(-4).join(','));

  // 3. share as a picture: the results' Share sends a PNG of the result card with the text
  if (!(await m.locator('#dStats').evaluate(d => d.open))) await m.waitForTimeout(1500);
  await m.waitForTimeout(800);
  await m.click('#bShare'); await m.waitForTimeout(400);
  const sh = await m.evaluate(() => window.__shared[0]);
  check(sh && sh.files.length === 1 && sh.files[0].type === 'image/png' && sh.files[0].size > 20000 && /^Four #\d+ · /.test(sh.text), 'Share: a picture of the result, with the text: ' + JSON.stringify(sh));
  const png = await m.evaluate(async () => { const r = new FileReader(), b = await Core.cardBlob({ cap: 'No. 3', big: 'Perfect', sub: 'Perfect · 0:42', badge: 'First to finish today',
    grid: [0, 1, 2, 3].map(g => [0, 1, 2, 3].map(() => `var(--g${g})`)) }); return new Promise(res => { r.onload = () => res(r.result.split(',')[1]); r.readAsDataURL(b); }); });
  fs.writeFileSync('share-card.png', Buffer.from(png, 'base64'));
  const dims = await m.evaluate(async () => { const b = await Core.cardBlob({ big: '1:10', grid: [[null, 'var(--a-logic)']] }), i = await createImageBitmap(b); return [i.width, i.height]; });
  check(dims[0] === 1080 && dims[1] === 1350, 'the picture is 1080 × 1350: ' + dims.join(' × '));

  // 4. Logic: a square pops in as it's filled; Search: the traced line glows and the newest letter pops
  await m.goto(U + 'games/logic/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const pt = await m.evaluate(() => { const p = new DOMPoint(.5, .5).matrixTransform(document.getElementById('lb').getScreenCTM()); return [p.x, p.y]; });
  await m.mouse.click(pt[0], pt[1]); await m.waitForTimeout(60);
  check(await m.locator('#lb .f.pop[data-i="0"]').count() === 1, 'Logic: the filled square pops in');
  await m.goto(U + 'games/search/'); await m.waitForTimeout(2200); await m.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  const sp = await m.evaluate(() => { const r = document.querySelector('#sb').getBoundingClientRect(); return [r.x + r.width / 12, r.y + r.height / 16]; });
  await m.mouse.move(sp[0], sp[1]); await m.mouse.down(); await m.waitForTimeout(60);
  check(await m.locator('#sb .p .glow').count() === 1 && await m.locator('#sb .p .dot.last').count() === 1, 'Search: the traced line glows and the newest letter pops');
  await m.mouse.up();
  check(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await c.close();
} catch (e) { out.push('FAIL stopped: ' + e.message.split('\n')[0]); }
  console.log(out.join('\n')); if (b) await b.close();
})();
