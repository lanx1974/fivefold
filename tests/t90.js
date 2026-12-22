// v86: weekly review (slipped most, time move), pause and switch back on, launch from a tile, weekly retired, no points alone
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const dump = async () => (await (await fetch('http://localhost:8811/mock/dump')).json());
const push = j => fetch('http://localhost:8811/mock/push', { method: 'POST', body: JSON.stringify(j) });
const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
(async () => {
  const b = await chromium.launch(), errs = [], out = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.stack));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Rev Person'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(3500);
  for (const n of ['Walk', 'Stretch', 'Read']) { await m.click('#bAdd'); await m.waitForTimeout(500); await m.fill('#adName', n); await m.click('#adGo'); await m.waitForTimeout(1800); }
  let F = (await dump()).F; const id = n => F.tasks.find(t => t.name === n).id, uid = F.tasks.find(t => t.name === 'Walk') && Object.values((await dump()).players).find(p => p.name && p.name.length && F.group_members.some(g => g.player_id === p.id))?.id;
  await m.evaluate(async ([a, s, r]) => { const d = new Date(Date.now() - 10 * 864e5).toISOString();
    for (const x of [a, s, r]) await Core.api('tasks?id=eq.' + x, { method: 'PATCH', body: JSON.stringify({ created_at: d }) });
    await Core.api('tasks?id=eq.' + s, { method: 'PATCH', body: JSON.stringify({ opens: '06:30', closes: '07:30' }) }); }, [id('Walk'), id('Stretch'), id('Read')]);
  const rows = [];
  for (const n of [1, 2, 3, 4, 5]) rows.push({ task_id: id('Stretch'), period: day(n), player_id: uid, points: 0, outside: true, mini: false, done_at: day(n) + 'T07:5' + n + ':00Z' });
  for (const n of [2, 6]) rows.push({ task_id: id('Walk'), period: day(n), player_id: uid, points: 10, outside: false, mini: false, done_at: day(n) + 'T09:00:00Z' });
  for (const n of [1, 2, 3, 4, 5, 6, 7]) rows.push({ task_id: id('Read'), period: day(n), player_id: uid, points: 10, outside: false, mini: false, done_at: day(n) + 'T21:00:00Z' });
  await push({ table: 'task_done', rows });
  await m.reload(); await m.waitForTimeout(4000);
  const rv = m.locator('.review');
  check(await rv.count() === 1, 'Sunday: the review card is on Today');
  const txt = (await rv.textContent()).replace(/\s+/g, ' ');
  check(/Walk slipped most: missed 5 of 7 days/.test(txt), 'slipped most: Walk, 5 of 7: ' + txt);
  check(/You usually do Stretch around 07:53, outside its 06:30–07:30/.test(txt) && /Move to 07:30–08:30/.test(txt), 'time: done around 07:53, move to 07:30–08:30');
  await m.screenshot({ path: 'review.png' });
  await m.click('[data-rv=move]'); await m.waitForTimeout(2000);
  F = (await dump()).F; const S = F.tasks.find(t => t.name === 'Stretch');
  check(S.opens.startsWith('07:30') && S.closes.startsWith('08:30'), 'moved: ' + S.opens + '–' + S.closes);
  check(await m.locator('.review [data-rv=move]').count() === 0 && await m.locator('.review [data-rv=pause]').count() === 1, 'that part is put away, the other stays');
  await m.click('[data-rv=pause]'); await m.waitForTimeout(2000);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Walk').active === false, 'paused: Walk switched off');
  check(await m.locator('.review').count() === 0 && await m.locator('.tl .chore:has-text("Walk")').count() === 0, 'card gone; Walk off Today');
  await m.reload(); await m.waitForTimeout(3500);
  check(await m.locator('.review').count() === 0, 'answered: stays away after a reload');
  // the group page: Paused, and switching back on
  const gidv = F.tasks.find(t => t.name === 'Walk').group_id;
  await m.goto(U + 'games/tasks/#g=' + gidv); await m.waitForTimeout(3500);
  check(await m.locator('ul[data-sec=paused] .chore:has-text("Walk")').count() === 1, 'the group page lists it under Paused');
  check(!/point/i.test(await m.locator('h2.fh:has-text("This week")').textContent()), 'alone: This week shows no points: ' + await m.locator('h2.fh:has-text("This week")').textContent());
  await m.locator('ul[data-sec=paused] .chore:has-text("Walk") .ct b').click(); await m.waitForTimeout(1500);
  await m.click('#chMore'); await m.waitForTimeout(300);
  check((await m.locator('[data-chpause]').textContent()).includes('Switch back on'), 'its menu offers Switch back on');
  await m.click('[data-chpause]'); await m.waitForTimeout(2000);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Walk').active === true, 'switched back on');
  await m.click('#chMore'); await m.waitForTimeout(300);
  check((await m.locator('[data-chpause]').textContent()).includes('Pause'), 'and now offers Pause');
  // what it opens: an Audible link
  await m.click('[data-chedit]'); await m.waitForTimeout(400);
  await m.fill('#chLaunch', 'javascript:alert(1)'); await m.waitForTimeout(1000);   // v94: saves as you type; a bad one waits
  F = (await dump()).F; check(!F.tasks.find(t => t.name === 'Walk').launch && (await m.locator('[data-ferr="Launch"]').textContent()).includes('That link'), 'a javascript: link is refused, under the field');
  await m.fill('#chLaunch', 'https://www.audible.co.uk/pd/Some-Book'); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Walk').launch === 'https://www.audible.co.uk/pd/Some-Book', 'link saved');
  const pl = m.locator('#ch .launchp a');
  check((await pl.textContent()) === 'Open Audible' && (await pl.getAttribute('target')) === '_blank', 'habit page: Open Audible, in a new window');
  await m.click('#dChore [data-close]'); await m.waitForTimeout(800);
  const lb = m.locator('.chore:has-text("Walk") .launchb');
  check(await lb.count() === 1 && (await lb.textContent()) === 'Audible' && (await lb.getAttribute('href')) === 'https://www.audible.co.uk/pd/Some-Book', 'tile: an Audible pill');
  await m.screenshot({ path: 'launch-tile.png' });
  const [pop] = await Promise.all([c.waitForEvent('page', { timeout: 4000 }).catch(() => null), lb.click()]); await m.waitForTimeout(800);
  check(!!pop && await m.locator('#dChore[open]').count() === 0, 'tapping it opens the link, not the habit');
  if (pop) await pop.close();
  // a Siri Shortcut by name
  await m.locator('.chore:has-text("Walk") .ct b').click(); await m.waitForTimeout(1200);
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(300);
  await m.fill('#chLaunch', 'Play audiobook'); await m.click('[data-steps=save]'); await m.waitForTimeout(1500);
  F = (await dump()).F; check(F.tasks.find(t => t.name === 'Walk').launch === 'shortcuts://run-shortcut?name=Play%20audiobook', 'a Shortcut name becomes its link');
  check((await m.locator('#ch .launchp a').textContent()) === 'Run “Play audiobook”' && (await m.locator('#ch .launchp a').getAttribute('target')) === null, 'habit page: Run “Play audiobook”');
  await m.click('#chMore'); await m.click('[data-chedit]'); await m.waitForTimeout(300);
  check((await m.locator('#chLaunch').inputValue()) === 'Play audiobook', 'the editor shows the Shortcut’s name');
  await m.click('[data-steps=cancel]'); await m.waitForTimeout(300);
  // no weekly anywhere
  check(!/week/i.test(await m.locator('#ch .chmeta').textContent()), 'no weekly wording');
  // the yesterday line is the fresh start (Walk was missed yesterday)
  await m.click('#dChore [data-close]'); await m.waitForTimeout(800);
  const yd = m.locator('button.yday[data-fresh]');
  check(await yd.count() === 1 && (await yd.textContent()).includes('Tap to put it behind you') && await m.locator('.yday .link').count() === 0, 'yesterday: the line itself is the fresh start, no separate button');
  await yd.click(); await m.waitForTimeout(500);
  check((await m.locator('.ydcard b').textContent()) === 'Fresh start', 'tap: a small Fresh start card (v94)');
  out.forEach(x => console.log(x)); console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
