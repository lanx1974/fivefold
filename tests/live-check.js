// After a push: waits for the live site to serve this checkout's version, then loads it read-only (GET only; anything
// else to the database is blocked). Usage: node tests/live-check.js
const { chromium } = require('playwright');
const WANT = 'fivefold-v' + require('fs').readFileSync(__dirname + '/../src/shared/suite.js', 'utf8').match(/version:\s*(\d+)/)[1];
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('**/rest/v1/**', r => r.request().method() === 'GET' ? r.continue() : r.abort()); await p.route('**/auth/v1/**', r => r.abort());
  let v = ''; for (let i = 0; i < 15; i++) { v = await (await fetch('https://lanx1974.github.io/fivefold/sw.js?' + Date.now())).text(); if (v.includes(WANT)) break; await new Promise(r => setTimeout(r, 20000)); }
  console.log('live:', v.match(/fivefold-v\d+/)[0]);
  const r = await p.goto('https://lanx1974.github.io/fivefold/games/tasks/?' + Date.now()); await p.waitForTimeout(2500);
  console.log('page:', r.status(), await p.title(), '| chore page in it:', await p.locator('#dChore').count());
  await p.goto('https://lanx1974.github.io/fivefold/?' + Date.now()); await p.waitForTimeout(2500);
  console.log('hub:', (await p.locator('#cards .nm').allTextContents()).join(', ')); console.log(errs.join(' | ') || 'no errors'); await b.close(); })();
