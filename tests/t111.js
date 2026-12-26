// v109 Family page: getting to know you (20 questions, then 2 a day), the question of the day (answers shown once you've
// answered), the family quiz (multiple choice and guess who), polls (up to 4 answers and your own), and most engaged.
const { chromium, devices } = require('playwright');
const U = 'http://localhost:8812/fivefold/', MK = 'http://localhost:8811/mock/';
const dump = async () => (await (await fetch(MK + 'dump')).json()).F;
(async () => { const out = []; let b; try {
  b = await chromium.launch(); const errs = [], check = (ok, w) => out.push((ok ? 'PASS ' : 'FAIL ') + w);
  const ctx = async nm => { const c = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, isMobile: false, permissions: ['clipboard-read', 'clipboard-write'] }), m = await c.newPage(); m.on('pageerror', e => errs.push(nm + ': ' + e.message));
    await m.goto(U); await m.waitForTimeout(2800); await m.fill('#nmReal', nm); await m.click('#nmGo'); await m.waitForTimeout(1800);
    return { c, m, name: await m.evaluate(() => Core.store().profile.name), id: await m.evaluate(() => Core.myId()) }; };
  const A = await ctx('Fam Alpha'), B = await ctx('Fam Bravo'), Cc = await ctx('Fam Charlie');
  const a = A.m, bb = B.m, cc = Cc.m;
  const K = await a.evaluate(() => Core.api('rpc/make_circle', { method: 'POST', body: JSON.stringify({ p_name: 'The Pandas' }) }));
  const code = await a.evaluate(k => Core.api('rpc/circle_code', { method: 'POST', body: JSON.stringify({ c: k }) }), K);
  for (const m of [bb, cc]) await m.evaluate(code => Core.api('rpc/join_group', { method: 'POST', body: JSON.stringify({ p_code: code }) }), code);

  // 1. the circle's page links to Family; the Family page opens on getting to know you
  await a.goto(U + 'games/family/'); await a.waitForTimeout(3000);
  check((await a.locator('#fmT').textContent()) === 'The Pandas' && (await a.locator('#fmSub').textContent()).startsWith('3 people'), 'Family opens on your circle');
  check((await a.locator('.fmyou').textContent()).includes('Answer 20 quick questions') && (await a.locator('.fmyou').textContent()).includes('0 of 20'), 'getting to know you: 20 questions to start');
  await a.click('[data-flow]'); await a.waitForTimeout(300);
  check((await a.locator('.fmflow .fmqt').textContent()) === 'What’s your favourite food?'.replace('’', "'") && (await a.locator('.fmflow .fmsm').first().textContent()) === '1 of 20', 'one at a time: the first question, 1 of 20');
  await a.click('#flNext'); await a.waitForTimeout(200);
  check(await a.locator('#flA').count() === 1 && (await a.locator('.fmflow .fmsm').first().textContent()) === '1 of 20', 'Next with nothing typed doesn’t move on');
  const mineA = ['Pizza', 'Blue', 'Dog', 'Jaws', 'Bluey', 'Yellow', 'Matilda', 'Tennis', 'Mango', 'Peas', 'Trifle', 'Tea', 'Autumn', 'Friday', 'Cornwall', 'Cluedo', 'Twix', 'Salt', 'Ham', 'Mint'];
  for (let i = 0; i < 20; i++) {
    if (i === 3) {   // v110: Back to fix a spelling, then on from where you were
      check(await a.locator('#flBack').count() === 1, 'Back shows once you’ve answered one');
      await a.click('#flBack'); await a.waitForTimeout(250);
      check((await a.locator('.fmflow .fmsm').first().textContent()) === 'Changing an earlier answer' && (await a.inputValue('#flA')) === 'Dog', 'Back: the answer before, ready to change');
      await a.click('#flBack'); await a.waitForTimeout(250);
      check((await a.inputValue('#flA')) === 'Blue' && await a.locator('#flBack').count() === 1, 'Back again: one further');
      await a.fill('#flA', 'Bleu'); await a.click('#flNext'); await a.waitForTimeout(400);
      check((await a.locator('.fmflow .fmsm').first().textContent()) === '4 of 20' && (await a.inputValue('#flA')) === '', 'Save: back to question 4');
    }
    if (i === 6 || i === 9) { await a.click('#flSkip'); await a.waitForTimeout(250); continue; }
    await a.fill('#flA', mineA[i]); if (i % 2) await a.press('#flA', 'Enter'); else await a.click('#flNext'); await a.waitForTimeout(250);
  }
  check(await a.locator('.fmflow').count() === 0 && await a.locator('.fmyou').count() === 0, 'after 20 the flow ends; nothing more due today');
  let F = await dump();
  check(F.quiz_facts.filter(f => f.player_id === A.id).length === 20 && F.quiz_facts.find(f => f.player_id === A.id && f.q === 6).body === '', '20 saved, the skipped one empty');
  check(F.quiz_facts.find(f => f.player_id === A.id && f.q === 1).body === 'Bleu', 'the changed answer is saved');
  // Your answers: fix the spelling and fill in the skipped one
  await a.click('#fmMine'); await a.waitForTimeout(300);
  check(await a.locator('.fmed li').count() === 20 && (await a.inputValue('#fq1')) === 'Bleu' && (await a.getAttribute('#fq6', 'placeholder')).includes('Skipped'), 'Your answers: all 20, the skipped one marked');
  await a.fill('#fq1', 'Blue'); await a.press('#fq1', 'Tab'); await a.waitForTimeout(500);
  await a.fill('#fq6', 'Matilda'); await a.press('#fq6', 'Tab'); await a.waitForTimeout(500);
  await a.screenshot({ path: 'family-mine.png' });
  F = await dump();
  check(F.quiz_facts.find(f => f.player_id === A.id && f.q === 1).body === 'Blue' && F.quiz_facts.find(f => f.player_id === A.id && f.q === 6).body === 'Matilda', 'changes save as you go');
  await a.click('#mineDone'); await a.waitForTimeout(1200);
  check(await a.locator('.fmed').count() === 0 && await a.locator('.fmq').count() === 1, 'Done: back to the page');
  // the others answer too, a little differently
  for (const [m, w] of [[bb, ['Curry', 'Green', 'Cat', 'Up', 'Friends', 'Hello', 'Holes', 'Rugby', 'Kiwi', 'Corn', 'Cake', 'Juice', 'Spring', 'Monday', 'Wales', 'Chess', 'Mars', 'Cheese', 'Olive', 'Vanilla']],
                        [cc, ['Pizza', 'Red', 'Owl', 'Cars', 'Bluey', 'Wonderwall', 'Dune', 'Golf', 'Plum', 'Kale', 'Tart', 'Cola', 'Summer', 'Sunday', 'Skye', 'Uno', 'Kitkat', 'Prawn', 'Pineapple', 'Mint']]])
    await m.evaluate(w => Core.api('quiz_facts', { method: 'POST', body: JSON.stringify(w.map((body, q) => ({ q, body }))) }), w);

  // 2. the question of the day: hidden until you answer
  await a.reload(); await a.waitForTimeout(3000);
  const qText = await a.locator('.fmq .fmqt').textContent();
  const want = await a.evaluate(k => Family.qotdOf(k).t, K);
  check(qText === want && qText.length > 8, 'today’s question for the circle: ' + qText);
  await a.fill('#fmAns', 'Toast and jam'); await a.click('#fmSay'); await a.waitForTimeout(1200);
  check((await a.locator('.fmans').textContent()).includes('Toast and jam') && (await a.locator('.fmq .fmsm').textContent()).includes(`Waiting for ${B.name}, ${Cc.name}`), 'answered: you see yours, and who’s still to answer');
  await bb.goto(U + 'games/family/'); await bb.waitForTimeout(3000);
  check(await bb.locator('.fmans').count() === 0 && (await bb.locator('.fmq').textContent()).includes('Everyone sees the answers once they’ve given theirs.'), 'before answering, the others’ answers are hidden');
  await bb.fill('#fmAns', 'A long walk'); await bb.click('#fmSay'); await bb.waitForTimeout(1200);
  check((await bb.locator('.fmans li').count()) === 2 && (await bb.locator('.fmans').textContent()).includes('Toast and jam'), 'answered: now you see everyone’s');
  await bb.click('#fmEdit'); await bb.fill('#fmAns', 'A long walk with the dog'); await bb.click('#fmSay'); await bb.waitForTimeout(1200);
  check((await bb.locator('.fmans').textContent()).includes('with the dog'), 'Change mine');

  // 3. the quiz: questions everyone answered, about each of them; multiple choice and guess who
  await a.reload(); await a.waitForTimeout(3200);
  F = await dump(); const Z = F.circle_quiz;
  check(Z.length === 3 && Z.some(z => z.style === 'who') && Z.some(z => z.style === 'mc'), 'three questions today, both styles: ' + Z.map(z => z.style + ':' + z.q).join(','));
  check(!Z.some(z => z.q === 9), 'a question someone skipped isn’t asked');
  await a.screenshot({ path: 'family-top.png' });
  const items = a.locator('.fmqi');
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i], it = items.nth(i);
    if (z.about === A.id) { check((await it.textContent()).includes('This one’s about you') && await it.locator('button:enabled').count() === 0, 'a question about you: you can’t guess it'); continue; }
    const pick = z.style === 'who' ? z.about : z.answer;
    await it.locator(`button[data-pick="${pick}"]`).click(); await a.waitForTimeout(1200);
    const t = await items.nth(i).textContent();
    check(t.includes('Right!') && await items.nth(i).locator('.fmopt.ok').count() === 1, `${z.style === 'who' ? 'guess who' : 'multiple choice'}: the right answer: ${t.slice(0, 90)}`);
  }
  F = await dump(); check(F.quiz_guesses.filter(g => g.player_id === A.id && g.right_).length >= 2, 'the guesses are saved, marked right');
  // a wrong guess by B, if a question isn't about them
  await bb.reload(); await bb.waitForTimeout(3200);
  const zb = Z.findIndex(z => z.about !== B.id && z.style === 'mc');
  if (zb >= 0) { const z = Z[zb], wrong = z.options.find(o => o !== z.answer);
    await bb.locator('.fmqi').nth(zb).locator(`button[data-pick="${wrong}"]`).click(); await bb.waitForTimeout(1200);
    const it = bb.locator('.fmqi').nth(zb);
    check((await it.textContent()).includes('Not quite') && await it.locator('.fmopt.no').count() === 1 && await it.locator('.fmopt.ok').count() === 1, 'a wrong guess shows the right answer'); }

  // 4. polls
  await a.click('#pfNew'); await a.waitForTimeout(200);
  await a.click('#pfGo'); await a.waitForTimeout(200);
  check((await a.locator('#pfErr').textContent()).includes('question'), 'Ask with no question asks for one');
  await a.fill('#pfQ', 'Pizza or curry tonight?'); await a.fill('[data-oi="0"]', 'Pizza'); await a.fill('[data-oi="1"]', 'Curry');
  await a.click('#pfMore'); await a.fill('[data-oi="2"]', 'Fish and chips'); await a.check('#pfOther'); await a.click('#pfGo'); await a.waitForTimeout(1300);
  check(await a.locator('.fmpoll').count() === 1 && (await a.locator('.fmpoll .fmph').textContent()).includes('0 votes'), 'the poll is asked, with three answers');
  check(await a.locator('.fmvo .fmvn').count() === 0, 'results stay hidden until you vote');
  await bb.reload(); await bb.waitForTimeout(3000);
  await bb.locator('.fmvo', { hasText: 'Curry' }).click(); await bb.waitForTimeout(1200);
  check(await bb.locator('.fmvo.me').count() === 1 && (await bb.locator('.fmvo.me .fmvn').textContent()) === '1', 'a vote, and the results show');
  await cc.goto(U + 'games/family/'); await cc.waitForTimeout(3000);
  await cc.fill('[data-own]', 'Sushi'); await cc.click('[data-ownb]'); await cc.waitForTimeout(1200);
  check((await cc.locator('.fmvother').textContent()).includes('Sushi'), 'your own answer shows with your name');
  await a.reload(); await a.waitForTimeout(3000);
  await a.locator('.fmvo', { hasText: 'Pizza' }).click(); await a.waitForTimeout(1200);
  check((await a.locator('.fmpoll .fmph small').textContent()).includes('Everyone has voted') && await a.locator('.fmvo:enabled').count() === 0, 'once everyone has voted it closes');
  F = await dump(); check(F.poll_votes.length === 3, 'three votes saved');

  // 5. most engaged
  const lb = await a.locator('.fmlb li').allTextContents();
  check(lb.length === 3 && lb[0].includes('You') && lb[0].includes('🏅'), 'most engaged: you lead, with the medal: ' + lb[0].replace(/\s+/g, ' '));
  await a.click('[data-lb="a"]'); await a.waitForTimeout(200);
  check(await a.locator('[data-lb="a"][aria-pressed="true"]').count() === 1, 'This year');
  await a.locator('.fmpolls').scrollIntoViewIfNeeded(); await a.waitForTimeout(300); await a.screenshot({ path: 'family-polls.png' });
  await a.locator('.fmlb').scrollIntoViewIfNeeded(); await a.waitForTimeout(300); await a.screenshot({ path: 'family-bottom.png' });

  // 6. v110: circles are the home screen's third section (not on the puzzles page); the circle's page links here
  await a.goto(U); await a.waitForTimeout(4200);
  check((await a.locator('#cards .tile2 .nm').allTextContents()).join() === 'Puzzles,Today,Circles', 'home: three sections, Puzzles, Today and Circles, even in no group');
  const tile = await a.locator('#tCircles').textContent();
  check(tile.includes('The Pandas · answered') && tile.includes(want), 'the Circles tile: the circle’s question of the day: ' + tile.replace(/\s+/g, ' ').slice(0, 120));
  check((await a.locator('#tCircles').getAttribute('href')) === 'games/family/', 'it opens the Family page');
  await a.goto(U + '#puzzles'); await a.waitForTimeout(3000);
  check(!(await a.locator('main.hub').textContent()).includes(want), 'the puzzles page has no circle questions on it');
  await cc.goto(U); await cc.waitForTimeout(4200);
  check((await cc.locator('#tCircles').textContent()).includes('today’s question'), 'not answered yet: the tile says today’s question');
  await cc.goto(U + '#puzzles'); await cc.waitForTimeout(2500);
  await cc.click('#bMore'); await cc.waitForTimeout(300); await cc.click('#more [data-circ]'); await cc.waitForTimeout(900); await cc.click('.cicard'); await cc.waitForTimeout(800);
  check((await cc.locator('.cifam').getAttribute('href')).endsWith('games/family/#c=' + K), 'a circle’s page links to its Family page');

  // 7. a new day: two more questions about you; the question changes and doesn't come back for 1,025 days
  await a.goto(U + 'games/family/'); await a.waitForTimeout(2500);
  const n = await a.evaluate(k => { const s = new Set(); for (let d = 0; d < QOTD.length; d++) s.add(Family.qotdIndex(k, d)); return s.size; }, K);
  check(n === 1025, 'every circle walks all 1,025 questions before any repeats: ' + n);
  await a.click('#bMore'); await a.waitForTimeout(300);
  check(await a.locator('#more [data-circ]').count() === 1, 'the Family page’s ••• menu has Circles'); await a.keyboard.press('Escape'); await a.waitForTimeout(200);
  // pretend the 20 were answered yesterday: today brings 2 new ones
  await fetch(MK + 'age?table=quiz_facts&days=1');
  await a.reload(); await a.waitForTimeout(2500);
  check((await a.locator('.fmyou').textContent()).includes('2 new questions about you'), 'the next day: 2 new questions about you');
  await a.click('[data-flow]'); await a.waitForTimeout(300);
  check((await a.locator('.fmflow .fmsm').first().textContent()) === '1 of 2' && (await a.locator('.fmflow .fmqt').textContent()) === 'What always makes you laugh?', 'they carry on from question 21, a deeper one first: ' + await a.locator('.fmflow .fmqt').textContent());
  for (const w of ['Vet', 'Japan']) { await a.fill('#flA', w); await a.click('#flNext'); await a.waitForTimeout(300); }
  check(await a.locator('.fmflow').count() === 0 && await a.locator('.fmyou').count() === 0, 'two done: nothing more until tomorrow');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await A.c.close(); await B.c.close(); await Cc.c.close();
} catch (e) { out.push('STOPPED: ' + e.message.split('\n')[0]); } finally { await b?.close(); console.log(out.join('\n')); } })();
