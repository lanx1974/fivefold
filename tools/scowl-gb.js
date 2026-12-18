// Lists British five-letter words that Fivefold does not accept yet: node tools/scowl-gb.js 70 save
// with SCOWL=path/to/scowl-pre.txt from github.com/en-wl/wordlist (data/). Writes gb-add.txt to review.
// It reads only the base form and listed inflections, so use it to find words to add, never to remove.
// Five-letter British English words from SCOWL's data file (sizes up to MAX), read as plain text.
// A line: "<size> [sources] ...: [spelling tags:] headword <pos>: inflected forms".
// Tags: A American, B British, Z British -ize, C Canadian, D Australian; a lowercase v/V after a tag marks a
// less accepted variant. Untagged lines hold for every spelling.
const fs = require('fs'), MAX = +(process.argv[2] || 70);
const lines = fs.readFileSync(process.env.SCOWL || 'scowl-pre.txt', 'utf8').split('\n');
const gb = new Set();
for (const line of lines) {
  if (!line.trim()) continue;
  const parts = line.split(': ');
  const size = +(parts[0].match(/^\d+/) || [])[0];
  if (!size || size > MAX) continue;
  let i = 1, tags = null;
  if (/^([A-Z][vV]? ?)+$/.test(parts[1])) { tags = parts[1].split(' '); i = 2; }
  if (tags && !tags.some(t => t === 'B' || t === 'Bv')) continue;   // British, or an accepted British variant
  const head = (parts[i] || '').replace(/\s*<[^>]*>\s*$/, '').trim();
  const forms = [head, ...(parts[i + 1] || '').split(',').map(s => s.trim())];
  for (const f of forms) if (/^[a-z]{5}$/.test(f)) gb.add(f);
}
const vm = require('vm'), ctx = {};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../src/shared/words.js'), 'utf8') + ';this.A=ANSWERS;this.E=EXTRA', ctx);
const A = ctx.A.match(/.{5}/g), V = new Set([...A, ...ctx.E.match(/.{5}/g)]);
const add = [...gb].filter(w => !V.has(w)).sort(), notGB = [...V].filter(w => !gb.has(w)).sort();
if (process.argv[3]) { fs.writeFileSync('gb-add.txt', add.join('\n')); fs.writeFileSync('gb-notgb.txt', notGB.join('\n')); }
console.log(`size<=${MAX}: ${gb.size} British five-letter words; game has ${V.size}; new ${add.length}; game words not in it ${notGB.length}; answers not in it: ${A.filter(w => !gb.has(w)).join(' ') || 'none'}`);
for (const w of ['mould', 'odour', 'fibre', 'meter', 'metre', 'maths', 'color', 'odors', 'moggy', 'mardy', 'muddy']) process.stdout.write(`${w}:${gb.has(w) ? 'GB' : 'no'} `);
console.log();
