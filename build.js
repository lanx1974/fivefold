// Builds the suite's pages from src/: each page is one self-contained HTML file, so it opens instantly and works offline.
//   src/shared/   used by every page: styles, the player's account, menus, settings, leaderboard, admin, word list
//   src/hub/      the Elevenses hub          -> index.html
//   src/<game>/   one folder per game        -> games/<game>/index.html
// Run: node build.js   (then commit the built pages; GitHub Pages serves them as they are)
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src');
const suite = fs.readFileSync(path.join(SRC, 'shared/suite.js'), 'utf8');
const BRAND = suite.match(/brand: '([^']+)'/)[1], VERSION = suite.match(/version: (\d+)/)[1];
// <!--@ file --> pulls in a file from src/; {{ROOT}} is the way back to the top of the site from the page
const inc = (file, root, seen = []) => {
  if (seen.includes(file)) throw new Error('include loop: ' + [...seen, file].join(' > '));
  return fs.readFileSync(path.join(SRC, file), 'utf8').trim()
    .replace(/<!--@ ([\w/.-]+) -->/g, (_, f) => inc(f, root, [...seen, file]))
    .replaceAll('{{ROOT}}', root).replaceAll('{{BRAND}}', BRAND);
};
const pages = [['hub/page.html', 'index.html', './']];
for (const d of fs.readdirSync(SRC)) if (fs.existsSync(path.join(SRC, d, 'game.js'))) pages.push([`${d}/page.html`, `games/${d}/index.html`, '../../']);
for (const [from, to, root] of pages) {
  fs.mkdirSync(path.dirname(path.join(__dirname, to)), { recursive: true });
  fs.writeFileSync(path.join(__dirname, to), inc(from, root) + '\n');
  console.log('built', to);
}
// the offline cache's name changes with every version, so phones fetch everything afresh
const sw = path.join(__dirname, 'sw.js');
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '[^']*'/, `const VERSION = 'fivefold-v${VERSION}'`));
console.log('version', VERSION);
