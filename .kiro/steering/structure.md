# Candlewatch - Structure

The project is scaffolded. `src/engine/`, `src/storage/`, `src/distraction/`, `src/scene/`, `src/ui/`, `src/ghosts/`, `src/graveyard/`, `src/audio/` and `src/page/` are implemented (the `session-engine`, `distraction-tracking`, `candle-scene`, `controls-and-access`, `ghosts-and-graveyard` and `sound-and-title` specs). Vitest and fast-check tests are colocated next to the source as `*.test.ts` and `*.prop.test.ts`; Playwright tests stay in `e2e/`. Root config files: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `playwright.live.config.ts` (the smoke test against a deployed site), `render.yaml` (the host's Blueprint), `eslint.config.js` (flat), `index.html`. Playwright runs against `vite preview` on port 4173. TypeScript is pinned to 6.0.x because typescript-eslint does not yet support 7.

```
candlewatch/
  .kiro/
    steering/          product.md, tech.md, structure.md, scene.md
    specs/             one folder per spec (see below)
      room-art/prototype/  frozen static Prototype, its 24 `proto-*.png` references and source/build scripts (not shipped)
    hooks/             agent hooks
    settings/          mcp.json
  render.yaml          the hosting Blueprint: service, build, publish path and the one copy of the security and cache headers
  public/              og-image.png: 1200 x 630 preview image for Open Graph and Twitter cards (not hashed; render.yaml gives it no-cache)
  scripts/frame-budget.mjs  local GPU and software frame-interval measurement, outside npm run verify
  playwright.live.config.ts   config for `npm run smoke` (e2e/live.spec.ts against BASE_URL)
  docs/
    BRIEF.md           product brief (input, do not edit unasked)
    screenshots/       99 screenshots: 43 `candle-*` (every state, wide and 4K, room shelf with 0, 1 and 5 stubs, window moon at start, half
                       and set, the two top-drip pictures, the spider at the web, half and low on desktop and phone, the phone shelf with
                       0, 4 and 5 stubs), 22 `controls-*` (screens, focus including the Door's, dialogs), 11 `ghosts-*` (0, 1, 12, 12 + 9
                       distractions, `ghosts-dawn-desktop.png` and `ghosts-12-short-phone.png`) and 23 `graveyard-*` (small and large history, one, three, ten and no
                       stones, cards by keyboard and touch, lamp lit and dark, dawn with a lit lamp, the falling star's halo, wide);
                       taken with CANDLEWATCH_SHOTS=1, repeatable byte for byte (e2e/capture-freeze.ts)
  src/
    engine/            pure session engine: types, step/settle, selectors, serialization (no DOM);
                       distraction.ts (openHide/closeHide) and ghosts.ts (ghost selectors) hold the distraction logic;
                       test-kit.ts holds shared test arbitraries and the reference interpreter (test-only, never imported by source);
                       index.ts is the public surface
    storage/           localStorage adapter (the only code that touches it); imports the engine's index;
                       storage.ts (session and history), settings.ts (the Settings type, parseSettings/serializeSettings and the
                       settings store under the key `candlewatch:settings`: sound, ghosts, default length)
    distraction/       Page Visibility wiring: visibility.ts turns visibilitychange into hide/show events
                       (document, clock and send are injected); fake-document.ts is test-only
    scene/             inline SVG room: candle, wax, flame, light, dawn (the ghosts and the graveyard are their own layers, below);
                       types.ts, constants.ts (room units, flame table, drips, window, ember), flicker.ts (seeded value noise),
                       model.ts (state -> SceneModel, pure), room.ts (static SVG markup), scene.css (palette and custom-property rules),
                       render.ts (writes custom properties and data attributes; `Scene.apply(model, { labelSuffix })` adds the distraction
                       count to the accessible name), index.ts is the public surface;
                       scene-kit.ts holds the scene test arbitraries and trace helpers (test-only, never imported by source);
                       setting.ts, light.ts, backdrop.ts (room-art setting, lighting and backdrop geometry),
                       moon.ts (the window moon from progress; moon.test.ts, moon.prop.test.ts), shelf.test.ts (the stub shelf),
                       room-furniture tests: door.test.ts (the 120 x 240 Door), window.test.ts (frame, glass, moon), book-shelf.test.ts (book
                       shelf and cobweb), spider.test.ts (the spider and its thread), spider-level.prop.test.ts, spider-only.prop.test.ts,
                       spider-strip.prop.test.ts (the strip clear of guards, ghosts and controls; lives here because costume.test.ts allows
                       the words "spider" and "cobweb" only in src/scene and src/strings.ts), still-setting.prop.test.ts (book shelf and web)
    hosting/           test-only: blueprint.ts reads and understands render.yaml; render-blueprint.test.ts, static-only.test.ts and prototype.test.ts
                       keep it and the shipped source honest. No shipped file imports it
    ui/                the interface layer: a pure core and a thin DOM layer.
                       Pure (no DOM, `Date` or `Math.random`; a purity test enforces it): format.ts (time text), length.ts (length and intent
                       parsing), light.ts (the light request), keys.ts (key map), ui-state.ts (UI state machine), view.ts (state -> view model
                       and status line), announcer.ts (live-region texts), layout.ts (rectangles for the controls and the keep-clear rule);
                       index.ts is the public surface (`createInterface`). test-kit.ts is test-only.
                       room-furniture tests: spider-text.test.ts and spider-text.prop.test.ts (the hidden spider sentence), window-frame.test.ts
                       (the window frame inside the viewport)
                       dom/: build.ts (elements, built once), apply.ts (writes a view model), events.ts (DOM events to UI actions, Tab
                       containment), focus.ts (focus moves), live.ts (the live region); no branching on phase or time.
                       ui.css (tokens, controls, dialogs, focus ring, forced colours, reduced motion; style.test.ts reads it)
                       fonts/: the two self-hosted latin woff2 families and their licences (SIL OFL 1.1):
                         Cormorant Garamond 700 (display: time text, dialog headings): cormorant-garamond-latin-700.woff2, OFL-cormorant-garamond.txt
                         Alegreya Sans 400 and 700 (text): alegreya-sans-latin-400.woff2, alegreya-sans-latin-700.woff2, OFL-alegreya-sans.txt
    ghosts/            one ghost per distraction (ghosts-and-graveyard). Pure: slots.ts (12 slots, drift, the Overflow_Mark place),
                       visible.ts (`visibleGhosts`: the newest G with their sizes), label.ts (`countWords`, the scene label suffix),
                       silhouette.ts (the ghost path); place.ts (viewport placement areas and swept clearances). DOM: layer.ts (one SVG above the scene, below the interface; layer.test.ts), ghosts.css (fill,
                       stroke, fade, drift, the still version, paler at dawn). test-kit.ts is test-only; purity.test.ts and contrast.test.ts guard the folder
    graveyard/         the Door, the Graveyard and the Shelf (ghosts-and-graveyard). Pure: days.ts (index, day groups, carved date),
                       visible.ts (S, D, K limits, `visibleHistory`), text.ts (names, card lines, count lines), geometry.ts (room-unit
                       rectangles, ring clearance, `placeCard`), focus.ts (roving focus), card.ts (the card state machine and its marker),
                       view.ts (Door and view switch), keys.ts (the graveyard key map), plan.ts (the view plan), tap-guard.ts (tap versus
                       focus), day-key.ts (`localDayKey`, the one reader of `Date` here); place.ts (room-art placement);
                       lamp.ts (lamp lit or dark from the history), sky.ts (state stars, moon phase), falling-star.ts (eligibility of the
                       falling star), each with its tests; shelf.prop.test.ts (the room shelf's stub count). DOM: view-dom.ts (builds and applies the view,
                       turns events into inputs), graveyard.css (the view, the Door, the card; imported after ui.css). test-kit.ts is
                       test-only; purity.test.ts, contrast.test.ts and ui-only.prop.test.ts guard the folder
    audio/             types.ts, cue.ts, specs.ts, noise.ts, audio-player.ts (the only AudioContext user), gesture.ts;
                       fake-audio-context.ts and test-kit.ts are test-only; tests are colocated here
    page/              title.ts, wake.ts, title-adapter.ts (the only document.title writer), hidden-tick.ts (the only
                       background timer), shell.css (linked from index.html: the night background and the noscript line before the script
                       runs); fake-timer.ts and test-kit.ts are test-only; tests are colocated here
    strings.ts         all flavour text and UI copy in one file
    main.ts            wiring: the one dispatch, the clock, storage, the scene, the ghost layer, the interface and the graveyard
                       (its root sits inside #ui, before the zone, so the Door comes between Light and Settings in the Tab order); the view
                       (room or graveyard) is UI state, never stored
    after-step.ts      composes the Cue, page title and Hidden_Tick control for dispatch
    wiring.ts          visibility wiring helpers for main.ts (injected document, clock and dispatch)
  e2e/                 Playwright tests: scene.spec.ts (states, reduced motion, viewports, zone, ember, window, halo),
                       screenshots.spec.ts (takes the `candle-*`, `ghosts-*` and `graveyard-*` PNGs in docs/screenshots/),
                       capture-freeze.ts (makes captures repeatable: infinite animations stopped before load, one raster thread, no partial
                       raster, a fresh browser per capture),
                       night-candle, night-graveyard, night-sky, night-window and night-shelf `.spec.ts` (night-and-graveyard), door.spec.ts and
                       door-look.spec.ts (the Door's shape, state, lift and look),
                       scene-fixtures.ts (stored sessions and pixel helpers),
                       controls.spec.ts (whole sessions by keyboard and touch), controls-layout.spec.ts (geometry, keep-clear rule),
                       controls-a11y.spec.ts (roles, names, live region, focus, reduced motion), controls-polish.spec.ts (fonts, figures, palette,
                       hover and selected look, costume-review findings), settings.spec.ts, controls-screenshots.spec.ts (takes the 22 `controls-*`
                       PNGs), controls-fixtures.ts (openApp, settle, placement helpers), font-fixtures.ts (font loading and figure measuring),
                       graveyard.spec.ts (the Door, the view, items by keys and taps, cards, Escape order, marker, tap highlight),
                       graveyard-layout.spec.ts (four viewports, small, large and empty history, ring clearance, card placement),
                       graveyard-a11y.spec.ts (aria snapshots, live log, label count, focus ring, contrast), graveyard-horizon.spec.ts (no line at
                       the end of the haze, night-and-graveyard R2.21), ghosts.spec.ts (counts, live
                       hide and show, slots, reduced motion, drift, ghosts off), graveyard-fixtures.ts (histories, stored states, door and
                       ghost readings, visibility, room units to pixels),
                       room-art-fixtures.ts, room-art-*.spec.ts (E1 to E15), screenshot-list.ts (99-name inventory), prototype.spec.ts (opt-in frozen Prototype check),
                       furniture-door-window.spec.ts, furniture-shelves.spec.ts and furniture-spider.spec.ts (room-furniture: Door, window,
                       shelves, web and spider at the reference viewports),
                       page-shell.spec.ts (meta tags, preview image, background with the script blocked, noscript line),
                       fixtures-imports.spec.ts, smoke.spec.ts,
                       headers-local.spec.ts (the real build under the Blueprint's headers),
                       live.spec.ts (the smoke test: runs under `npm run e2e` against vite preview, and under `npm run smoke` against BASE_URL)
  KIRO_USAGE.md        running log of Kiro usage
```

## Naming

- Files and folders: kebab-case. Types and classes: PascalCase. Functions and variables: camelCase. Constants: UPPER_SNAKE_CASE.
- Tests are colocated with the source: `*.test.ts` for Vitest, `*.prop.test.ts` for property-based (fast-check). Playwright tests are `*.spec.ts` in `e2e/`.
- Spec names (kebab-case, in order): `session-engine`, `distraction-tracking`, `candle-scene`, `ghosts-and-graveyard`, `controls-and-access`, `sound-and-title`, `hosting`; later specs: `room-art`, `visual-polish`, `night-and-graveyard`, `room-furniture`.
- The e2e clock: `openApp` and `openScene` pause the clock first (`page.clock.pauseAt(now - 5000)`), load the page, then `runFor(5040)`;
  never `install` and then let the clock run during the load (a slow load used to break the setup).

## Boundaries

- `src/engine/` imports nothing from the DOM, `scene/`, `ui/`, `audio/`, `storage/` or `distraction/`.
- `src/audio/` imports only the engine's `index.ts`, `src/strings.ts` and its own files. `src/page/` imports only the engine's `index.ts`, `src/strings.ts`, `src/ui/format.ts` and its own files. `src/engine/` imports nothing from `page/`; `after-step.ts` receives the player, title adapter and Hidden_Tick as arguments.
- `src/distraction/` and `src/storage/` import from `src/engine/` (its index), never the other way. Test-only helpers (`test-kit.ts`, `fake-document.ts`) are never imported by source files.
- Only `main.ts` and `ui/` own the clock source and pass `now` into the engine.
- `src/ui/` imports the engine's `index.ts`, `src/strings.ts` and the `Settings` type from `src/storage/settings.ts`, and its own files; the engine never imports it. `ui/test-kit.ts` is test-only and never imported by source files.
- `src/scene/` imports only the engine's `index.ts`, `src/strings.ts` (the five accessible names) and its own files; the engine never imports it. `scene-kit.ts` is test-only and never imported by source files.
- The scene shows state and the still setting that the candle's light or the window's light falls on (the Lit Setting rule): moving or changing elements show state; still elements sit in one group below the night layer. A wall grain was removed under the earlier rule; a lit wall texture replaces it. The pool carries a warm tint and is not drawn in idle; the Window_Light and the wall fade toward the left and right edges by the Edge_Shade and the Wall_Veil; the zone's shadow is short (`room-art`).
- `src/ghosts/` and `src/graveyard/` import the engine's `index.ts`, `src/strings.ts`, the pure `src/ui/format.ts` and `src/ui/layout.ts`
  (and, in `graveyard/keys.ts`, the key types of `src/ui/keys.ts`, type-only) and their own files. Neither imports the other. Their pure
  files read no DOM, clock or randomness. `graveyard/day-key.ts` alone reads `Date`. `src/ui/` imports neither folder. Its layout
  provides the control rectangles and shared Door geometry for the ghost plan. Each folder's `purity.test.ts` enforces the boundaries. `ghosts/test-kit.ts`
  and `graveyard/test-kit.ts` are test-only and never imported by source files.
- `src/hosting/` is test-only: `blueprint.ts` is imported by tests and by `e2e/` specs, never by shipped code.
- All user-visible text lives in `src/strings.ts`.
- Never add `.kiro/` to `.gitignore`.
