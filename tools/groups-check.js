// Checks the Four puzzles (id "groups"): node tools/groups-check.js
// Each group is 'NAME|W W W W|DECOYS', where DECOYS are words from other groups in the same puzzle that also
// fit this group's name. The check tries every way of giving each group four of its words plus its decoys,
// and passes a puzzle only if exactly one split uses all sixteen words. It is only as good as the decoys
// written down, so list every word that a fair reader might place in the group.
const { RAW } = require('../src/groups/puzzles.js');
let bad = 0;
const fail = (i, m) => { bad++; console.log(`puzzle ${i + 1}: ${m}`); };
const seen = new Map();
RAW.forEach((p, i) => {
  if (p.length !== 4) return fail(i, 'needs four groups');
  const gs = p.map(g => { const [name, w, d = ''] = g.split('|'); return { name, words: w.split(' '), decoys: d.split(' ').filter(Boolean) }; });
  const all = gs.flatMap(g => g.words);
  if (all.length !== 16 || new Set(all).size !== 16) return fail(i, 'needs sixteen different words');
  gs.forEach(g => {
    if (g.words.length !== 4) fail(i, `${g.name} needs four words`);
    g.decoys.forEach(d => { if (!all.includes(d)) fail(i, `${g.name}: decoy ${d} is not in the puzzle`); if (g.words.includes(d)) fail(i, `${g.name}: ${d} is its own word`); });
    g.words.forEach(w => { if (!/^[A-Z]+$/.test(w)) fail(i, `${w}: letters only`); if (w.length > 11) fail(i, `${w}: too long for a tile`); });
  });
  // count the splits
  const cand = gs.map(g => [...g.words, ...g.decoys]);
  let n = 0;
  const go = (k, used) => {
    if (k === 4) { if (used.size === 16) n++; return; }
    const c = cand[k].filter(w => !used.has(w));
    const pick = (s, chosen) => {
      if (chosen.length === 4) { go(k + 1, new Set([...used, ...chosen])); return; }
      for (let j = s; j < c.length; j++) pick(j + 1, [...chosen, c[j]]);
    };
    pick(0, []);
  };
  go(0, new Set());
  if (n !== 1) fail(i, `${n} ways to split it`);
  const key = all.slice().sort().join();
  if (seen.has(key)) fail(i, `same words as puzzle ${seen.get(key) + 1}`); seen.set(key, i);
});
const decoys = RAW.map(p => p.reduce((s, g) => s + (g.split('|')[2] || '').split(' ').filter(Boolean).length, 0));
console.log(`${RAW.length} puzzles, ${decoys.filter(d => d >= 2).length} with two or more decoys, ${decoys.reduce((a, b) => a + b, 0)} decoys in all`);
console.log(bad ? `${bad} problems` : 'every puzzle has exactly one split');
process.exit(bad ? 1 : 0);
