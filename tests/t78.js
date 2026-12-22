// v68: no signal: the page keeps its copy, ticks are saved on the phone and sent when back online (log_done)
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const uk = m => new Date(Date.now() + m * 60000).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Off Line'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  const add = async (n, o, cl) => { await m.click('#bAdd'); await m.waitForTimeout(400); await m.fill('#adName', n); if (o) { await m.fill('#adOpens', o); await m.fill('#adCloses', cl); } await m.click('#adGo'); await m.waitForTimeout(1500); };
  await add('Feed'); await add('Read'); await add('Walk', uk(-30), uk(40));
  check(await m.locator('.tl .chore').count() === 3, 'three to do');
  await m.waitForTimeout(1500);   // let the service worker settle and cache the page
  await c.setOffline(true); await m.waitForTimeout(500);
  check((await m.locator('.offl').textContent()).startsWith('No signal.'), 'no signal: a calm line says so');
  await m.locator('.chore:has-text("Feed") .go.do').click(); await m.waitForTimeout(600);
  check(await m.locator('.chore.got:has-text("Feed")').count() === 1 && (await m.locator('.chore:has-text("Feed") small').textContent()).includes('not sent yet'), 'a tick with no signal shows done, not sent yet');
  check((await dump()).F.task_done.length === 0 && (await m.locator('.offl').textContent()).includes('(1 waiting)'), 'it waits on the phone');
  await m.locator('.chore:has-text("Read") .go.do').click(); await m.waitForTimeout(500);
  await m.locator('.chore:has-text("Read") .undo').click(); await m.waitForTimeout(500);
  check(await m.locator('.chore.got:has-text("Read")').count() === 0 && (await m.evaluate(() => JSON.parse(localStorage.getItem('ff.groups.queue')).length)) === 1, 'undo before it’s sent just takes it out');
  let reloaded = false; try { await m.reload({ timeout: 8000 }); await m.waitForTimeout(3000); reloaded = true; } catch {}
  if (reloaded) check(await m.locator('.chore.got:has-text("Feed")').count() === 1 && await m.locator('.offl').count() === 1, 'opened again with no signal: the saved copy, the tick still there');
  else out.push('SKIP reload with no signal (no service worker copy in this browser)');
  await m.screenshot({ path: 'offline.png' });
  await c.setOffline(false); await m.waitForTimeout(3000);
  let F = (await dump()).F;
  const feed = F.tasks.find(t => t.name === 'Feed');
  check(F.task_done.some(d => d.task_id === feed.id && !d.sent_late), 'back online: it’s sent');
  check(await m.locator('.offl').count() === 0 && !(await m.locator('.chore:has-text("Feed") small').textContent()).includes('not sent yet'), 'and the page is live again');
  // a tick made 10 minutes ago (inside Walk's window), and one for something already done
  const walk = F.tasks.find(t => t.name === 'Walk'), uid = (await m.evaluate(() => JSON.parse(localStorage.getItem('fivefold.v1')).auth.uid));
  await m.evaluate(([w, f, uid]) => localStorage.setItem('ff.groups.queue', JSON.stringify([{ task_id: w, at: new Date(Date.now() - 6e5).toISOString(), uid, name: 'Walk' }, { task_id: f, at: new Date().toISOString(), uid, name: 'Feed' }])), [walk.id, feed.id, uid]);
  await m.reload(); await m.waitForTimeout(800);
  const toast = await m.locator('#toasts').textContent().catch(() => ''); await m.waitForTimeout(2500);
  F = (await dump()).F; const wd = F.task_done.find(d => d.task_id === walk.id);
  check(wd && wd.sent_late && Math.abs(new Date(wd.done_at) - (Date.now() - 6e5)) < 60000 && wd.points === 10, 'a late one counts for when it was ticked, marked sent late');
  check(toast.includes('Feed wasn’t counted: someone had already done it'), 'one that can’t count says why: ' + toast);
  check((await m.evaluate(() => JSON.parse(localStorage.getItem('ff.groups.queue')).length)) === 0, 'and the queue is empty');
  console.log(out.join('\n')); console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no page errors');
  await b.close();
})();
