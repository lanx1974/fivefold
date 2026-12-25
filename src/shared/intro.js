// v103: a puzzle's opening, made from its own puzzle. Like Fivefold's departure board it plays once a day, on the
// day's first open; a tap skips it; reduced motion shows the last frame. window.splashDone holds How to play back.
window.introRun = (key, play) => { window.splashDone = new Promise(done => {
  const S = document.getElementById('splash'); let ended = false;
  try { const d = new Date(), day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), k = 'elevenses.intro.' + key;
    if (localStorage.getItem(k) === day) { S.remove(); done(); return; } localStorage.setItem(k, day); } catch {}
  const end = () => { if (ended) return; ended = true; S.classList.add('out'); setTimeout(() => S.remove(), 400); done(); };
  S.addEventListener('click', end); setTimeout(end, 3600);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !S.animate;
  Promise.resolve(play(S, calm)).then(() => setTimeout(end, calm ? 700 : 380), end);
}); };
window.introNap = ms => new Promise(r => setTimeout(r, ms));
