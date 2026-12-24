// Search: the other words in each grid. Finding three of them earns a hint (v100), so the game needs to know which
// real words can be traced in each puzzle. This lists, for every puzzle in src/search/puzzles.js, each British
// word of 4+ letters that can be traced through touching letters (diagonals too, no square twice), less the
// puzzle's own theme words, and writes src/search/bonus.js.
//   SCOWL=path/to/scowl-pre.txt node tools/search-bonus.js [maxSize=50]
// scowl-pre.txt is data/scowl-pre.txt in github.com/en-wl/wordlist (read as plain text). Sizes: 35 is very common
// words, 50 common, 60 the general list, 70 large (Fivefold's guesses). Words SCOWL marks offensive or vulgar are
// left out, and so are the words in BLOCK (slurs it doesn't mark).
const fs = require('fs'), path = require('path');
const MAX = +(process.argv[2] || 50);
const BLOCK = new Set(('faggot fagot fags nigger nigga niggers coon coons spic spics kike kikes chink chinks gook gooks paki pakis '
  + 'wops dago dagos raghead towelhead tranny trannies retard retards spaz spazz spastic mong mongs gyppo gyppos pikey pikeys '
  + 'wog wogs abos abo slag slags slut sluts whore whores bitch bitches cunt cunts twat twats wank wanks wanker wankers '
  + 'piss pissed shit shits fuck fucks dick dicks cock cocks prick pricks arse arses tits boob boobs dyke dykes homo homos '
  + 'queer queers nazi nazis rape raped rapes rapist porn nude nudes shag shags turd turds nonce nonces pussy cripple cripples '
  + 'pimp pimps semen anal orgy orgies orgasm orgasms incest').split(' '));
const words = new Set();
for (const line of fs.readFileSync(process.env.SCOWL || 'scowl-pre.txt', 'utf8').split('\n')) {
  if (!line.trim() || /\((offensive|vulgar)/.test(line)) continue;
  const parts = line.split(': '), size = +(parts[0].match(/^\d+/) || [])[0];
  if (!size || size > MAX) continue;
  let i = 1;
  if (/^([A-Z][=vV]? ?)+$/.test(parts[1])) { if (!parts[1].split(' ').some(t => /^B[=v]?$/.test(t))) continue; i = 2; }   // spelling-tagged: British only
  const head = (parts[i] || '').replace(/\s*[<({].*$/, '').trim();
  for (const f of [head, ...(parts[i + 1] || '').split(',').map(s => s.trim())]) if (/^[a-z]{4,15}$/.test(f) && !BLOCK.has(f) && !/^[mdclxvi]+$/.test(f)) words.add(f.toUpperCase());
}
const SP = require('../src/search/puzzles.js'), W = SP.W, H = SP.H, N = W * H;
const NB = Array.from({ length: N }, (_, c) => { const r = c / W | 0, k = c % W, o = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && r + a >= 0 && r + a < H && k + b >= 0 && k + b < W) o.push((r + a) * W + k + b); return o; });
const pre = new Set(); for (const w of words) for (let i = 1; i <= w.length; i++) pre.add(w.slice(0, i));
const out = SP.LIST.map(p => {
  const g = p.rows.join(''), theme = new Set([p.key, ...p.words]), found = new Set(), used = new Array(N).fill(false);
  const go = (c, s) => { s += g[c]; if (!pre.has(s)) return; if (s.length >= 4 && words.has(s) && !theme.has(s)) found.add(s);
    used[c] = true; for (const n of NB[c]) if (!used[n]) go(n, s); used[c] = false; };
  for (let c = 0; c < N; c++) go(c, '');
  return [...found].sort();
});
const counts = out.map(x => x.length);
fs.writeFileSync(path.join(__dirname, '../src/search/bonus.js'),
  `// Search: the other real words in each puzzle's grid (4+ letters, British, SCOWL size ${MAX}), in the order of\n`
  + `// SearchPuzzles.LIST. Finding three earns a hint. Written by tools/search-bonus.js: rerun it when puzzles change.\n`
  + `const SearchBonus = ${JSON.stringify(out.map(x => x.join(' ')))};\nif (typeof module !== 'undefined') module.exports = SearchBonus;\n`);
console.log(`${words.size} words; ${out.length} puzzles; other words per puzzle: min ${Math.min(...counts)}, median ${counts.sort((a, b) => a - b)[counts.length >> 1]}, max ${Math.max(...counts)}`);
