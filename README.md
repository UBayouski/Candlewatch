# Candlewatch

**Keep the candle lit.**

Candlewatch is a focus timer where a candle is the clock, ghosts are your distractions and abandoned sessions get a grave. You light a candle for a focus session. It burns down as time passes. If you leave the page, a ghost appears. If you give up, the session gets a gravestone. It is an entry for the Kiroween 2026 Costume Contest.

## Live

Candlewatch is a static site on Render's free tier: https://candlewatch.onrender.com

It has no accounts, no tracking and no server. It is rebuilt and redeployed from `main` on every push. To check the live site, run `npm run smoke`.

**What you will see today:** a stone wall at night with a window onto a starry sky, a wooden Door at the left and a tall unlit candle standing on a table, a length chooser (15, 25, 50 or a custom 5 to 90 minutes), an optional one-line intent, and a Light button. Light a focus session, pause and resume it, and let it go dark, with the keyboard (Enter, Space, Esc) or by touch, and open the settings panel. Leave the tab during a session and a ghost appears; when no candle burns, the Door opens on the graveyard and the shelf, set outdoors under the night sky with hills and a lighthouse behind them. Once the candle burns the wall is lit only where its light and the window's light fall. Three short sounds are made in code with Web Audio (a strike when the wick catches, a chime at the dawn, a breath when the candle goes dark), stay silent until your first key press or tap, and can be switched off in Settings. While a session runs, the page title counts down the time left. See Status below.

## The rule

**The costume is the function.** Every spooky element shows one piece of state. Nothing is only decoration. Take the costume off and nothing is left to read.

| Element | Shows | Behaviour |
|---|---|---|
| The candle | Time left | Wax height is exactly the fraction of the session left. A drip runs down at each quarter. |
| The flame | Session state | Steady while `lit`; small and blue while `paused`; gutters and sputters in the last minute; smoke when out. |
| The room's light | Progress | The pool of light shrinks with the wax. The room is darkest just before the end. |
| Ghosts | Distractions | One ghost per distraction this session, drifting around the candle's light. Size grows with time away. |
| The graveyard | Snuffed sessions | Each abandoned session leaves a gravestone carved with its intent and date. |
| The shelf | Finished sessions | Each burned-out session leaves a candle stub on a shelf, one shelf per day. |
| The spider | Pause allowance used | Waits in its web; while paused it lowers on its thread as the 10 minutes run out. |
| The dawn | Completion | When the candle burns out the room fills with early light and a short chime plays. |

## Status

Built and tested:

- A pure session engine (`src/engine/`), with serialization and validation, and a storage adapter (`src/storage/`).
- Distraction tracking: the engine counts each time the page goes hidden and comes back, and `src/distraction/` turns the Page Visibility API into events.
- Ghosts (`src/ghosts/`): one ghost per distraction of the session, arranged to either side of and above the candle. Size grows with time away, with a larger maximum on landscape screens. The newest twelve drift slowly within their areas, and a "+n" mark counts the rest. At dawn, after a burn-out, they turn paler and drift a third as far. Under reduced motion they stay still. The scene's accessible name says the count. The Ghosts setting turns them off.
- The graveyard and the shelf (`src/graveyard/`): the Door opens onto a hillside beneath the keeper's lighthouse. Snuffed sessions leave weathered gravestones with varied crowns, leans and heights, carved with their date and intent. Finished sessions leave candle stubs on one wooden shelf per day, newest first, with count lines for older history. Each stone and stub is reachable by keyboard or tap and opens a details card. Property tests cover how the view groups history, lays out items and manages focus.
- The controls (`src/ui/`): choose a length, add an intent, Light, Pause and Resume, "Let it go dark" with a confirm that starts on "Keep burning", and a settings panel (sound and ghosts switches, the default length). The time left is shown as text in a lining-figure display serif, with a status line under it, and a live region speaks the state changes. Everything works from the keyboard alone, focus is always visible, and the colours meet WCAG AA contrast (checked by a test that reads the stylesheet). Two self-hosted open-licence fonts carry the text: Cormorant Garamond for the time and headings, Alegreya Sans for the rest (SIL OFL 1.1, files and licences in `src/ui/fonts/`). A pure layer decides everything (key map, state machine, view model, layout, announcements) and is property-tested; a thin DOM layer draws it.
- The candle scene (`src/scene/`): the room, the candle with wax height and a drip at each quarter, the flame in its five looks, the pool of light, the dawn and the break glow, with a still version for reduced motion. Screenshots are in `docs/screenshots/`, 99 files: 43 `candle-*` (every state at desktop, phone and desktop with reduced motion, one wide and one 4K picture, the room shelf with 0, 1 and 5 stubs, the phone shelves with 0, 4 and 5 stubs, the window moon at start, half and set, two top-drip pictures, and the spider at the web, half lowered and fully lowered on desktop and phone), 22 `controls-*` (first visit, invalid length, snuff dialog, settings On and Off, keyboard focus including on the Door, a lit session with an intent), 11 `ghosts-*` (0, 1, 12 and 12 + 9 distractions, the ghosts at dawn, and 12 distractions on a short phone) and 23 `graveyard-*` (no, one, three, ten, a small and a large history, cards opened by keyboard and by touch, the lamp lit and dark, the dawn with a lit lamp, the falling star's halo, and one wide picture). They are retaken with `CANDLEWATCH_SHOTS=1 npx playwright test e2e/screenshots.spec.ts e2e/controls-screenshots.spec.ts` plus the capture specs that name the other pictures (grayscale text antialiasing, so no colour fringes). The captures repeat byte for byte: `e2e/capture-freeze.ts` stops infinite animations before the load, uses one raster thread and no partial raster, and starts a fresh browser per capture. `e2e/room-art-screenshots.spec.ts` checks the folder against the 99 names in `e2e/screenshot-list.ts`.
- The night and the graveyard (`night-and-graveyard`): the graveyard has a larger, staggered layout with carved stone text, a stand that follows the days in use, a lighthouse whose lamp is lit or dark with a sweeping beam (the grass leans in it), state stars for today's finished sessions with a falling star for a new one, background stars, a moon that shows how many of the last 7 days had a finished session, and a dawn sun and glow band after a burn-out. In the room: a landscape window with a moon that follows the session's progress, a 120 × 240 arched Door with a stone arch surround and, while a session runs, a dark iron bar (an amber handle when it can be used), a shelf with up to four wax stubs for today's finished sessions, one dark time band in every phase, a 10 s ember at the wick after a live burn-out, and paler ghosts at dawn. The Door's planks and arch are lit like the wall, with no fixed contrast against it; the amber handle, the bar's shape, the focus outline, its accessible name and the forced-colours border and bar identify it (owner decision).
- The room (`room-art`: `src/scene/setting.ts`, `light.ts` and `backdrop.ts`, with `place.ts` in `src/ghosts/` and `src/graveyard/`): a stone wall, a table and the candle's holder, a night window and a wooden Door, drawn only where the candle's light or the window's light falls on them and fading toward the edges, so they make the light easier to read and show no state of their own. Behind the Door the graveyard and the shelf sit outdoors: sky, hills, a lighthouse and ground. It keeps a performance budget and a frozen static Prototype in `.kiro/specs/room-art/prototype/`.
- Room furniture (`room-furniture`): a bigger 120 × 240 Door and window, a wider stub shelf (four stubs, today's finished sessions), a book shelf and a cobweb as still setting lit by the candle and the window (on landscape screens the shelf sits right of the candle, with old, muted spines in five colours), and a spider that hangs from the web and lowers on its thread as the pause allowance is used (a hidden sentence tells screen readers the same). The spider is a black silhouette with a thin pale edge. The owner's last corrections made the paused flame's blue halo stronger, centred the Door handle with a focus line that follows the Door, put the drips on the front face of the candle, seated the gravestones in their mounds, drew the grass in smaller clumps and made the falling star flash on arrival. The book shelf is left out on a few small viewports where twelve ghosts would not fit beside it. The build is 169 982 bytes of JS and CSS and 518 elements at maximum content, and the frame time on a GPU at 1920 × 1080 has a median of 16.7 ms and a p95 of 16.8 ms.
- Wide landscape framing (`visual-polish`): the full candle takes up about 55% of viewport height at 1280 × 800 and 1920 × 1080. The window sits above and left of the flame, and the candle stands in a dish on the lit table above the time band. Phone portrait keeps its original framing.
- The page shell: `index.html` has a meta description, Open Graph and Twitter card tags with a 1200 × 630 preview image (`public/og-image.png`), `theme-color` and `color-scheme`, a linked shell stylesheet so the page is night-coloured before the script runs, and a `noscript` line. `e2e/page-shell.spec.ts` checks them.
- Hosting: a Blueprint (`render.yaml`) with security and cache headers, tests that keep it honest, and a smoke test for the live site.
- Unit tests and property-based tests for the engine and the scene, and end-to-end tests with a faked clock.

**What a visitor sees today:** they can light a focus session, watch the candle burn down with the time left in text, pause and resume it, and let it go dark, by keyboard or touch. Each time they leave the tab, a ghost joins the room. A session survives a reload. When the candle burns out, early light falls from the window across the stone wall and onto the table. "Light another" appears, and the Door opens on the graveyard and the shelf.

Sound and the page-title countdown are built: the three cues (strike, chime, breath), the title that shows the time left, and a timer that keeps both on time while the tab is hidden, as far as the browser lets a hidden tab run. Their tests exist: unit and property tests in `src/audio/` and `src/page/`, and end-to-end specs for the cues, the title, the hidden tab and the real build under the Blueprint's headers (`e2e/sound.spec.ts`, `title.spec.ts`, `hidden-tab.spec.ts` and `sound-headers.spec.ts`). The `sound-and-title` spec is built and its costume review passed; it adds no screenshot of its own, since the pictures cannot show a sound. Every row of the table above is live today.

## Quick start

You need Node 22 or newer.

```
npm install
npm test
```

Scripts from `package.json`:

- `npm run dev`: starts the Vite dev server.
- `npm run build`: makes a production build with Vite.
- `npm test`: runs the unit and property tests once with Vitest.
- `npm run e2e`: runs the end-to-end tests with Playwright.
- `npm run smoke`: checks a deployed site. It runs `e2e/live.spec.ts` against `BASE_URL` (default: the live URL above), and sends only GET and HEAD requests.
- `npm run check`: type-checks with `tsc --noEmit`, then lints with ESLint.
- `npm run verify`: runs check, test, build and e2e in order.

## How it is built

- **A pure engine.** The session logic is one function shape: `(state, event, now) -> state`. It does not touch the DOM, storage or the clock. The caller passes `now` in. A test checks that the engine source does not use `window`, `document`, `localStorage`, `Date.now`, `performance` or `Math.random`.
- **Time from timestamps, not ticks.** Time left is computed from the timestamps of start, pause and resume. A tick only asks for a redraw. A slow frame rate, a throttled tab or a sleeping laptop cannot make the timer drift.
- **Colocated tests.** Each test file sits next to its source file: `*.test.ts` for examples and `*.prop.test.ts` for properties. End-to-end tests are in `e2e/`.
- **Property-based testing with fast-check.** The engine's five property files hold 32 properties (counted as `fc.assert` calls). They cover things like time left never growing while lit, pausing never changing the total burn time, the same result at any tick rate, and the history surviving a save and load unchanged. The ghosts and the graveyard add 72 more in 18 files, including stable ghost placement and swept clearance, day grouping, roving focus and the card rules. In all, `src/` has 51 property files with 211 `fc.assert` calls, and 9 more in other tests (8 in the two shared test kits' tests, 1 in `visible.test.ts`), 220 in all. Each runs 300 cases, set once as `PROP_PARAMS`, except one layout property in `src/ui/` that runs 1500.
- **Strict TypeScript, no UI framework, exact dependency versions.**
- **A static site.** The app makes no network calls. `render.yaml` describes the host: it builds with `npm ci`, `npm run check`, `npm test` and `npm run build`, publishes `dist/`, and holds the one copy of the security and cache headers, under a strict Content-Security-Policy. Tests read that file, and a browser test loads the real build under those headers.

## Built with Kiro

Kiro wrote most of this repo from the brief in `docs/BRIEF.md`. The log in `KIRO_USAGE.md` has 93 entries. Counted by the surface each entry names first, 49 ran in the Kiro CLI, 40 in the Kiro IDE and 4 in Kiro Web; the work began in the Kiro CLI.

- **Steering.** `.kiro/steering/` holds `product.md`, `tech.md` and `structure.md`. They are always loaded. `scene.md` loads only when work touches `src/scene/**` or CSS.
- **Specs.** `.kiro/specs/` has requirements, design and tasks for 11 specs, all built. Ticked boxes in each `tasks.md`: `session-engine` 24 of 24, `distraction-tracking` 17 of 17, `candle-scene` 24 of 24, `controls-and-access` 40 of 40, `ghosts-and-graveyard` 99 of 99, `room-art` 92 of 92, `sound-and-title` 76 of 76, `visual-polish` 29 of 29, `hosting` 13 of 14, `night-and-graveyard` 77 of 77 and `room-furniture` 71 of 71; 562 of 563 in all. `hosting` task 14 stays open on purpose. It holds the dated smoke checks of the live site, one before the submission on Dec 3, 2026 and one on or after Jan 29, 2027; it is ticked only when the Dec 3 result is recorded, and the Jan 29 line stays open until then. The last `npm run verify` covers the whole repo: 1 779 unit tests in 141 files, 816 end-to-end tests passed, 9 skipped, 0 failed, after `room-furniture` task 15 (the larger landscape book shelf); all 99 screenshots were retaken then, and the 45 landscape captures that show the shelf changed. Only `ghosts-and-graveyard` and `night-and-graveyard` have execution history in `tasks.meta.json`; the other nine specs, `room-furniture` among them, have an empty file. For `room-furniture`, its tasks were dispatched to `fast-task-workflow` sub-agents after `spec-task-execution` refused to start them, so the task tool that writes the history never ran. The owner chose to leave it empty rather than backfill it. The ticks and Result lines in its `tasks.md`, and `KIRO_USAGE.md`, are the record.
- **Hooks.** One runs `npm test` when a file under `src/` is saved. One runs `npm run check` when the agent stops; a Stop hook cannot block, so a failing check is run but not enforced. One plays a chime when the agent stops.
- **MCP.** `.kiro/settings/mcp.json` configures the Playwright MCP server. It is used to look at the scene in a real browser and to capture screenshots.
- **Powers.** Context7, used once to check the fake-clock fixtures, the sound gate and the hidden-tab timing against current documentation. The docs confirmed the sound gate and the hidden-tab claim, and showed the clock fixtures use an order the docs do not describe, which is now commented, guarded by a test and noted in steering.
- **Custom agent.** `costume-reviewer` is a read-only agent. It checks scene and interface changes against the table above: every spooky element shows one piece of state, the reduced-motion version still shows it, and the time text keeps its contrast. It has reviewed the finished scene (three passes, the last a PASS), the finished controls (four passes, the last a PASS), the ghosts, graveyard and shelf (two passes, the last a PASS), the room art (two passes, the last a PASS), sound and title (three passes, the last a PASS) and the room furniture (four passes, all PASS: at tasks 11 and 13.13, and two at 14.6).

For the full log of what was asked, what Kiro produced and what was changed by hand, see [KIRO_USAGE.md](KIRO_USAGE.md).

## Disclosure

Candlewatch was written from scratch during the hackathon. No code is shared with any other project.

## License

MIT. See [LICENSE](LICENSE).
