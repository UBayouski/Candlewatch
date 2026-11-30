# Candlewatch - Tech

## Stack

- TypeScript (strict), Vite, no UI framework.
- Vitest for unit tests, fast-check for property-based tests, Playwright for end-to-end tests with a faked clock.
Vitest runs on half the logical processors (maxWorkers 50%), because the property suites time out when every processor runs a worker (room-art Q51).
Vitest uses a 15,000 ms test timeout because scene model Property 6 can exceed the default 5,000 ms under full verification load (room-art Q58).
- ESLint for linting.
- Node 22+.
- Static site, no backend, no API keys, no AI calls at run time. Free hosting, always on until Jan 29, 2027: a Render static site defined by `render.yaml`, at https://candlewatch.onrender.com.
- Written from scratch. No code is shared with any other project.
- Pin exact dependency versions (no `^` or `~`).

## Non-negotiable rules

1. **Elapsed time comes from timestamps, never from counting ticks.** Use `Date.now()` values captured at start, pause and resume. A throttled background tab, a sleeping laptop or a slow frame rate must not make the timer drift. Ticks only redraw.
A hidden tab is kept honest by a plain `setTimeout` chain (the Hidden_Tick) that sends `tick` through `dispatch` at most one second apart and no later than the end; browsers may throttle it to about one wake per minute and the design accepts that, because the time always comes from timestamps. No silent audio keep-alive.
2. **The session engine is pure and DOM-free:** `(state, event, now) -> state`. It takes `now` as an argument and never reads the clock, `window`, `document` or storage itself. Events: light, pause, resume, snuff, tick, hide, show, reload.
3. Rendering reads state; it never owns time.
4. The engine only reaches states in the model: `idle` -> `lit` <-> `paused` -> `burned-out` or `snuffed`. Total paused time over 10 minutes snuffs the session.
5. Distractions never change the time left.
6. Sound is generated with Web Audio in code. No sound files. Off until the first user gesture.
7. Fonts: one open-licensed display serif and one open-licensed text face, self-hosted. Today: Cormorant Garamond 700 (display) and Alegreya Sans 400 and 700 (text), both SIL OFL 1.1, latin woff2 files and licence texts in `src/ui/fonts/`.

## Scene

Inline SVG driven by CSS custom properties. Flame: layered radial gradients with a seeded flicker. Light pool: a radial mask whose radius follows the wax. Setting: one group below the night layer, lit by the pool's mask and the window's light. The scene's accessible name is the flame's name plus the distraction count, passed in as `labelSuffix` by `main.ts`. Ghosts are not part of the scene SVG: `src/ghosts/` draws them in their own SVG layer above it, with the scene's scaling rule, as translucent shapes with a slow CSS drift. The Door and the graveyard view are HTML in `src/graveyard/`, placed on the stage box in room units. See `scene.md` for the look and accessibility rules.

## Scripts

`npm run dev`, `npm test`, `npm run build`, `npm run e2e`, `npm run verify` (type-check, lint, unit, build and e2e in one command), `npm run smoke` (the smoke test against `BASE_URL`, default the live URL; GET and HEAD requests only).

## Hosting

- `render.yaml` is the only place for the hosting setup and for the security and cache headers. Tests read it; no second copy of the header table is kept. The app itself never names the host. Owner decision, 2026-11-28: `index.html` names it in exactly two preview tags, `og:url` and `og:image` (`https://candlewatch.onrender.com/` and `/og-image.png`); `src/hosting/static-only.test.ts` removes those two exact tags before its scan, so any other URL still fails. `public/og-image.png` (1200 x 630, from `candle-lit-half-desktop.png`) is unhashed, so `render.yaml` gives `/og-image.png` `Cache-Control: no-cache`. The page shell stylesheet `src/page/shell.css` is linked from `index.html` and sets the night background (`#05070d`, `--room-night`) and styles the no-script line, whose text lives in `index.html` because `strings.ts` cannot reach `<noscript>`.
- The Render build is `npm ci && npm run check && npm test && npm run build`, publishing `dist/`, with `NODE_VERSION` "22". **It never runs `npm run verify` or the end-to-end tests** (they need a browser): run `npm run verify` before merging.
- Render sets `Strict-Transport-Security` itself; the Blueprint does not define it. `npm run smoke` checks it (B4).
- The Content-Security-Policy allows only `'self'` and `'none'`: no inline style or script, no remote font, no network call. Set styles with `style.setProperty`, import fonts so Vite hashes them into `/assets/`, never put them in `public/`.
- No agent creates or changes a Render resource; the repo owner does, in the dashboard.

- **Performance budget (`visual-polish`, ceilings raised by `night-and-graveyard` R13.2 and R13.3, then by `room-furniture` R8.2):** JS and CSS in `dist/` total at most 185 000 bytes; at most 560 total elements across the scene SVG, ghost layer, Place and the graveyard's focus ring at maximum content, with stop-and-report at 180 000 bytes and 550 elements (was 170 000 / 500 with 165 000 / 490 under `night-and-graveyard`); none of `feTurbulence`, `feDisplacementMap`, `feMorphology` or `feConvolveMatrix`, and no CSS filter on a group repainted each frame. At 1920 by 1080 over 600 real-clock lit frames, GPU rasterisation must hold a median of at most 17.5 ms and p95 of at most 25 ms (room-art Q62). Default software timings are recorded for information only.
- **Final baselines (`night-and-graveyard` task 25, no line at the end of the graveyard haze, 2026-11-29):** 171 462 raw JS and CSS bytes and 540 maximum-content elements (286 scene, 78 ghosts, 166 Place, 7 ring, 3 front); `npm run verify`: 1 792 unit tests in 142 files, Playwright 825 passed, 9 skipped, 0 failed. Before it (`night-and-graveyard` task 24, a curved last-minute flame): 171 112 bytes, 533 elements (159 Place), 1 786 unit tests in 141 files, Playwright 819 passed. Before that (`room-furniture` task 16, the spider-strip property, 2026-11-29): 171 072 bytes, the same elements, 1 783 unit tests. Before that (`night-and-graveyard` task 23, drip lengths 78, 62 and 50, 2026-11-28): the same bytes and elements, 1 781 unit tests; the same as after task 22 (the evenly spaced drips). Before task 22 (`night-and-graveyard` task 21, the readable drips): 171 081 bytes, the same 533 elements, 1 780 unit tests. Before that (`room-furniture` task 15, the landscape book shelf at 1.3 times): 170 273 bytes and 518 elements (271 scene); 1 779 unit tests, Playwright 816 passed, 9 skipped. Before that (`night-and-graveyard` R4.15, the falling-star timing): 170 128 bytes, the same verify counts. Before that (`night-and-graveyard` task 20): 169 982 raw JS and CSS bytes and 518 maximum-content elements (271 scene, 78 ghosts, 159 Place, 7 ring, 3 front); 169 853 bytes and 515 elements (156 Place) before the graveyard shelf correction. The figures below were measured at the end of `room-furniture`: 169 853 raw JS and CSS bytes and 515 maximum-content elements (271 scene, 78 ghosts, 156 Place, 7 ring, 3 front), after the task 14 owner corrections (169 922 bytes and 514 elements before them, after task 13). At 1920 by 1080 over 600 real-clock frames, ANGLE Intel UHD Graphics on Direct3D 11 measured: lit room median 16.700 ms, p95 16.800 ms; full graveyard median 16.700 ms, p95 16.800 ms; lit room paused with the spider lowering median 16.700 ms, p95 16.800 ms. `npm run verify` at the end: 1 779 unit tests in 141 files, Playwright 810 passed, 9 skipped (811 passed after task 20), 0 failed.
- **Earlier `night-and-graveyard` baseline:** 160 429 raw JS and CSS bytes and 480 maximum-content elements (236 scene, 78 ghosts, 155 Place, 7 ring, 4 front), with the same 16.700 ms medians. Screenshot captures (`CANDLEWATCH_SHOTS=1`) repeat byte for byte: `e2e/capture-freeze.ts` stops infinite animations before the load, uses one raster thread and no partial raster, and starts a fresh browser per capture.

## Property-based tests to keep true

- Time left never increases while `lit`.
- Pausing and resuming any number of times never changes the total burn time.
- Elapsed time is the same whatever the tick rate.
- No event sequence reaches a state outside the model.
- Wax height stays in [0, 1] and never grows during a session.
- History JSON round-trip is identity.
- Distractions never change the time left.

## Conventions

- Test the engine with an injected `now`; never fake time inside engine code.
- E2E tests use Playwright's clock control to run whole sessions in seconds. Pause the clock before the page loads (`page.clock.pauseAt`, then `goto`, then `runFor`), never `install` and let it run during the load: a slow load must not change what is drawn or break the setup. The current Playwright docs recommend `install` slightly early, load, then `pauseAt`; this repo pauses first because that order failed on loads over 4.9 s, and it relies on `pauseAt` installing the clock itself (true in 1.65.0; guarded by a test in `e2e/fixtures-imports.spec.ts`; re-check when `@playwright/test` is upgraded).
- Headless Chromium never hides a page by itself; e2e tests drive the page's own `visibilitychange` listener with `visibilityState` overridden (`setVisibility` in `e2e/graveyard-fixtures.ts`).
- No `any`; prefer discriminated unions for states and events.
