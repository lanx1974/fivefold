// The service worker shows the saved app, not GitHub's error page, when Pages errors or hangs
const { chromium } = require('playwright'); const fs = require('fs');
const U = 'http://localhost:8813/fivefold/', mode = m => fs.writeFileSync(__dirname + '/badmode.txt', m);
(async () => {
  const b = await chromium.launch(), out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  mode('');
  const c = await b.newContext(); const m = await c.newPage();
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3000);
  await m.reload(); await m.waitForTimeout(2500);   // now under the service worker, with a saved copy
  check(await m.evaluate(() => !!navigator.serviceWorker.controller), 'the page is under the service worker');
  const bad = () => m.evaluate(() => document.body.innerText.includes('really bad day'));
  mode('503'); await m.reload(); await m.waitForTimeout(2000);
  check(!(await bad()) && await m.locator('#fam').count() === 1, 'GitHub answers 503: the saved app shows, not the error page');
  await m.goto(U); await m.waitForTimeout(2000);
  check(!(await bad()) && await m.locator('#bMore').count() === 1, 'the hub too, from its saved copy');
  mode('slow'); const t0 = Date.now(); await m.goto(U + 'games/tasks/', { timeout: 30000 }); const dt = Date.now() - t0;
  check(dt < 10000 && await m.locator('#fam').count() === 1, `GitHub hangs: the saved app shows after about 6 s (${dt} ms)`);
  mode('');
  // a phone that has never opened it has nothing saved: it sees whatever GitHub sends (nothing else is possible)
  const c2 = await b.newContext(); const m2 = await c2.newPage(); mode('503');
  await m2.goto(U + 'games/tasks/'); await m2.waitForTimeout(1000);
  check(await m2.evaluate(() => document.body.innerText.includes('really bad day')), 'with nothing saved, the error page is all there is');
  mode(''); out.forEach(x => console.log(x)); await b.close();
})();
