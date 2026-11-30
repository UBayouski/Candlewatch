# Design Document: night-and-graveyard

## Overview

This design covers the room and graveyard richness pass described in `requirements.md`: the candle's drip and dish seating faults (R7), graveyard sizing and stone text (R1, R2), the lighthouse lamp and beam, moon, stars and a falling star, daylight and grass (R3 to R6), and the room's window moon, Door, room shelf and wall-stripe fix (R8 to R11). It records concrete geometry, pure-function signatures and the cost ledger for the three build batches, and resolves owner decisions Q2, Q5 and Q6 and records `costume-reviewer`'s conditional acceptance of Q3 and Q4 (paper review, 2026-11-25) with fallbacks so either final verdict can be built without a further design pass.

## 0. Status

Requirements approved. This design records concrete geometry, pure-function signatures and the cost ledger for the three batches. Numbers are grounded in the current source (`src/graveyard/geometry.ts`, `place.ts`, `plan.ts`, `view-dom.ts`, `graveyard.css`, `src/scene/constants.ts`, `setting.ts`, `room.ts`, `light.ts`, `src/ui/layout.ts`, `src/ghosts/slots.ts`, `place.ts`). Owner decisions Q2, Q5 and Q6 are resolved below. Q3 and Q4 were accepted with conditions in a `costume-reviewer` paper review on 2026-11-25, to be confirmed at the Batch 2 and Batch 3 checkpoints; the fallbacks stay recorded so either outcome can be built without a second design pass. "Focus session" is used throughout; the trademarked timer word is never written.

**Resolved and carried owner questions.**

- **Q2 (Played key):** resolved. `playedKey` lives in `main.ts` beside `view`; `initialPlayedKey(state: State)` seeds it from the restored state (D4, Section 1.1).
- **Q3 (moon states):** accepted with conditions by `costume-reviewer` on 2026-11-25 (paper review of rows 1 and 2 of "Costume review of the proposals"; nothing was built and no screenshot was opened). The conditions are folded into D3 and D6. The fallbacks stay recorded in D3 and D6 in case the Batch 2 or Batch 3 screenshots overturn a verdict.
- **Q4 (star cap):** accepted with conditions by `costume-reviewer` on 2026-11-25 (row 3, paper review). The conditions are folded into D3 (star radii, opacity and justification).
- **Q5 (BRIEF section 4):** resolved by the default: `docs/BRIEF.md` is not edited and the state table is updated in `product.md` only.
- **Q6 (visible return label):** resolved with no new string key. `STRINGS.graveyard.back` already reads "Back to the room" (`src/strings.ts` line 106) and serves as both the visible label and the accessible name (D1).

**Owner's answers to the four former open points (all resolved; requirements amended to match).**

1. **Moon text equivalent: approved.** R12.6 now allows exactly one added visually hidden sentence on the graveyard group (the completed days of the last 7), with its text under `STRINGS.graveyard`. R1.8 (item names and descriptions) and R2.10 (headings and group names) do not contradict it and were not changed. See D3, C2.
2. **Background stars: sky surface.** R4.1 now says "sky surface, carrying no light and no state"; R12.2 no longer lists the stars among the lit settings and records the exception. See D3.
3. **Background-star contrast: not relaxed.** The band stays 1.3:1 to below 2:1. The Batch 2 checkpoint shows the owner the empty graveyard at 1× on the phone (360 × 640) and the owner decides then (D3, D9).
4. **Moon phases:** ordered fallback, recorded as the rule in D3 and in R4.10.

**Owner's correction to D1.** D1 had no layout rule for 2 to 4 stones, and its compact row could not hold four stones at k = 1.7. D1 now gives a compact rule and a landscape rule for n = 2, 3 and 4, with numbers. R2.4 was amended (its first sentence spread the stones for every n; only the 60% span was limited to n of at least 5), and R2.15 was added for the compact rule. Property 4 and the section 1.4 table cover the new cases. A second correction followed: the n = 1 row formula put the stone at y 233, inside the Graveyard label line, and the n ≥ 5 rows and neighbours overlapped at k = 1.35. D1 now gives n = 1 an explicit rule (top y 251, centred) and replaces the n ≥ 5 row rule with one that is disjoint by construction (20-unit row gap, pitch `w + g` with g of at least 4, offsets clamped); the "110-unit pitch is kept" claim is withdrawn except at k = 1.

**Build order:** Batch 1 (R7, R1, R2), Batch 2 (R3 to R6), Batch 3 (R8 to R11), each a checkpoint with its own costume review, screenshot retake and `npm run verify`. The work runs no Git command; the owner handles version control.

## Architecture

No new runtime module boundary is introduced. The work stays inside the existing folders and their documented import rules (`structure.md`):

- `src/scene/` gains geometry constants (drip outline, dish seating, landscape window, Door shape, room shelf) in `constants.ts` and `setting.ts`, new static markup in `room.ts`, derived colours in `light.ts`, and CSS in `scene.css`. It keeps reading no history and no `Date`.
- `src/graveyard/` gains the lamp, state-star, moon-phase and falling-star pure functions (new files `lamp.ts`, `sky.ts`, `falling-star.ts`, or added to existing `place.ts`/`view.ts` where the boundary already fits — see Batch 2 architecture below), plus `plan.ts`, `place.ts`, `view-dom.ts` and `graveyard.css` changes for the new sky, grass and stand. It keeps reading the engine's `index.ts`, `src/strings.ts`, `src/ui/format.ts` and `src/ui/layout.ts` only.
- `src/ghosts/slots.ts` and `src/ghosts/place.ts` are updated for the new window, Door and shelf guards (Batch 3).
- `main.ts` gains the Played key as one more piece of UI state beside `view`, and passes Today's stub count into `Scene.apply`'s options the same way `labelSuffix` is passed today.

No stored field, no settings key, no engine event and no new top-level folder.

### 1.1 Data flow for `now`, `dayKeyOf` and the Played key

`main.ts`'s `frame()` already calls `Date.now()` once per frame and already owns `localDayKey` (imported from `src/graveyard/day-key.ts`) for `drawGraveyard()`. This spec adds nothing to that boundary; it reuses the same two values:

```ts
// main.ts, inside frame(): now and localDayKey already in scope.
// Owner correction after deployment, 2026-11-27: one function for the room shelf and the state stars, `stubsOnStarDay` in
// src/graveyard/sky.ts (it replaces countTodaysStubs); while the phase is burned-out it counts the day the session ended.
const todaysStubs = stubsOnStarDay(state.history, now, localDayKey, state.phase === "burned-out" ? state.endedAt : null);
scene.apply(
  sceneModel(state, now, { reducedMotion: reduced.matches }),
  { labelSuffix: countWords(distractionCount(state)), todaysStubCount: todaysStubs.length },
);
```

`Scene.apply`'s `SceneExtra` gains one optional field, `todaysStubCount: number`, read by `render.ts` exactly as `labelSuffix` is: written to a CSS custom property (`--shelf-count`) only when it changes. The scene model itself (`sceneModel`) stays free of `Date` and storage, as R10.4 requires: the count is computed by `main.ts` from `state.history` and passed in as a plain number, mirroring how `labelSuffix` is computed outside `sceneModel` and passed into `apply`.

The Played key lives beside `view` in `main.ts`:

```ts
// main.ts module scope, beside `let view: View = "room";`
let playedKey: SessionKey | null = initialPlayedKey(state); // src/graveyard/falling-star.ts — Q2/R4.7
```

`initialPlayedKey(state: State)` is called once at startup against the restored state (before the first frame), implementing R4.7: unset when the restored phase is `burned-out`, otherwise the last entry's Session key. It is updated inside `changeView` when the view opens (R4.6), never inside `sceneModel`, `visibleHistory` or any pure graveyard module — those stay free of mutable state. No new storage key is read or written (R12.7, R13.2's byte ceiling is unaffected because the key lives only in a `main.ts` closure variable).

### 1.2 CSS custom properties

Every new moving or changing value is written with `style.setProperty` only (CSP: no inline `style` attribute, no inline script, per `tech.md`). New properties, all written by the existing `write()`/`writeVar()` guarded-copy helpers already present in `render.ts` and `view-dom.ts`:

| Property | Owner | Meaning |
|---|---|---|
| `--shelf-count` | `scene/render.ts` | Today's stub count (0 to 4+overflow), room shelf (R10). |
| `--lamp-lit` | `graveyard/view-dom.ts` | "1"/"0", lamp state (R3.2–3.3). |
| `--beam-angle` | `graveyard/view-dom.ts` | Still-beam angle under reduced motion (R3.8); absent (CSS animates) otherwise. |
| `--state-stars` | `graveyard/view-dom.ts` | Integer count 0–12 (R4.2); drives a `nth-child`-free attribute selector `[data-star-i]` show/hide via a data attribute, not a property, see 3.3. |
| `--moon-phase` | `graveyard/view-dom.ts` | 0–7 integer, graveyard moon (R4.10), accepted with conditions (row 1). |
| `--moon-x`, `--moon-y` | `scene/render.ts` | Window moon position in room units (R8.4, R8.7), quantised to 0.5 room unit and written only on change (row 2, condition B). |
| `--dawn` | existing | Reused unchanged (R5.1, R5.6). |

### 1.3 Reduced motion

Every new animated rule follows the existing blanket override already in `scene.css` and is extended into `graveyard.css`'s own `@media (prefers-reduced-motion: reduce)` block (today `graveyard.css` has none, because nothing in it animates — R12.5 adds the first one): `animation: none !important; transition: none !important;` on `.beam`, `.grass-clump`, `.falling-star`, plus the explicit still states named in R3.8, R4.8, R6.4 and R8.8.

### 1.4 Properties P1–P9: how each is tested

| Property | Test file | Technique |
|---|---|---|
| P1 | `src/ghosts/place.prop.test.ts` (existing) | Re-run unchanged generator against `ghostGuards`/`planGhosts` with the Batch 3 window/Door/shelf guards; fast-check arbitraries for history and viewport already exist. |
| P2 | `src/ghosts/place.prop.test.ts` (existing) | Same generator; assert `separation(...) >= 1` against every updated guard rectangle at all five reference viewports (unchanged assertion shape, new guard values). |
| P3 | new `src/graveyard/sky.prop.test.ts` | fast-check over `{ history, now, dayKeyOf }` triples; assert lamp/star-count/moon-phase/dawn invariants against `lampLit`, `stateStarCount`, `moonPhase`, `dawnFor`. Adds a DST-boundary case (row 1, C1): a fake `dayKeyOf` for a zone that springs forward (a 23-hour local day) and falls back (a 25-hour local day), with one completed session on each of 7 consecutive local days across the change, must give `moonPhase` 7; `previousDayKey` is checked over month, year and leap-day steps (`2028-03-01` to `2028-02-29`, `2027-01-01` to `2026-12-31`). |
| P4 | `src/graveyard/geometry.prop.test.ts` (existing, extended) | fast-check over `n` in 0..40 and the five viewports; assert `stoneScale(n)` monotone, hit rects on screen and ≥44 CSS px, pairwise separation of at least 4 room units (with the per-stone offsets applied, so a clamp that closes a gap fails), and the first row's top at least 8 units below the Graveyard label line (y 243) and clear of the Count_Line by 8 where drawn, for n = 1 to 10 (n = 1 sits at `{190, 251, 220, 162.8}`; n ≥ 5 rows are 20 units apart before offsets; on compact the n ≥ 5 row gap is capped at the hit width, `g ≤ w`, rows centred on x 300). For n = 2 to 4, also assert the group is centred (landscape: on the field's centre within 1 unit; compact: on x = 300 within 15 units), neighbouring landscape gaps are at most 1.0 × the scaled hit width, and the compact rule holds (one row for n = 2 and 3, two rows of two for n = 4, inside x 20 to 580, clear of the labels, the return control, the compact stand and the tower). |
| P5 | `src/graveyard/text.prop.test.ts` (new, colocated with `text.ts`) | fast-check over intent strings and stone sizes; measure via the existing `measureText`-style helper pattern used in `font-fixtures.ts`'s e2e equivalent, but in a DOM-free unit test using a fixed character-width table (see D2). |
| P6 | new `src/graveyard/falling-star.prop.test.ts` | fast-check over sequences of `{ open, complete(now, outcome), reload }` events against `playedKeyStep`; assert at-most-once, assert plays-on-first-eligible-opening, assert `initialPlayedKey(state)` is null when `state.phase` is `burned-out` or the history is empty, else the last entry's key (R4.7). |
| P7 | `src/scene/room.prop.test.ts` (existing `dripPath` tests, extended) | fast-check over `(cx, length, width)` within the body's x-range; assert monotone taper and in-range bead. |
| P8 | new `src/graveyard/shelf.prop.test.ts` + extend `scene/light.prop.test.ts`-style unit test for `windowMoonPosition` | fast-check over Today's-stub counts and `waxFraction`/phase pairs. |
| P9 | `src/graveyard/ui-only.prop.test.ts` and `art-only.prop.test.ts` (existing) | Extend the existing event-sequence generator to include the new UI-only inputs (Played key, lamp/star/moon reads) and assert stored history/settings are byte-identical before and after. |

## Data Models

No new stored field, settings key or engine type is introduced (R12.7). Two in-memory, non-persisted shapes are added, both owned by `main.ts` and typed in `src/graveyard/`:

```ts
/** Identifies a finished session without a new stored field (R4.6, R4.7). */
export type SessionKey = readonly [startedAt: number, endedAt: number];

/** main.ts module state, beside `let view: View`. Never written to storage. */
let playedKey: SessionKey | null;
```

Every other new value (lamp state, state-star count, moon phase, falling-star eligibility, window-moon position, stone scale factor `k`) is a plain number, boolean or small tuple returned by a pure function from `history`, `now`, `dayKeyOf`, `phase` and/or `waxFraction` — never a new field on `HistoryEntry`, `State` or `Settings`.

## Components and Interfaces

### Decisions

### D1. Graveyard layout (R2)

**Correction, 2026-11-25, round 5 (owner decisions A1 to A3 and corrections B to D; supersedes the statements it names).** (A1) `EDGE_PX` is `{ landscape: 24, compact: 6 }` (`edgePx(comp)`); compact n = 3 takes gaps of `min(40, (room − 3w) / 2)`, 24.4 units at 360 × 640 and 40 at 1470 × 1390. (A2) Ceilings 160 000 bytes and 500 elements, stop-and-report at 155 000 and 490 (`MAX_BUILT_CODE_BYTES`, `MAX_ELEMENTS`, `REPORT_AT`). (A3) `BACK_CLEAR` = 12: the stand's shadow is 168 wide each side (its left tip at x 112, 12 units from the return control's right edge, like the left leg), `shelfFrame` places the return control no lower than y 848 (12 above the band), and on landscape where that does not fit below the stand it stands at x −72, left of the date labels, its foot level with the last row's. (B) `place.ts`: the face rectangle ends on the ground line; `stoneBury` gives the buried depth (the mound's lowest top point across the face plus `SEAT` = 6), `buriedOutline` the drawing with straight sides and a flat foot, `visibleOutline` the ring's open path that ends at the mound line on both sides, and `moundCap` the part of the mound in front of the stone (its top edge from 1 unit left of the face to 1 unit right, split exactly from the mound's two quadratics, down past the foot). `frontSvg` (5 elements) draws the caps after the stones and before their inscriptions, darkened by the Place's own `cw-place-mask` clipped to the caps, so they match the mound behind. In the Place the shaded side now comes before the mound and reaches the foot, the mound's lower edge dips 2 units below the foot under the stone, and the two tufts that stood inside the face's width stand just outside it. `.stone::after` lays its texture on the visible face (content box) and fills the buried padding with its own bottom colour. (C) `placeCard` never changes the card's size: the lengthening and the widening to a label's start are gone (the stretch came from that widening, which the landscape `cardBounds` let reach far left), and the card's CSS no longer reads `--w` or `--h`. A push moves the card past anything it meets; candidates are kept in the order own item, labels and other items; own item and labels; own item and other items; own item. Labels are avoided by their text's width; `own` is the stone's mound grown by 8; the other stones and the stubs are soft. (D) See D5.

**Correction, 2026-11-25, round 4 (owner corrections 1 to 6; supersedes the statements it names).** (1) One ring for the view (`ringSvg` in `view-dom.ts`, 7 elements, counted by `budget.test.ts`): an `svg` over the section in room units with a 6 px line and an 8 px glow (an SVG `feGaussianBlur` of 2 px) along the item's outline, both clipped to the outside of the outline by an even-odd `clipPath`, so 3 px of line show and its inner edge is the outline; `updateRing` puts it on the item with `:focus-visible`, else on the open card's item, and writes only on a change. A stub's outline is its wax and wick as `graveyard.css` draws them below and from 1000 px. The per-stone rings and the stub box-shadows are gone. (2) Landscape from five stones: k is 1.7 (n = 5, 6) or 1.5 (n = 7 to 10), lowered by 0.05 only where the field is too narrow; n = 2 to 4 take 1.7 so k stays monotone. The rows share one pitch `w + g` with `g` at most `w − 24` (so with the ±12 offsets a gap stays at most one stone width), the two rows are centred as one group and the front row starts half a pitch along; the 60% span is gone. Every stone keeps `EDGE_PX` = 24 CSS px plus `stoneReach(k, scale)` (its mound, 16k, or its ring, 8 px) inside the field: the row plan, the compact gaps for k above 1 and the offsets' clamp use it. At 360 × 640 the compact values cannot: n = 3 (k 1.6, R2.15's 40-unit gaps) reaches −3.4 px, n = 9 and 10 (five 100-unit stones a row) 8.4 px; open for the owner. (3) `shelfFrame` places the shelf's Count_Line 8 units below the shadow (`foot + 6 + 8`) with the return control below it (y 827.5 at the highest), else at the line's left (the line then starts at x 114), else (landscape only) right of the stand at x 568 on the lowest board's baseline with the return control under the last date label. The Shelf label keeps `COUNT_TO_SHELF` = 16 below the stones' Count_Line (was 6). The legs end 24 units below the lowest board; the shadow is 170 × 6. (4) With no day the stand is drawn as with one day, and the empty-state line takes the Count_Line's place. (5) The back is the plank fill under one path: a filled top rail and the five seams of six upright planks.

**Correction, 2026-11-25 (owner correction 3).** The stand's legs end `STAND.legDrop` = 40 units below the lowest board in use (its front edge, row y + 81), with the shadow there; the back panel stands only behind the rows in use; with no day the stand is one bare board on its legs. With one day the stand ends at y 626 instead of 890. **Focus and card outline (R12.10, owner correction 2):** the items lose the rectangle; a stone shows an inline SVG of three paths along its outline (a 15 px ivory glow at 0.28, a 9 px band in `--g-panel`, a 3 px ivory stroke; non-scaling strokes, no CSS filter, 4 elements per stone outside the Place count), a stub the same layers as box shadows round its wax and a glow on its wick. The ivory always meets the dark band: 15.8:1 measured. Forced colours: the system's 3 px Highlight ring on the item.
**Amendment, 2026-11-25 (owner decision 4 on the Batch 1 blockers; supersedes the statements it names below).** The stand of this section cannot hold the stubs R2.9 keeps (tiers 110 wide or 48 apart; a stub is 74 units at scale 0.6), so: (1) the stand is a frame (back, one board per day, two legs, a ground shadow) around the existing stub grid (`stubRect` 74 × 74 at pitch 84, the 80-unit date label, the 100-unit "+n more", three rows), the same block in both compositions, below the stone rows; the whole shelf block (label, rows, Count_Line, empty line) moves down by `shelfShift(n)`, only as far as the scaled stones need: max(0, lowest stone + max(14, 9k + 1) − 463), or with the stones' Count_Line drawn, max(0, that line + 28 + 6 − 463). (2) `STAND_RESERVE` is removed: on landscape the n ≥ 5 centres spread over [x0 + 60k, x1 − 60k] and n = 2 to 4 take `free` without it; the stand rectangles, the per-composition Shelf label at y 692 and the stand-to-stone clearances below are withdrawn. (3) The return control is `{ 20, max(827.5, 761 + shift + 28 + 14), 80, 40 }`, below the shelf's Count_Line. (4) The first row's top is y 257, not 251: at scale 0.6 the 6 px focus ring of a stone at 251 came within 2 px of the Graveyard label's text (ghosts-and-graveyard D14). Every rectangle below with y 251 moves down 6. (5) On compact, n = 4 takes k = 1.45, not 1.6: with the first row at 257, k = 1.5 put the return control's bottom at 903.5, past the floor line; at 1.45 the shift is 52.6 and the control ends at y 895.6. (6) With ten stones and the stones' Count_Line drawn, the front row's offset dy is at most 0 and the Count_Line moves to 14 units below the front row (y 439), so the mound keeps 5 units above it (room-art Q50); the shelf block moves down 10. (7) `placeCard` also avoids the two Count_Lines where drawn, and lengthens a card over every line it meets until none is cut. Measured shifts: 0 for n = 0 to 3 and 7 to 9; 52.6 (compact) or 0 (landscape) for n = 4; 35.8 for n = 5 and 6; 10 for n = 10 with the Count_Line.
**k(n), per the monotone floor of R2.1.** The base hit rectangle is 100 × 74 (`geometry.ts` `stoneRect`), k = 1 at n = 7–10 (today's behaviour, unchanged). The table below sets k at the lower bound R2.1 names. The pitch is not fixed: `stoneRect`'s 110-unit pitch holds only at k = 1, and for k above 1 each row takes the pitch `w + g` of the rule under "Row and column plan" below, which is disjoint by construction:

| n | k | Hit rect (w × h) | Face range (back/front, scaled) |
|---|---:|---|---|
| 1 | 2.2 | 220 × 162.8 | 154–211.2 / 167.2–230.4 wide |
| 2 | 1.7 | 170 × 125.8 | 119–151.5 / 129.2–163.2 wide |
| 3–4 | 1.6 | 160 × 118.4 | 112–140.8 / 121.6–153.6 wide |
| 5–6 | 1.35 | 135 × 99.9 | 94.5–120.2 / 102.6–129.6 wide |
| 7–10 | 1.0 | 100 × 74 | 70–88 / 76–96 wide (unchanged) |

k = 2.2 clears the R2.1 floor of 2.0 for n = 1 with 0.2 headroom for the per-stone face-size jitter in `stoneFace` (±21 units at k=1, so ±46.2 at k=2.2, which still fits a 220-unit hit box). k = 1.7 (n = 2), 1.6 (n = 3 and 4) and 1.35 clear or meet their floors (1.6, 1.3). The hit rectangle is exactly 100 k wide, so k = 1.6 meets R2.1's floor of 1.6 with no headroom needed; the face jitter stays inside the hit box. k is monotone non-increasing: 2.2, 1.7, 1.6, 1.6, 1.35, 1.35, 1.0. n = 3 and 4 use 1.6 because three stones at k = 1.7 leave only 25-unit gaps in the 560-unit row, and four stones at 1.6 need two rows (below). `stoneFace`'s width/height hash ranges, lean and shoulder scale by multiplying every one of its returned numbers by k before use; `stoneOutline`, `stoneMound`, `stoneShadow` and the CSS `--stone-*` custom properties already take the face rectangle as input, so they need no separate scaling rule — the rectangle passed to them is already the scaled one.

**Visible field per reference viewport (the one rule D1, D3 and the stand/tower table use).** The Place SVG keeps `viewBox "0 0 600 1000"` with `meet`, but `graveyard.css` styles it `overflow: visible` and its night mask spans x −2200 to 2800, so the Place draws past the 600-unit box. The graveyard's visible field is therefore `backdropExtent(vw, vh)` (`src/scene/backdrop.ts`), which is the inverse of `stageBox(vw, vh)` (`src/ui/layout.ts`): `scale = min(vw/600, vh/1000)`, `ox = (vw − 600·scale)/2` in px, `x0 = −ox/scale`, `x1 = 600 + ox/scale`. Computed values:

| Viewport | Composition | scale | `ox` (px) | Visible field x0 to x1 (room units) | Width | Visible y range |
|---|---|---:|---:|---|---:|---|
| 360 × 640 | compact | 0.600 | 0 | 0 to 600 | 600 | −33.3 to 1033.3 |
| 1470 × 1390 | compact | 1.390 | 318 | −228.8 to 828.8 | 1057.6 | 0 to 1000 |
| 1280 × 800 | landscape | 0.800 | 400 | −500 to 1100 | 1600 | 0 to 1000 |
| 1920 × 1080 | landscape | 1.080 | 636 | −588.9 to 1188.9 | 1777.8 | 0 to 1000 |
| 3840 × 2160 | landscape | 2.160 | 1272 | −588.9 to 1188.9 | 1777.8 | 0 to 1000 |

The viewport top is room y 0 at the three landscape sizes and at 1470 × 1390, and y −33.3 at 360 × 640.

**Layout rule for n = 2, 3 and 4 (R2.4, R2.15; owner's correction).** The n ≥ 5 spread below is not used for 2 to 4 stones. Four stones at k = 1.6 are 640 units wide, more than the 560-unit compact row, so a single compact row cannot meet R2.1's floor at n = 4; n = 4 therefore stands in two rows of two on the compact composition. All rectangles are hit rectangles in room units `{x, y, w, h}`; the top of the first row is y = 251, 8 units below the Graveyard label line (`LABEL_Y.stones` = 215, 28 high, so it ends at 243). The Place's other items are `{x, y, w, h}` as used elsewhere in D1 and D3: return control `{ 20, 827.5, 80, 40 }`, compact stand `{ 130, 720, 280, 160 }`, tower x 521 to 559 above y 224.

*Compact (360 × 640 at scale 0.6, and 1470 × 1390 at 1.39; the stage columns 20 to 580 are the row).*

| n | k | Rows | Gap | Hit rectangles `{x, y, w, h}` | Size at 0.6 |
|---|---:|---|---:|---|---|
| 2 | 1.7 | 1 | 60 | `{100, 251, 170, 125.8}`, `{330, 251, 170, 125.8}` | 102 × 75.5 px |
| 3 | 1.6 | 1 | 40 | `{20, 251, 160, 118.4}`, `{220, 251, 160, 118.4}`, `{420, 251, 160, 118.4}` | 96 × 71.0 px |
| 4 | 1.6 | 2 of 2 | 60 in a row, 30 between rows | back `{95, 251, 160, 118.4}`, `{315, 251, 160, 118.4}`; front `{125, 399.4, 160, 118.4}`, `{345, 399.4, 160, 118.4}` | 96 × 71.0 px |

The rule: one row for n of 2 and 3, centred on x = 300; for n = 4 two rows of two, the back row centred on x = 285 and the front row on x = 315 (a 30-unit stagger, so the pair does not read as a grid), the front row `h + 30` below the back row. Checks, each against the numbers above:

- Every hit rectangle is at least 44 CSS px high and wide at scale 0.6 (the smallest is 96 × 71.0 px); every rectangle lies inside x 20 to 580 and inside the visible field (0 to 600 at 360 × 640). At 1470 × 1390 the same units draw at scale 1.39, and the field is wider, so every check still holds.
- Rectangles are disjoint: row gaps 60, 40 and 60 units (36, 24 and 36 px at 0.6), and 30 units (18 px) between the two rows of n = 4.
- Labels: the first row starts 8 units (4.8 px) below the Graveyard label line. The stones' Count_Line (`COUNT_LINE_Y.stones` = 429) is not drawn at n of 2 to 4 (nothing is hidden). The Shelf label (`LABEL_Y.shelf` = 463, ending at 491) would cut the front row of n = 4, which ends at y 517.8, so on the compact composition the Shelf label moves to sit directly above the stand: y = 720 − 28 = 692. This is the one cost of the rule: `LABEL_Y.shelf` becomes per composition, and `placeCard`'s `avoid` list takes the moved label. The front row ends 174 units above it.
- Return control `{ 20, 827.5, 80, 40 }`: at least 309 units below the lowest stone (517.8). Stand `{ 130, 720, 280, 160 }`: 202 units below it. Tower (x 521 to 559, above y 224): the n = 3 right stone spans x 420 to 580 from y 251, 27 units below the tower base; the n = 4 rows end at x 505, left of the tower; the n = 2 stones end at x 500.

*Landscape (one row at 1280 × 800, 1920 × 1080 and 3840 × 2160).* The visible field is centred on x = 300 at all three (−500 to 1100, and −588.9 to 1188.9 twice), so one set of rectangles serves them all. The rule: one row, centred on the field's centre (x = 300), with the gap between neighbouring hit rectangles `g = min(1.0 × 100 k, free / (n − 1))`, where `free` is the field's width minus both margins (60 k each), the stand reserve (190) and the n widths. The cap 1.0 × the scaled hit width (170 for n = 2, 160 for n = 3 and 4) binds at every reference viewport: for n = 4 at 1280 × 800, `free / 3` = (1218 − 640) / 3 = 192.7, over 160.

| n | k | Cap = gap | Hit rectangles `{x, y, w, h}` | Group span (centre 300) |
|---|---:|---:|---|---|
| 2 | 1.7 | 170 | `{45, 251, 170, 125.8}`, `{385, 251, 170, 125.8}` | 45 to 555 |
| 3 | 1.6 | 160 | `{-100, 251, 160, 118.4}`, `{220, 251, 160, 118.4}`, `{540, 251, 160, 118.4}` | −100 to 700 |
| 4 | 1.6 | 160 | `{-260, 251, 160, 118.4}`, `{60, 251, 160, 118.4}`, `{380, 251, 160, 118.4}`, `{700, 251, 160, 118.4}` | −260 to 860 |

| Viewport (scale) | Smallest hit rectangle in CSS px (n = 2 / n = 3 and 4) | Gap in CSS px (n = 2 / n = 3 and 4) | Left clearance to the field edge (n = 4) | Right clearance to the stand (n = 4) |
|---|---|---|---:|---:|
| 1280 × 800 (0.8) | 136.0 × 100.6 / 128.0 × 94.7 | 136.0 / 128.0 | 240 units (192 px) | 90 units (72 px), stand at x 950 |
| 1920 × 1080 (1.08) | 183.6 × 135.9 / 172.8 × 127.9 | 183.6 / 172.8 | 328.9 units (355 px) | 178.9 units (193 px), stand at x 1038.9 |
| 3840 × 2160 (2.16) | 367.2 × 271.7 / 345.6 × 255.7 | 367.2 / 345.6 | 328.9 units (710 px) | 178.9 units (386 px), stand at x 1038.9 |

Every rectangle is at least 44 CSS px and inside the field. The stones are 251 to 376.8 in y, the stand starts at y 600, and the return control is at y 827.5, so only the tower shares columns with a stone (x 521 to 559 versus the stones that reach it: the second stone of n = 2, the third of n = 3 and the third of n = 4): the tower base (y 224) is 27 units above the stones' top. Neighbouring stones are never more than 1.0 × the scaled hit width apart, so none stands alone at an edge (the opposite-edge pair that spreading by `i / (rowCount − 1)` gave at n = 2).

**Layout rule for n = 1 (R2.3; owner's correction).** The earlier row formula `257 − 20·(k−1)` put the single stone's top at y 233, inside the Graveyard label line (y 215 to 243). The single stone uses the same first-row rule as n = 2 to 4: top at y 251 (8 units below the label line), one row, centred. Compact: x centre 300, inside columns 20 to 580. Landscape: x centre on the visible field's centre, which is 300 at all three landscape sizes. The rectangle is the same in every composition: `{190, 251, 220, 162.8}`, ending at x 410 and y 413.8.

- Size at 360 × 640 (scale 0.6): 132 × 97.7 CSS px, above the 44 px floor. At 1280 × 800 (0.8): 176 × 130.2 px.
- Compact clearances: the Graveyard label line ends at y 243, 8 units above the top. The Count_Line (`COUNT_LINE_Y.stones` = 429) is not drawn at n = 1 (and would still be 15.2 units below the bottom). The Shelf label sits at y 692 and the stand at `{130, 720, 280, 160}`, 278 and 306 units below the bottom. The return control `{20, 827.5, 80, 40}` is 413.7 units below. The tower (x 521 to 559, above y 224) is 111 units to the right of the stone's right edge (x 410) and above it.
- Landscape clearances: inside every visible field (the narrowest landscape field is x −500 to 1100); the stand's left edge is at x 950 or more, at least 540 units to the right of x 410, and its top (y 600) is 186 units below the stone's bottom.

**Row and column plan across the visible field (R2.4, R2.5).** For n ≥ 5, two rows: back row (first `ceil(n/2)` ids by sort order, the existing back-row-first assignment in `plan.ts`'s `i < STONES_PER_ROW` test generalised to `i < Math.ceil(n/2)`), front row (the rest). With `w = 100·k` and `h = 74·k`, the back row's top is y = 251 and the front row's top is y = 251 + h + 20, so the vertical gap between the rows is 20 units at every k (the earlier `257 − 20·(k−1)` and `341 + 20·(k−1)` rows overlapped at k = 1.35 and are withdrawn; the first row now starts 8 units below the label line, as for n = 1 to 4). The 110-unit pitch of `stoneRect` is kept only at k = 1; the claim that it is kept at every k is withdrawn, because at k = 1.35 the hit width 135 exceeds 110.

*Compact (columns 20 to 580, 560 units wide).* A row of m stones with hit width w uses the gap `g = min(w, max(4, (560 − m·w) / (m − 1)))` and the pitch `p = w + g`, centred on x = 300. The cap `g ≤ w` (the same 1.0 × hit width cap as n = 2 to 4) stops a short row from putting two stones at opposite edges with nothing between them. A row that reaches the cap is narrower than the columns and sits centred; a row that does not (m = 3 at k = 1.35) fills columns 20 to 580. A row fits whenever `m·w + 4(m − 1) ≤ 560`. IF `m·w + 4(m − 1) > 560`, THEN the row does not fit and the count split must change; no n from 5 to 10 reaches that case (below). For k = 1 (n = 7 to 10) today's pitch 110 (g = 10) fits (5 × 100 + 4 × 10 = 540 ≤ 560) and is kept, centred on x = 300, so a row of m stones spans `300 ± (100·m + 10·(m − 1))/2`.

| n | k | Rows (back, front) | w × h | Fit check | Gap g | Hit rectangles `{x, y, w, h}` | Size at 0.6 |
|---|---:|---|---|---|---:|---|---|
| 5 | 1.35 | 3, 2 | 135 × 99.9 | 3 × 135 + 8 = 413 ≤ 560 | back 77.5, front 135 (capped from 290) | back `{20, 251, 135, 99.9}`, `{232.5, 251, 135, 99.9}`, `{445, 251, 135, 99.9}`; front `{97.5, 370.9, 135, 99.9}`, `{367.5, 370.9, 135, 99.9}` (span 97.5 to 502.5, centred on 300) | 81 × 59.9 px |
| 6 | 1.35 | 3, 3 | 135 × 99.9 | 413 ≤ 560 | 77.5 | back as n = 5; front `{20, 370.9, 135, 99.9}`, `{232.5, 370.9, 135, 99.9}`, `{445, 370.9, 135, 99.9}` | 81 × 59.9 px |
| 10 | 1.0 | 5, 5 | 100 × 74 | 5 × 100 + 16 = 516 ≤ 560 | 10 (pitch 110) | back `{30, 251, 100, 74}`, `{140, 251, 100, 74}`, `{250, 251, 100, 74}`, `{360, 251, 100, 74}`, `{470, 251, 100, 74}`; front the same x at y 345 | 60 × 44.4 px |

Checks, each against the numbers above:

- Disjoint by construction: neighbours in a row are at least `g` = 4 units apart (77.5, 135 and 10 above; every g is at most w, so no row has two stones at opposite edges, and the n = 6 and n = 10 rows are unchanged because their g is already at most w), and the rows are 20 units apart, so no two hit rectangles overlap at any n from 5 to 10. n = 7 to 9 use rows of 4 and 3, 4 and 4, 5 and 4 at the same pitch and rule.
- Vertical extent: n = 5 and 6 end at y 470.8 (front top 370.9 + 99.9); n = 10 ends at y 419 (345 + 74). The stand top is y 720, so the lowest stone is 249.2 units above it (301 at n = 10). The Shelf label (compact y 692) is 221.2 units below the lowest stone. The stones' Count_Line (y 429, drawn only when older stones are out of sight, which needs n = 10) is 10 units below the front row at n = 10, at least 8. At n = 5 and 6 it is not drawn.
- Inside columns 20 to 580 and inside the visible field (0 to 600 at 360 × 640). Tower (x 521 to 559, above y 224): the stones' top is 251, 27 units below its base. Return control: at least 356 units below.
- Smallest size at 0.6: 60 × 44.4 px (n = 10), at or above 44 px. n = 5 and 6 are 81 × 59.9 px.

*Landscape (unchanged spread for n ≥ 5).* Stone x centres are spread over `[x0 + margin, x1 − STAND_RESERVE − margin]` with `margin = 60·k` and `STAND_RESERVE = 190` (20 inset + 130 stand + 40 gap), by linear interpolation of `i / (rowCount − 1)`. The rows use the same y rule as compact: back 251, front 251 + h + 20, which is 345 at k = 1 and 370.9 at k = 1.35, so the front row ends at y 419 and 470.8, above the stand top (y 600). The smallest neighbour gap occurs at n = 10, k = 1, 1280 × 800: five stones per row over a centre range of 1290 units (−440 to 850) give a centre pitch of 322.5 and a gap of 222.5 units (178 px at 0.8), far above w = 100 and above the 4-unit floor. At n = 5 and 6 (k = 1.35, rows of 3, centre range −419 to 829) the centre pitch is 624 and the gap 489 units. Rows of 2 (n = 5 front) span the same range in two stones. Including the hit width, the rightmost-to-leftmost span at n = 10, k = 1, 1280 × 800 is 1390 units, 86.9% of the 1600-unit field, so R2.4's 60% (960 units) holds; the table below gives the centre ranges.

*Per-stone offsets (R2.5).* Each stone takes a deterministic offset (dx, dy) from the `stoneFace` hash pattern, at the new k, and the offset is clamped so it can never close a gap below 4 units or leave the allowed area. Horizontally, dx is limited on each side to `(gap − 4) / 2`, where gap is the distance to the neighbour on that side (the two neighbours each give up half of the slack); on the outside of a row's end stone the limit is the distance to column 20 or 580 on compact (0 for the stones that touch the columns) and 0 on landscape toward the stand. Vertically, dy is limited to 8 units: the back row's dy is in [0, 8] (never up into the 8-unit label clearance), and the front row's dy is in [−8, 8] and, where the Count_Line is drawn (n = 10), at most `421 − 419 = 2`, so the 8-unit clearance to that line holds. The row gap of 20 then never falls below `20 − 8 − 8 = 4` units. Resulting centre ranges and spans on landscape (R2.4 asks for at least 60% of the visible width):

| Viewport | Centre range, k=1 (margin 60) | Span, share of width | Centre range, k=1.35 (margin 81) | Span, share of width |
|---|---|---:|---|---:|
| 1280 × 800 | −440 to 850 | 1290 (80.6%) | −419 to 829 | 1248 (78.0%) |
| 1920 × 1080 | −528.9 to 938.9 | 1467.8 (82.6%) | −507.9 to 917.9 | 1425.8 (80.2%) |
| 3840 × 2160 | −528.9 to 938.9 | 1467.8 (82.6%) | −507.9 to 917.9 | 1425.8 (80.2%) |

**Stand (R2.7, R2.8), one placement rule.** Tiers are three boards 110 wide × 12 high (`shelfBoard`'s 12-unit height), tier pitch 90, two 10-wide legs from the lowest board down to y 890, a 4-unit frame rect behind the tiers and a ground shadow ellipse. The stand's rectangle per viewport:

| Viewport | Composition | Stand rectangle `{x, y, w, h}` | Rule |
|---|---|---|---|
| 360 × 640 | compact | `{ 130, 720, 280, 160 }` | below the stones; tier width 90, pitch 48 |
| 1470 × 1390 | compact | `{ 130, 720, 280, 160 }` | same rectangle (compact is fixed in stage units) |
| 1280 × 800 | landscape | `{ 950, 600, 130, 300 }` | `x1 − 150`, right of the stones in the part of the field they do not use |
| 1920 × 1080 | landscape | `{ 1038.9, 600, 130, 300 }` | `x1 − 150` |
| 3840 × 2160 | landscape | `{ 1038.9, 600, 130, 300 }` | `x1 − 150` |

Clearances, each checked against the numbers above:

- Stand versus stones, landscape: the stone hit rectangles reach at most `x1 − 190 − 60k + 50k = x1 − 190 − 10k`, and the stand's left edge is `x1 − 150`, so the horizontal gap is `40 + 10k`, which is 50 at k=1 and 53.5 at k=1.35. The stand starts at y 600 and the front row's hit rectangles end above y 500, so the two never share a row of y either.
- Stand versus the tower (D3: x 521 to 559, base at y 224): landscape stand left edge is at least 950, so at least 391 units apart in x, and the stand top (y 600) is 376 units below the tower base. Compact stand top (y 720) is 496 below it.
- Stand versus the return control `{ 20, 827.5, 80, 40 }` and the doorway mask (`DOORWAY`: centre (60, 847.5), r 760, x scaled 1.7, a soft light cut-out over the night layer, not an obstacle): compact stand left edge x 130 is 30 units right of the control's right edge (x 100). The landscape stand is at least 850 units right of the control. The stand lies inside the mask's reach at every viewport, which is the lit-setting rule for a still element (lit by the doorway light, weakest on landscape where it is farthest: from the `cw-doorway-hole` gradient the hole opacity at the stand's centre row is about 0.5 at x 950 and about 0.23 at x 1168.9; the first Batch 2 task measures the lit contrast and, if the costume-reviewer finds the landscape stand too dim, moves it toward the stones within the 40-unit gap. Costume review advisory 2 (2026-11-25): the hole is only about 0.5 to 0.23 at x 950 to 1170, so the planned contrast check stays, and the only remedy is to move the stand toward the stones; no separate light is ever added for the stand).
- Stand versus cards: the stand rectangle and the return-control rectangle are added to `placeCard`'s `avoid` list.

**`CARD_BOUNDS` on landscape (R2.11).** Today `CARD_BOUNDS = { top: 215, bottom: 795, left: 20, right: 580 }` is a fixed 600-unit-wide assumption. On landscape it becomes a function of the visible field: `{ top: 215, bottom: 795, left: visibleField.x0 + 20, right: visibleField.x1 - 20 }`, still excluding the stand's rectangle and the return control via the existing `placeCard` `avoid` parameter (the stand rect and the return-control rect are added to `avoid` alongside the two group labels).

**Return control (R2.12, Q6).** New rectangle `{ x: 20, y: 827.5, w: 80, h: 40 }` (3 200 room units², under the 3 400 ceiling; height halved from 85 to 40, width unchanged, centred on the old box's vertical middle). At the smallest scale (0.6) the drawn face is 24 px high, so the 44 × 44 CSS px hit target is grown past the visible face with CSS `padding` or a transparent hit-area pseudo-element, which R2.12 allows. **Q6 is resolved with no new string key:** `STRINGS.graveyard.back` already reads "Back to the room" (`src/strings.ts` line 106), and that same string is both the visible label and the accessible name. The only change is to show it: the bare arrow icon gains a visible `<span>` text node at a 14-unit line height.

Byte/element estimate: **+2.5 kB, +8 elements** (3 tier boards + 2 legs + 1 frame + 1 shadow + 1 text span), matching the requirements' R2 line.

**Haze correction, 2026-11-29 (R2.21, task 25).** The night overlay's mask `cw-place-mask` was two rectangles meeting at `HORIZON_Y + HAZE` (y 284), a black-to-white ramp above and solid white below, which left a one-pixel bright seam when the view was scaled (12 levels at 1920 × 1080, 6 at 1280 × 1024); and the mask and the ground's fade-in (`cw-place-ground`) both reached full strength at that y with their slope stopping dead, a band edge. The mask is now one rectangle over the whole ground (y 224 to 900). Both follow `HAZE_RAMP` in `place.ts`: the old straight ramp down to y 264 (two thirds of `HAZE`), then a quadratic ease-out that continues that slope to zero at y 304 (`HAZE_TAIL` = 20), sampled every 10 units (six stops); the mask's stops are sRGB greys, as the old ramp was, so above y 264 the haze is unchanged. The ground gradient's earth-a stop moved from y 284 to y 304, so its earth-a to earth-b gradient starts 20 units later (about one 8-bit level at most). `SKY_RECT` and the drawn sky now end at y 304 (were 284), so the fading ground never shows an empty band; the sky's own gradient still ends at y 284. Side effect: between y 264 and 304 the haze is up to about 8% lighter than before (most at y 284, where the ramp is 0.917 instead of 1). The hills' flat base at y 230 is unchanged by owner decision. Place elements 159 to 166.

### D2. Stone text (R1)

**Correction, 2026-11-25 (owner correction 1, from a screenshot at 3793 × 1875; supersedes the size and wrap rules of the amendment above).** The 0.52 em estimate was too low ("Unnamed" is 0.55 em a letter), so the pure code reads the measured advances of the shipped face (printable ASCII, regular and bold, in `geometry.ts`; 1% high at most, without kerning). The text factor f is the largest in [1, k] at which the intent's longest word fits one line of the Writable area at 18f; the date is 20f, the intent 18f on one line or 15.75f on two 14f lines. The Writable area is inset 4k at each side (it was 9k), so "Unnamed" wrapped (60.8 units) fits the narrowest face (70). A word breaks inside only when it alone is wider than the line at 15.75 (`data-break-word`). `stoneFace` takes the intent: for f from its largest down in steps of 0.05, it lowers the crown, drops the chip, then grows the face upward in steps of 0.5k up to its range's tallest (70k back, 74k front) within the hit rectangle, until the text fits. At f = 1 every face holds the date and two wrapped lines. Measured over 10 000 sampled faces: with the placeholder, 8 263 change shape at k = 1 (4 235 grow taller) and f stays 1; at k = 2.2, f is 1.94 to 2.2. With a short intent, 3 173 change, none taller. In the browser the placeholder shows whole on 45 of 45 stones and "Inventory" breaks on none of 120.
**Amendment, 2026-11-25 (owner decision 3; supersedes the Writable area, line-fit and wrap statements below where they differ).** (a) The text is centred horizontally on the face. The Writable area's top is the crown's outline at the date line's own left and right ends plus 6k (the ends are the widest date, "28 May", measured at 2.83 em of the bold face, so 56.6k units, centred), not `shoulder + 6`; its bottom stays `h − 8k`, its sides `9k`; the date line has its own `4k` sides so the widest date fits the narrowest face (70k). (b) The block heights use the shipped line boxes: date 18k, gap 4k, one intent line 18k (40k), or two wrapped lines of 14k (50k), not 20 + 4 + 18. Where a face is too short for the date and one intent line, `stoneFace` lowers its crown (the shoulder) in steps of 0.5k, and drops the chip at a flat crown, until they fit: 3 134 of 10 000 sampled faces at k = 1 change shape; every face then fits at every k. (c) Two intent lines only where the Writable area holds 50k; otherwise one line with an ellipsis. The pure one-line test is `length × 0.52 × size ≤ width` (0.49 em measured for mixed-case text). Not met, reported: R1.6. With R1.7's sizes, 1 737 of 10 000 sampled faces at k = 1 have room for two intent lines, and "Unnamed watch" (114 units on one line) shows in full on 1 393 of them.
**Writable area.** `writable(face: StoneFace): Rect` = the face's rectangle inset by: top = `shoulder + 6` (R1.2's 6-unit clearance below the crown), bottom = `h - 8` (clears the foot bevel), left/right = `9` at k=1 (matches the existing `.stone-date`/`.stone-intent` CSS left offset, scaled by k). This is a pure function added to `geometry.ts` beside `stoneFace`. R1.1's "gaps differ by at most 2 units top/bottom and left/right" is satisfied by construction: the date and intent block's own height (`20 + 4 + 18` or `20 + 4 + 2×15.75` units) is centred inside `writable.h` by setting `--stone-text = writable.y + (writable.h - textBlockHeight) / 2`, replacing today's `min(shoulder + 4, h - 38)` rule (which does not centre).

**Line-fit rule.** A character-width budget, not DOM measurement (`text.ts` and `plan.ts` are pure, DOM-free, by the boundary rule in `structure.md`). Reuse the font metric already implicit in the CSS (`Alegreya Sans`): an average glyph width of `0.52 × fontSize` at 18-unit size (measured against the existing single-line clamp behaviour, which assumes ~`(w-18)/0.52/18` characters fit — this ratio is calibrated against Alegreya Sans's published advance widths, which average 0.50–0.54 em for mixed-case Latin text). `fitsOneLine(intent, writableWidth): boolean` returns `intent.length * 0.52 * 18 <= writableWidth` at k=1, scaled by k for larger stones. This is an approximation; `costume-reviewer`/the browser checks (R13.6) are the final arbiter of visual fit, same as today's `nowrap`/`ellipsis` CSS already is for the one-line case — the pure function only decides which CSS classes/line-count to apply, and CSS `text-overflow: ellipsis` / `-webkit-line-clamp: 2` do the actual visual clamping as they do today.

**Wrap breakpoints.** R1.4 requires word-boundary wrap (and mid-word for an overlong word) at every viewport, not only ≥1000px. Today's `@media (min-width: 1000px)` gate on `-webkit-line-clamp: 2` is removed; the two-line clamp (`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere;`) applies unconditionally once `button.toggleAttribute("data-wrap-intent", ...)` — unchanged test (`textTop + 18 + 2*14 <= rect.h - 5`, scaled by k) — says the face has room for two lines. Below 1000px CSS px, the stone's drawn hit box is smaller, so the two-line clamp naturally produces a narrower column; R1.4 is satisfied because the clamp and `overflow-wrap: anywhere` apply regardless of viewport width, only the gate at 1000px is dropped from `graveyard.css`.

Byte/element estimate: **+0.3 kB, 0 elements** (CSS rule removal/edit and a `writable()`/`fitsOneLine()` addition to pure TS; no new element).

### D3. Sky (R3, R4, R5)

**As built, Batch 2 (2026-11-25; supersedes the numbers it names below).** Moon `{ cx: 456, cy: 72, r: 30 }` and five drawn phases by `moonStep` (0; 1 to 2; 3 to 4; 5 to 6; 7), the R4.10 fallback: at r 22 and again at r 30 the eight phases could not be told apart at 1× on the phone; the hidden sentence keeps the exact count. The phase is drawn as a mask: the lit disc less a shadow disc offset by `0.35 + 1.75 × step / 4` radii. State stars: `STATE_STAR_POSITIONS` frozen from `scatter(4423, { x0: 24, x1: 576, y0: 14, y1: 150 }, 12, 40, …)` with the tower, moon and every background star (13 units) avoided, in farthest-point order; the 0.065 background stars keep the old 30-point scatter. Beam: half-angle 12°, apex (540, 82), at rest and under reduced motion 28° down-left over the hills (the screenshots freeze animations, so the rest angle shows). Dawn: the sky's stops no longer lighten with `--dawn` (R5.2); the sun `{ 300, 190, 26 }` stands behind the far hills and the glow band (y 164 to 224) lies over the far and middle hills. Grass: 15 clumps on the near hill's crest at x 450 to 650, heights 5 to 10. Forced colours: the Place's art hides except the lighthouse, its lamp in Highlight when lit and Canvas when dark (R12.6). The tower's rim token is `--tower-rim` (not `--set-*`, which the setting-token tests bound).

**Lighthouse x per composition (R3.1).** Today's tower sits at room x 681 to 719 (`HORIZON_Y = 224`). That is outside the 600-unit stage but inside the visible field on every landscape viewport (see the table in D1), and outside it only where the field ends near x 600: at 360 × 640 (field 0 to 600) it is off screen, and at 1470 × 1390 (field to 828.8) it is visible. R3.1 needs it visible at all five reference viewports, so it moves to one fixed x:

- **Tower centre x = 540** (body x 521 to 559, width 38 as today, base on `HORIZON_Y`). It lies inside every visible field in the D1 table: the tightest is 360 × 640, where the right edge of the field is 600, leaving 41 units to the edge. No per-viewport computation is needed, so the tower, like the stones' stage columns, is the same in every composition.
- **Clearance from the stones.** The tower sits above `HORIZON_Y = 224`. The first row's hit rectangles start at y 251 for every n from 1 to 10 (D1). Any stone that can reach x 521 to 559 is therefore 27 units below the tower base (the single stone of n=1 ends at x 410 and does not reach it).
- **Clearance from the stand, labels, cards and return control.** Stand: see D1 (at least 391 units away in x on landscape, 376 or more below on both). The group labels sit on the stone rows. The tower rectangle (x 521 to 559, y from its top down to 224) is added to `placeCard`'s `avoid` list, because `CARD_BOUNDS.top = 215` lets a card start 9 units above the horizon. The return control is at x 20 to 100, y 827.5, far from it.
- **Clearance from the moon** (D3 below): moon right edge at x 482, tower left edge at 521, 39 units apart.

| Viewport | Visible field x | Tower body x | Margin to field's right edge | Stand rectangle | Tower to stand |
|---|---|---|---:|---|---|
| 360 × 640 | 0 to 600 | 521 to 559 | 41 | `{ 130, 720, 280, 160 }` | 496 below base |
| 1470 × 1390 | −228.8 to 828.8 | 521 to 559 | 269.8 | `{ 130, 720, 280, 160 }` | 496 below base |
| 1280 × 800 | −500 to 1100 | 521 to 559 | 541 | `{ 950, 600, 130, 300 }` | 391 in x, 376 below base |
| 1920 × 1080 | −588.9 to 1188.9 | 521 to 559 | 629.9 | `{ 1038.9, 600, 130, 300 }` | 480 in x, 376 below base |
| 3840 × 2160 | −588.9 to 1188.9 | 521 to 559 | 629.9 | `{ 1038.9, 600, 130, 300 }` | 480 in x, 376 below base |

**Lamp (R3.2–3.4, R3.9, R3.10).** Pure function in `src/graveyard/lamp.ts`:

```ts
export function lampLit(history: readonly HistoryEntry[]): boolean {
  const last = history.at(-1);
  return last === undefined || last.outcome === "burned-out";
}
```
Takes only `history`, reads no DOM/clock/randomness (R3.9), changes no stored data. Glass colours: lit `#e6c27a` (existing `--g-amber`, reused), relative luminance 0.513, against the tower fill `--set-hill-near` `#070a11` (0.004): (0.513 + 0.05) / (0.004 + 0.05) = 10.4:1. Dark glass `#1b2030` (existing `--g-face`, the Door's own face colour, luminance 0.011): lit against dark glass is (0.513 + 0.05) / (0.011 + 0.05) = 9.2:1. Both clear the 3:1 floor of R3.4. Dark glass against the tower fill is only (0.011 + 0.05) / (0.004 + 0.05) = 1.1:1, so the state is read as lit glass against dark glass, not against the silhouette. (An exact sRGB recomputation on 2026-11-25 gives luminances 0.568, 0.015 and 0.003, hence 11.7:1 and 9.5:1; both sets of figures clear 3:1. The earlier 42:1, 2.3:1 and 23:1 omitted the 0.05 offset and are withdrawn.)

**Dark-state tower outline (R3.4, costume review advisory 3).** R3.4 also names the tower, the lamp room and the roof outline against the sky behind them in the dark state. The tower fill is `--set-hill-near` `#070a11` (0.004; 0.003 exact). The sky behind it is not `#070a11` but the `cw-place-sky` gradient: `ps-0` `#0d1424` at y −600, `ps-1` `#1a2540` at y 19, `ps-2` `#2f3f66` at y 284 (dawn 0). The tower spans y 48 (roof) to 224 (base), so the sky behind it runs from `#1c2844` (exact luminance 0.022) to `#2a395d` (0.042). The ratio of the tower fill to that sky is 1.35:1 at the roof and 1.74:1 at the base, below the 3:1 floor, so an outline is specified. **Rim colour `#8fa0c4`** (new token `--set-tower-rim`, exact luminance 0.350), a `stroke` on `.p-tower` with `stroke-width: 2` and `stroke-linejoin: round` (one CSS rule, no new element). Rim against the sky behind it: 5.6:1 at the roof (y 48), 4.5:1 at y 194 and 4.3:1 at the base (y 224); rim against the fill: 7.5:1. All clear 3:1. The rim is the same in both lamp states (a moonlit edge), so it carries no state and does not blur the lamp's state. The stroke also draws thin seams where the tower's five sub-shapes overlap; the Batch 2 review judges those as tower detail. Dawn is not part of the pair: the lamp is never dark while the dawn sky is bright (P3e).

**Beam geometry and sweep (R3.5–3.8).** A `<path class="beam">` wedge from the lamp room (`towerX, HORIZON_Y - 154`) sweeping ±35° from straight down-and-out over the hills, drawn as a `<polygon>` with two long edges at ±35° from vertical and length 420 room units (reaches past the visible field's bottom at every viewport). Sweep period: **10 s** (midpoint of the 8–12 s range), `animation: beam-sweep 10s ease-in-out infinite;` rotating the wedge about its apex between −35° and +35°. Reduced motion: `--beam-angle` fixed at **0°** (straight down the centreline, R3.8's "one fixed angle"), no animation. Core alpha at brightest: 0.22 (chosen so the contrast floor in R3.7, 1.3:1 against the sky/dawn glow behind it, holds: sky `#070a11` lightened by a 0.22-alpha wash of `#e6c27a` yields relative luminance ≈0.004 + 0.22×(0.513−0.004) ≈ 0.116, ratio to unlit sky 0.004 is (0.116+0.05)/(0.004+0.05) ≈ 3.07:1, well over 1.3:1; against the sky actually behind the beam, `#1c2844` at y 48 to `#2a395d` at y 224, the same 0.22 wash gives about 2.7:1 to 2.3:1 by exact sRGB luminance, still over 1.3:1). **Beam over the setting (costume review advisory 1, 2026-11-25).** The beam is a translucent overlay and must not brighten the still setting: the stones, ground, stand and stubs keep their doorway-lit look. The stones, stand and stubs are HTML above the SVG, so the beam cannot touch them. To keep it off the ground, the beam polygon sits in a wrapper `<g clip-path="url(#cw-beam-clip)">` (the wrapper is not rotated, so the clip stays fixed) whose clip rectangle ends at y `HORIZON_Y` (224); the beam therefore lights only the sky and the hills. Only the moving grass clumps (R6) may take the beam's tint, at no more than the beam's own 0.22 alpha. The cost is one wrapper element and one clip rectangle in `defs` (+2) and about 50 bytes. Checked at the Batch 2 review. Drawn in the Place behind HTML items (`placeSvg`'s `<g class="setting">` ordering, inserted after `p-tower` and before `groundMarks`), `pointer-events: none` (existing SVG-wide `aria-hidden="true" focusable="false"` on the root already keeps it out of the accessibility tree and off pointer paths via the CSS `pointer-events: none` already set on `svg.place`).

**12 state-star positions (R4.3).** A fixed seeded list, generated once with the existing `scatter`/`mulberry32` pattern at a new seed, then hand-ordered so any prefix reads as an even scatter (R4.3's ordering requirement — satisfied by interleaving quadrants: position i's quadrant is `i % 4`, radial distance increases with `i`). Concretely, reusing `scatter(4423, { x0: 40, x1: 560, y0: -380, y1: HORIZON_Y - 60 }, 12, 40, avoidList)` where `avoidList` includes the tower (x 509 to 571 with margin), the moon's reserved box (D3 below) and the two label lines — this is a one-time build-time computation (not re-run per frame), so its output is simply hard-coded as a `STATE_STAR_POSITIONS: readonly Point[]` constant in `place.ts`, exactly as `STARS` is hard-coded in `scene/setting.ts`. (The actual 12 coordinates are generated and frozen during implementation; this design fixes the generation seed, box and gap so the task that writes them is deterministic and reviewable.) **Why the silent cap is acceptable (costume review row 3):** the sky is a glanceable indicator, not a counter. The exact count is carried by the shelf's "+n more" text, so a thirteenth star would add nothing the shelf does not already give.

**Background stars: one path, dimmer than every state star (R4.1).** Today's 30 `<circle>` elements (`placeSvg`'s `scatter(STAR_SEED, ..., 30, 70, [])` loop) become one `<path>` built from the same 30 scattered points, each emitted as a zero-length round-capped segment (`M x y h0`, `stroke-linecap: round`, `stroke-width: 2.6`), the technique `groundMarks`' pebble path already uses. One path takes one stroke width, so the old two-tier radius (`i % 3 === 0 ? 1.1 : .8`) becomes one **radius of 1.3 units** (costume review row 3: at least 1.3).

**Owner decision after Batch 3 (item 3): the stars' places.** `BACKGROUND_STARS` is a frozen list of 30 points, not `scatter(4417, ...)`: a best-candidate scatter (seed 5309) with the clearances listed in the comment in `place.ts`. At 360 x 640 the visible sky is x 0 to 600 (15 stars), at 1280 x 800 x −500 to 1100 (28), at 1920 x 1080 and 3840 x 2160 x −589 to 1189 (30), at 1470 x 1390 x −229 to 829 (22). The sun and the warm band are drawn behind all three hills (item 4): the glow band no longer lies over the far and middle hills.

**Why background stars may ship (costume review row 3, 2026-11-25).** They are sky surface. They carry no light and no state, on the same ground on which `room-art` accepted the window's sky dots and the Place's 30 stars. They are fixed, with no twinkle and no motion. The earlier justification, "lit by the sky's light and the moon", is withdrawn. The owner approved the rewording (resolved): R4.1 now reads "sky surface, carrying no light and no state", and R12.2 lists the background stars as that exception instead of as a lit setting.

**Contrast arithmetic (R4.1: at least 1.3:1 and below 2:1).** `--sky-star` `#dfe8ff` has relative luminance 0.806 (the earlier 0.72 was low). The sky behind the stars is not `#070a11` (that is the hills' colour) but the published `cw-place-sky` gradient (`#0d1424` at y −600, `#1a2540` at y 19, `#2f3f66` at y 284), so the stars' field, y −420 to 164, runs from `#11192c` to `#253355`. A star at opacity o over sky luminance Ls has luminance Ls + o × (0.806 − Ls) and contrast (that + 0.05) / (Ls + 0.05). **Background star opacity: 0.065** (`.p-stars { opacity: calc(0.065 * (1 - var(--dawn))); }`, replacing today's `calc(1 - var(--dawn))`). It gives 1.86:1 at y −420 (the darkest sky behind a star, star luminance about 0.068), 1.74:1 at y 19 and 1.60:1 at y 164, and 1.91:1 over the top stop `#0d1424` alone (star luminance 0.059, the reviewer's target L ≈ 0.05 to 0.06). All lie inside the band, at least 0.09 under 2:1 and 0.30 over 1.3:1. (The first draft's 0.05 gave 1.46:1 to 1.66:1, inside the band but at its faint end.) **State stars** are drawn at full strength, with their own rule `.p-state-star { opacity: calc(1 - var(--dawn)); }` on each circle (no extra group): 10.2:1 (y 164) to 14.3:1 (y −420) against the sky, at **radius 2.6 or 3.0 units** (`i % 3 === 0 ? 3 : 2.6`), at least 2 × the background radius of 1.3, as R4.2 requires. Today's stars draw at full opacity, so this dims the background stars about 15× (1 / 0.065); that is a deliberate consequence of R4.1, not a regression.

**Risk (R4.1): the background stars may still read as empty at 1× on the phone.** At 360 × 640 (scale 0.6) a radius-1.3 star is about 1.6 CSS px across at opacity 0.065, inside the approved band but faint. The Batch 2 checkpoint judges the empty-history graveyard at 360 × 640 at 1× (R2.14: a composed scene, no blank band). The owner decided not to relax the band now (resolved). The Batch 2 checkpoint shows the owner the empty graveyard at 1× on the phone (360 × 640), and the owner decides then whether R4.1's band changes; that is a requirements change, and this design does not widen the band on its own.

**Moon: place and phase drawing (R4.10 to R4.12, accepted with conditions 2026-11-25).** Position `{ cx: 460, cy: 70, r: 22 }` in room units (disc x 438 to 482). It is 39 units from the tower's left edge (x 521), and the frozen state-star positions exclude a disc around (460, 70) through the avoid list described above. Eight phases, drawn as one `<circle>` with a `<mask>` rect whose terminator offset follows `--moon-phase` in discrete steps (`calc(var(--moon-phase) / 7 * 44)` room units of reveal, from a thin crescent at 0 to the full disc at 7). The phase changes at most once per day and per page load, so no sweep transition is specified. Lit part fill `#e8e4d8` (ivory, exact luminance 0.776). The sky behind the moon at y 70 is `#1e2a47` (0.024), so the contrast is (0.776 + 0.05) / (0.024 + 0.05) = 11.2:1, over the 3:1 floor even at the thinnest crescent. (The earlier 15.7:1 was measured against `#070a11`, the hills' colour, not the sky behind the moon.)

**Costume review conditions (row 1, 2026-11-25).** C3: the 8 phases must be distinguishable at 1× on the phone. At scale 0.6 the disc radius of 22 units is about 13 px and one reveal step (44 / 7 ≈ 6.3 units) is about 3.8 px. **Rule (owner's answer, resolved):** the Batch 2 screenshots judge it at 1× at 360 × 640. IF two neighbouring phases cannot be told apart, THEN the disc is enlarged first (the position box above reserves room, and the state-star avoid disc and the tower distance are re-checked for the larger radius). ONLY IF enlarging fails, the moon draws five phases (0 days, 1 to 2, 3 to 4, 5 to 6, 7): `moonPhase` keeps returning the exact count 0 to 7, and a pure `moonStep(count)` maps it to the drawn phase, so the hidden text equivalent (C2) still gives the exact count. This is the same order as R4.10. Advisory: the graveyard moon stays ivory `#e8e4d8` with no glow, while the window moon is blue-white `#dfe6f2` with its own cool glow (D6), so the two do not read as one object.

`moonPhase(history, now, dayKeyOf): 0..7` pure function in `src/graveyard/sky.ts`:

```ts
export function moonPhase(history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn): number {
  const days: string[] = [];
  let key = dayKeyOf(now);
  for (let i = 0; i < 7; i++) {
    days.push(key);
    key = previousDayKey(key); // one local calendar day back, never now - i * 86_400_000
  }
  let count = 0;
  for (const day of days) if (history.some((e) => e.outcome === "burned-out" && dayKeyOf(e.endedAt) === day)) count++;
  return count; // 0..7, monotone in the completed-day count (P3d)
}

/** "YYYY-MM-DD" to the previous calendar day. Integer arithmetic in the proleptic Gregorian calendar; reads no Date. */
export function previousDayKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  if (d > 1) return fmt(y, m, d - 1);
  if (m > 1) return fmt(y, m - 1, daysInMonth(y, m - 1));
  return fmt(y - 1, 12, 31);
}
// isLeap(y) = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0); daysInMonth(y, m) from a 31/30 table, February 28 or 29.
// fmt pads the year to 4 digits and the month and day to 2, the format of localDayKey.
```

**C1 (costume review row 1, a bug fixed here).** The first draft built the 7 days as `dayKeyOf(now - i * 86_400_000)`. Across a DST change a local day is 23 or 25 hours long, so that can repeat one local day and skip another, and 7 of 7 becomes unreachable. The 7 keys are now walked back by calendar day from `dayKeyOf(now)` with the pure `previousDayKey` (no Date reading in the pure file, so `sky.ts` keeps its purity test). The keys are strictly decreasing, so they are always 7 distinct days and the `Set` is gone. `previousDayKey` costs about 150 bytes and no element.

**C2 (costume review row 1): a text equivalent of the moon.** The Place is `aria-hidden`, so the moon's state (completed days in the last 7) does not reach assistive technology. Check of R12 and its neighbours: R12.6 keeps the accessible names, R1.8 keeps the five description lines of each item, and R2.10 keeps the headings and group names, so no existing criterion supplies this text. Decision: one visually hidden sentence, for example "{n} of the last 7 days kept a watch to the end", in a `span` inside the graveyard view, referenced by `aria-describedby` from the existing graveyard group (no new focusable element, R12.6). The wording must be added under `STRINGS.graveyard` (R12.8) as one entry, `moonText`, in the Batch 2 build task, with a unit test that the sentence is present and correct for n from 0 to 7. Cost: about 100 bytes and 1 element. **Approved by the owner (resolved):** R12.6 now allows exactly this one added visually hidden sentence on the graveyard group, with its text under `STRINGS.graveyard`. R1.8 covers each item's name and description lines, and R2.10 covers the headings and group names; neither mentions a group description, so neither contradicts it and neither changed.

**Falling-star fallback (R4.11).** If `costume-reviewer` refuses the graveyard moon: drop the `<circle class="moon">` and its mask entirely (0 bytes/elements beyond what Batch 2's baseline already removed by merging the 30 stars into one path — net Batch 2 element delta becomes −12 −3 = −15 instead of −12, see D9 cost table's moon row), keep the lamp, stars and Dawn glow unchanged. The decision is recorded in the Batch 2 checkpoint note, not re-designed.

**Sun placement and glow band (R5.2, R5.4).** Sun disc `{ cx: 300, cy: HORIZON_Y - 10, r: 26 }`. Distances (R5.4 asks for at least 120): to the tower centre (540, ~140 mean body y) `hypot(240, 74) ≈ 251`; to the moon (460, 70) `hypot(160, 144) ≈ 215`; to the return control (60, 847.5) about 650. Glow band: a `<linearGradient>` stop pair whose top stop sits at y `HORIZON_Y - 60 = 164`, the same technique as the existing `cw-place-ground` and `cw-haze-ramp` gradients in `placeSvg`, with a warm stop (the published `--dawn-warm` token). The upper sky (y below 104) stays within 5% relative luminance of night by construction: the glow band is a separate, additively composited element in the 164 to 224 band, not a recolouring of the sky gradient (`cw-place-sky`). Costume review advisory 6 (2026-11-25): the sun and the glow band show one state, completion, as two parts of one element; under reduced motion the sun is a still disc at its final position.

Byte/element estimates: R3 **+1.8 kB / +5** (lamp glass recolour via existing classes, one beam polygon, tower reposition is a coordinate edit not a new element); R4 **+1.6 kB / −12** (30 circles → 1 path = −29, +1 path, +12 state-star circles, +3 moon elements (disc, mask rect, defs), +2 falling-star elements only while playing, net at rest: −29+1+12+3 = −13, requirements estimated −12, within rounding of the falling star's at-rest 0 contribution); R5 **+1.0 kB / +4** (sun disc, glow gradient stop group counted as defs, not drawn elements beyond the 1 circle + reused gradient).

### D4. Falling star (R4.4–R4.9, Q2)

**Played key owner and update point (`main.ts`).** As shown in 1.1: `playedKey: SessionKey | null`, a `main.ts` module-scope `let`, initialised by `initialPlayedKey(state)` before the render loop starts, and updated inside `changeView` (the same function that already handles `view` transitions) at the point the view becomes `"graveyard"`:

```ts
const changeView = (input: ViewInput): void => {
  const result = viewStep(view, input);
  if (result.view === view) return;
  view = result.view;
  if (result.view === "graveyard") {
    const elig = eligibleSessionKey(state.history, Date.now(), localDayKey, playedKey);
    if (elig !== null) playedKey = elig; // R4.6: set whether or not the animation ends up playing
  }
  ui.announce(...); drawGraveyard();
  ...
};
```

`eligibleSessionKey(history, now, dayKeyOf, playedKey): SessionKey | null` and `initialPlayedKey(state: State): SessionKey | null` are pure functions in `src/graveyard/falling-star.ts`:

```ts
export type SessionKey = readonly [startedAt: number, endedAt: number];

export function sessionKeyOf(entry: HistoryEntry): SessionKey {
  return [entry.startedAt, entry.endedAt];
}

export function initialPlayedKey(state: State): SessionKey | null {
  const last = state.history.at(-1);
  if (state.phase === "burned-out" || last === undefined) return null;
  return sessionKeyOf(last);
}
// R4.7 keys on the restored PHASE: unset when state.phase is "burned-out" (that completion
// was already seen before the reload), otherwise the last history entry's key.
// An empty history is also null (no session to replay).

export function eligibleSessionKey(
  history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn, playedKey: SessionKey | null,
): SessionKey | null {
  const last = history.at(-1);
  if (last === undefined || last.outcome !== "burned-out") return null;
  if (dayKeyOf(last.endedAt) !== dayKeyOf(now)) return null;
  const key = sessionKeyOf(last);
  return playedKey !== null && playedKey[0] === key[0] && playedKey[1] === key[1] ? null : key;
}
```

**Streak path and duration.** A single `<path class="falling-star">` added to the Place only while playing (R4.9: "at most 2 elements counted... while it plays" — the streak path plus a glow `<circle>` at its head, 2 elements), animated from a fixed start point in the upper sky (`{ x: 80, y: -100 }`, chosen clear of the moon/tower/state-star box) to the position of today's newest state star (the state star at index `min(todaysCount, 12) - 1` in `STATE_STAR_POSITIONS`). Duration: **1.5 s** (midpoint of 1.0–2.0 s), starting within 400 ms of the view appearing — implemented as a CSS `animation-delay: 0ms` on an element whose presence is itself gated by `main.ts`/`view-dom.ts` adding it to the DOM at the same frame the view opens (R4.6's "opens with an eligible session"), so "starting within 400ms" is satisfied by starting immediately (0 ms ≤ 400 ms) rather than needing a separate timer.

**Still halo under reduced motion (R4.8).** While the opening that triggered eligibility remains open and reduced motion is requested, the newest state star gets a `data-halo` attribute (set alongside `--state-stars`, cleared when `view !== "graveyard"`), styled with a wider, softer glow (`filter: none` — no blur filter per the budget's forbidden-filter rule; instead a second, larger, low-opacity circle underneath, which is already the existing halo technique the room scene's `.halo` gradient circle uses) instead of a streak. No element is added at rest when motion is allowed and the halo is not shown; the halo circle is only present while `data-halo` is set, same at-most-2-elements accounting as the moving streak.

Byte/element estimate folded into D3's R4 line above. Costume review (2026-11-25, advisory 7): the falling star passes, and Q2 (the Played key in `main.ts`) is accepted.

### D5. Candle (R7)

**Drip follow-up, 2026-11-25.** The full runs are 62, 82 and 50 room units in mark order (78, 62 and 50 since task 23, 2026-11-28: the oldest drip is the longest; R7.11). Their top edges follow the wax rim and their narrow necks widen into rounded cubic beads. The wax fill shades one edge. A drip switches to an extended narrow run when its full length plus the 6 CSS px clearance no longer fits at 1280 x 800. The matching foreground dish arc clips the run, including when no wax remains above the dish. The clearance uses the shallowest near-rim point across each bead's width. The two candle-top captures show all three full drips 15 seconds after the third mark. **Correction, 2026-11-25, round 5 (owner correction D).** The per-drip switch read its limit with typed `attr()` from `data-compact-limit` and `data-landscape-limit`, which only Chromium supports, so in Firefox and Safari the property was invalid and the clip failed. `room.ts` now exports `DRIP_LIMITS`; `render.ts` writes them once through its guarded `write()` as `--drip-N-compact` and `--drip-N-landscape` on the scene root, and `scene.css` picks one per drip by `[data-landscape]`. The data attributes are gone. `budget.test.ts` checks that no stylesheet uses `attr()` with a type or a unit.

**Flame correction, 2026-11-29 (task 24).** The last-minute (guttering) flame's `ragged` outline, `RAGGED_FLAME_D` in `room.ts` for both the amber and the blue copy, is drawn with curves only: a lean to the right with two soft tongues (tip (309, 346), the lower one about (291, 362), a smooth valley at (300, 374)), base (300, 460), replacing a top of straight segments that showed three sharp spikes.

**Amendment, 2026-11-25 (owner decisions 1 and 2; supersedes the near-rim and compact-seating proposals below).** The side drips sit at x 276 and 324 with 16-unit beads flush with the body (x 268 and 332). The front drip is 14 units wide at x 298. Landscape: the dish's near rim is a front wall from the arc `M229 862 A71 6` (top y 868 at the centre) to y 887, 19 units (15.2 CSS px at 1280 × 800, R7.5 at least 14); the rim ellipse is `cy 862, rx 71, ry 6`, the recess `cy 862.4, rx 60, ry 4` (wider than the 64-unit wax, seen behind the candle); a contact shadow `cy 888.4, rx 75, ry 1.4` in `--set-dish-in` at 0.9 lies on the table below the wall; the table face ends at y 899.9. The visible wax measures 53.55% of the viewport at 1280 × 800 (R7.7 floor 53.0%; it was 54.7%). Compact: `HOLDER.rim` `cy 888.5, ry 2.5`, `HOLDER.inside` `cy 888.9, rx 54, ry 1.8`; a near rim from the arc `M238 888.5 A62 2.5` (top y 891) to the floor line, 9 units (12.4 CSS px at 1470 × 1390, R7.6 at least 10); the visible wax foot rises 4.6 units (0.43% of the height at 360 × 640, 0.46% at 1470 × 1390). The compact dish stands on the floor line, so the wax reaches it and the near rim must too; what lies directly below it is the time band's top edge, so the compact dish has no contact shadow. Both near rims are filled with `--set-frame-hi`, the brightest published setting stop; no token was added.
**1× measurements at the five reference viewports (R7.8).** Recorded at implementation time by the browser checks named in R13.6; this design fixes the *geometry* (the near rim's visible-height target and the recess) so the measurement task has a concrete target: near rim height at 1280×800 must be ≥10 CSS px (R7.5's 2.5×-today floor; today's measured sliver is unspecified in the codebase comments beyond "a thin sliver" — visual-polish's D2 table records the dish's near rim covering "about 2 units of wax at the centre," i.e., roughly 2×0.8(scale at 1280×800)=1.6 px today, so the 10 px floor requires roughly a 6× increase in drawn height, achieved by growing the near-rim path's vertical extent from the existing `DISH_FRONT` path's `A71 8` ellipse radius-y of 8 to **14** room units (`A71 14`), which at 0.8 scale draws 11.2 px, clearing 10).

**Compact seating (R7.6).** `HOLDER = { x: 238, w: 124, y: 886, h: 14, ... }` (unchanged rectangle) gets the same three elements the landscape composition has (near rim over the foot, curved wax-to-dish line, inner recess) scaled to its 124×14 box: new `h-front-compact` path mirroring `DISH_FRONT`'s contour at 124-unit width instead of 142 (71×2), ellipse rx scaled `124/2=62` (vs 71), ry kept proportional at `14/16×8≈7` for the compact dish's shallower 14-unit depth (vs the landscape dish's implied deeper profile).

Byte/element estimate: **+1.5 kB, +4 elements** (one compact near-rim path + mask-pair, matching the existing landscape `h-front`/`h-front-night` pair; recess line is a path edit to `h-lip`, no new element there).

### D6. Window and moon (R8)

**New landscape window rectangle (R8.1, R8.2).** `LANDSCAPE_WINDOW` (`constants.ts`, today `{ x: 105, y: 24, width: 120, height: 125 }`) becomes the adopted frame `{ x: 10, y: 44, width: 152, height: 172 }`, which clears R8.1's 150 × 170 floor by 2 × 2 units. Its guard is `{ x: 7, y: 38, w: 161, h: 184 }`. The viewport top is room y 0 at the three landscape sizes (1280 × 800, 1920 × 1080, 3840 × 2160; D1 table), so the frame has 44 units of wall above it and the guard has 38. The earlier candidate of a larger frame at x ≈ 4 (so that the glass alone is 150 × 170) is rejected: its guard would end near x 168, 6 units from the column guard at x 174.

**Landscape remap in CSS.** The window is drawn once in compact coordinates (frame, glass mask and sky at x 240 to 360, y 50 to 260) and remapped in landscape by `.candle-scene[data-landscape] :is(.frame, .window, .stars)` in `scene.css`, today `transform: translate(-135px, 24px) scaleY(calc(125 / 210)) translateY(-50px)` (to 105, 24, 120 × 125). It must change to map the same source box onto the new frame: `transform: translate(10px, 44px) scale(calc(152 / 120), calc(172 / 210)) translate(-240px, -50px)` with `transform-origin: 0 0`. The x scale is no longer 1, so anything drawn in those groups that must stay round (the window moon) is drawn outside the remapped groups and positioned through the same mapping (`windowMoonPosition` returns compact coordinates, and a landscape flag applies the matrix above). The first Batch 3 task re-derives and verifies this rule against the real `room.ts` markup, as listed under "Not yet checked".

**Compact window.** Unchanged geometry (`120 × 210` at `x:240,y:50`); R8.3 requires only that the window moon work inside it, which is a CSS/property concern (D below), not a geometry change.

**Guards updated (R8.2, R13.5).** `LANDSCAPE_WINDOW_GUARD` becomes `{ x: 7, y: 38, w: 161, h: 184 }` (measured, see Ghost placement section). `LANDSCAPE_COLUMN_GUARD` is unchanged (`{ x: 174, y: 160, w: 252, h: 740 }`) since the candle column does not move.

**Window moon arc (R8.4, R8.5, Q3 accepted with conditions 2026-11-25).** Accepted state: progress. The arc is a straight diagonal inside the glass (compact glass: the two right panes span x 282 to 352, y 58 to 250; landscape through the remap above). Endpoints: start `{ x: 258, y: 210 }` (lower left, near the sill), end `{ x: 342, y: 70 }` (upper right). Position: `moonX = start.x + (end.x − start.x)·t`, `moonY = start.y + (end.y − start.y)·t`. **Condition A (costume review row 2):** the moon carries no information the candle and the time text do not: `t = 1 − waxFraction` repeats the wax height, so it is a second view of the same state and nothing else may drive it.

- **lit and paused:** `t = clamp(1 − waxFraction, 0, 1)`. `waxFraction` freezes while paused, so the moon holds its progress without extra state.
- **idle:** `t = 0`.
- **snuffed (R8.5 decision):** `t = 0`. `waxFraction` in `src/engine/selectors.ts` returns 0 for every phase other than `lit` and `paused`, and `sceneModel` reads only `phase`, `timeLeftMs`, `waxFraction` and `isBreak` (a snuffed candle draws as a stub). The state therefore does not expose the progress at the snuff through the selectors the scene may read, so R8.5's fallback branch applies: the snuffed window moon shows at the start of its arc. Known simplification (costume review row 2, advisory): snuffed shows t = 0 like idle, so the moon does not tell an idle room from a snuffed one; the candle stub and the graveyard already do. Exposing it would need a new selector or a model field, which this spec does not add (R12.7).
- **burned-out:** the moon sets: `moonY` goes to 265 (below the sill, `250 + 10 = 260`) and `opacity: calc(1 - var(--dawn))` fades it, as `.stars` does today.

**Fallback (R8.6; it also passed the paper review and is kept in case the Batch 3 screenshots overturn the verdict).** Moon fixed at `t = 0` (the start position) in every phase except `burned-out`, where it sets via the same `sillY`/opacity rule. This is a strict simplification of the above (drop the `t = clamp(1-waxFraction,0,1)` formula, keep `t=0` always-except-dawn), so no additional geometry is needed beyond what's already specified — the fallback reuses the same start/end/set constants, just skips the interpolation.

**Custom property and layout discipline (R8.7, R8.9).** `--moon-x`, `--moon-y` written by `scene/render.ts`'s existing guarded `write()` helper (only on change, condition B), after quantising each value to the nearest 0.5 room unit (`Math.round(v * 2) / 2`; the arc endpoints 258, 210, 342 and 70 are already multiples of 0.5, so the quantised moon still reaches both ends and stays inside the glass; that is 280 half-unit steps in y and 168 in x over a whole session, so at most about 450 writes, about one every 0.7 s in a 5-minute session and one every 12 s in a 90-minute one), consumed by a CSS `transform: translate(var(--moon-x)px, var(--moon-y)px)` or by `cx`/`cy` attribute-style custom properties on an SVG `<circle>` (same pattern as `--wax-height` etc. driving `transform` in `scene.css`) — causes no layout reflow (`transform` only) and no filter on a repainted group (the moon's glow is a static radial gradient fill, not a CSS `filter`). Disc fill **`#dfe6f2`** (condition C; exact luminance 0.787), a cooler blue-white than the graveyard moon's ivory `#e8e4d8` and the wax's `--wax-ivory` `#efe6cf`, so it is not confused with the wax or the ghosts. Against the pane's bottom stop `--window-night` `#0d1424` (0.007) it is (0.787 + 0.05) / (0.007 + 0.05) = 14.7:1, and against the top stop `--window-moon` `#1a2540` (0.019) it is 12.1:1; both clear 3:1. (The earlier 13.5:1 used 0.013 for `#0d1424`, whose luminance is 0.007.) Glow (condition D): a radial gradient of `#dfe6f2` at 0.22 alpha falling to 0 at twice the disc radius, clipped to the glass so it never leaves the pane (R8.9). It is the glow circle already counted below; the graveyard moon has no glow. Time text's existing WCAG AA contrast is unaffected because the moon sits inside the window pane, spatially disjoint from the time-text zone (`y ≥ 900`).

Byte/element estimate: **+1.5 kB, +4 elements** (moon disc, glow circle, sill-mask rect, arc-path/defs if needed — matching requirements' line).

### D7. Door and room shelf (R9, R10)

**Door's new rectangle and shape (R9.1–R9.3).** Current `DOOR_RECT = { x: 20, y: 805, w: 80, h: 85 }` (ratio 1.06:1, far under the required 2:1). New landscape/default: `{ x: 20, y: 750, w: 75, h: 150 }` (ratio 2.0:1, exactly meeting R9.1's floor; bottom at `750+150=900=FLOOR_Y`, satisfying R9.2 with zero gap). Compact fallback (R13.5's named first fallback is "omit the room shelf", its *second* fallback is "reduce the Door toward a floor of 120 high" — per the Ghost-placement section 2.2's verdict below, **no fallback is needed**: the measured minima hold with the full 75×150 Door at every reference viewport, including compact). Shape: the arch radius grows from the old `r:40` (half of 80 width) to `r: 37.5` (half of 75 width), arch height-to-straight-run ratio recomputed so the door still "reads as a doorway" — straight jamb run = `150 - 37.5 = 112.5` units (vs. old `85-40=45`), a much taller doorway silhouette consistent with R9.1's intent. `DOOR_WOOD.arch` becomes `{ x: 20, y: 750, w: 75, h: 150, r: 37.5 }`; `archPath`'s straight run ends at the tangent points, y `750 + 37.5` = `787.5` (top plus r), and the jambs run straight from there down to the floor line 900 (an earlier draft of this text said `V862.5`, which is 900 minus 37.5 and would make a 75 × 75 Door; that was wrong). As shipped in `DOOR_WOOD` (`src/scene/setting.ts`): hinges at y 781.5 and 826.5, latch `{ x: 71.5, y: 832, w: 18, h: 17, rx: 2 }` centred at y 840.5.

**Correction, owner Door correction (as shipped).** The Door has a stone arch surround in wall tones, and no light outline. While a session runs it carries a dark iron bar on two brackets; when it is usable the bar is gone and an amber handle shows. **Closed (owner decision, accepted as built; R9.5 amended):** the planks and the arch are lit like the wall and need no fixed contrast against it. Measured under real light: the Door against the wall 1.17:1 to 1.75:1, and the bar against the planks 1.22:1 to 1.42:1. The Door is identified by its amber handle (at least 3:1 against the planks when usable), its barred or unbarred shape, the unchanged focus outline, its accessible name, and the forced-colours border and bar.

**Threshold (R9.2).** `threshold: { x: 20, y: 895.5, w: 75, h: 4.5, highlightY: 896.2 }` (bottom-aligned to 900, same 4.5-unit height as today, width matching the new 75).

**Correction, owner correction after deployment, 2026-11-27 (Door seating).** The Door runs from y 734 to y 884 (`DOOR_RECT = { x: 20, y: 734, w: 75, h: 150 }` in `src/ui/layout.ts` and `src/graveyard/geometry.ts`), so its foot stands on the top of the floor strip (`TABLE.y` = 884), not on the floor line (900). `doorWood()` is drawn before the table group, so the floor strip is in front of it and no Door pixel lies over the strip. The threshold is the same stone step in the wall's stone tones: `{ x: 20, y: 879.5, w: 75, h: 4.5, highlightY: 880.2 }`, its bottom at y 884. The arch (y 734, tangent points at 771.5), the planks, hinges (765.5, 810.5), latch (y 816), bar (819 to 829), brackets (814 to 834), plank fibre and the arch-surround courses (799, 822, 845, 868) all moved up 16 units. The amber handle's offset (85 units) is relative to the Door button's top, so it moved with it. The hit area (`button.door::before`) is centred on the Door, unchanged. The return control keeps its own rectangle from `shelfFrame` and shares only `DOOR_RECT.x` (its y does not depend on the Door). The compact lift rule is unchanged; with the foot 16 units higher it is 0 over 320 to 450 x 540 to 600 and at the five reference viewports, and the largest lift over 320 to 1500 x 320 to 1500 is 8.9 CSS px at 912 x 320. **Guard.** `DOOR_GUARD` is explicit, `{ x: 10, y: 739, w: 95, h: 155 }`: its top stays at 739 so no ghost anchor moves, its sides are 10 outside the Door and its bottom is 10 below the Door's foot (894). The guard's top is 5 units below the Door's top, which is what "a clearance of about 5 units above the Door" means here; it is not a guard around the apex. P1 and P2 hold their recorded minima at the five reference viewports. Measured: compact area gap 4, guard clearance 3, inset 1 (360 x 640; 161 at 1470 x 1390); landscape area gap 8, guard clearance 1, inset 1. At 360 x 640 and 1470 x 1390 the nearest ghost area (anchor [73, 685], area x 25 to 121, y 634 to 736) overlaps the Door's rectangle by 2 units at the arch's apex; at the landscape viewports the nearest is 22 units away.

**Guards (R9.6, R13.5).** New Door guard `{ x: 10, y: 739, w: 95, h: 171 }` (the prompt's measured value: `DOOR_RECT.x - 10, y - 11, w + 20, h + 21`, confirmed as `{20-10, 750-11, 75+20, 150+21}` = `{10, 739, 95, 171}`, matching exactly).

**Room shelf rectangle (R10.1, R10.3).** Landscape: `{ x: 185, y: 62, w: 110, h: 40 }`, guard `{ 181, 58, 118, 48 }` (both given/measured). Compact: `{ x: 14, y: 164, w: 110, h: 40 }`, guard `{ 11, 161, 116, 46 }` (given/measured). Both sit inside the window's light field: landscape shelf at y 62–102 is within the new window frame's own y-range (44–216 post-frame-top), i.e., lit by the window per R10.1's "inside the window's light field." Stub cap 4 (`DEFAULT_LIMITS.K`, unchanged), overflow text reuses `STRINGS.graveyard.more` (superseded by the owner correction 2 below: no overflow text is drawn in the room) (R10.2, "no new string" — this is the *room's* shelf, a new UI surface, but R10.2 explicitly forbids adding a string, so the room shelf's overflow count reuses the same `more: "+{n} more"` template already in `strings.ts`).

**Correction, owner correction 2 (room shelf look).** The shelf is drawn larger inside the same rectangle and guards (no guard or anchor changes). Compact units: board top face y 189 to 192, front edge 192 to 198, two tapered iron brackets 198 to 204 (one path), board 96 wide from x 14; four stubs 14 wide on a pitch of 20 from x 18, 21, 18, 20 and 19 high (18 units is 10.8 CSS px at 0.6), each its own path filled with the candle's `cw-wax-grad` (ivory and shade), one wick path above them. The `.sh-more` text, its CSS and its `render.ts` write are removed; the count beyond 4 is not written in the room. `--stub-wax` is dropped. The clip is `inset(0 calc(585px - min(n, 4) * 20px) 0 0) view-box`. Margins to the guards: 3 (left), 3.75 (top, the wick's round cap), 3 (bottom) compact; 4, 4.75, 4 landscape; 17 and 18 on the right. Maximum-content elements 488 (scene 236).

**Re-solved ghost anchors — see section "Ghost placement" below**, which is the authoritative, measured source for every number in this decision that touches `src/ghosts/`.

Byte/element estimates: R9 **+1.2 kB / +3** (lintel/jamb/threshold are path edits to existing elements except the threshold highlight, which is already present — the +3 covers the taller silhouette's extra joint/fibre detail lines needed so a much taller door doesn't look stretched); R10 **+1.8 kB / +13** (board, front edge, 4 stub wax + 4 wick = 8, 2 iron straps, 1 overflow text, 1 shadow — matches requirements' "Board, front, 4 × 2, text" note, 2(board+front)+8(4×2 stub parts)+2(iron)+1(text)=13).

**Costume review conditions (2026-11-25, advisories 4 and 5).** Room-shelf stubs (R10): the wax tone is `#d9cdae` (new token `--stub-wax`), between the main candle's `--wax-ivory` `#efe6cf` and `--wax-shade` `#cfc2a2`, so a stub is not the candle. A stub has no glow and is lit by the window's light at every level; a near-dark stub at snuffed is acceptable. Door (R9): no `transition` on the Door in any mode (not only under reduced motion), and the taller Door (75 × 150) and its threshold stay inside the light field; the Batch 3 review checks both.

### D8. Wall stripes (R11)

**Cause (measured, confirmed Chromium 1920×1080 and 3840×2160).** Vertical stone joints from non-adjacent courses line up because `setting.ts`'s `build()` only enforces staggering between *adjacent* courses (`staggered(courses[courses.length-1], c, 30)`) and between the first and last course (the wrap-around check), never between a course and any other non-adjacent course. Over the 960-unit tile repeat, this lets courses 0, 4 and 6 (for example) share near-identical joint x-positions within 6 units, and the 960-unit repeat then stacks that coincidence at every `WALL_ORIGIN_X + 960k` offset, producing a visible faint vertical band. Evidence (as measured and supplied): tile x 135–141 joints in courses 0, 4, 6; tile x 374–386 in courses 3, 5, 7; tile x 764–771 in courses 3, 5; repeats land at room x −1096, −136, 824, −471, 489; a 6–8 px column at x≈824 (px 1519–1531 at 1080p) shows in rows y 100, 450, 600, 750. Isolation: hiding `.wall-stone` removes the columns; hiding `.wall-veil`, `.win-edge`, `.night` does not — confirms the stone pattern itself, not a lighting gradient, is the cause.

**Detection threshold (R11.2).** A stripe is defined as: column band wider than 2 CSS px, spanning ≥50% of visible wall height, mean luminance differing from both neighbours by ≥1.5%, not coincident with a `wallBlocks`-listed joint. Checked by the browser test over the outer 25% of visible width on each side at 1920×1080 and 3840×2160.

**Fix.** In `build()`, after the existing adjacent-course and wrap-around checks, add a non-adjacent stagger check at a smaller gap (adjacent courses need ≥30-unit separation; non-adjacent courses only need enough separation to break *visual* alignment, a much smaller threshold):

```ts
if (courses.length > 0 && !staggered(courses[courses.length - 1]!, c, 30)) continue;
if (courses.length === COURSE_COUNT - 1 && !staggered(c, courses[0]!, 30)) continue;
if (courses.some((o) => !staggered(o, c, 12))) continue; // new: every earlier course, gap 12
```

Gap **12** is confirmed to build for the shipped seed (`WALL.seed = 20261204`) and cuts worst aligned-joint coverage from 40.1% to 15.1% of tile height (gap 10 → 24.4%; gaps 11/13/14/18 fail to build for this seed — the design records that 12 is seed-specific and must be rechecked if `WALL.seed` ever changes). This re-rolls the entire wall layout (every course's block widths/positions are regenerated under the stricter constraint), so: (a) every screenshot showing the wall is retaken (R13.7's full-inventory rule at the Batch 3 checkpoint already requires this); (b) the room-art numbers pinned to the old seed's output — block counts 12/11/11/6/2, accent share 19%, joint/board contrast property P14 — are re-measured against the new layout and the steering docs (`room-art` references) updated if any number shifted. The one-tone column of up to 3-of-8 courses (room-art E3) is noted as a **residual** effect not separately measured by this fix; it may still contribute a faint, non-joint-aligned tonal band, which is out of R11's defined "stripe" (R11.2 excludes bands coincident with a listed joint, but a same-tone run across non-adjacent courses is a different, tone-based effect, not a joint-based one — R11 only commits to removing the joint-alignment cause, consistent with R11.3's instruction to keep "the existing wall contrast checks" rather than add a new tone-distribution check).

Byte/element estimate: **+0.2 kB, 0 elements** (one added line inside `build()`; the generated tile data size is unchanged because `wallTile()`'s output shape is the same, only the chosen `widths()`/offsets differ). Costume review (advisory 8, 2026-11-25): this is a setting-only fix. Re-measure the pinned `room-art` numbers and retake every screenshot that shows the wall (`candle-*`, `controls-*` and `ghosts-*`).

### D8A. The burned-out room at dawn (R11A)

Three changes to what the room draws from `--dawn` and the phase. `sceneModel`'s `dawn`, `dawnFor` and the window shaft do not change (R5.6, R11A.7).

**Time band (R11A.1, R11A.2).** Today `.zone-rest` fills `--zone-bg-darkest` (`#080b12`) and `.zone-dawn` fills `--zone-bg-brightest` (`#4b4358`) at `opacity: var(--dawn)`, with a matching drop shadow. Both `.zone-dawn` rules and the rest band's `(1 - var(--dawn))` shadow fade go away: `.zone-rest` keeps `fill: var(--zone-bg-darkest)` and a fixed short shadow in that colour. `--zone-bg-brightest` is removed with its element in `room.ts`. A faint warm lift is optional: if the costume check wants one, it is a gradient stop in the existing window-shaft element ending at y 900 (`opacity` from `--dawn`, as the shaft already is), never an element over the band. Contrast: the time text sits on `#080b12` in every phase, which is the lowest-luminance case the old handoff already passed, so the AA check only gets easier. Tests that change: `scene.css.test.ts` (the `.zone-dawn` rule checks, the "four handoff colours" test becomes three), `style.test.ts` (the `zone.brightest` contrast case), the room-art handoff e2e checks that sample the band at dawn, and `room.test.ts` if it counts `.zone-dawn`. Estimate: −0.1 kB, −1 element.

**Ember (R11A.3 to R11A.4).** The ember is the existing `circle.ember` in `.head` (`EMBER { cx: 300, cy: 456, r: 15 }`, gradient `cw-ember-grad`, opacity from `--cooling`). New numbers: `EMBER = { cx: 300, cy: 458, r: 6 }`, 12 units across, 3 × the wick's 4 units. The old 14 to 16 radius check in `room.test.ts` becomes `r <= 3 * WICK_WIDTH / 2`. The gradient stops stay. Timing is CSS only: `.candle-scene[data-ember="on"] .ember { animation: ember-fade 10s linear forwards }` with `@keyframes ember-fade { from { opacity: 1 } to { opacity: 0 } }`, and `.ember { opacity: 0 }` otherwise. The 10 s is the CSS duration, so it ends within 10 s without a timer or `now`. The old `--cooling`-driven opacity and its 800 ms transition rule are removed. The ember no longer shows the five-minute break; the break stays shown by what already shows it (the break controls and text), and task 16A.2 greps for other readers of `cooling` before dropping the field from `SceneModel`. If something else reads it, the field stays and only the ember stops using it.

**Which phase change counts.** `render.ts` already keeps the last written value of each field. It also keeps the last phase it applied (module state of the scene, not stored, not an engine field). It sets `data-ember="on"` only when the previous applied phase was `lit` or `paused` and the new one is `burned-out`. The first `apply` after load has no previous phase, so a reload while `burned-out` never sets it, even within 10 s of the end. Any other phase clears `data-ember`. Under reduced motion `.ember { display: none }` (and the attribute is irrelevant), by the existing `[data-reduced="true"]` rule. The ember shows one piece of state: the watch has just ended (the first 10 s of `burned-out` in this page). `costume-reviewer` rules on it (R11A.6). Estimate: +0.2 kB, 0 elements.

**Ghosts at dawn (R11A.5).** `src/ghosts/layer.ts` writes `data-dawn="true"` on the `.ghost-layer` root when the phase is `burned-out` (one attribute, written on change, from the same `apply` input that carries the plan; the layer reads no clock). `ghosts.css` adds:

```css
.ghost-layer { --ghost-opacity-dawn: 0.3; --ghost-stroke-opacity-dawn: 0.55; }
.ghost-layer[data-dawn="true"] .body { fill-opacity: var(--ghost-opacity-dawn); stroke-opacity: var(--ghost-stroke-opacity-dawn); }
.ghost-layer[data-dawn="true"] .drift { animation: none; }
```

Lit values are 0.55 and 0.8. The dawn values are a starting point: task 16A.3 measures the outline against the dawn room behind it and raises them until it holds 3:1, or until 0.3 and 0.55 pass. `animation: none` on `.drift` puts each ghost on its placement anchor (the drift's translation is 0 there), so positions, count, variant, tilt and size are the plan's, unchanged. The fade-in/out of `.ghost` is a different rule and is untouched. The 400 ms opacity transition on `.ghost` is not used for the change; the pale values apply to `.body` directly, so under reduced motion the switch is instant (the layer already sets `transition: none`). `ghosts/purity.test.ts` stays true: the layer takes the phase as an argument. Costume reading: ghosts show this session's distractions, at rest once the session is over. Estimate: +0.2 kB, 0 elements.

**Owner correction, 2026-11-28 (R11A.8).** The `animation: none` on `.drift` at dawn and the costume reading "at rest once the session is over" are replaced: the ghosts stay paler and drift at about one third of the lit speed and one third of the lit distance (a drift of the lit period over a third of the lit translation), still under reduced motion. The new design, with its numbers and the swept-extent check, is recorded in `room-furniture` design D8 when task 13.12 is done. The costume reading becomes "ghosts show this session's distractions, drifting slowly once the session is over".

Total for D8A: about +0.3 kB, −1 element. This is inside the Batch 3 margin of D9 (the table's 144 001 / 453 is an estimate; the measured total at the checkpoint governs).

### D9. Budgets and review (R13)

**Byte and element ledger**, cumulative from the 129 051-byte / 408-element baseline:

| Checkpoint | Bytes | Elements | vs. stop-and-report (145 000 / 465) | vs. ceiling (150 000 / 480) |
|---|---:|---:|---|---|
| Baseline | 129 051 | 408 | — | — |
| After Batch 1 (R7 +1.5kB/+4, R1 +0.3kB/+0, R2 +2.5kB/+8) | 133 351 | 420 | 11 649 / 45 margin | 16 649 / 60 margin |
| After Batch 2 (R3 +1.8kB/+5, R4 +1.6kB/−13, R5 +1.0kB/+4, R6 +1.2kB/+14) | 139 301 | 433 | 5 699 / 32 margin | 10 699 / 47 margin |
| After Batch 3 (R8 +1.5kB/+4, R9 +1.2kB/+3, R10 +1.8kB/+13, R11 +0.2kB/+0) | 144 001 | 453 | 999 / 12 margin | 5 999 / 27 margin |

These revise the requirements' own estimates only in the R4 element delta (−13 instead of −12, see D3) and the R2 row's exact byte figure is unchanged; the running totals above are recomputed from the revised R4 figure (138 951 vs. the requirements' 139 000, a 49-byte rounding difference, and 430 vs. 431 elements, consistent with the 1-element revision). Both batch-2 and batch-3 cumulative totals stay comfortably under the 145 000/465 stop-and-report line, so no stop-and-report is expected, but each checkpoint's *measured* total is what actually governs (R13.2's instruction to record the measured total, not the estimate).

**Costume review adjustment (2026-11-25).** The conditions add about 350 bytes and 3 elements to Batch 2, carried into Batch 3's cumulative totals (the table above includes them): `previousDayKey` about 150 bytes; the hidden moon sentence and `STRINGS.graveyard.moonText` about 100 bytes and 1 element; the tower rim token and rule about 50 bytes; the beam clip wrapper and its clip rectangle about 50 bytes and 2 elements. The star radii and opacity, the moon tints, the glow and the quantised moon write change numbers only and cost nothing. The Batch 3 margin to the 145 000-byte stop-and-report line is now 999 bytes, so the Batch 3 checkpoint reports its measured total before its last task is accepted (R13.2).

**GPU timings.** Measured at each checkpoint per R13.4, extending `scripts/frame-budget.mjs` for case (b) (the graveyard at maximum content: 10 stones, 3 shelves, 12 state stars, beam sweeping, grass stirring). No regression is expected versus the recorded 16.700/16.800 ms baseline, because every new animated element uses `transform`/`opacity` only (beam rotation, grass sway, falling-star translate, moon position via `transform`), matching the budget rule's existing allowance.

**Screenshot and review schedule.** Each batch checkpoint: retake every screenshot affected by that batch's geometry changes (Batch 1 touches `candle-*` wax/dish shots and all `graveyard-*` shots; Batch 2 touches all `graveyard-*` shots again plus adds new lamp/dawn/falling-star captures; Batch 3 touches `candle-*` window-adjacent shots, `controls-*` Door-adjacent shots and adds window-moon captures), record which files were retaken in the task summary, and obtain a `costume-reviewer` PASS for that batch's visible changes before it counts as shippable, per R13.8. At the Batch 2 checkpoint, the empty-history graveyard at 360 × 640 at 1× is shown to the owner, who decides then whether R4.1's background-star band changes (not relaxed now). New captures required by R13.7: graveyard with 1/10/0 stones; graveyard with 3 stones on the phone and the desktop (`graveyard-three-phone.png`, 360 × 640, and `graveyard-three-desktop.png`, 1920 × 1080; they check the centred n = 3 group, compact and landscape); lamp lit-sweeping and lamp-dark; Dawn glow with lit lamp; falling star halo under reduced motion; room shelf with 0/1/5 stubs; window moon at start/half/set. `e2e/screenshot-list.ts`, README and `structure.md` get their counts updated once the final inventory size is known (62 before this spec; 87 in the final inventory, with `ghosts-dawn-desktop.png` and `graveyard-dawn-lit-phone.png` added after the list above).

## Ghost placement (R8.10, R9.6, R9.8, R10.9, R13.5)

A temporary copy of `ghostGuards` and the packing check from `src/ghosts/place.ts` was run against the real `placeControls` with the Batch 3 window, Door and room-shelf numbers substituted for the current `LANDSCAPE_WINDOW_GUARD`/`DOOR_RECT` constants. The copy reproduced the minima below exactly on current constants (i.e., it is a faithful re-implementation of the shipped `ghostGuards`/`planGhosts`, not a new algorithm), so the following are measured results, not estimates.

**Guards.**

| Guard | Rectangle | Notes |
|---|---|---|
| `LANDSCAPE_WINDOW_GUARD` (new) | `{ x: 7, y: 38, w: 161, h: 184 }` | For landscape frame `{x:10,y:44,w:152,h:172}`. |
| Compact window guard | `{ x: 235, y: 44, w: 130, h: 222 }` | Unchanged from `visual-polish`. |
| `DOOR_RECT` guard (both compositions) | `{ x: 10, y: 739, w: 95, h: 171 }` | For `DOOR_RECT { x:20, y:750, w:75, h:150 }`, ratio 2.0, bottom on `FLOOR_Y`. |
| Room shelf guard, landscape | `{ x: 181, y: 58, w: 118, h: 48 }` | For shelf rect `{x:185,y:62,w:110,h:40}`. |
| Room shelf guard, compact | `{ x: 11, y: 161, w: 116, h: 46 }` | For shelf rect `{x:14,y:164,w:110,h:40}`. |

**Window-frame choice.** Two candidates were weighed: (a) keep the frame at `{x:10,y:44,w:152,h:172}` (glass stays whatever fraction of that the pane-mask already carves out); (b) grow the frame to ~12 units larger and shift to `x≈4` so the *glass itself* is at least 150×170. Candidate (b) ends its guard at x≈168, leaving only 6 room units to the column guard at x=174 — tighter than this design is comfortable committing to given every other landscape guard margin in the codebase runs ≥8 units. **Decision: candidate (a)**, the unchanged `{x:10,y:44,w:152,h:172}` frame with its guard `{x:7,y:38,w:161,h:184}}`, which already clears R8.1's 150×170 floor on the *window* as a whole (R8.1 does not name the glass separately) and preserves the wider margin to the column guard.

**New ghost anchors.** Only landscape slot 0 moves (x: 315 → 385); the landscape table's other 11 slots and the full portrait table are otherwise identical to `visual-polish`'s shipped anchors, except the five portrait left-column anchors re-stack at a pitch of 106 units above the Door guard (the Door's taller 150-unit height pushes the lowest-left anchors up to stay clear):

```ts
export const PORTRAIT_ANCHORS = [
  [179, 230], [424, 212], [117, 367], [548, 307], [54, 261], [478, 421],
  [58, 473], [535, 527], [122, 579], [486, 638], [73, 685], [551, 753],
] as const;

export const LANDSCAPE_ANCHORS = [
  [385, 80], [545, 186], [60, 306], [650, 560], [-412, 667], [502, 369],
  [97, 507], [808, 599], [-77, 820], [575, 750], [-245, 700], [982, 781],
] as const;
```

(Compare to `visual-polish`'s originals: portrait slots 3, 5, 7, 9, 11 shift from y `384, 274, 490, 599, 730` to `367, 261, 473, 579, 685` — the 106-unit pitch between consecutive left-column slots is preserved, just raised as a block to clear the new Door guard's taller top edge at y=739; landscape slot 0 moves from `(315,80)` to `(385,80)`, all other landscape slots unchanged.)

**Minima per viewport, measured against the above (equal to the `visual-polish`-recorded minima — the re-solve keeps them):**

| Viewport | Composition | Minimum area-pair gap | Minimum gap to a guard | Minimum viewport inset | Anchor triple span (x, y) | Overflow-mark clearance |
|---|---|---:|---:|---:|---|---:|
| 360 × 640 | compact | 4 | 3 | 1.0 | — | 46 |
| 1470 × 1390 | compact | 4 | 3 | 161 | — | 46 |
| 1280 × 800 | landscape | 8 | 1 | 1.0 | 73 (x), 70 (y) | 21 |
| 1920 × 1080 | landscape | 8 | 1 | 1.0 | 73 (x), 70 (y) | 21 |
| 3840 × 2160 | landscape | 8 | 1 | 1.0 | 73 (x), 70 (y) | 21 |

All equal the minima `visual-polish` recorded (area gap 4 compact / 8 landscape, guard clearance 3 compact / 1 landscape, viewport inset 1, anchor triple span above 60). **Verdict: no R13.5 fallback is needed.** The compact composition keeps the full 75×150 Door and the full room shelf; neither the "omit the room shelf" nor the "reduce the Door toward 120 units high" fallback is invoked.

**Not yet checked** (first task of the Batch 3 implementation, before any other Batch 3 work proceeds):

1. The real `room.ts` window transform against the frame numbers above (this design computed guards from the *stated* frame rectangle; the transform matrix in `scene.css`'s `.candle-scene[data-landscape] :is(.frame, .window, .stars)` rule must be re-derived for the new frame size and verified to actually produce that rectangle on screen).
2. P1 and P2 of `visual-polish` re-run against the *edited* source (this design's numbers are from a temporary copy, per the prompt; the real `src/ghosts/slots.ts` and `src/ui/layout.ts` edits must be made and the existing property tests re-run, not just reasoned about).
3. P2's drift extents specifically with the new anchors (drift adds up to 8 room units in each axis on top of the resting extents checked above; the temporary copy's packing check covers resting extents and the stated triple-span, but full swept-drift-extent verification against every guard is the property test's job, not this design's).
4. The Door's 8 CSS px clearance to controls (R9.6) at the new 75×150 size, specifically on compact viewports where the setup controls' `left-region`/`top-row` variants sit close to the Door.
5. The 44×44 CSS px hit target for the new, half-height return control (D1) and the taller Door (D7) at the smallest scale (360×640, 0.6 scale: Door is `75×0.6=45` wide (clears 44) and `150×0.6=90` tall (clears); return control is `80×0.6=48` wide (clears) and `40×0.6=24` tall (**fails** 44 px — per D1, the hit target is grown past the visible 40-unit-tall face via CSS padding/a transparent hit-area extension, which is exactly the mechanism R2.12 names as allowed: "the hit target MAY extend past the visible face").

Sweep viewports 360×540, 1366×768 and 1024×768 fail the preferred anchors in both the `visual-polish` baseline and this design's new configuration — **this is not a regression**; the lattice fallback already inside `planGhosts` (the `candidates(preferDesign, fromBottom)` generator and its three-pass search) handles them exactly as it does today, by falling back to a packed lattice instead of the hand-placed anchors.

## Error Handling

Every new pure function is total over its typed input, following the existing convention in `src/graveyard/` and `src/scene/` (e.g. `formatCarvedDate`'s exhaustive fallback to `unknownDate`, `visibleHistory`'s `limit()` clamp of `NaN` to 0):

- `lampLit`, `moonPhase`, `stateStarCount`, `eligibleSessionKey` and `initialPlayedKey` accept an empty `history` and return their defined "nothing happened yet" result (lit, phase 0, count 0, `null`) rather than throwing.
- `windowMoonPosition` clamps its `t` input to `[0, 1]` before interpolating, so a `waxFraction` outside that range (which the engine's selectors do not produce, but which a future caller might pass) cannot place the moon outside the pane.
- `dripPath`'s clamped `effectiveWidth` (D5) never produces a negative width: the `min(width/2, cx-268, 332-cx)` clamp is itself clamped to a minimum of 1 unit so a drip whose `cx` sits exactly on the body edge still draws a visible, if narrow, bead.
- The wall-stripe fix's added `staggered` check (D8) reuses the existing `build()` retry loop (`attemptsSinceAccepted`/`guard` counters), so a seed that cannot satisfy the stricter gap still terminates with the existing "wall B: no staggered courses" error after 50 000 attempts, rather than looping forever; the chosen gap (12) is confirmed to build for the shipped seed.
- No new code path reads `localStorage`, `Date` or `window` outside the existing boundaries (`src/graveyard/day-key.ts` remains the one reader of `Date` in that folder; `main.ts` remains the one place `Date.now()` is called for the Played key).

## Testing Strategy

Unit tests cover specific examples and edge cases; property tests (below) cover universal behaviour across generated inputs, per `tech.md`'s property list and the existing colocated `*.test.ts`/`*.prop.test.ts` convention.

- **Unit tests**: `lampLit`/`moonPhase`/`eligibleSessionKey` against hand-picked histories (empty, single snuffed, single burned-out today, burned-out yesterday); `writable()`/`fitsOneLine()` against the placeholder string and a few representative intents; `dripPath` against the three shipped drip definitions; `wallBlocks` against the shipped seed's joint-alignment coverage percentage (40.1% before the fix, ≤15.1% after).
- **Property tests**: the ten properties listed below, each tagged `Feature: night-and-graveyard, Property N: <title>` and run at the existing `PROP_PARAMS` iteration count (minimum 100).
- **Browser/e2e checks**: R13.6's geometry, text-fit, spread, contrast and state assertions, and R13.7's screenshot retakes, are out of this design's pure-function scope and belong to the task plan's e2e tasks.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do.*

### Property 1: Ghost placement is deterministic and append-stable

For any generated distraction history and each reference viewport, the same inputs give the same resting placement, variant, tilt, size and overflow count, and appending a distraction preserves each retained ghost's placement, variant, tilt and size before and after crossing the cap. This is `visual-polish` P1, re-run with the new window, Door and room-shelf guards.

**Validates: Requirements 8.10, 9.8, 10.9, 13.5**

### Property 2: Ghost extents stay disjoint and clear of every guard

For any generated ghost history, sizes and room layout at each reference viewport, the resting extents and the swept drift extents are disjoint and stay clear of the window, the Door, the room shelf, the controls, the candle column and the viewport edge, with the recorded minima. This is `visual-polish` P2, re-run with the new window, Door and room-shelf guards.

**Validates: Requirements 8.10, 9.6, 9.8, 10.9, 13.5**

### Property 3: The sky agrees with history and phase

For any history, phase, `now` and `dayKeyOf`, all five of the following hold:

- **P3a, lamp tracks the last outcome:** the lamp is lit if and only if the history is empty or its last entry's outcome is `"burned-out"`, and dark if and only if the last entry's outcome is `"snuffed"`.
- **P3b, state star count is capped and prefix-stable:** the number of drawn state stars equals `min(12, count of today's burned-out entries)`, and for any two counts `c1 <= c2 <= 12`, the positions drawn at `c1` are a prefix of the positions drawn at `c2`.
- **P3c, background stars stay dimmer than every state star:** the background-star path's contrast ratio against the sky is at least 1.3:1 and below 2:1, and strictly less than every drawn state star's contrast ratio against the sky.
- **P3d, moon phase is monotone in the 7-day completion count:** `moonPhase` returns a value in 0..7 equal to the count of distinct days among the last 7 local days (today and the 6 before, found by stepping back one calendar day at a time with `previousDayKey`, so a 23-hour or 25-hour local day at a DST change neither repeats nor skips a day) that contain at least one `"burned-out"` entry, and is monotone non-decreasing as that count increases.
- **P3e, a burned-out phase never pairs with a dark lamp:** if the phase is `"burned-out"` then the lamp computed from that history is lit.

**Validates: Requirements 3.2, 3.3, 4.1, 4.2, 4.3, 4.10, 5.1, 5.7**

### Property 4: Stone layout

For any history of 0 to 40 entries and each reference viewport, all three of the following hold:

- **P4a, stone scale is monotone non-increasing in count:** for any visible stone count `n` from 1 to 10, the scale factor `k(n)` is monotone non-increasing in `n`, and for any two counts, every stone hit rectangle at the smaller count is at least as large as the corresponding rectangle at the larger count.
- **P4b, stone hit rectangles stay disjoint and on-screen:** every stone's hit rectangle is at least 44 CSS px high and wide, lies wholly inside the visible field, and no two stone hit rectangles overlap: for every pair, including after the per-stone offsets, the distance between the rectangles is at least 4 room units horizontally or vertically (rows are 20 units apart before offsets, neighbours in a row at least `g` = 4), and the first row's top is at least 8 room units below the Graveyard label line (y 251 against 243) and every rectangle is at least 8 room units from the Count_Line when it is drawn (y 429), for n = 1 to 10. On compact, for n of 5 or more, the gap between neighbours in a row is at most the scaled hit width (`g ≤ w`) and each row is centred on x = 300.
- **P4c, two to four stones form one centred group:** for any history giving n = 2, 3 or 4 visible stones and each reference viewport, the group is centred (on the visible field's horizontal centre within 1 room unit on landscape, in one row; on x = 300 within 15 room units on compact), the gap between neighbouring hit rectangles on landscape is at most 1.0 × the scaled hit width, every hit rectangle is at least 44 CSS px high and wide and on screen, and on compact the rule holds: one row for n = 2 and 3, two rows of two for n = 4, every rectangle inside x 20 to 580, at least 8 room units below the Graveyard label line, and clear of the Shelf label, the return control `{ 20, 827.5, 80, 40 }`, the compact stand `{ 130, 720, 280, 160 }` and the tower (x 521 to 559, above y 224).

**Validates: Requirements 2.1, 2.3, 2.4, 2.5, 2.15**

### Property 5: Stone text is centred and truncates only after two lines

For any intent text and each stone size, the text block is centred in the Writable area within 2 units, shows the full name with no ellipsis when its natural width fits, and ends in an ellipsis only when two lines do not fit.

**Validates: Requirements 1.1, 1.3, 1.4, 1.5**

### Property 6: The falling star plays at most once per Session key

For any sequence of graveyard openings, restored states and completions, the falling star plays on a given Session key at most once, plays on the first opening after a `"burned-out"` completion whose `endedAt` falls on today, never plays for a `"snuffed"` entry, and the Played key starts unset exactly when the restored phase is `"burned-out"` or the history is empty, and otherwise starts as the last entry's key.

**Validates: Requirements 4.5, 4.6, 4.7**

### Property 7: Drip outlines stay inside the wax with a rounded or clipped end

For any generated drip length, width and centre x within the candle body, the outline starts on the rim ellipse and stays inside the 268–332 wax x-range. After each mark, when the visible wax is at least the full drip length plus 6 CSS px at 1280 x 800, the outline reaches its full length of at least 24 CSS px and ends in a rounded bead. The three full lengths differ. Below that clearance, the narrow run reaches the dish's near rim and its visible extent is clipped by that arc, reaching zero as the visible wax disappears.

*Owner correction, 2026-11-28 (R7.11).* The outline also starts on the near (front) half of the rim ellipse, and every point of it lies at least 15% of the candle's width (9.6 units, so x 277.6 to 322.4) in from either edge of the wax, with three different centres. Property 7 asserts the inset and the near-half start in addition to the statement above. Built in room-furniture task 13.8: `DRIP_INSET` 9.6, drip centres 301.5, 314.2 and 285 (were 276, 324 and 298), beads 293.5 to 309.5, 306.2 to 322.2 and 278 to 292; the generator draws centres from 277.6 to 322.4.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 8: Room shelf stub count and window-moon progress

For any history and phase, the room shelf's drawn stub count equals `min(4, count of today's burned-out entries)` and the scene writes no overflow text (the graveyard shelf's hidden count is the remainder; owner correction 2); the window moon's arc position `t` is monotone non-decreasing in `1 - waxFraction` while the phase is `"lit"` or `"paused"`, and stays within the pane's glass rectangle at every value of `t`.

**Validates: Requirements 8.4, 10.2**

### Property 9: The new art leaves engine state, stored history and settings unchanged

For any event sequence, the new art (lamp, stars, moon, falling star, grass, window moon, Door and room shelf) leaves the engine state, the stored history and the stored settings unchanged.

**Validates: Requirements 12.7**


## Costume review of the proposals

Three rows go to `costume-reviewer` per R4.11, R8.6 and R12.1's "propose" markers. Each proposal is written with its fallback so either verdict can be built without a further design pass.

| # | Element | Proposed state | Fallback if refused | Verdict |
|---|---|---|---|---|
| 1 | Graveyard moon (R4.10, R4.11) | Share of the last 7 local days (today and the 6 before, by `localDayKey`) with at least one `"burned-out"` session: 0 of 7 draws a thin crescent, 7 of 7 draws a full disc, the 6 values between draw 6 further phases at equal steps (D3's `moonPhase` function and 8-phase mask). | Drop the graveyard moon entirely: remove the `<circle class="moon">`, its mask and its phase-driven custom property. Keep the stars, the lamp and the Dawn glow. Net Batch 2 element delta changes from the D3-recorded −13 to −16 (−3 fewer for the dropped moon disc/mask/defs), and the byte estimate for R4 drops by roughly 0.3 kB. | **ACCEPT with conditions** (2026-11-25, paper review: nothing built, no screenshot opened; confirm at the Batch 2 checkpoint). C1 (bug, fixed in D3): the 7 days walk back by local calendar day with a pure `previousDayKey`, and P3 gains a DST-boundary case. C2: a visually hidden text equivalent of "completed days in the last 7" on the graveyard group, wording under `STRINGS.graveyard` (D3; approved by the owner and added to R12.6). C3: the 8 phases must be distinguishable at 1× on the phone (r 22 units ≈ 13 px at scale 0.6, one step ≈ 3.8 px), judged on the Batch 2 screenshots; the fallback order is enlarge the disc first, then five phases (D3, R4.10). Advisory: the graveyard moon (ivory `#e8e4d8`, no glow) and the window moon (blue-white `#dfe6f2`, glow) differ in tint. |
| 2 | Window moon as a second progress indicator (R8.4, R8.5, R8.6) | The moon's position moves along the D6 arc as `1 - waxFraction` grows from 0 to 1 while a session is lit; idle shows it at the start of the arc; paused holds it at the current progress; snuffed shows it at the start of the arc, because `waxFraction` returns 0 outside `lit` and `paused` and the scene may not read the progress at the snuff (D6, R8.5 decision); burned-out sets it below the sill. | Fix the window moon at the start of its arc (`t = 0`) in every phase except `burned-out`, where it still sets below the sill and fades with `--dawn`. Its one piece of state becomes completion alone, which the room's dawn already shows by the same mechanism. No geometry changes: the same start/end/set constants in D6 are reused, only the `1 - waxFraction` interpolation is dropped. | **ACCEPT with conditions** (2026-11-25, paper review; confirm at the Batch 3 checkpoint); the R8.6 fallback also passes. A: the moon carries no information the candle and the time text do not (t = 1 − waxFraction). B: `--moon-x` and `--moon-y` are quantised to 0.5 room unit and written only on change. C: the disc is `#dfe6f2` (14.7:1 against `--window-night`, 12.1:1 against `--window-moon`). D: the glow stays inside the pane (R8.9). Advisory: snuffed shows t = 0 like idle, a known simplification. |
| 3 | Star cap of 12 (R4.2, Q4) | The sky draws at most 12 state stars, one per today's burned-out session, matching the shelf's own cap of 3 days × 4 stubs = 12. | The cap may change to a different number without changing the shape of R4.2's criteria (still "draw one state star per today's stub, up to a cap, in a fixed seeded prefix order"); if the reviewer prefers a smaller cap, the only changes are: fewer entries in `STATE_STAR_POSITIONS` (D3), a smaller `GHOST_LIMIT`-style constant, and a revised D9 element estimate for R4 (each dropped star position removes one `<circle>`, roughly −0.05 kB and −1 element per star below 12). | **ACCEPT with conditions** (2026-11-25, paper review; confirm at the Batch 2 checkpoint). The silent cap is justified by the shelf's "+n more" count: the sky is a glanceable indicator, not a counter. The background stars are justified as sky surface (no light, no state, fixed, no twinkle), not as lit by the sky and the moon. Visibility: background radius 1.3 units at opacity 0.065 (1.60:1 to 1.86:1 against the sky behind them), state stars at radius 2.6 or 3.0 (at least 2×). The band is not relaxed now (owner's decision); the Batch 2 checkpoint shows the owner the empty-history graveyard at 360 × 640 at 1×, and the owner decides then whether to relax R4.1's band. Today's stars are at full opacity, so this dims them about 15×, a deliberate consequence of R4.1. |

**Review record.** `costume-reviewer` ran a design-stage paper review on 2026-11-25: nothing was built and no screenshot was opened. The verdicts above are to be confirmed against the retaken screenshots at the Batch 2 checkpoint (rows 1 and 3, and advisories 1, 2, 3, 6 and 8 where Batch 2 shows them) and at the Batch 3 checkpoint (row 2, advisories 4, 5 and 8). Advisory 7 (the falling star passes; Q2 accepted) needs no confirmation. Each condition is folded into its decision: row 1's C1, C2 and C3 and the two moon tints, row 3's star numbers, the beam (advisory 1), the lamp and tower arithmetic (advisory 3) and the sun (advisory 6) in D3; the stand (advisory 2) in D1; row 2's conditions A to D and the snuffed simplification in D6; the stubs and the Door (advisories 4 and 5) in D7; the wall (advisory 8) in D8; the cost in D9.

**Open points for the owner.** All four earlier points are resolved; none remains open.

1. Hidden text for the moon (C2): **resolved, approved.** R12.6 allows exactly one added visually hidden sentence on the graveyard group, text under `STRINGS.graveyard`.
2. Wording of R4.1 for the background stars: **resolved.** R4.1 now says "sky surface, carrying no light and no state"; R12.2 records the exception.
3. Relaxing R4.1's contrast band: **resolved, not relaxed now.** The Batch 2 checkpoint shows the owner the empty graveyard at 1× on the phone, and the owner decides then.
4. Moon phases that cannot be told apart at 1× on the phone: **resolved.** Enlarge the disc first; only if that fails, five phases (0, 1 to 2, 3 to 4, 5 to 6, 7); the text equivalent keeps the exact count (D3, R4.10).

## Owner correction after deployment, 2026-11-27 (items 4 to 6): amendments to D1, D3 and D4

These supersede, where they differ, every earlier statement in D1 (the card), D3 (the state stars, P3) and D4 (the falling star, P6).

**D3, state stars (R4.2).** The stars count the stubs of the *star day*, not always today. `sky.ts` gains `starDay(now, dayKeyOf, burnedOutAt = null)`, which is `dayKeyOf(burnedOutAt ?? now)`; `todaysStubs` and `stateStarCount` take the same optional fourth argument `burnedOutAt`. `view-dom.ts` receives it as `GraveyardInput.burnedOutAt`, and `main.ts` passes `state.phase === "burned-out" ? state.endedAt : null`. The functions stay pure: the phase's end time is an argument and no clock is read. The sky is rebuilt when the star day changes (the sky key includes `dayKeyOf(burnedOutAt)`). The room shelf's `countTodaysStubs` (R10) stays on today: a dawn restored after midnight shows its star in the graveyard but an empty room shelf; this is a visible difference between the two, reported to the owner, not an inconsistency of the requirements (R10.2 and R10.6 name "today"). P3 gains a property: for any history, `now` and `burnedOutAt`, the count is `min(12, stubs on dayKeyOf(burnedOutAt))`, at least 1 when the last entry burned to the end, and `burnedOutAt = null` equals the old result.

**D4, falling star (R4.5, R4.6).** Decision: the eligibility rule "its `endedAt` falls on today" becomes "falls on the star day", with `eligibleSessionKey` and `playedKeyStep` taking the same optional `burnedOutAt`. Reason: the star ends at the newest state star of the counted day, and a dawn restored the next day now has such a star (it counts its own entry), so the first opening plays it once as for any dawn (R4.7 already unsets the Played key for a restored `burned-out` phase). Outside `burned-out`, `burnedOutAt` is null and nothing changes. P6's model passes `burnedOutAt = last.endedAt` while its phase is `burned-out`, compares against the star day, and asserts that every played star has at least one state star to end at.

**D1, card placement (R2.17, replaces D16 and the avoidance of owner correction C).** `placeCard(item, size, bounds = CARD_BOUNDS, lowest = item.y + item.h)` has no label, own-drawing or soft-rectangle lists, no side order and no search. The card is the measured size clamped to `CARD_MAX`; x is the item's centre less half the width, clamped to `bounds.left .. bounds.right - w`. It stands at `lowest + CARD_GAP` (`CARD_GAP` = 8) when `y >= bounds.top` and `y + h <= bounds.bottom`; otherwise at `item.y - CARD_GAP - h`, and only if that too falls outside the bounds is y clamped into them. `lowest` is `moundLowest(face)` (`moundBelow(face).bottom`) for a stone, and the item's own bottom for a stub. `view-dom.ts` no longer builds avoid, own or soft rectangles, the tower rectangle or the ring and rim margins. The card may cover labels, other stones, stubs and the stand. The property test (Property 16) now asserts: measured size kept, centred unless the bounds shift it, inside the bounds, not meeting its item, and y equal to `lowest + 8` where that fits, else bottom equal to `item.y - 8`. The old termination test (the hang at 1470 × 1390) is kept as a finite-result check: no search remains.

**D1, "+n more" (R2.18).** `moreRect(r).x` is `STAND.x + STAND.w + MORE_GAP + 1` = 467 (`MORE_GAP` = 12; the extra unit absorbs the browser's sub-pixel text snapping, which measured 11.99 with none). The width stays 100, so the rectangle ends at 567, inside the stage columns. In the landscape fallback the shelf Count_Line starts after it (`moreRect(0).x + w + TEXT_GAP`, 581 now).
