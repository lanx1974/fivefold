// Lays out each Search theme in the 6 x 8 grid and writes src/search/puzzles.js.
//   node tools/search-gen.js
// Every word snakes through touching letters (diagonals too), the words fill the grid exactly, no two
// diagonal steps cross, the theme's own word touches two opposite sides, and each word can be traced
// only one way in the finished grid. The layout for each theme is fixed by its number, so rerunning
// gives the same grids. A word may be traced through its own squares in any order that spells it.
const fs = require('fs'), path = require('path');
const THEMES = require('./search-themes.js');
const W = 6, H = 8, N = W * H;
const START = 351;   // the first day Search is played: 18 December 2026 (day 0 is 1 January 2026)

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NB = Array.from({ length: N }, (_, i) => { const r = i / W | 0, c = i % W, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < H && cc >= 0 && cc < W) out.push(rr * W + cc); }
  return out; });
const crossKey = (a, b) => {   // a diagonal step a-b crosses the other diagonal of the same 2 x 2 square
  const ra = a / W | 0, ca = a % W, rb = b / W | 0, cb = b % W;
  if (ra === rb || ca === cb) return null;
  const x = ra * W + cb, y = rb * W + ca; return x < y ? x + '-' + y : y + '-' + x; };
const edgeKey = (a, b) => a < b ? a + '-' + b : b + '-' + a;

function hamilton(rnd) {   // one line through every square, diagonal steps allowed but never crossing
  let p = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) p.push(r * W + (r % 2 ? W - 1 - c : c));
  const crosses = q => { const d = new Set(), all = [];
    for (let i = 1; i < q.length; i++) { const k = crossKey(q[i - 1], q[i]); if (k) all.push([k, edgeKey(q[i - 1], q[i])]); }
    for (const [, e] of all) d.add(e);
    return all.some(([k]) => d.has(k)); };
  for (let it = 0; it < 6000; it++) {   // backbite: join an end to a neighbour on the line, reverse the loop formed
    if (rnd() < .5) p.reverse();
    const h = p[p.length - 1], nb = NB[h].filter(x => x !== p[p.length - 2]), n = nb[rnd() * nb.length | 0];
    const i = p.indexOf(n);
    const q = p.slice(0, i + 1).concat(p.slice(i + 1).reverse());
    if (!crosses(q)) p = q;
  }
  return p;
}
function layout(key, words, seed) {
  const rnd = mulberry32(seed);
  const line = hamilton(rnd);
  const spans = p => { const rs = p.map(i => i / W | 0), cs = p.map(i => i % W);
    return (cs.includes(0) && cs.includes(W - 1)) || (rs.includes(0) && rs.includes(H - 1)); };
  for (let t = 0; t < 200; t++) {   // cut the line into the words, in some order, until the theme's word spans the grid
    const order = [key, ...words]; for (let i = order.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    let at = 0; const paths = {};
    for (const w of order) { let seg = line.slice(at, at + w.length); if (rnd() < .5) seg.reverse(); paths[w] = seg; at += w.length; }
    if (!spans(paths[key])) continue;
    const grid = Array(N); for (const w of order) paths[w].forEach((c, i) => grid[c] = w[i]);
    const all = [key, ...words];
    return { grid, words: all, paths: all.map(w => paths[w]) };
  }
  return null;
}
function traces(grid, word) {   // how many different sets of squares spell the word
  const sets = new Set();
  const go = (c, i, seen) => { if (grid[c] !== word[i]) return; seen.push(c);
    if (i === word.length - 1) sets.add([...seen].sort((a, b) => a - b).join());
    else for (const x of NB[c]) if (!seen.includes(x)) go(x, i + 1, seen);
    seen.pop(); };
  for (let c = 0; c < N; c++) go(c, 0, []);
  return sets.size;
}
// keep the grid already made for an unchanged theme, so adding themes never alters earlier puzzles
// (also from SEARCH_CACHE, a scratch file of grids found by an earlier run that stopped on a theme it could not lay out)
const sig = (clue, key, words) => [clue, key, words.slice().sort().join()].join('|');
const made = new Map();
for (const f of ['../src/search/puzzles.js', process.env.SEARCH_CACHE].filter(Boolean)) {
  try { for (const z of require(f.startsWith('.') ? f : path.resolve(f)).LIST || require(path.resolve(f))) made.set(sig(z.clue, z.key, z.words), z); } catch (e) { /* none yet */ }
}
const out = [], failed = [];
THEMES.forEach(([clue, key, list], t) => {
  const words = list.split(' ');
  const total = key.length + words.join('').length;
  if (total !== N) throw new Error(`Theme ${t + 1} (${clue}) has ${total} letters, not ${N}`);
  const old = made.get(sig(clue, key, words));
  if (old) { out.push(old); return; }
  let z = null, tries = 0;
  for (let seed = (t + 1) * 1009; !z; seed++) {
    if (++tries > 4000) break;
    const y = layout(key, words, seed);
    if (y && y.words.every(w => traces(y.grid, w) === 1)) z = y;
  }
  if (!z) { failed.push(`${t + 1} ${clue}`); console.log(`${String(t + 1).padStart(2)} ${clue.padEnd(22)} NO LAYOUT: change a word`); return; }
  const rows = Array.from({ length: H }, (_, r) => z.grid.slice(r * W, r * W + W).join(''));
  out.push({ clue, key, words: z.words.slice(1), rows, paths: Object.fromEntries(z.words.map((w, k) => [w, z.paths[k]])) });
  console.log(`${String(t + 1).padStart(2)} ${clue.padEnd(22)} ${tries} tr  ${rows.join(' ')}`);
});
if (failed.length) {
  if (process.env.SEARCH_CACHE) fs.writeFileSync(process.env.SEARCH_CACHE, JSON.stringify(out));
  console.log('no layout for:', failed.join(', ')); process.exit(1);
}
const js = `// Search: the daily puzzles. Written by tools/search-gen.js from tools/search-themes.js: edit those, not this.
// Puzzle 1 is the day Search launched (START); after the last one the list starts again from the top.
const SearchPuzzles = (() => {
  const START = ${START};
  const W = ${W}, H = ${H};
  const LIST = ${JSON.stringify(out)};
  const number = day => day - START + 1;
  const pick = k => LIST[((k % LIST.length) + LIST.length) % LIST.length];
  return { START, W, H, LIST, number, daily: day => ({ k: day - START, ...pick(day - START) }), at: k => ({ k, ...pick(k) }) };
})();
if (typeof module !== 'undefined') module.exports = SearchPuzzles;
`;
fs.mkdirSync(path.join(__dirname, '../src/search'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../src/search/puzzles.js'), js);
console.log('wrote src/search/puzzles.js:', out.length, 'puzzles');
