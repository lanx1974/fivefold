// v112: where shared links land (leaderboards, invites). A link can't open the Home Screen app on iPhone, so it opens in
// the browser as a stranger; this page never offers today's puzzle. Already a player: open the app. New: start (the
// home screen, where today's puzzles need a saved player name first). Opened inside the installed app (Android can
// capture links): straight on to the puzzle.
(() => {
  const $ = id => document.getElementById(id), ROOT = document.documentElement.dataset.root || './';
  const q = new URLSearchParams(location.search), g = (SUITE.games || []).find(x => x.id === q.get('g')), ref = q.get('ref');
  const st = (() => { try { return JSON.parse(localStorage.getItem('fivefold.v1')) || {}; } catch { return {}; } })();
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const target = ROOT + (g ? `games/${g.id}/` : '') + (ref && /^[0-9a-f-]{36}$/i.test(ref) ? '?ref=' + ref : '');
  if (app) { location.replace(target); return; }
  if (g) $('shSub').textContent = `${g.name} and four more short puzzles, every day`;
  $('shGo').href = ROOT + (ref && /^[0-9a-f-]{36}$/i.test(ref) ? '?ref=' + ref : '');
  if (st.movedToApp || st.keptAt) {   // this browser handed its player over to the Home Screen app
    $('shNew').hidden = true;
    $('shApp').querySelector('b').textContent = 'You play in your Home Screen app';
  } else if (st.profileSynced) $('shGo').textContent = 'Carry on here';
})();
