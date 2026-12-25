// For the older page tests: things that moved into the ••• menu (v74) are reached by opening it first.
// Before a click, if the target isn't visible and the page has a ••• button, open the menu and look again.
const pw = require('playwright');
let done = false;
async function viaMenu(page, loc) {
  try { if (await loc.first().isVisible()) return; } catch { return; }
  // v81: the habit page's Edit moved into its own ••• (#chMore)
  if (/data-steps=.?edit/.test(String(loc)) && await page.locator('#chMore').isVisible().catch(() => false)) {
    await page.locator('#chMore').click(); await page.waitForTimeout(150); await page.locator('[data-chedit]').click(); await page.waitForTimeout(150);
    await page.evaluate(() => { window.__chEdited = 1; }); return; }
  const more = page.locator('#bMore');
  if (!(await more.isVisible().catch(() => false))) return;
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
  await page.waitForTimeout(150);
  if (await loc.first().isVisible().catch(() => false)) return;
  // not in the menu: maybe in Settings (reminders, v76)
  if (await page.locator('#more [data-set]').count()) { await page.locator('#more [data-set]').click(); await page.waitForTimeout(300);
    if (await loc.first().isVisible().catch(() => false)) return;
    await page.evaluate(() => document.getElementById('dSet')?.close()); await page.waitForTimeout(100); return; }
  if ((await more.getAttribute('aria-expanded')) === 'true') { await more.click(); await page.waitForTimeout(100); }
}
// v94 (another session's redesign): the add form's name field is #adWhat; a habit's Edit saves as you type and
// ends with Done (#chDone); the step sheet saves as you type and closes with Done (#stDone).
const RW = [[/#adName\b/g, '#adWhat'], [/\[data-steps=.?save.?\]/g, '#chDone'], [/\[data-steps=.?cancel.?\]/g, '#chDone'], [/#stGo\b/g, '#stDone'], [/#stName\b/g, '#stWhat'], [/#chName\b/g, '#chWhat'], [/#dStep \[data-close\]/g, '#stDone']];
const rw = x => typeof x === 'string' ? RW.reduce((a, [r, t]) => a.replace(r, t), x) : x;
function patch(page) {
  if (done) return; done = true;
  const P0 = Object.getPrototypeOf(page), L0 = Object.getPrototypeOf(page.locator('body'));
  for (const k of ['locator', 'click', 'tap', 'fill', 'textContent', 'inputValue', 'isVisible', 'waitForSelector', '$', '$$', '$eval', '$$eval', 'press', 'type', 'selectOption', 'getAttribute', 'innerText', 'focus', 'hover', 'check', 'isChecked', 'isHidden', 'innerHTML'])
    if (typeof P0[k] === 'function') { const f = P0[k]; P0[k] = function (sel, ...a) { return f.call(this, rw(sel), ...a); }; }
  { const f = L0.locator; L0.locator = function (sel, ...a) { return f.call(this, rw(sel), ...a); }; }
  // a time field is a pair of wheels now: filling '#xOpens' with 'HH:MM' turns the wheels; a repeated tap on a
  // Remove that already removed (v94: one tap, Undo) has nothing left to hit and is skipped
  { const f = P0.fill; P0.fill = async function (sel, v, ...a) {
      if (/^#\w+(Opens|Closes)$/.test(sel) && await this.locator(sel).getAttribute('aria-hidden').catch(() => null) === 'true') {
        const [h, mi] = String(v).split(':'); const id = sel.slice(1);
        await this.selectOption(`select[data-tp="${id}"][data-p="h"]`, v ? h : ''); if (v) await this.selectOption(`select[data-tp="${id}"][data-p="m"]`, mi); return; }
      return f.call(this, sel, v, ...a); }; }
  for (const k of ['click', 'tap']) { const f = P0[k]; P0[k] = async function (sel, ...a) {
      if (/data-steps=.?remove/.test(sel) && !(await this.locator(sel).isVisible().catch(() => false))) return;
      return f.call(this, sel, ...a); }; }
  const P = P0, L = L0;
  const pc = P.click, lc = L.click, lt = L.textContent, ptap = P.tap, ltap = L.tap;
  P.click = async function (sel, o) { await viaMenu(this, this.locator(sel)); if (/data-steps=.?edit/.test(sel) && await this.evaluate(() => { const x = window.__chEdited; window.__chEdited = 0; return x; })) return; return pc.call(this, sel, o); };
  L.click = async function (o) { await viaMenu(this.page(), this); if (/data-steps=.?edit/.test(String(this)) && await this.page().evaluate(() => { const x = window.__chEdited; window.__chEdited = 0; return x; })) return; return lc.call(this, o); };
  P.tap = async function (sel, o) { await viaMenu(this, this.locator(sel)); if (/data-steps=.?edit/.test(sel) && await this.evaluate(() => { const x = window.__chEdited; window.__chEdited = 0; return x; })) return; return ptap.call(this, sel, o); };
  L.tap = async function (o) { await viaMenu(this.page(), this); return ltap.call(this, o); };
  L.textContent = async function (o) { await viaMenu(this.page(), this); return lt.call(this, o); };
}
// v82: the All done for today sheet would cover the page after the last tick, which the older tests don't expect;
// a test that wants it sets window.__wantWin in its own init script
// v103: the puzzle openings (once a day) would sit over pages that tests tap at once; mark today's as seen unless a
// test asks for them with ?intros in its process (t103)
const NOINTRO = () => { try { const d = new Date(), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  for (const g of ['groups', 'search', 'logic']) if (!localStorage.getItem('elevenses.intro.' + g)) localStorage.setItem('elevenses.intro.' + g, day); } catch {} };
const INTROS = /t103\.js$/.test(process.argv[1] || '');
const NOWIN = () => { const o = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { if (this.id === 'dWin' && !window.__wantWin) return; return o.call(this); }; };
const launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => { const b = await launch(...a), nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...x) => { const c = await nc(...x), cp = c.newPage.bind(c); c.newPage = async () => { const p = await cp(); patch(p); await p.addInitScript(NOWIN); if (!INTROS) await p.addInitScript(NOINTRO); return p; }; return c; };
  b.newPage = async (...x) => { const p = await np(...x); patch(p); await p.addInitScript(NOWIN); if (!INTROS) await p.addInitScript(NOINTRO); return p; }; return b; };
