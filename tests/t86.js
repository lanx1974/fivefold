// v82: after-cues, missed yesterday, the chain, and all done for today
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); await m.addInitScript(() => { window.__wantWin = 1; }); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Cue Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  await m.click('#bAdd'); await m.waitForTimeout(500);
  await m.fill('#adName', 'Floss'); await m.fill('#adCue', 'After  brushing teeth '); await m.click('#adGo'); await m.waitForTimeout(2000);
  await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adName', 'Vitamins'); await m.click('#adGo'); await m.waitForTimeout(2000);
  let F = (await dump()).F; const T = F.tasks.find(t => t.name === 'Floss');
  check(T.cue === 'brushing teeth', 'the cue is saved tidy, without "after": ' + JSON.stringify(T.cue));
  const row = m.locator('.tl .chore:has-text("Floss")');
  check((await row.locator('.tm').textContent()) === 'after' && (await row.locator('.cue').textContent()) === 'brushing teeth' && !(await row.textContent()).includes('before midnight'), 'row: "after" on the left, the cue under the name');
  // made three days ago, not done yesterday: the gentle line
  await m.evaluate(async id => { const d = new Date(Date.now() - 3 * 864e5).toISOString(); await Core.api('tasks?id=eq.' + id, { method: 'PATCH', body: JSON.stringify({ created_at: d }) }); }, T.id);
  await m.reload(); await m.waitForTimeout(3500);
  check((await row.locator('.again').textContent()) === 'missed yesterday · today counts' && await m.locator('.chore:has-text("Vitamins") .again').count() === 0, 'missed yesterday · today counts (only on the older one)');
  await m.screenshot({ path: 'cue-row.png' });
  // the chain on its page
  await row.locator('.ct b').click(); await m.waitForTimeout(1500);
  const dots = await m.$$eval('#ch .cdots i', x => x.map(e => e.className));
  check(dots.length === 30 && dots[29] === 'now' && dots[28] === 'miss' && dots[27] === 'miss' && dots[26] === 'off', 'chain: 30 days; today open, two missed, older ones not on: ' + dots.slice(25).join(','));
  check((await m.locator('#ch .chain b').textContent()) === 'Start a chain today' && (await m.locator('#ch .chmeta').textContent()).includes('after brushing teeth'), 'no chain yet; the page says the cue');
  await m.screenshot({ path: 'chain.png' });
  // edit the cue
  await m.locator('#chMore').click(); await m.locator('[data-chedit]').click(); await m.waitForTimeout(300);
  check((await m.locator('#chCue').inputValue()) === 'brushing teeth', 'the editor shows the cue');
  await m.fill('#chCue', 'evening teeth'); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.tasks.find(t => t.id === T.id).cue === 'evening teeth', 'edited cue saved');
  // tick it from its page: chain counts today
  await m.click('[data-claim2]'); await m.waitForTimeout(1800);
  const dots2 = await m.$$eval('#ch .cdots i', x => x.map(e => e.className));
  check(dots2[29] === 'on' && (await m.locator('#ch .chain b').textContent()) === '1 day in a row', 'done today: 1 day in a row');
  check(!(await m.locator('#dWin').evaluate(d => d.open)), 'not all done yet: no celebration');
  await m.locator('#dChore [data-close]').click(); await m.waitForTimeout(800);
  // the last one: all done for today
  await m.locator('.tl .chore:has-text("Vitamins") [data-quick]').click(); await m.waitForTimeout(1500);
  check(await m.locator('#dWin').evaluate(d => d.open) && (await m.locator('#winP').textContent()).startsWith('2 of 2 done') && (await m.locator('#winP').textContent()).includes('First tomorrow: Floss'), 'last tick: All done for today, 2 of 2, and what\'s first tomorrow: ' + await m.locator('#winP').textContent());
  await m.waitForTimeout(800); await m.screenshot({ path: 'alldone.png' });
  await m.emulateMedia({ colorScheme: 'dark' }); await m.waitForTimeout(200); await m.screenshot({ path: 'alldone-dark.png' });
  await m.locator('#dWin [data-close]').click(); await m.waitForTimeout(300);
  await m.locator('.tl .chore:has-text("Vitamins") [data-undo]').click(); await m.waitForTimeout(400); await m.locator('.tl .chore:has-text("Vitamins") [data-undo]').click().catch(() => {}); await m.waitForTimeout(1200);
  const q = await m.locator('.tl .chore:has-text("Vitamins") [data-quick]').count();
  if (q) { await m.locator('.tl .chore:has-text("Vitamins") [data-quick]').click(); await m.waitForTimeout(1500); }
  check(q && !(await m.locator('#dWin').evaluate(d => d.open)), 'only once a day');
  console.log(out.join('\n')); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
