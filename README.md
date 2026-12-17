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

## Shared leaderboard (Supabase, free)
1. Create a free project at supabase.com.
2. Authentication → Sign In / Providers → turn on **Allow anonymous sign-ins**.
3. SQL Editor → New query → paste `supabase.sql` → Run.
4. Project Settings → API: copy the Project URL and the anon (public) key into `CLOUD` near the
   bottom of `src.html`, run `node build.js`, bump `VERSION` in `sw.js`, and push.

5. Make yourself admin: pick your player name in the app, then run the last line of `supabase.sql`
   (the `insert into public.admins …` line) with your player name. Settings then shows **Admin**.

Real names and referrals live in `private_profiles`, which only admins can read. As project owner you
can also see and edit every table in the Supabase dashboard (Table Editor).

Without these, the leaderboard shows this device only. Scores are reported by each phone, so it's
meant for friends rather than competitions. Free Supabase projects pause after a week without use.

## Getting a player back after the app is deleted

Every player gets five **recovery words** (Menu → Recovery words; also shown once after their first game).
On a fresh install, *Played before? Restore your name* on the name screen takes the player name and those
words and brings back the name, picture, results, streak and admin rights. Words are stored only as a
bcrypt hash; five wrong tries lock that name for 15 minutes.

Someone who never saved their words: ask them to open Fivefold, pick any name, and tell you it. Then in
Supabase → SQL Editor run `select public.move_player('Their Old Name', 'The New Name');` and ask them to
close and reopen the app.
