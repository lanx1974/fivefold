// Checks every Logic picture: rows the right length, and solvable from its clues alone, a line at a time.
//   node tools/logic-check.js
const L = require('../src/logic/puzzles.js');
function lineSolve(len, clue, known) {   // every placement of the clue that agrees with what's known; returns what they all share
  let common = null;
  const place = (i, at, line) => {
    if (i === clue.length) { const full = line.concat(Array(len - line.length).fill(0)); if (full.every((v, k) => known[k] < 0 || known[k] === v)) common = common ? common.map((v, k) => v === full[k] ? v : -1) : full; return; }
    for (let s = at; s + clue[i] <= len; s++) {
      const seg = line.concat(Array(s - line.length).fill(0), Array(clue[i]).fill(1));
      if (seg.some((v, k) => known[k] >= 0 && known[k] !== v)) continue;
      const next = i < clue.length - 1 ? seg.concat([0]) : seg;
      if (next.length > len) continue;
      if (next.some((v, k) => known[k] >= 0 && known[k] !== v)) continue;
      place(i + 1, next.length, next);
    }
  };
  place(0, 0, []);
  return common;
}
let bad = 0;
for (const [kind, list] of [['small', L.small], ['large', L.large]]) list.forEach((p, i) => {
  const n = p.n;
  if (p.rows.some(r => r.length !== n)) { console.log(`${kind} ${i} ${p.name}: a row is not ${n} long`); bad++; return; }
  const { rows, cols } = L.clues(p);
  const g = Array.from({ length: n }, () => Array(n).fill(-1));
  for (let changed = true; changed;) {
    changed = false;
    for (let r = 0; r < n; r++) { const res = lineSolve(n, rows[r], g[r]); if (!res) { console.log('contradiction'); return; } res.forEach((v, c) => { if (v >= 0 && g[r][c] < 0) { g[r][c] = v; changed = true; } }); }
    for (let c = 0; c < n; c++) { const col = g.map(row => row[c]); const res = lineSolve(n, cols[c], col); res.forEach((v, r) => { if (v >= 0 && g[r][c] < 0) { g[r][c] = v; changed = true; } }); }
  }
  const unknown = g.flat().filter(v => v < 0).length;
  if (unknown) { bad++; console.log(`${kind} ${i} ${p.name}: ${unknown} squares can't be worked out\n` + g.map(r => r.map(v => v < 0 ? '?' : v ? '#' : '.').join('')).join('\n')); }
});
console.log(bad ? `${bad} to fix` : `all ${L.small.length + L.large.length} pictures solve by logic alone`);
process.exitCode = bad ? 1 : 0;
