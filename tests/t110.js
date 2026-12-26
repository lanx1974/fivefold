// v108 Groups side of the family features: rewards for points (organiser sets, member claims, organiser approves),
// away mode (turns open to anyone, streaks kept) and cheering a chore someone did.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/', MK = 'http://localhost:8811/mock/';
const day = n => { const d = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dump = async () => (await (await fetch(MK + 'dump')).json()).F;
const push = (table, rows, patch) => fetch(MK + 'push', { method: 'POST', body: JSON.stringify({ table, rows, patch }) });
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const ctx = async nm => { const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false }), m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
    await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', nm); await m.click('#nmGo'); await m.waitForTimeout(1800);
    const name = await m.evaluate(() => Core.store().profile.name), id = await m.evaluate(() => Core.myId()); return { c, m, name, id }; };
  const O = await ctx('Org Person'), K = await ctx('Kid Person');
  await fetch(MK + 'admin?name=' + encodeURIComponent(O.name));
  const a = O.m, k = K.m;
  await a.goto(U + 'games/tasks/'); await a.waitForTimeout(3200);
  await a.click('#bManage'); await a.waitForTimeout(700); await a.fill('#mgGName', 'Home'); await a.click('#mgGAdd'); await a.waitForTimeout(1200);
  for (const n of ['Dishes', 'Bins']) { await a.fill('#mgTName', n); await a.click('#mgTAdd'); await a.waitForTimeout(600); }
  await a.click('#dManage [data-close]'); await a.waitForTimeout(500);
  let F = await dump(); const G = F.groups.find(g => g.name === 'Home'), tid = n => F.tasks.find(t => t.name === n).id;
  // the kid is a member, does Dishes on their turn, earned 30 points this week, and did Bins today
  await push('group_members', [{ group_id: G.id, player_id: K.id, joined_at: day(-10) + 'T08:00:00Z' }], [[tid('Dishes'), { assigned_to: K.id, created_at: day(-9) + 'T08:00:00Z' }], [tid('Bins'), { created_at: day(-9) + 'T08:00:00Z' }]]);
  await push('task_done', [{ task_id: tid('Dishes'), period: day(-1), player_id: K.id, points: 20, done_at: day(-1) + 'T18:00:00Z' },
    { task_id: tid('Bins'), period: day(0), player_id: K.id, points: 10, done_at: day(0) + 'T08:00:00Z' }]);

  // 1. the organiser adds a reward on the group page
  await a.goto(U + 'games/tasks/#g=' + G.id); await a.waitForTimeout(3000);
  check((await a.locator('#fam').textContent()).includes('No rewards yet'), 'the organiser sees Rewards, with a hint when there are none');
  await a.click('#rwAdd'); await a.waitForTimeout(300);
  check(await a.locator('.rwl li').count() === 0, 'Add with no name adds nothing');
  await a.fill('#rwName', 'Film night'); await a.fill('#rwCost', '20'); await a.click('#rwAdd'); await a.waitForTimeout(1200);
  await a.fill('#rwName', 'Day out'); await a.fill('#rwCost', '100'); await a.click('#rwAdd'); await a.waitForTimeout(1200);
  check(await a.locator('.rwl li').count() === 2, 'two rewards added');

  // 2. the kid claims one with their points
  await k.goto(U + 'games/tasks/#g=' + G.id); await k.waitForTimeout(3200);
  check((await k.locator('#fam h2:has-text("Rewards")').textContent()).includes('You have 30 points to spend'), 'the member sees their points to spend');
  check(await k.locator('[data-rwclaim]').count() === 1 && (await k.locator('.rwneed').textContent()).includes('70 more'), 'what they can afford has Claim; the rest says how many more');
  check(await k.locator('#rwAdd').count() === 0 && await k.locator('[data-rwrm]').count() === 0, 'members can’t add or remove rewards');
  await k.click('[data-rwclaim]'); await k.waitForTimeout(200);
  check((await k.locator('[data-rwclaim]').textContent()) === 'Spend 20?', 'Claim asks once: Spend 20?');
  await k.click('[data-rwclaim]'); await k.waitForTimeout(1500);
  check((await k.locator('#fam h2:has-text("Rewards")').textContent()).includes('You have 10 points'), 'the points are held while it waits');
  check((await k.locator('.rwmine').textContent()).includes('Waiting for the organiser: Film night'), 'it says it’s waiting for the organiser');
  F = await dump(); check(F.reward_claims.length === 1 && F.reward_claims[0].status === 'waiting', 'the claim is saved, waiting');
  await k.screenshot({ path: 'rewards-member.png' });

  // 3. the organiser approves
  await a.reload(); await a.waitForTimeout(3000);
  check((await a.locator('.rwq').textContent()).includes(`${K.name} would like Film night`), 'the organiser sees the claim at the top of Rewards');
  await a.screenshot({ path: 'rewards-organiser.png' });
  await a.click('[data-rwyes]'); await a.waitForTimeout(1300);
  check(await a.locator('.rwq').count() === 0, 'approved: gone from the waiting list');
  await k.reload(); await k.waitForTimeout(3000);
  check((await k.locator('.rwmine').textContent()).includes('Approved: Film night'), 'the member sees it approved');

  // 4. cheering a chore: the organiser opens Bins, which the kid did today
  if (await a.locator('[data-v="all"]').count()) { await a.locator('[data-v="all"]').first().click(); await a.waitForTimeout(500); }
  await a.locator('.chore:has-text("Bins") .ct').click(); await a.waitForTimeout(1000);
  check(await a.locator('#dChore .clap').count() === 1, 'a done chore offers a cheer for whoever did it');
  await a.click('#dChore .clap'); await a.waitForTimeout(900);
  F = await dump(); check(F.cheers.length === 1 && F.cheers[0].kind === 'done' && F.cheers[0].to_id === K.id, 'the cheer is saved for that chore');
  check(await a.locator('#dChore .clap.done').count() === 1, 'and shows as sent');
  await a.click('#dChore [data-close]'); await a.waitForTimeout(700);

  // 5. the kid goes away for a week, from Settings
  await k.click('#bMore'); await k.waitForTimeout(300); await k.click('#more [data-set]'); await k.waitForTimeout(900);
  check(await k.locator('#awayGo').count() === 1, 'Settings in Groups has Away, with dates');
  await k.fill('#awTo', day(6)); await k.click('#awayGo'); await k.waitForTimeout(1300);
  check((await k.locator('#setGame').textContent()).includes('Until'), 'saved: Settings shows until when');
  F = await dump(); check(F.away.length === 1 && F.away[0].starts === day(0) && F.away[0].ends === day(6), 'away is saved for today to a week on');
  await k.keyboard.press('Escape'); await k.waitForTimeout(400);
  await k.goto(U + 'games/tasks/'); await k.waitForTimeout(3000);
  check((await k.locator('.awayb').textContent()).includes('You’re away'), 'Today says you’re away, with I’m back');
  // the organiser: Dishes is the kid's turn, so it's open to anyone
  await a.reload(); await a.waitForTimeout(3000);
  await a.locator('.chore:has-text("Dishes") .ct').click(); await a.waitForTimeout(1000);
  const line = await a.locator('#dChore').textContent();
  check(line.includes(`${K.name} is away until`) && line.includes('anyone can do it'), 'their turn is open to anyone while they’re away');
  await a.click('#dChore [data-close]'); await a.waitForTimeout(600);
  // back early
  await k.click('.awayb [data-awend]'); await k.waitForTimeout(1300);
  check(await k.locator('.awayb').count() === 0, 'I’m back ends it');
  F = await dump(); check(F.away.length === 0, 'started today, so it’s removed');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await O.c.close(); await K.c.close();
} catch (e) { out.push('STOPPED: ' + e.message.split('\n')[0]); } finally { await b?.close(); console.log(out.join('\n')); } })();
