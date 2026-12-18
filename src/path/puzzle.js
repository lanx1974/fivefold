// Path puzzles: one line from 1 through every number in order, filling every square.
// makePuzzle(seed, size, target) is deterministic: the same seed gives everyone the same puzzle, with exactly one answer.
// target: how many numbers to show; 0 shows only the fewest the answer needs (hardest).
const PathPuzzle = (() => {
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const nbrs = n => Array.from({ length: n * n }, (_, i) => { const r = i / n | 0, c = i % n, o = [];
    if (r > 0) o.push(i - n); if (c < n - 1) o.push(i + 1); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); return o; });

  // a random path through every square: start from a snake, then "backbite" it many times
  function randomPath(n, rand, N) {
    let p = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) p.push(r * n + (r % 2 ? n - 1 - c : c));
    const pos = new Int32Array(n * n);
    for (let k = 0; k < 40 * n * n; k++) {
      if (rand() < .5) p.reverse();
      p.forEach((v, i) => pos[v] = i);
      const end = p[p.length - 1], ns = N[end], m = ns[rand() * ns.length | 0], j = pos[m];
      if (j === p.length - 2) continue;   // already joined
      // join the end to m, then reverse the stretch after m
      p = p.slice(0, j + 1).concat(p.slice(j + 1).reverse());
    }
    return p;
  }

  // Count answers (stopping at 2). clue[cell] = its number or 0; returns the first answer that isn't `skip`.
  function solve(n, N, clue, K, skip, limit = 2, budget = 2e6) {
    const T = n * n, seen = new Uint8Array(T), path = [], last = clue.indexOf(K), start = clue.indexOf(1);
    let found = 0, other = null, work = 0;
    const free = (i, head) => { let d = 0; for (const m of N[i]) if (!seen[m] || m === head) d++; return d; };
    function ok(head) {   // every square left can still be reached, and none is a dead end but the last
      for (let i = 0; i < T; i++) if (!seen[i] && i !== last && free(i, head) < 2) return false;
      if (!seen[last] && free(last, head) < 1) return false;
      const stack = [], mark = new Uint8Array(T); let cnt = 0, total = 0;
      for (let i = 0; i < T; i++) if (!seen[i]) total++;
      for (const m of N[head]) if (!seen[m]) { stack.push(m); mark[m] = 1; break; }
      while (stack.length) { const x = stack.pop(); cnt++; for (const m of N[x]) if (!seen[m] && !mark[m]) { mark[m] = 1; stack.push(m); } }
      return cnt === total;
    }
    function go(head, next) {
      if (found >= limit || ++work > budget) return;
      if (path.length === T) {
        if (head === last) { found++; if (!other && (!skip || path.some((v, i) => v !== skip[i]))) other = path.slice(); }
        return;
      }
      for (const m of N[head]) {
        if (seen[m]) continue;
        if (clue[m] && clue[m] !== next) continue;
        if (m === last && path.length !== T - 1) continue;
        seen[m] = 1; path.push(m);
        if (path.length === T || ok(m)) go(m, clue[m] ? next + 1 : next);
        seen[m] = 0; path.pop();
        if (found >= limit) return;
      }
    }
    seen[start] = 1; path.push(start); go(start, 2);
    return { found, other, gaveUp: work > budget };
  }
  const unique = (n, N, idx, path) => {   // idx: path positions that carry numbers
    const clue = new Int32Array(n * n); idx.forEach((p, k) => clue[path[p]] = k + 1);
    return solve(n, N, clue, idx.length, path);
  };

  function makePuzzle(seed, n, target) {
    const rand = rng(seed), N = nbrs(n), T = n * n;
    const path = randomPath(n, rand, N);
    // start with a few evenly spaced numbers, then add one wherever a second answer slips through
    let idx = [0, T - 1]; const k0 = Math.max(2, Math.round(T / 7));
    for (let k = 1; k < k0 - 1; k++) idx.push(Math.round(k * (T - 1) / (k0 - 1)));
    idx = [...new Set(idx)].sort((a, b) => a - b);
    for (let tries = 0; tries < T; tries++) {
      const r = unique(n, N, idx, path);
      if (r.found === 1 && !r.gaveUp) break;
      let d = r.other ? r.other.findIndex((v, i) => v !== path[i]) : -1;
      if (d < 0) d = 1 + (rand() * (T - 2) | 0);
      // number the square where the other answer first strays, unless it's already numbered
      while (idx.includes(d) && d < T - 1) d++;
      idx.push(d); idx.sort((a, b) => a - b);
    }
    // then take away every number the answer doesn't need: the hardest version of this puzzle
    const order = idx.slice(1, -1);   // shuffled the same way on every phone (sort() with a random comparator isn't)
    for (let i = order.length - 1; i > 0; i--) { const j = rand() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
    for (const p of order) {
      const t = idx.filter(x => x !== p), r = unique(n, N, t, path);
      if (r.found === 1 && !r.gaveUp) idx = t;
    }
    // gentler days get numbers back, spread evenly along the line
    for (let k = 1; idx.length < target && k < T; k++) {
      const want = Math.round(k * (T - 1) / Math.max(2, target - 1));
      let p = want; while (idx.includes(p) && p < T - 1) p++;
      if (!idx.includes(p)) { idx.push(p); idx.sort((a, b) => a - b); }
    }
    const clues = {}; idx.forEach((p, k) => clues[path[p]] = k + 1);
    return { n, path, clues, count: idx.length };
  }
  // the week gets harder: Monday a small grid with plenty of numbers, Sunday the big grid with the fewest
  const WEEK = [[7, 0], [5, 9], [6, 11], [6, 8], [6, 0], [7, 12], [7, 9]];   // Sunday first: [size, numbers shown]
  function daily(day, date) {
    const [n, target] = WEEK[date.getDay()];
    return makePuzzle(day * 7919 + 17, n, target);
  }
  return { makePuzzle, daily, solve, nbrs };
})();
if (typeof module !== 'undefined') module.exports = PathPuzzle;
