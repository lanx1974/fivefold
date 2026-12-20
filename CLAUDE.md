# Notes for working on this repo

## Solved: the empty band at the bottom of the iPhone Home Screen app (v72, confirmed on device)

Symptom: on an iPhone 15 Pro Max Home Screen app (iOS 26), an empty band about 59pt tall (the status bar's
height) sat at the bottom of every page; the list was cut off above it and the + button got clipped.

Cause: WebKit bug 301994 (re-regressed in later iOS 26 releases). iOS gives a Home Screen app a window one
status bar shorter than the screen, clips anything `position: fixed` to that short window, and can misreport
the window's height while the app starts.

What did NOT work:
- Padding changes (v65): the band isn't padding.
- Stretching the pinned body (`position: fixed; bottom: -gap`, v69): fixed things are clipped to the short
  window, so the extra height is never drawn.
- Unpinning only when `screen.height - innerHeight > 0` (v70/71): at launch iOS can report the full height,
  so the measurement found no gap and the fix never switched on.

What works (v72), `fitScreen()` in `src/shared/core.js`:
- On an iPhone Home Screen app (`isStandalone()` and iPhone user agent), always, without measuring: add class
  `fit` to `<html>` and set `--appH` to the screen's height (`screen` dimensions, by orientation).
- `html.fit` and `html.fit body` get `height: var(--appH)`; the body is `position: relative` (not fixed), so
  it is ordinary content, which iOS does draw at full screen height. `html.fit{overflow:hidden}`.
- Anything that must sit at the screen's foot goes on the page, not the window: `html.fit .fab{position:absolute}`.
- Pages with their own pinned body need the same override (Fivefold: `src/fivefold/game.css`).
- Keep the document at scrollY 0, but not while a field is focused (iOS scrolls fields above the keyboard).
- Re-run on resize, visualViewport resize, pageshow and orientation change.
- To check on a device, a temporary line in Settings showing screen, innerWidth/innerHeight, visualViewport
  height, body height and whether `fit` is on helped (v72; removed in v73 once confirmed).

Rule from this: on iOS 26 Home Screen apps, don't trust `innerHeight` at launch and don't rely on
`position: fixed` reaching the screen's edges.
