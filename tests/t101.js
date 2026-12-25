// v101: every puzzle's ••• menu offers Leaderboard, Practice (then back to today's) and How to play. The v74 menu
// had dropped them, leaving Practice reachable only through Profile.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/';
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false }); const m = await c.newPage(); m.on('pageerror', e => errs.push(e.message));
  await m.goto(U); await m.waitForTimeout(3000); await m.fill('#nmReal', 'Menu Checker'); await m.click('#nmGo'); await m.waitForTimeout(1500);
  const more = async () => { await m.click('#bMore'); await m.waitForTimeout(250); return (await m.locator('#more .mi').allTextContents()).map(x => x.trim()); };
  for (const g of ['fivefold', 'groups', 'search', 'logic', 'path']) {
    await m.goto(U + `games/${g}/`); await m.waitForTimeout(2200);
    await m.waitForFunction(() => !document.getElementById('sub')?.textContent.includes('Playing as'), null, { timeout: 8000 }).catch(() => {});   // the greeting first
    for (let i = 0; i < 3 && await m.locator('dialog[open]').count(); i++) { await m.keyboard.press('Escape'); await m.waitForTimeout(300); }
    let items = await more();
    check(JSON.stringify(items.map(x => x.split(/(?=[A-Z])/)[0].replace('How to play','How ').trim())) === JSON.stringify(['How','Leaderboard','Practice','Settings']) || (items.length === 4 && items[0].startsWith('How to play') && items[1].startsWith('Leaderboard') && items[2].startsWith('Practice') && items[3].startsWith('Settings')), `${g}: ••• is exactly How to play, Leaderboard, Practice, Settings: ` + items.join(' / '));
    check(items.some(x => x.startsWith('Leaderboard')) && items.some(x => x.startsWith('Practice')) && items.some(x => x.startsWith('How to play')), `${g}: ••• has Leaderboard, Practice and How to play`);
    await m.locator('#more [data-go="mode"]').click(); await m.waitForTimeout(800);
    for (let i = 0; i < 3 && await m.locator('dialog[open]').count(); i++) { await m.keyboard.press('Escape'); await m.waitForTimeout(300); }
    check((await m.locator('#sub').textContent()).includes('Practice'), `${g}: Practice starts a practice puzzle: ` + await m.locator('#sub').textContent());
    items = await more();
    check(items.some(x => x.startsWith('Today’s')), `${g}: then the menu offers the way back to today’s`);
    await m.locator('#more [data-go="mode"]').click(); await m.waitForTimeout(800);
    for (let i = 0; i < 3 && await m.locator('dialog[open]').count(); i++) { await m.keyboard.press('Escape'); await m.waitForTimeout(300); }
    check(!(await m.locator('#sub').textContent()).includes('Practice'), `${g}: and back to today’s`);
    await more(); await m.locator('#more [data-go="help"]').click(); await m.waitForTimeout(500);
    check(await m.locator('#dHelp[open]').count() === 1, `${g}: How to play opens`); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
    await more(); await m.locator('#more [data-go="board"]').click(); await m.waitForTimeout(800);
    check(await m.locator('#dBoard[open]').count() === 1, `${g}: Leaderboard opens`); await m.keyboard.press('Escape'); await m.waitForTimeout(300);
  }
  await m.goto(U + 'games/tasks/'); await m.waitForTimeout(2500);
  const ti = await more(); check(!ti.some(x => /^(Practice|How to play|Leaderboard)/.test(x)), 'Groups’ ••• has no puzzle items');
  check(ti.some(x => x.startsWith('Join a group')) && ti.some(x => x.startsWith('Settings')) && !ti.some(x => x.startsWith('Guide')), 'Groups’ •••: Join a group and Settings, no Guide: ' + ti.join(' / '));
  await m.goto(U); await m.waitForTimeout(2500);
  const hi = await more(); check(hi.some(x => x.startsWith('Guide')) && hi.some(x => x.startsWith('Settings')) && hi.some(x => x.startsWith('Join a group')), 'home •••: Settings, Join a group and Guide: ' + hi.join(' / '));
  await m.goto(U + 'games/guide/'); await m.waitForTimeout(2500);
  const gi = await more(); check(!gi.some(x => /^(Guide|Join a group|Manage)/.test(x)) && gi.some(x => x.startsWith('Settings')), 'the guide’s •••: no group items or Guide: ' + gi.join(' / '));
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
} catch (e) { out.push('STOPPED ' + e.stack); } finally { await b?.close(); console.log(out.join('\n')); } })();
