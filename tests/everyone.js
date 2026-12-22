// Older tests were written for the full list: start every phone on Everyone unless it chose otherwise
const pw = require('playwright'), launch = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => { const b = await launch(...a), nc = b.newContext.bind(b);
  b.newContext = async (...o) => { const c = await nc(...o); await c.addInitScript(() => { try { const s = JSON.parse(localStorage.getItem('fivefold.v1') || 'null'); if (s) { const t = ((s.g ||= {}).tasks ||= {}); if (t.all === undefined) { t.all = 1; localStorage.setItem('fivefold.v1', JSON.stringify(s)); } } } catch {} }); return c; };
  return b; };
