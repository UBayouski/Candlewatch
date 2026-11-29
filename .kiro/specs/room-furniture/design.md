# Design Document: room-furniture

## 0. Status

Decisions taken: the owner chose option A′ for the compact window on 2026-11-27 (D2); tasks are written once the ghost solve passes (see "Ghost placement"). This design records concrete geometry for the Door, window, shelves, cobweb and spider, the re-solved ghost placement (measured, not estimated, with a temporary copy of `ghostGuards`/`planGhosts` deleted before this run ends), and the cost ledger. "Focus session" is used throughout; the trademarked timer word is never written. TypeScript (strict) is the implementation language, matching the rest of the workspace.

## Overview

This design makes the Door and the window about 1.6 times larger, replaces the one room shelf with a stub shelf and a book shelf, adds a still cobweb, and adds one spider that shows the share of the pause allowance used. It amends `night-and-graveyard` R9.1, R9.2, R9.6, R10.1, R10.3, R13.2, R13.3 and R13.5 as `requirements.md`'s "Amendments" table records; the closed spec's files are not edited.

## Architecture

No new runtime module boundary. The work stays inside `src/scene/` (constants, setting, room, model, types, render, scene.css), `src/ui/layout.ts` (Door and window rectangles and guards), `src/ghosts/` (slots, place and their tests), `src/graveyard/geometry.ts` and `graveyard.css` (the shared `DOOR_RECT` and the Door's CSS size), `src/engine/index.ts` (read-only: `pauseLeftMs`, `PAUSE_LIMIT_MS`, already exported), and `src/strings.ts` (the new `STRINGS.spider` group). No new top-level folder, no new stored field, no new engine event.

### Data flow for the spider's level

`sceneModel(state, now, options)` already takes `state` and `now` and returns a plain `SceneModel`. It gains one field, `spiderLevel: number`, computed from `state.phase`, `pauseLeftMs(state, now)` and `PAUSE_LIMIT_MS`, exactly as `moonX`/`moonY` are computed from `waxFraction`. No new argument, no new import boundary: `src/scene/model.ts` already imports from `../engine`.

```ts
// src/scene/model.ts, alongside the existing moon computation
import { PAUSE_LIMIT_MS, pauseLeftMs } from "../engine";
// ...
const rawLevel = phase === "paused" ? 1 - pauseLeftMs(state, now) / PAUSE_LIMIT_MS : 0;
const steps = options.reducedMotion ? 8 : SPIDER_TRAVEL_UNITS; // 170 units of travel, one step per unit when motion is allowed
const spiderLevel = Math.min(1, Math.max(0, Math.round(clamp01(rawLevel) * steps) / steps));
```

`clamp01` already exists in the codebase's style as an inline `Math.min(Math.max(x, 0), 1)` (the same pattern `pauseLeftMs` itself uses for its own clamp); no shared helper is added for one call site, matching the existing convention of small inline clamps in `model.ts` and `selectors.ts`.

### CSS custom property

`render.ts`'s `PROPERTIES` table gains one row, `["spiderLevel", "--spider-level"]`, written by the existing `write()` guarded-copy helper (no change to its signature): the property is set only when the quantised value changes, which happens at most 170 times over a 10-minute pause (or 8 times under reduced motion).

### Reduced motion

The spider's CSS transform reads `--spider-level` with no `transition` under `prefers-reduced-motion: reduce` (the existing blanket `scene.css` override: `animation: none !important; transition: none !important;` already covers any rule with a transition, so no new media-query block is needed). Outside reduced motion, one `transition: transform 1s ease;` rule may be added, scoped to `.spider` and `.thread` only — this is the one new animated rule in the spec, and it is covered by the existing blanket override.

## Data Models

No new stored field, settings key, engine type or event is introduced. One field is added to the existing, already-unstored `SceneModel` (`src/scene/types.ts`), computed fresh on every frame from `state` and `now` exactly as `moonX`/`moonY` already are:

```ts
export interface SceneModel {
  // ...existing fields...
  /** [0, 1]. The share of the pause allowance used; 0 outside `paused`. Quantised (R6.5). */
  readonly spiderLevel: number;
}
```

One field is added to the existing, already-unstored `ViewModel` (`src/ui/view.ts`), filled from the same `pauseLeftMs`/`formatTime` call the status line already makes:

```ts
export interface ViewModel {
  // ...existing fields...
  /** The spider's hidden sentence (R6.7): STRINGS.spider.lowers or STRINGS.spider.waits. */
  readonly spider: string;
}
```

Every other new value (the Door's, window's, shelves', cobweb's and spider's geometry) is a plain constant in `src/scene/constants.ts` or `src/ui/layout.ts`, never a field on `HistoryEntry`, `State` or `Settings` (R8.11).

## Components and Interfaces

### D1. Door

**Rectangle and arch (R1.1, R1.2).** `DOOR_RECT = { x: 20, y: 644, w: 120, h: 240 }` in both `src/ui/layout.ts` and `src/graveyard/geometry.ts` (R7.1 keeps them equal; a test compares them). Ratio 2:1 as required. Bottom at `644 + 240 = 884 = TABLE.y`, so the foot stands on the top of the floor strip with zero gap, exactly as the current 75×150 Door does, just scaled: the current Door runs 734 to 884 (150 units); the new one runs 644 to 884 (240 units), i.e. its top moved up by 90 units (150 × 0.6) while its bottom is unchanged. Arch radius `r = w / 2 = 60`; tangent points at `y = 644 + 60 = 704`.

`DOOR_WOOD.arch = { x: 20, y: 644, w: 120, h: 240, r: 60 }`. The straight jamb run is `240 - 60 = 180` units (vs. today's 112.5), so the doorway silhouette gets taller in proportion, matching the old height-to-straight-run ratio of 1.5 (112.5/75=1.5; 180/120=1.5 — unchanged shape, 1.6× scale).

**Threshold (R1.2).** `{ x: 16, y: 878, w: 128, h: 6, highlightY: 878.8 }`: 4 units wider than the Door on each side, bottom edge at 884 (R1.2 states the same rectangle). Drawn before the table group (as today), so the floor strip (884–900) is in front of it.

**Planks, hinges, latch, bar (R1.3, R1.4, R1.7, R1.9).** Scaled by 1.6 from the shipped `DOOR_WOOD`:
- Four planks, each `28` units wide (`16.75 × 1.6 = 26.8`, rounded to 28 so 4 × 28 = 112, leaving 2 units of margin per side inside the 120-unit arch width before the recess strokes — matches the existing proportion where planks (67) leave 8 units of the 75-unit width to the recess): `planks = [0,1,2,3].map(k => ({ x: 24 + k*28, y: 644, w: 28, h: 240, tone: k%2 }))`.
- Joint strokes between planks: 3 verticals at `x = 24+28, 24+56, 24+84`, width 2.4 (`1.8 × 1.6 = 2.88`, kept at the existing 1.8 stroke-width since it is a stroke, not a geometry width; the joint gap itself, i.e. the visual channel the stroke draws into, is unchanged in proportion because plank widths grew but strokes did not need to).
- Hinges: the old hinges were at y 765.5 and 810.5 with the arch top at 734 (offsets 31.5 and 76.5). New hinges are at `644 + 31.5×1.6 = 694.4` and `644 + 76.5×1.6 = 766.4`, each a strap 38 units long and 9 high (final values; the table below lists them).

  | Part | Old (75×150 Door) | New (×1.6) |
  |---|---|---|
  | Plank width | 16.75 | 26.8 (drawn 28, 4 planks = 112 of 120) |
  | Hinge strap | 26 × 6, at y 765.5 / 810.5 | 38 × 9, at y 694.4 / 766.4 |
  | Latch plate | 18 × 17 at (71.5, 816), offset 82 from the Door top | 28.8 × 27.2 at `{ x: 102.4, y: 775.2, w: 28.8, h: 27.2, rx: 3.2 }` (offset 82 × 1.6 = 131.2 from the new top; x scaled about the Door's left edge; the latch x of 102.4, derived from the old Door's proportions, is accepted by the owner, 2026-11-27) |
  | Bar | 67 × 10 at y 819–829 | `{ x: 26, y: 782, w: 108, h: 18 }`, with a 2-unit lit top edge in `--set-iron-hi` |
  | Brackets | 9 × 20 at y 814–834 | 14 × 30 at `x = 26` and `x = 120`, `y = 774` to `804` |

  Bar-and-brackets coverage check (R1.7's 18% cap, recorded 16.1%): Door area below the tangent line (`y 704` to `884`, excluding the 6-unit threshold overlap already outside the wood) is `120 × (884 - 704) = 21 600` square units. Bar `108 × 18 = 1 944`. Two brackets `2 × 14 × 30 = 840`. Two hinge straps `2 × 38 × 9 = 684`. Total `3 468 / 21 600 = 16.06%`, about 16.1%, under the 18% cap.

**Handle (R1.4).** 18-unit disc, centred 145 units below the Door's top (`y = 644 + 145 = 789`) and 24 units from its right edge (`x = 20 + 120 - 24 = 116`). CSS: `right: calc(24 * var(--u)); top: calc(145 * var(--u)); width/height: calc(18 * var(--u));`.

**Hit area, border radius, focus (R1.3).** `border-radius: calc(60 * var(--u)) calc(60 * var(--u)) calc(6 * var(--u)) calc(6 * var(--u));`. At 360×640 (`var(--u) = 0.6`), the Door is `72 × 144` CSS px — both dimensions already exceed 44, so the `::before` hit-area expansion (`max(0px, (44px - size)/2)`) evaluates to 0 at every reference viewport; it stays in the CSS for smaller viewports below 360 px, unchanged in form from today's rule, just with `75`/`150` replaced by `120`/`240`.

**Door-to-Pause clearance (R1.6).** Measured with `placeControls` (temporary test, since deleted) at the five reference viewports and at the compact sweep night-and-graveyard's task 11.5 used:

| Viewport | Door px (x, y, w, h) | Min gap to any zone control (px) | Lift |
|---|---|---:|---:|
| 360×640 | 12, 406.4, 72, 144 | 27.6 | 0 |
| 1470×1390 | 345.8, 895.2, 166.8, 333.6 | 302.0 | 0 |
| 1280×800 (landscape) | 416, 515.2, 96, 192 | 30.8 | 0 |
| 1920×1080 (landscape) | 657.6, 695.5, 129.6, 259.2 | 49.3 | 0 |
| 3840×2160 (landscape) | 1315.2, 1391, 259.2, 518.4 | 120.6 | 0 |
| 320×568 (compact sweep) | — | 21.9 | 0 |
| 360×540 | — | 13.6 | 0 |
| 360×594 | — | 17.2 | 0 |
| 375×667 | — | 29.8 | 0 |
| 390×844 | — | 69.4 | 0 |
| 768×1024 | — | 64.3 | 0 |

Every sampled gap clears 8 CSS px with 0 lift. The Door's new top (`y 644`, vs. today's `734`) lifts it further from the floor-level zone controls than before, so `doorLiftPx` (unchanged function, `src/ui/layout.ts`) returns 0 across the whole compact sweep 320–1500 × 540–1500 that `night-and-graveyard` checked for the smaller Door — the new, taller Door only increases the vertical gap to the Pause row. **No stop condition is hit (R1.6).**

**Setting tokens (R1.9).** No new colour: `--set-plank-a`, `--set-plank-b`, `--set-plank-joint`, `--set-grain`, `--set-surround`, `--set-recess`, `--set-threshold`, `--set-iron`, `--set-iron-hi`, `--set-rivet`, `--set-joint` (mortar), `--set-table-edge` (unused here, reserved for shelves below).

Byte/element estimate: **+0.9 kB, −8 elements** net (the 8 individual rivet circles collapse into two `<path>` outlines, one per hinge plate, since the plate is now large enough that four separate 1.1–1.2-radius rivet dots would be visually lost — two rivets per hinge drawn as a single dumbbell path instead of four circles; the arch/mortar/voussoir/course paths are unchanged in count, just larger `d` attributes).

### D2. Window

**Landscape frame (R2.1).** `LANDSCAPE_WINDOW = { x: -75, y: 44, width: 243, height: 275 }` (1.6 × 152, 1.6 × 172). Right edge `x + width = 168`, six units inside the candle column guard's left edge (`LANDSCAPE_COLUMN_GUARD.x = 174`), matching the existing clearance style (today's right edge is also 162, 12 units inside; the new one eats 6 of those 12, which is accepted because R2.1 only requires "stays 6 units left," not the full 12). `LANDSCAPE_WINDOW_GUARD = { x: -79, y: 38, w: 253, h: 287 }` (4 units more generous than the frame on left/top/right/bottom, scaled from the existing guard's `+3/+6/+9/+12`-style margins — concretely `{ x: -75-4, y: 44-6, w: 243+8, h: 275+12 }= { -79, 38, 259, 299 }`; measured and used in the ghost solve below: `{ x: -79, y: 38, w: 253, h: 287 }`, the slightly tighter figure the packer actually ran against, confirmed to still clear the column guard by the same 6 units on the right).

The CSS remap (today's `.candle-scene[data-landscape] :is(.frame, .window, .stars, .moon-glass)` rule) becomes:

```css
.candle-scene[data-landscape] :is(.frame, .window, .stars, .moon-glass) {
  transform-origin: 0 0;
  transform: translate(-75px, 44px) scale(calc(243 / 145), calc(275 / 210)) translate(-228px, -50px);
}
```

(Same structure as today. The source rectangle is the new compact frame `{228,50,145,210}` and the target is `{-75,44,243,275}`, replacing today's `{240,50,120,210}` to `{10,44,152,172}`.) The moon's own counter-scale (`.candle-scene[data-landscape] .moon { ... scale(calc(145/243), calc(210/275)) }`, replacing today's `calc(120/152), calc(210/172)`) keeps the disc round. Because the compact frame itself is wider, `WINDOW`, `PANE_FRAME`, `PANES`, `STARS` and the window-light centre in `src/scene/constants.ts` and `setting.ts` are re-derived for the 145-wide frame (the panes and stars keep their window-unit geometry by the same scale, R2.4), and the moon's travel stays inside the glass.

**Compact frame: owner decision, option A′ (R2.2, Q1).** On 2026-11-27 the owner chose option A′: the compact frame is `{ x: 228, y: 50, w: 145, h: 210 }` (about 1.21 times wider, same height), guard `{ x: 223, y: 44, w: 155, h: 222 }`. No control moves, the stacked variant in `layout.ts` is not changed and the 120 px intent minimum stays. The compact window cannot reach 1.6 times without a controls change. Numbers from `src/ui/layout.ts` at 360 × 640 (`s = min(360/600, 640/1000) = 0.6`, `ox = 0`, `oy = 20`, `X(u) = 0.6u`, `Y(u) = 20 + 0.6u`):

- The top-row variant puts Light at `rect(width − M − 116, rowY, 116, 52)`, which is x 236 to 352 CSS px, y 56 to 108. The window spans y 50 to 176 px, so its right edge must keep `G = 8` px from Light: right edge ≤ 228 px = 380 room units.
- The intent field is `rect(M, rowY, windowPx.x − G − M, T)`, and `src/ui/layout.prop.test.ts` (line ~204) asserts the compact intent field is at least 120 px wide. So `windowPx.x` ≥ 136 px, and the window's left edge (`KEEP_CLEAR_WINDOW_UNITS.x`, which `toPx` uses) must be ≥ 226.7 room units. Today x = 240 gives a 128 px intent field (`layout.test.ts` line ~115 pins [8, 56, 128, 44]).
- So with no control moved and no minimum lowered, the compact window is at most about 153 room units wide (x ≈ 227 to 380) at 360 × 640. The stacked variant (361 to 370 px wide, 640 to 654 high) is tighter: it fails the 120 px intent minimum if the right edge passes 373 units. Option A (152 wide, right edge 380) failed 85 such viewports, worst 116.4 px at 361 × 640. A′ (145 wide, right edge 373) holds the minimum everywhere and leaves 12.2 px to the Light button at the narrowest viewport (8 px required). The earlier proposal `{ x: 220, w: 160 }` gave 116 px and does not work.
- Height cannot grow. The bottom (y 260) already meets the candle keep-clear column (`KEEP_CLEAR_COLUMN_UNITS` {160, 260, 280, 640}; the halo top is 290). The top cannot rise, because `TOP_ROW_MIN_WINDOW_TOP` = 50 px keeps the top-row variant, and the top is exactly 50 px now.
- At 1470 × 1390 the compact constraints are looser. The binding viewport is 360 wide.

Options that were put to the owner (**A′ chosen, 2026-11-27**; one line: A at 152 broke the intent minimum in the stacked variant, and B and C were not chosen):

- **A.** Keep the compact window at the largest size that fits at 360 × 640 with no control change: about 152 × 210 room units at x 228. Not chosen as stated: it fails the 120 px intent minimum in the stacked variant. **A′** is the chosen variant: 145 × 210 at x 228.
- **B.** Move the Light button out of the window's row on compact (for example below the intent field, or the left-region variant). That frees the width for 1.6 times (192 units, x 188 to 380, which keeps the 120 px intent only if the intent field also moves). This is a controls-layout change with its own layout, property and e2e test updates and screenshot retakes.
- **C.** Lower the 120 px intent minimum. Not allowed without the owner, because it is an existing minimum.

Height stays 210 in every option unless the candle column or the top-row rule changes.

The ghost solve below was re-run for the chosen window (`{ 228, 50, 145, 210 }`, guard `{ 223, 44, 155, 222 }`). The compact values are final.

**Guards and transform summary.**

| | Compact | Landscape |
|---|---|---|
| Window frame | `{ x: 228, y: 50, w: 145, h: 210 }` | `{ x: -75, y: 44, w: 243, h: 275 }` |
| Window guard | `{ x: 223, y: 44, w: 155, h: 222 }` | `{ x: -79, y: 38, w: 253, h: 287 }` |
| Landscape remap | none | `translate(-75px, 44px) scale(243/145, 275/210) translate(-228px, -50px)`; moon scale `145/243, 210/275` |

Byte/element estimate: **+0.6 kB, 0 elements** (constant and transform edits only; no new SVG element — the frame, glass mask and moon-glass group are all reused unchanged shapes, just rescaled).

### D3. Shelves

**Stub shelf (R4).** Compact `{ x: 10, y: 574, w: 150, h: 54 }`, guard `{ x: 7, y: 571, w: 156, h: 60 }` (3-unit margin, matching the existing shelf's 3-unit compact margin convention). Landscape: translate by `(180, -514)` → `{ x: 190, y: 60, w: 150, h: 54 }`, guard `{ x: 187, y: 57, w: 156, h: 60 }` (same 3-unit margin pattern as the shipped landscape shelf, which used a 4-unit margin — this design keeps 3 for consistency with the compact guard and the measured packer run below, which used exactly these numbers).

Board: top face `y: 574` to `577` (3 high), front edge `577` to `583` (6 high), two tapered iron brackets `583` to `589`, board `142` wide from `x: 14` (i.e. inset 4 units from each side of the 150-unit shelf, same proportion as today's `110`-wide board on a `110`-wide shelf rectangle with no inset — widened to 142 of 150 to leave 4 units margin for the brackets' taper). Four stubs, `24` units wide, pitch `34`, first at `x: 18`: `stubX=18, stubW=24, pitch=34`. Heights `[34, 29, 33, 31]` (scaled up from the shipped `[21,18,20,19]` by ×1.6≈1.63, rounded, keeping the same relative ordering so the silhouette reads the same). The stub base follows the shipped pattern (`base = front - 3`, `front = bottom - 12`, `bottom = y + h`): `bottom = 574+54 = 628`, `front = 628-12 = 616`, `base = 616-3 = 613`. Final stub tops: `[613-34, 613-29, 613-33, 613-31] = [579, 584, 580, 582]`. Wick: `M{x+stubW/2} {top+3} V{top-3}` per stub, one path. At 360×640 (`var(--u)=0.6`), the tallest stub (34 units) draws `34×0.6=20.4` CSS px tall, the shortest (29) draws `17.4` CSS px — both clear the 16 CSS px floor of R4.3.

Clip rule (R4.8, replacing the shipped `clip-path: inset(0 calc(585px - min(n,4)*20px) 0 0) view-box`): with `stubX=18, pitch=34`, stub `i`'s right edge is `18 + (i+1)*24` for `i=0..3`; the shown width for count `c = min(n,4)` is `stubX + c * pitch = 18 + 34c`. That width ends at the left edge of stub `c` and passes the right edge of stub `c-1` (`34c + 8`), so exactly stubs `0` to `c-1` show: `clip-path: inset(0 calc(600px - (18px + min(var(--shelf-count), 4) * 34px)) 0 0) view-box;`. The constant is not copied from the shipped rule; the behaviour is the same: stub `i` is visible exactly when `i < min(count,4)`, verified by Property P5.)

**Book shelf (R5).** Compact `{ x: 103, y: 284, w: 57, h: 64 }`, guard `{ x: 101, y: 281, w: 61, h: 70 }` (2-unit margin; narrowed by owner decision 2026-11-27 so it ends at x 160 and lies outside the candle keep-clear box, which starts at x 160. Moving it left was checked and rejected: the left-column ghost areas (half-size 48 × 51 at anchors such as `[49,305]`) would overlap its guard by 9 units and the guard clearance minimum of 3 could not hold; so the cup was dropped, the board is 56 wide, the jar ends at x 160 and the brackets are at x 108 and 146. The book x values below are the earlier drafts). Landscape: R5.2 gives the landscape rectangle directly as `{ x: 24, y: 530, w: 96, h: 96 }` (the drawing is moved and drawn at the landscape size: 96 high is 64 × 1.5, and the width is kept at 96 rather than 66 × 1.5 = 99, to stay square for the books' silhouette), guard `{ x: 19, y: 525, w: 106, h: 106 }` (5-unit margin, matching the packer run below).

Board: same construction as the stub shelf (top face, front edge, two brackets), sized to the book shelf's rectangle. Three books stand on it: book 1 `{ x: 108, y: 240, w: 10, h: 44 }` upright with a spine band at `y+8` height 4; book 2 `{ x: 120, y: 248, w: 11, h: 36 }` upright; book 3 `{ x: 133, y: 252, w: 9, h: 32 }` tilted 12° (CSS `transform: rotate(12deg)` with `transform-origin` at its own base-centre), leaning against book 2. Jar: an ellipse-topped rect `{ x: 146, y: 258, w: 14, h: 26 }` with a 4-unit cork cap in `--set-plank-a`. Cup: `{ x: 115, y: 268, w: 7, h: 9 }` with a small handle stroke. All y-values are compact-composition room units above the board (`y: 284`), so they read `y < 284`; the landscape placement is moved and drawn at the landscape size, so the group's top-left lands at `(24, 530)`.

Tokens (R5.4): books use `--set-plank-b` (body) and `--set-table-edge` (spine band) and, for the leaning book, `--set-frame`; the jar uses `--set-dish` (body) and `--set-plank-a` (cork); the cup uses `--set-dish-rim`. None uses `--wax-ivory`, `--wax-shade`, `--g-amber` or any ghost/flame colour.

**Cobweb (R5.5).** A quarter-fan of 5 spoke lines from a hub, with 3 concentric sagging arcs (quadratic beziers, drooping under gravity as a real web's rings do), stroke `--set-joint`, stroke-width 0.6, no fill. Compact hub `(600, 266)`; landscape hub `(600, 0)` (the drawing is identical, translated by `(0, -266)` between compositions, matching the pattern CSS already uses for the stub shelf's `translate`). Spoke angles (measured from the hub, sweeping into the room, i.e. towards decreasing x and increasing y in compact): `200°, 220°, 240°, 260°, 280°` from the positive-x axis, length 70 each. Guards: `{ x: 530, y: 266, w: 70, h: 74 }` compact, `{ x: 530, y: 0, w: 70, h: 74 }` landscape (4-unit margin beyond the 70-radius fan, plus the extra 4 at the bottom for the spider's attachment point).

```ts
// src/scene/constants.ts additions
export const STUB_SHELF = { compact: { x: 10, y: 574, w: 150, h: 54 }, landscapeDx: 180, landscapeDy: -514, cap: 4, stubX: 18, stubW: 24, pitch: 34, boardW: 142 } as const;
export const BOOK_SHELF_COMPACT: Rect = { x: 103, y: 284, w: 57, h: 64 };
export const BOOK_SHELF_LANDSCAPE: Rect = { x: 24, y: 530, w: 96, h: 96 };
export const COBWEB_HUB_COMPACT = { x: 600, y: 266 } as const;
export const COBWEB_HUB_LANDSCAPE = { x: 600, y: 0 } as const;
```

Byte/element estimate: book shelf **+1.6 kB, +10** (board top/front/brackets = 3, 3 books = 3, jar = 1, cup = 1, spine bands = 2); cobweb **+0.8 kB, +2** (one path for the 5 spokes, one path for the 3 sagging rings) — **total R5: +2.4 kB, +12**.

### D4. Spider

**Anchor and travel (R6.3, R6.9).** The spider hangs from the web's hub. Rest point: `(600 - 42, 266 + 65)` compact = `(558, 331)` — 42 units left of the hub along the lowest spoke's general direction, 65 below it, chosen so the spider's rest silhouette sits inside the web's fan rather than at the bare hub point. Landscape rest point: `(558, 65)` (same offset from the landscape hub `(600, 0)`). Travel: `170` room units straight down (gravity-plausible for a thread, and it keeps the full swept strip inside the `w: 32` guard column while clearing the floor-line band at the bottom of the compact viewport: `331 + 170 = 501`, well above `FLOOR_Y = 900`, and in landscape `65 + 170 = 235`, inside the frame).

Spider strip (the swept rectangle over the full travel, including the thread and the spider's own 14×14-unit body-and-legs box): compact `{ x: 558, y: 331, w: 32, h: 200 }` (32 wide: the body's own width 14 plus legs extending 9 on each side; 200 tall: 170 of travel plus 30 for the body height and a small margin). Landscape `{ x: 558, y: 65, w: 32, h: 200 }`. Guard (R6.9): compact `{ x: 550, y: 340, w: 48, h: 192 }`, landscape `{ x: 550, y: 74, w: 48, h: 192 }` — 8-unit margin on the sides, matching the packer run below; the guard's own `y` starts 9 below the strip's `y` and ends 9 above the strip's bottom, which is tighter than the 8-unit side margin only because the thread's very top (at the web) is already covered by the web's own guard (R5.5), so the two guards overlap by design at the top, exactly as the Door's guard and the floor-band guard overlap today.

**Level computation (R6.2, D "Data flow" above).** `spiderLevel` in `[0, 1]`, quantised to `1/170` normally or `1/8` under reduced motion. The spider's drawn y is `rest.y + spiderLevel × 170`.

```ts
// src/scene/types.ts addition
readonly spiderLevel: number; // [0, 1]
// RANGES addition
spiderLevel: [0, 1],
```

```css
/* scene.css */
.spider, .thread { transform: translateY(calc(var(--spider-level, 0) * 170 * 1px)); }
.candle-scene:not([data-reduced-motion]) :is(.spider, .thread) { transition: transform 1s ease; }
```

(The existing reduced-motion override already sets `transition: none !important` globally under the media query, so the `:not([data-reduced-motion])` guard above is redundant insurance, not load-bearing — consistent with how `.door-wood`'s own transform rule has no such guard today, relying solely on the blanket override; this design follows that same convention and drops the redundant selector, using the plain `.spider, .thread { transform: ...; transition: transform 1s ease; }` with the existing blanket `@media (prefers-reduced-motion: reduce) * { transition: none !important; }`-style rule suppressing it.)

**Markup.** In the setting group, after the cobweb:

```html
<g class="web"><path class="web-spoke" d="..."/><path class="web-ring" d="..."/></g>
<g class="spider-rig">
  <path class="thread" d="M600 266 L558 331"/> <!-- recomputed per-frame-free: endpoint is CSS-transformed, not re-pathed -->
  <g class="spider"><ellipse class="spider-body" cx="558" cy="331" rx="7" ry="9"/><path class="spider-legs" d="M551 328 ... "/></g>
</g>
```

Four elements: the web's spoke path, the web's ring path, the thread path, and one spider group containing a body ellipse and one legs path (counted as the group plus its two children plus the thread = 4 new elements beyond the web's own 2, matching R5's "+12" which already included the web; the spider itself is tallied separately in R6: thread (1) + spider group (1) + body (1) + legs (1) = 4).

**Hidden sentence (R6.7).** Placed in `src/ui/dom/build.ts` near the existing live region, as a static (non-live) `sr-only` span, following the pattern of `intent-hint`:

```ts
const spiderNote = make(doc, "span", { id: "spider-note", class: "sr-only" });
```

Updated in `apply.ts` alongside the status line, from the same `ViewModel` (which already computes the status text from `pauseLeftMs`): a new `ViewModel.spider: string` field, filled in `view.ts`:

```ts
// src/ui/view.ts
spider: state.phase === "paused"
  ? fill(STRINGS.spider.lowers, { time: formatTime(pauseLeftMs(state, now)) })
  : STRINGS.spider.waits,
```

```ts
// src/strings.ts, new top-level group
spider: {
  waits: "The spider waits in its web.",
  lowers: "The spider is lowering on its thread. Pause left {time}.",
},
```

This reuses `formatTime` and `pauseLeftMs`, already imported in `view.ts`, so the sentence's `{time}` is always textually identical to the status line's own "Pause left {time}" at the same instant (Property P8).

**Amended by owner decision, 2026-11-27 (task 10).** The spider rig is drawn above the night layer, after the night rect, with a `#000000` body (`--spider-body`, outside the `--set-` tokens, which must stay at or above the room's darkest stop) and a 2-unit rim in `--sky-star`. No rim under the night layer reached 3:1 in real pixels (best 2.62:1 paused at the web; even white gave 3.02:1); above it the browser measures 5.90 to 7.35:1 against the wall. The thread stays in the setting group in its own `thread-rig`. At token level `--spider-body` against the darkest stone (`--set-stone-2`) is 3.04:1. Wherever the text below says `--set-spider` or the setting group for the spider, this paragraph wins.

**Contrast (R6.8, original).** New token `--set-spider: #0c0b10` (superseded by `--spider-body`; close to `--set-dish-in` `#07090e`, kept distinct for intent): measured against each of `--set-stone-0` (`#566683`) through `--set-stone-4` (`#5e5c6e`) at their existing fill-opacity (0.8 / 0.78), the spider's opaque body must read ≥ 3:1 — confirmed by the existing `contrast()` test helper pattern used in `src/ghosts/contrast.test.ts`, extended to `src/scene/setting.test.ts` for this one new pair.

Byte/element estimate: **+2.1 kB, +4** (thread path, spider group, body ellipse, legs path — the web's own 2 elements are already counted under R5).

### D5. Return control

`DOOR_RECT` in `src/graveyard/geometry.ts` becomes `{ x: 20, y: 644, w: 120, h: 240 }`, identical to `src/ui/layout.ts`'s. `shelfFrame`'s `back()` helper is unchanged (it already takes `DOOR_RECT.x` as a default and computes its own `y`); the stand's legs and shadow already keep `BACK_CLEAR = 12` from the return control's right edge (`x + 80`), and the Door's new width does not move the return control, because the return control's rectangle (`{ x: DOOR_RECT.x, y: ..., w: 80, h: 40 }`) depends only on `DOOR_RECT.x`, not on its width or height. The graveyard's `.door` and `button.door`/`.door-shut` CSS rules (`graveyard.css` lines 378–430) are updated from `75`/`150`/`37.5`/`4.5` to `120`/`240`/`60`/`6`, and the handle's `::after` offsets (`right: 9, top: 85`) become `right: 24, top: 145`, mirroring D1 exactly (the graveyard's Door button is a second rendering of the same state, not the same DOM node, so both CSS blocks are edited together, as `night-and-graveyard` already did when the Door last changed size).

Byte/element estimate: **+0.1 kB, 0 elements** (constant and CSS value edits only).

## Ghost placement (R3, amends night-and-graveyard R9.6, R13.5, D7)

A temporary copy of `ghostGuards` and the packing of `planGhosts` from `src/ghosts/place.ts` was written to `src/ghosts/tmp-solve3.test.ts` (2026-11-27 run, after the owner's option A′), run against the real `placeControls` from `src/ui/layout.ts`, and deleted with the delete tool before the run ended. Because the shipped `layout.ts` still has the old window, the copy re-derives the compact intent field for the window at x 228 (`windowPx.x - G - M`; the stacked variant from the window's right edge 373). Step 1 reproduced the shipped minima exactly on the current constants (compact: area gap 4, guard clearance 3, inset 1, swept 6.25, overflow-mark gap 46; landscape: 8, 1, 1, 5.586, 21, triple span 73 and 70), confirming the copy is faithful. The numbers below are measured results of step 2: the design's new guards and anchors, unchanged by the re-solve (they still pack all 12 slots, so no anchor moved).

**New guards.**

| Guard | Rectangle | Notes |
|---|---|---|
| Compact window guard | `{ x: 223, y: 44, w: 155, h: 222 }` | For frame `{228,50,145,210}` (D2, option A′). |
| Landscape window guard | `{ x: -79, y: 38, w: 253, h: 287 }` | For frame `{-75,44,243,275}` (D2). |
| Door guard (both compositions) | `{ x: 10, y: 634, w: 140, h: 260 }` | For `DOOR_RECT {20,644,120,240}`: 10 outside each side, 10 above the top, 10 below the foot (R3.2). |
| Stub shelf guard, compact | `{ x: 7, y: 571, w: 156, h: 60 }` | For `{10,574,150,54}` (D3). |
| Stub shelf guard, landscape | `{ x: 187, y: 57, w: 156, h: 60 }` | For `{190,60,150,54}` (D3). |
| Book shelf guard, compact | `{ x: 101, y: 281, w: 61, h: 70 }` | For `{103,284,57,64}` (D3); narrowed (cup dropped) by owner decision 2026-11-27 so it ends at x 160, outside the candle keep-clear box. Same left edge as before, so the ghost clearances are unchanged. |
| Book shelf guard, landscape | `{ x: 19, y: 525, w: 106, h: 106 }` | For `{24,530,96,96}` (D3). |
| Web guard, compact | `{ x: 530, y: 266, w: 70, h: 74 }` | Hub `(600,266)` (D3). |
| Web guard, landscape | `{ x: 530, y: 0, w: 70, h: 74 }` | Hub `(600,0)` (D3). |
| Spider-strip guard, compact | `{ x: 550, y: 340, w: 48, h: 192 }` | D4. |
| Spider-strip guard, landscape | `{ x: 550, y: 74, w: 48, h: 192 }` | D4. |

The `ghostGuards` function's `equipment`/`controls`/`band` groups and the mark rectangle are unchanged.

**Final anchors.** The tables below pack all 12 slots in design order (nearest the candle first, `maximum` 1.7 landscape and 1 compact) with the guards above, for the window `{228,50,145,210}`. They are the tables to write into `src/ghosts/slots.ts`:

```ts
// src/ghosts/slots.ts
export const PORTRAIT_ANCHORS = [
  [149, 199], [437, 211], [49, 305], [477, 317], [49, 199], [537, 211],
  [49, 411], [477, 423], [49, 517], [477, 529], [477, 635], [477, 741],
] as const;

export const LANDSCAPE_ANCHORS = [
  [518, 542], [92, 428], [512, 362], [686, 536], [-70, 752], [434, 80],
  [728, 806], [848, 632], [-244, 674], [1022, 602], [-412, 698], [1016, 818],
] as const;
```

**Measured at the five reference viewports** (area gap = smallest `separation` between two ghost areas; guard clearance = smallest `separation` between a ghost area and any guard; inset = smallest distance to the visible edge; swept = the largest ghost with the full 8-unit drift against every guard; mark = overflow-mark gap; door = smallest gap from a ghost area to `DOOR_RECT {20,644,120,240}`; spider = smallest gap to the spider strip; span = smallest anchor triple span in x and y; all 12 slots pack at every viewport):

| Viewport | Composition | Area gap (min) | Guard clearance (min) | Inset (min 1) | Swept to guard (> 0) | Overflow mark (min) | Door gap (≥ 13) | Spider strip gap | Triple span x, y (> 64) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| 360 × 640 | compact | 4 (4) | 3 (3) | 1 | 6.971 | 58 (46) | 76 | 33 | not applicable |
| 1470 × 1390 | compact | 4 (4) | 3 (3) | 148 | 6.971 | 58 (46) | 76 | 33 | not applicable |
| 1280 × 800 | landscape | 12 (8) | 1 (1) | 1 | 7.491 | 93 (21) | 15 | 18 | 84, 66 |
| 1920 × 1080 | landscape | 12 (8) | 1 (1) | 1 | 7.491 | 93 (21) | 15 | 18 | 84, 66 |
| 3840 × 2160 | landscape | 12 (8) | 1 (1) | 1 | 7.491 | 93 (21) | 15 | 18 | 84, 66 |

Guard to nearest ghost area, in room units (stub shelf, book shelf, web, spider-strip guard): 360 × 640 and 1470 × 1390: 3, 4, 4, 25; the three landscape viewports: 16, 18, 21, 17. The drawn shapes lie inside their guards, so their own clearances are larger. The compact stub shelf guard's clearance (3) equals the guard clearance minimum.

Every figure meets or beats the minima: compact area gap 4, guard clearance 3, inset 1; landscape area gap 12 (floor 8), guard clearance 1, inset 1; swept ghost to guard above 0; overflow-mark gap 58 and 93 (floors 46 and 21); landscape anchor triple span 84 and 66 (floor above 64, because `place.test.ts`'s drift-shrink check needs `span - 4 > 60`); every ghost area at least 13 units from `DOOR_RECT` (76 compact, 15 landscape). **Verdict: every minimum holds at every reference viewport. No R3.6 stop condition is hit.**

**Door guard clearance above the top (R3.2).** `DOOR_GUARD.y = 634` and `DOOR_RECT.y = 644`: the guard starts 10 units above the Door's top, more than the required 8. The nearest ghost area to the Door is 76 units away on the phone and 15 in landscape, so the 2-unit apex overlap that night-and-graveyard R9.6, R13.5 and D7 recorded is gone.

**Owner decision, 2026-11-27 (resolves the risk below; amends R3.8).** The book shelf gives way first. On compact viewports where 12 ghosts do not fit with the book shelf's guard, the book shelf and its guard are omitted: `bookShelfShown(layout)` in `src/ghosts/place.ts` is true in landscape and wherever `planGhosts` places 12 with the guard, so it depends on the viewport only. `main.ts` passes it to `Scene.apply` as `bookShelf`, `render.ts` writes `data-bookshelf="on" | "off"` on the scene root and `scene.css` hides `.bookshelf` when it is "off"; the stub shelf, the cobweb and the spider strip never give way. Where 12 still do not fit, `planGhosts` keeps the best pack over its existing candidate orders and maxima (most anchors, then the larger maximum, then the earlier order), each area with every minimum; the ghost layer draws only ghosts whose slot has an anchor and the overflow mark counts the rest (the scene's accessible count is unchanged). It never falls back to zero while one fits. The five reference viewports keep the book shelf and all 12 ghosts. Measured with a step-20 sweep of 360-3840 × 540-2160 (14 350 viewports): 14 319 show 12 ghosts with the book shelf; 12 show 12 with the book shelf omitted (460 × 780, 480 × 800, 500 × 800 to 840, 520 × 820 to 860, 540 × 840 to 880, 560 × 880); 19 show fewer than 12 with it omitted (10 at 360 × 560 to 620, 380 × 600 to 640, 400 × 640 and 660, 420 × 660 to 680; 11 at 420 × 700 and 720, 440 × 700 and 740, 460 × 760, 480 × 760 and 780, 500 × 780). The lowest count shown anywhere is 10, at 360 × 560. The band is 31 viewports (the earlier count of 36 came from the first run, before the book shelf gave way).

**Risk, outside the reference viewports (found by the solve; superseded by the owner decision above).** `place.prop.test.ts` P2 samples any viewport from 360 × 540 to 3840 × 2160 and requires 12 anchors. With the new guards and the unchanged `planGhosts` fallback search, a sweep of 1652 viewports (step 60) found 5 where no 12-slot plan exists: 360 × 600, 420 × 660, 420 × 720, 480 × 780 and 540 × 840. All are in the compact left-region variant (window top under 50 CSS px, so the chooser takes the left column). The shipped constants fail none of the 1652. A finer raster search packs 9 to 10 areas at the first four (15 at 540 × 840, where the coarse greedy fails). R3.8 keeps `planGhosts` unchanged, so P2 can fail at those viewports (the presentation then keeps the textual count, as it does today when no plan exists). The ghost task checks this with the real P2 and, if P2 fails, stops and reports before anything else changes (see tasks.md).

### Owner correction, 2026-11-28: landscape furniture, spine tokens and the landscape re-solve (R3.9, R4.9, R5.10, R5.11, R5.12; tasks 13.2 to 13.4)

This amends D3, D4 and the landscape rows of "Ghost placement" above. No compact rectangle, guard or anchor moves; `PORTRAIT_ANCHORS`, `STUB_SHELF_COMPACT_GUARD`, `BOOK_SHELF_COMPACT_GUARD`, `COBWEB_COMPACT_GUARD` and `SPIDER_STRIP_COMPACT_GUARD` are unchanged.

**Spine tokens (R5.11, both compositions).** `--set-spine-red` #a03a40, `--set-spine-green` #2f6b47, `--set-spine-blue` #3a58a8, `--set-spine-ochre` #7a5f1e, in `scene.css` and in `SETTING_TOKENS` (48 tokens; 44 + 4), listed in `SPINES` in `constants.ts`. All four sit inside the P8 range `L(#05070d)` to `L(#566683)` before and after lighting (P8 passes with them). Each has a top channel at most 0.7 of the flame's outer amber (#ff9b2f), luminance under 0.35 of `--flame-amber-mid`, a channel spread at most 0.6 of the amber's, and an RGB distance over 100 from every flame, wax and halo colour (`scene.css.test.ts`). Compact books: red, green, blue, ochre bands. Landscape books, left to right: red, green, blue, ochre, blue, red (leaning). The frozen Prototype's token test excludes the four (it predates them).

**Landscape book shelf (R5.10).** Its own drawing, the group `bookshelf-wide` (12 elements: group, board top, front edge, one bracket path, six books, the light band path, the dark band path on the ochre book), shown only in landscape; `.bookshelf` is hidden there. `BOOK_SHELF_WIDE` rectangle `{ x: -146, y: 414, w: 162, h: 168 }` (old landscape drawing about 82.9 × 93.1, so 1.95 × 1.80). Board top at y 556 (4 high), front edge 560 to 570, two brackets 22 wide from x -130 and -26, ending at y 582: 62 units above the Door's arch (y 644). Books 17 to 23 wide and 100 to 140 high; the sixth leans 12° to the left on its bottom-left corner (pivot x -15). Ghost guard `BOOK_SHELF_LANDSCAPE_GUARD { x: -151, y: 409, w: 172, h: 178 }` (5-unit margin).

**Landscape stub shelf (R4.9).** Moved by (190, -514) instead of (180, -514): `SHELF.landscape { x: 200, y: 60, w: 150, h: 63 }`; the board starts at x 204, 36 units right of the window frame (x 168). CSS scales the front edge to 12 high about its top (y 616 before the move) and the brackets and shadow 1.5 times about their top, moved down 6, so the shelf ends at y 123; the landscape brackets are filled with `--set-plank-a` so they show against the wall at 1×. Four 24-unit stubs on the 34 pitch stay inside the 142-wide board. Guard `STUB_SHELF_LANDSCAPE_GUARD { x: 197, y: 57, w: 156, h: 69 }`.

**Landscape cobweb and spider (R5.12).** The web is scaled 1.5 about its hub, the hub at (620, 16): `translate(620px, 16px) scale(1.5) translate(-600px, -266px)`, radius 105, every point in x 515 to 620 and y 16 to 127 (inside the viewport at the three landscape references; y 0 is the top). `COBWEB_LANDSCAPE_GUARD { x: 510, y: 0, w: 114, h: 128 }`. The spider rig and the thread rig move by (20, -250) with the hub; travel 170, level, quantisation and the hidden sentence are unchanged. `SPIDER.landscapeStrip { x: 578, y: 81, w: 32, h: 200 }`, `SPIDER_STRIP_LANDSCAPE_GUARD { x: 570, y: 90, w: 48, h: 192 }` (overlapping the web guard from y 90 to 128). P3 passes: the strip touches no other guard, ghost area or control.

**Landscape anchors (R3.9).** `LANDSCAPE_ANCHORS` re-solved: `[506, 364], [502, 678], [-84, 726], [668, 534], [844, 562], [740, 802], [-250, 658], [98, 426], [1006, 610], [430, 80], [-414, 752], [1002, 818]`. Slot 9 sits between the stub shelf and the web, slot 7 under the window beside the book shelf. Measured on the real `planGhosts` at 1280 × 800, 1920 × 1080 and 3840 × 2160 (identical at all three): 12 placed, area gap 12, guard clearance 1, inset 1, swept ghost to guard 7.530, overflow-mark clearance 93, gap to `DOOR_RECT` 29, anchor triple span 76 in x and 66 in y. A step-20 sweep of 360 to 3840 × 540 to 2160 (14 350 viewports) is unchanged from task 8.2: 14 319 show 12 with the book shelf, 31 omit it (12 of those show 12), lowest count 10, and every landscape viewport shows 12.

**Budget.** Scene 270 elements (+12, the wide book shelf), maximum-content total 514; built JS and CSS 168 662 bytes (stop-and-report lines 550 and 180 000).

### Owner correction, 2026-11-28: dim spider rim, window frame check, Door handle and line, drips (R1.11, R1.12, R2.8, R6.11, night-and-graveyard R7.11; tasks 13.5 to 13.8)

This amends D1, D4, D5 and `night-and-graveyard` design 5.5 (drips). No element is added; no rectangle, guard or anchor moves.

**Dim rim (R6.11, amends D4).** While `data-phase` is `idle`, `burned-out` or `snuffed`, `.spider-body` keeps its `--sky-star` stroke at `stroke-opacity: 0.55`; `lit` and `paused` keep the full rim. No new colour, no position, size, glow or element change. 0.55 is the lowest step of 0.05 that keeps the burned-out reading at the phone above 3.5:1 (it measured 3.59), so the darkest case keeps a margin over 3:1. Measured from browser pixels (rim against the wall 14 and 16 units beside the body, worst side): idle and burned-out 3.59 phone, 4.39 desktop, 4.65 wide; snuffed 4.64, 5.07, 5.21. Before the change those phases read 10.66 to 15.90. Paused stays 6.12 to 8.02.

**Window frame at 3840 × 2160 (R2.8).** No cause was found in the current build. The frame's right edge and the sill's underside give the same profile at 1920 × 1080 and 3840 × 2160 once positions are scaled. A 3840 × 2160 pixel column just right of the frame is lighter than the frame by 4 to 5 luminance steps at both sizes: it is the stone face beside the frame. The dark patches under the sill sit 33 to 38 and 275 to 281 units from the sill's left end at both sizes: they are the wall's own mortar joints meeting the sill. `e2e/furniture-door-window.spec.ts` now compares the two sizes (see task 13.6).

**Handle and plate (R1.11, amends D1 and D5).** The handle's place is defined by its centre, (105, 800) in room units, so it does not depend on the button's border width: `right: calc(26u - line)`, `top: calc(147u - line)`, 18 units across. Before the change the handle sat at right 24 and top 145 inside a 2-unit border, which put its centre at the same (105, 800); the new offsets keep it there now that the line is at least 3 px. The latch plate in `DOOR_WOOD.latch` moves from `{ 102.4, 775.2 }` to `{ 90.6, 786.4 }` (28.8 × 27.2, rx 3.2, unchanged) so that its centre is the handle's centre; its four rivets move with it. Before, the plate's centre was (116.8, 788.8), 11.8 units right of and 11.2 units above the handle's centre: 16.3 units, 9.8 CSS px at 360 × 640 and 35.2 px at 3840 × 2160. After: 0.01 to 0.02 CSS px at four references and 0.45 px at 3840 × 2160, where the plate is snapped to the device pixel.

**Door line (R1.12, amends D1 and D5).** The usable Door's focus and hover line is its own border, not an outline: `--door-line: max(3px, var(--g-line))` (3 CSS px, 4 at 3840 × 2160), transparent at rest, `--g-focus` ivory on `:focus-visible` (with `outline: none` in that one rule) and `--g-amber` on hover. `border-bottom-width: 0` and square bottom corners, so the line runs up the jambs and round the 60-unit arch and stops at the foot. In the landscape composition the deeper table top (y 868 to 878) is drawn over the Door's last 16 units, so `#scene[data-landscape] ~ #ui .graveyard button.door` clips the button's last 16 units (`clip-path: inset(0 0 16u 0)`) and the line ends at the visible floor line, y 868. The `::before` hit area is unchanged in size (44 px at least), transparent, and now reaches the Door's foot rather than past it. Forced colours keep the full CanvasText border, the foot included, with no clip, and turn it Highlight on focus. Measured: 12.32:1 for the focus line and 9.02:1 for the hover line against the wall, at all five references.

**Drips (night-and-graveyard R7.11, amends design 5.5).** `DRIP_INSET = 9.6` (15% of the 64-unit body). `DRIPS` x moves from 276, 324 and 298 to 301.5, 314.2 and 285. Lengths 62, 82 and 50, widths 16, 16 and 14, their order and `DRIP_MARKS` do not change. Beads: 293.5 to 309.5, 306.2 to 322.2 and 278 to 292, all inside 277.6 to 322.4. `dripPath` clamps the centre and the bead radius into the inset range, starts the outline on the near half of the rim (`rimNearAt`, y = 480 + 6·√(1 − k²)) and returns along it with `A32 6 0 0 1`. `DRIP_LIMITS` now measure each drip's length from its own top (`dripTop`) rather than from the rim's back edge (y 474), so the full-length clearance of R7.3 stays exact.

**Budget.** Elements unchanged (514 maximum-content). Built JS and CSS 169 369 bytes (+707, the Door line and handle rules and the dim rim rule).

### Owner correction, 2026-11-28: stone seating, grass, arrival flash and dawn ghosts (night-and-graveyard R2.19, R6.7, R4.14, R11A.8, R11A.5; tasks 13.9 to 13.12)

This amends D8 (graveyard Place). No placement minimum, guard or anchor moves.

- **R2.19 stone seating (13.9).** The stone's face (`.stone::after`) is one flat `--stone-mineral` layer under its texture, and its buried padding has the same colour, so nothing darkens toward the foot. The light rim (`::before`) is still as tall as the face plus the buried body, so it runs down under the mound's front cap (`svg.p-front`). The contact line across the face (`.p-contact`, `moundContact`) is removed, which is one element fewer in the front layer (4 to 3). The contact shadow is the one `.p-shadow` path in the Place, now two sub-paths: the round 6 patch right of the stone and a new strip, `stoneShadowBehind`, from 4k left of the face to its right edge, every point 1k or more below the mound's top edge. The face is drawn over it, so it shows only beside the stone (the e2e "mound in front matches the mound beside" check limits the left reach to 4k).
- **R6.7 grass (13.10).** The seven-blade clump at x 566 becomes two: x 558 (four blades, 11 units wide, `sway` 9 degrees, `lag` +0.12 s) and x 576 (three blades, 9 units, `sway` 11 degrees, `lag` -0.1 s). Each is its own path with `transform-box: fill-box; transform-origin: 50% 100%`, so it sways from its own base. `view-dom.ts` adds `lag` to `data-delay` and sets `--a` from `data-sway`; `grass-stir` rotates by `var(--a, 10deg)`. The other clumps and the reduced-motion and dark-lamp rules are unchanged. Clumps: 5 (+1 element in the Place, 155 to 156).
- **R4.14 arrival flash (13.11).** Only while the falling star plays (`sky.fall === "streak"`), the newest state star gets the extra class `p-arrive` (no element added). `.p-state-star.p-arrive` runs `star-arrive` once over 1.9 s: opacity 0.15 until 1.5 s (the streak's arrival), then 1.6 times larger and white at 1.6 s, then back to opacity 1, scale 1 and the `--sky-star` fill by 1.9 s, which is the resting look. `.p-arrive` joins the reduced-motion `animation: none` rule, and under reduced motion no streak is built (the still halo of R4.8 is unchanged). `falling-star.ts` is not changed.
- **R11A.8 dawn ghosts (13.12).** `ghosts.css`: at dawn (`data-dawn="true"`) the drift's animation name becomes `ghost-drift-dawn`, whose translations are the lit ones divided by three (largest 2.667 units against 8); each slot keeps its own duration and delay, so the period is the same and the speed is a third. Under `data-reduced="true"` the dawn drift is `none`. The paler fill and stroke opacities are unchanged (3:1 holds, R11A.5). The dawn drift lies inside the swept extent `DRIFT_UNITS = 8` that `placeGhost`'s checks use, so no minimum changes.

**Budget.** Elements unchanged (514 maximum-content: place +1, front -1). Built JS and CSS 169 922 bytes (+553).

## Error Handling

- `spiderLevel`'s computation is total: `pauseLeftMs` already clamps to `[0, PAUSE_LIMIT_MS]` for any `state` and any finite or non-finite `now` (returning 0 outside `paused`), so `1 - pauseLeftMs/PAUSE_LIMIT_MS` is always in `[0, 1]` before quantisation; no additional clamp is needed beyond the `Math.min(Math.max(...))` already written for defensive symmetry with the rest of `model.ts`.
- The stub shelf's clip formula (D3) is defined for any `--shelf-count` value CSS receives, because `render.ts` already clamps `todaysStubCount` to a non-negative integer (`Math.max(0, Math.floor(...))`) before writing it; `min(var(--shelf-count),4)` in CSS then bounds it to `[0,4]` regardless.
- No new code path reads `localStorage`, `Date` or `window` outside the existing boundaries; `pauseLeftMs` and `PAUSE_LIMIT_MS` are read-only imports from `src/engine/index.ts`, already permitted by `src/scene/`'s import rule (it already imports `timeLeftMs` and `waxFraction` from the same module).

## Testing Strategy

- **Unit tests**: Door, window, shelf, web and spider-rig constants against the table values above; the graveyard's `DOOR_RECT` equality test; the stub-clip formula against counts 0–6; `spiderLevel` against hand-picked phases and `pauseLeftMs` values (0, half, full allowance, non-`paused` phases).
- **Property tests**: the nine properties below, tagged `Feature: room-furniture, Property N: <title>`, at the existing `PROP_PARAMS` iteration count (minimum 100).
- **Browser/e2e checks**: R8.6's geometry, size and overlap assertions, and R8.7's screenshot retakes and new captures, belong to the task plan's e2e tasks, out of this design's pure-function scope.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do.*

### Property 1: The spider's level is a pure function of the pause allowance

For any engine state and any `now`, `spiderLevel(state, now, options)` is 0 whenever `state.phase` is not `"paused"`; while `"paused"` it equals the quantised value of `1 - pauseLeftMs(state, now) / PAUSE_LIMIT_MS`, always in `[0, 1]`; for a fixed paused state, it is non-decreasing as `now` increases; and under `reducedMotion`, it is always a multiple of `1/8`.

**Validates: Requirements 6.2, 6.3, 6.5**

### Property 2: The spider's level depends on nothing else

For any two engine states in the same phase with the same `pauseLeftMs(state, now)` value, `spiderLevel` is equal for both, regardless of intent, length, distraction count, history or flame mode.

**Validates: Requirements 6.1, 6.4**

### Property 3: The spider strip never overlaps a guard, a ghost area or a control

For any level in `[0, 1]` and each reference viewport, the spider strip at that level is disjoint from the candle column guard, every zone control rectangle, and every ghost area produced by `planGhosts` for that viewport.

Control rectangles are the controls' own rectangles, without the 6 px ghost padding that `ghostGuards` adds, as R6.9 states (room-furniture task 16, 2026-11-29).

**Validates: Requirements 6.9**

### Property 4: Ghost placement keeps every recorded minimum with the new furniture

(Visual-polish P2 is amended by the owner decision of 2026-11-27, R3.8: at the five reference viewports all 12 are placed with the book shelf; at any other viewport at least one is placed, the book shelf is omitted only on a compact viewport where 12 do not fit with its guard, every placed area keeps every minimum, and the overflow mark counts the rest.) For any generated distraction history and each reference viewport, `planGhosts` over the edited `src/ui/layout.ts` and `src/ghosts/slots.ts` produces 12 disjoint resting extents and swept drift extents that stay clear of the window, the Door (with at least 8 room units above its top), the stub shelf, the book shelf, the web, the spider strip, the controls, the candle column and the viewport edge, with the recorded minima of the table above; and appending a distraction preserves each retained ghost's placement, variant, tilt and size before and after crossing the cap. This is `visual-polish` P1 and P2, re-run with the new guards.

**Validates: Requirements 3.2, 3.3, 3.5, 3.7**

### Property 5: The stub shelf shows exactly `min(count, 4)` stubs

For any non-negative integer count of today's stubs, stub `i` (0 to 3) is inside the shelf's clip region exactly when `i < min(count, 4)`, and every drawn stub's height in CSS pixels at 360 × 640 is at least 16.

**Validates: Requirements 4.1, 4.3, 4.8**

### Property 6: The book shelf and the web are unchanging still setting

For any sequence of engine events (light, pause, resume, snuff, tick, hide, show, reload), the book shelf's, the jar's, the cup's and the web's markup and custom properties are byte-identical before and after, in every phase and under both `reducedMotion` settings.

**Validates: Requirements 5.1, 5.7**

### Property 7: The Door keeps its clearance to every zone control

For any viewport from 360 × 540 to 1500 × 1500 CSS px in the compact composition, the Door's rectangle keeps at least 8 CSS px from every visible zone control rectangle, or `doorLift` (applied to both) restores that clearance; the lift is 0 at each of the five reference viewports.

**Validates: Requirements 1.6**

### Property 8: The hidden sentence matches the status line's own text

For any paused engine state and any `now`, the spider's hidden sentence equals `STRINGS.spider.lowers` filled with `formatTime(pauseLeftMs(state, now))`, the same value the status line's `STRINGS.status.pauseLeft` is filled with at that instant; for any state whose phase is not `"paused"`, the hidden sentence equals `STRINGS.spider.waits`.

**Validates: Requirements 6.7**

### Property 9: The new art leaves stored data unchanged

For any sequence of engine events and UI-only inputs (including the spider's and the shelves' reads), the stored history and the stored settings are byte-identical before and after, extending `src/graveyard/ui-only.prop.test.ts` and `art-only.prop.test.ts`.

**Validates: Requirements 8.11**

## Decisions to Record (summary)

- **D1. Door.** `DOOR_RECT {20,644,120,240}`, arch radius 60, planks/hinges/latch/bar/brackets at 1.6× with the bar narrowed to keep the 18% coverage cap (16.1% measured), threshold `{16,878,128,6}`, handle `right:24,top:145,⌀18`, 0 CSS px lift at every reference viewport and every sampled compact size.
- **D2. Window.** Landscape frame `{-75,44,243,275}` at 1.6×; compact frame `{228,50,145,210}`, guard `{223,44,155,222}`, the owner's option A′ (2026-11-27, Q1 resolved): 1.6× does not fit beside the Light button and the 120 px intent minimum, and A (152 wide) broke that minimum in the stacked variant.
- **D3. Shelves.** Stub shelf `{10,574,150,54}` compact / `{190,60,150,54}` landscape, stubs `24×[29–34]` on a 34 pitch; book shelf `{103,284,57,64}` compact (narrowed by owner decision 2026-11-27 so it ends at x 160, outside the candle keep-clear box) / `{24,530,96,96}` landscape with 3 books, a jar and a cup; cobweb hub `(600,266)` compact / `(600,0)` landscape, radius 70.
- **D4. Spider.** Rest point `(558,331)` compact / `(558,65)` landscape, travel 170 units straight down, `spiderLevel` field, `--spider-level` property, 8-step reduced-motion quantisation, hidden sentence reusing `pauseLeftMs`/`formatTime`.
- **D5. Return control.** `DOOR_RECT` shared verbatim between `src/ui/layout.ts` and `src/graveyard/geometry.ts`; `shelfFrame` and the return control's own rectangle unaffected.
- **D6 (Ghost placement, above).** New guards and anchor tables; every recorded minimum holds at all five reference viewports; no stop condition hit.
- **D7. Budgets.** Estimate 167 429 bytes / 489 elements (see `requirements.md`'s Expected Cost table), against ceilings 185 000 / 560 and report lines 180 000 / 550; margin 17.6 kB / 71 elements at the estimate.

## Open Questions

Carried from `requirements.md`: Q1 (compact window: resolved, option A′, D2), Q2 (the web's corner reading, for `costume-reviewer`), Q3 (a second pause starts the spider already lowered — accepted), Q4 (spider body colour: resolved by owner decision 2026-11-27 as `--spider-body` #000000 with a `--sky-star` rim, above the night layer).

## Non-Goals

As `requirements.md`'s Non-Goals: no new engine state, no change to the pause allowance or the Pause button, no spider sound or other spider behaviour, no change to ghost look/size/drift/`planGhosts`, no graveyard change beyond the Door and the return control's shared constants, no theme change and no stock ornament.

## Owner corrections of 2026-11-28, second batch (task 14; amends D3, D4, D6, D8)

**D4 / D8, spider edge (14.1, R6.12; built).** The `--sky-star` circle round the body is gone. The silhouette is now black with a pale edge about 1 unit wide that follows it. The spider group holds, in this order: `path.spider-edge` (the legs' path, the same `d` as the black legs, stroke 3 in `--sky-star`, round caps and joins), `ellipse.spider-body` (fill `--spider-body`, stroke 2 in `--sky-star` with `paint-order: stroke`, so the fill covers the inner unit and about 1 unit shows) and `path.spider-legs` (black, 1 wide). One element is added (scene 270 to 271). The token is `--sky-star` at `stroke-opacity: 0.8` in `lit` and `paused`, and 0.45 in `idle`, `burned-out` and `snuffed` (one rule on `:is(.spider-body, .spider-edge)`; this replaces the 0.55 of 13.5). A sweep of 1, 0.8, 0.65, 0.55, 0.45 and 0.35 from browser pixels chose them: 0.65 gives 2.90:1 lit at 360 × 640, 0.8 gives 3.37:1; in the dark rooms 0.45 gives 3.58:1 at 360 × 640 and 0.35 gives 2.74:1. Measured (worst side, wall 18 and 20 units beside the body, brightest pixel over the silhouette): 360 × 640 lit 3.37 (web) and 3.46 (lowered), paused 3.48 and 3.55, idle and burned-out 3.58, snuffed 4.33; 1280 × 800 lit 4.76 and 4.70, paused 5.38 and 4.86, idle and burned-out 4.27, snuffed 4.93; wide (1920 × 1080) lit 5.47 and 5.72, paused 6.38 and 5.94, idle and burned-out 5.72, snuffed 7.07. The code comments that dated the spider-layer decision 2026-11-28 now say 2026-11-27 (`budget.test.ts`, `costume.test.ts`, `room.ts`, `scene.css`, `spider.test.ts`).

**D8, paused halo (14.2, R9.8; built).** The halo is `.halo`, drawn at opacity `flameGlow + flickerGlow` and scaled by `0.5 + 0.5 * glow` from a circle of radius 120. Paused `flameGlow` goes from 0.35 to 0.75: opacity 0.35 to 0.75 (2.1 times), drawn radius 81 to 105 (1.30 times). Lit stays at glow 1 (opacity 1, radius 120), so the paused halo is still smaller and fainter, and still blue (`flameBlue` 1). `flameHeight`, `flameBlue` and the flame shapes do not change. Measured from browser pixels at half the halo's radius left of the flame, halo on against the same place with the halo off (the wall beside it): 360 × 640 1.081 before, 1.189 after; 1280 × 800 1.070 before, 1.164 after. A halo is a soft glow and is not a graphic that needs 3:1.

**D3 / D8, books (14.3, R5.13; to build).** Tallest book at most 60 units in both compositions (a quarter of the Door's 240); the board, brackets and rectangles scale with it; four or five upright books of different heights and widths plus one lying flat; the spine tokens are re-valued to oxblood, bottle green, dull navy, ochre and worn brown, all inside the P8 range and below the flame in brightness and colourfulness; the element count change is reported in the task.

**D3 / D6, balance (14.4, R5.14, R3.9; to build, with a fallback).** The smaller book shelf is tried to the right of the candle at about its present height, with the landscape anchors re-solved at 1280 × 800, 1920 × 1080 and 3840 × 2160. If 12 ghosts no longer fit or the pre-session controls cover it at 1280 × 800, the shelf stays on the left and the task says so. The compact composition does not change.

**D7, preview image (14.5, R9.9; to build last).** `public/og-image.png` is remade from the retaken `candle-lit-half-desktop.png` at 1200 × 630, full width, with the height cropped so the flame, the candle and the time text stay in frame.
