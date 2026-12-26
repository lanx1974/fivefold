// v111: circles run their own chores: chore lists in a circle, admins (lead + elected), who may add chores, points
// set by admins only, handing over the lead, and the Groups screens following those roles.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
const IPHONE = devices['iPhone 13'];
const join = async (b, name) => { const c = await b.newContext({ ...IPHONE }), m = await c.newPage();
  await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', name); await m.click('#nmGo'); await m.waitForTimeout(2200); return [c, m]; };
const nameOf = m => m.evaluate(() => Core.store().profile.name);
const dump = () => fetch('http://localhost:8811/mock/dump').then(r => r.json()).then(j => j.F);
const openCircles = async m => { await m.click('#bMore'); await m.waitForTimeout(300); await m.click('#more [data-circ]'); await m.waitForTimeout(1200); };
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const [ca, a] = await join(b, 'Lead Parent'), [cb, k] = await join(b, 'Kid One'), [cc, p2] = await join(b, 'Other Parent');
  for (const m of [a, k, p2]) m.on('pageerror', e => errs.push(e.message));
  const K = await nameOf(k), P2 = await nameOf(p2);

  // 1. a circle; the lead makes a chore list on its page
  await openCircles(a); await a.fill('#ciName', 'Home'); await a.click('#ciMake'); await a.waitForTimeout(1500);
  check((await a.locator('#ciSub').textContent()).includes('you lead it'), 'the maker leads the circle');
  const code = (await a.locator('#ciCodeShow').textContent()).trim();
  check((await a.locator('#ciBody').textContent()).includes('No chore lists yet') && await a.locator('#ciList').count() === 1, 'Chores: none yet, and the lead can make one');
  for (const m of [k, p2]) { await m.goto(U + '#circle=' + code); await m.waitForTimeout(2500); await m.evaluate(() => document.getElementById('dCirc').close()); }
  await a.click('#ciBack'); await a.waitForTimeout(200); await a.click('.cicard'); await a.waitForTimeout(1200);
  await a.fill('#ciList', 'Kitchen'); await a.click('#ciListGo'); await a.waitForTimeout(2500);
  check(/\/games\/tasks\/#g=/.test(a.url()), 'making a list opens it in Groups');
  let F = await dump(); const L = F.groups.find(g => g.name === 'Kitchen');
  check(L && L.circle_id && F.group_members.filter(m => m.group_id === L.id).length === 3, 'the list belongs to the circle, and all 3 are in it');
  // 2. the lead adds a chore with points; the kid can only suggest
  await a.waitForTimeout(1500);
  await a.click('#bAdd'); await a.waitForTimeout(400);
  check((await a.locator('#adGo').textContent()) === 'Add', 'the lead adds straight onto the list');
  await a.fill('#adWhat', 'Empty dishwasher'); await a.selectOption('#adIn', L.id); await a.click('#adGo'); await a.waitForTimeout(1500);
  await k.goto(U + 'games/tasks/#g=' + L.id); await k.waitForTimeout(3000);
  await k.click('#bAdd'); await k.waitForTimeout(400); await k.selectOption('#adIn', L.id); await k.waitForTimeout(100);
  check((await k.locator('#adGo').textContent()) === 'Suggest it' && (await k.locator('#adWhy').textContent()).includes('admins'), 'a member suggests, to the admins');
  await k.keyboard.press('Escape');
  await k.click('#bMore'); await k.waitForTimeout(300);
  check(await k.locator('#more [data-manage]').count() === 0, 'a member has no Manage chores');
  await k.keyboard.press('Escape');
  // 3. roles: the lead lets the kid add chores, and makes the other parent an admin
  await openCircles(a); await a.click('.cicard'); await a.waitForTimeout(1200);
  check((await a.locator('.cimem').textContent()).includes('Lead'), 'People: the lead is marked');
  await a.click(`.cip[data-who]:has-text("${K}")`); await a.waitForTimeout(300);
  check(await a.locator('.ciopts [data-role="admin"]').count() === 1 && await a.locator('.ciopts [data-lead]').count() === 1, 'tapping someone shows Admin, Can add chores, Make lead');
  await a.screenshot({ path: 'circle-roles.png' });
  await a.click('.ciopts [data-role="add"]'); await a.waitForTimeout(1200);
  check((await a.locator('.cimem').textContent()).includes('Adds chores'), 'the kid can add chores now');
  await a.click(`.cip[data-who]:has-text("${P2}")`); await a.waitForTimeout(300); await a.click('.ciopts [data-role="admin"]'); await a.waitForTimeout(1200);
  F = await dump();
  check(F.circle_members.find(m => m.player_id === F.circle_members.find(x => x.can_add)?.player_id)?.can_add && F.circle_members.filter(m => m.admin).length === 1, 'saved: one can add, one admin');
  // 4. the kid adds directly, at 10 points, and can't change points
  await k.reload(); await k.waitForTimeout(3500);
  await k.click('#bAdd'); await k.waitForTimeout(400); await k.selectOption('#adIn', L.id); await k.waitForTimeout(100);
  check((await k.locator('#adGo').textContent()) === 'Add', 'with permission, the kid adds straight on');
  await k.fill('#adWhat', 'Wipe table'); await k.click('#adGo'); await k.waitForTimeout(1800);
  F = await dump(); const T = F.tasks.find(t => t.name === 'Wipe table');
  check(T && T.active && T.points === 10, 'their chore is on the list at 10 points');
  const r = await k.evaluate(id => Core.api('tasks?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ points: 500, name: 'Wipe the table' }) }), T.id);
  F = await dump(); check(F.tasks.find(t => t.id === T.id).points === 10 && F.tasks.find(t => t.id === T.id).name === 'Wipe the table', 'they can rename it but points stay the admins’');
  // 5. the other parent (admin) has Manage chores, with the list and no full player list
  await p2.goto(U + 'games/tasks/'); await p2.waitForTimeout(3500);
  await p2.click('#bMore'); await p2.waitForTimeout(300);
  check(await p2.locator('#more [data-manage]').count() === 1, 'an admin gets Manage chores');
  await p2.click('#more [data-manage]'); await p2.waitForTimeout(1500);
  const mg = await p2.locator('#mg').textContent();
  check(mg.includes('A list of Home') && mg.includes('Wipe the table') && await p2.locator('#mgInv').count() === 0 && await p2.locator('#mgCirc').count() === 1, 'Manage: the circle’s list, people managed under the circle');
  await p2.fill(`[data-pts="${T.id}"]`, '25'); await p2.press(`[data-pts="${T.id}"]`, 'Tab'); await p2.waitForTimeout(1200);
  F = await dump(); check(F.tasks.find(t => t.id === T.id).points === 25, 'an admin sets the points');
  await p2.screenshot({ path: 'circle-manage.png' });
  // 6. hand over the lead
  await a.click(`.cip[data-who]:has-text("${P2}")`); await a.waitForTimeout(300);
  if (await a.locator('.ciopts').count() === 0) { await a.click(`.cip[data-who]:has-text("${P2}")`); await a.waitForTimeout(300); }
  await a.click('.ciopts [data-lead]'); await a.waitForTimeout(200); await a.click('.ciopts [data-lead]'); await a.waitForTimeout(1500);
  F = await dump(); const P2id = F.circle_members.find(m => m.player_id !== F.circles[0].owner && m.admin)?.player_id;
  check((await a.locator('#ciSub').textContent()).includes('you’re an admin') && F.circle_members.filter(m => m.admin).length >= 1, 'the lead is handed over; the old lead stays an admin');
  check(await a.locator('#ciDel').count() === 0 && await a.locator('#ciLeave').count() === 1, 'the old lead can leave now, and can’t delete it');
  // 6b. admin tools: approval on, a join request let in; add someone by exact name; remove
  const [cd, d] = await join(b, 'Late Joiner'), [ce, e2] = await join(b, 'Named Cousin'); d.on('pageerror', e => errs.push(e.message)); const E2 = await nameOf(e2);
  await p2.goto(U); await p2.waitForTimeout(2500); await openCircles(p2); await p2.click('.cicard'); await p2.waitForTimeout(1500);
  check(await p2.locator('#ciApp').count() === 1 && (await p2.locator('#ciApp').getAttribute('aria-pressed')) === 'false', 'admins see the approval switch, off to start');
  await p2.click('#ciApp'); await p2.waitForTimeout(1200);
  check((await p2.locator('#ciApp').getAttribute('aria-pressed')) === 'true', 'switched on: people need letting in');
  const code2 = (await p2.locator('#ciCodeShow').textContent()).trim();
  await d.goto(U + '#circle=' + code2); await d.waitForTimeout(3000);
  F = await dump(); check(F.circle_requests.length === 1 && !F.circle_members.some(m => m.player_id === F.circle_requests[0].player_id), 'the code makes a request; not in yet');
  check((await d.locator('#ciBody').textContent()).includes('Waiting for an admin'), 'they see they’re waiting');
  await p2.click('#ciBack'); await p2.waitForTimeout(200); await p2.click('.cicard'); await p2.waitForTimeout(1500);
  check(await p2.locator('.cireq li').count() === 1, 'the admin sees Waiting to join');
  await p2.screenshot({ path: 'circle-requests.png' });
  await p2.click('.cireq [data-yes]'); await p2.waitForTimeout(1500);
  F = await dump(); check(F.circle_requests.length === 0 && F.circle_members.filter(m => m.circle_id === F.circles[0].id).length === 4 && F.group_members.filter(m => m.group_id === L.id).length === 4, 'Let in: they’re in the circle and its list');
  await p2.fill('#ciAdd', 'Nobody Called This'); await p2.click('#ciAddGo'); await p2.waitForTimeout(1000);
  check((await p2.locator('#ciErr').textContent()).includes('No player has that name'), 'an unknown name is refused');
  await p2.fill('#ciAdd', E2.toLowerCase()); await p2.click('#ciAddGo'); await p2.waitForTimeout(1500);
  check((await p2.locator('.cimem').textContent()).includes(E2), 'Add: someone added by their player name');
  await p2.click(`.cip[data-who]:has-text("${E2}")`); await p2.waitForTimeout(300); await p2.click('.ciopts .rm'); await p2.waitForTimeout(200); await p2.click('.ciopts .rm'); await p2.waitForTimeout(1500);
  check(!(await p2.locator('.cimem').textContent()).includes(E2), 'an admin removes someone');
  await k.goto(U); await k.waitForTimeout(2000); await openCircles(k); await k.click('.cicard'); await k.waitForTimeout(1200);
  check(await k.locator('#ciApp').count() === 0 && await k.locator('#ciAdd').count() === 0, 'members don’t get the admin tools');
  await k.evaluate(() => document.getElementById('dCirc').close());
  // 7. the home screen and menu: no Join a group, Circles holds joining
  await k.goto(U); await k.waitForTimeout(2500); await k.click('#bMore'); await k.waitForTimeout(300);
  const menu = await k.locator('#more').textContent();
  check(!menu.includes('Join a group') && menu.includes('Circles'), 'the menu: Circles, no Join a group');
  check(errs.length === 0, 'no page errors: ' + errs.slice(0, 3).join(' | '));
} catch (e) { out.push('FAIL threw: ' + e.message.split('\n')[0]); } finally { if (b) await b.close(); console.log(out.join('\n')); } })();
