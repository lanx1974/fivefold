# Fivefold

A daily five-letter word puzzle that you can install on your phone as a web app (PWA).

## Put it on your phone
1. Host this folder on any HTTPS static host, for example GitHub Pages, Netlify Drop or Cloudflare Pages.
   The files you need are: index.html, manifest.webmanifest, sw.js and the four PNG icons.
2. Open the URL on your phone.
   - iPhone (Safari): Share → Add to Home Screen
   - Android (Chrome): ⋮ menu → Install app (or use Settings → Install app inside the game)
3. It opens full screen with its own icon and works offline after the first visit.

## Editing
Edit `src.html`, then run `node build.js` to regenerate `index.html` (this inlines `words.js`).
Bump `VERSION` in `sw.js` whenever you change a file, so installed copies update.

Word lists come from SCOWL; see WORDLIST-LICENSE.txt.
