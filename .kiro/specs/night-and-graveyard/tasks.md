# Implementation Plan: night-and-graveyard

## Overview

Implements the approved `requirements.md` and `design.md` in three batches. Each task names the design section and requirements it implements and does not restate them. Each batch ends at one checkpoint and is shippable alone: work may stop after any checkpoint, and the next batch starts only on the owner's go-ahead.

| Batch | Tasks | Goal | Requirements |
|---|---|---|---|
| 1 | 1-4 | Candle faults, stone text, graveyard sizing and layout | R7, R1, R2 |
| 2 | 5-10 | Lighthouse lamp and beam, sky, daylight, grass | R3, R4, R5, R6 |
| 3 | 11-17 (with 16A) | Window and moon, Door, room shelf, wall stripes, burned-out room at dawn | R8, R9, R10, R11, R11A |
| Close | 18 | README, steering counts, usage log | R13 |

### Screenshot sets

- **CANDLE (23):** `candle-burned-out-desktop-reduced.png`, `candle-burned-out-desktop.png`, `candle-burned-out-phone.png`, `candle-idle-desktop-reduced.png`, `candle-idle-desktop.png`, `candle-idle-phone.png`, `candle-lit-half-4k.png`, `candle-lit-half-desktop-reduced.png`, `candle-lit-half-desktop.png`, `candle-lit-half-phone.png`, `candle-lit-half-wide.png`, `candle-lit-last-minute-desktop-reduced.png`, `candle-lit-last-minute-desktop.png`, `candle-lit-last-minute-phone.png`, `candle-lit-start-desktop-reduced.png`, `candle-lit-start-desktop.png`, `candle-lit-start-phone.png`, `candle-paused-desktop-reduced.png`, `candle-paused-desktop.png`, `candle-paused-phone.png`, `candle-snuffed-desktop-reduced.png`, `candle-snuffed-desktop.png`, `candle-snuffed-phone.png`.
- **CONTROLS (20):** `controls-focus-light-desktop.png`, `controls-focus-light-phone.png`, `controls-focus-pause-desktop.png`, `controls-focus-pause-phone.png`, `controls-idle-returning-desktop-reduced.png`, `controls-idle-returning-desktop.png`, `controls-idle-returning-phone.png`, `controls-invalid-length-dawn-desktop.png`, `controls-invalid-length-desktop.png`, `controls-invalid-length-phone.png`, `controls-lit-intent-desktop.png`, `controls-lit-intent-phone.png`, `controls-settings-desktop-reduced.png`, `controls-settings-desktop.png`, `controls-settings-off-desktop.png`, `controls-settings-off-phone.png`, `controls-settings-phone.png`, `controls-snuff-dialog-desktop-reduced.png`, `controls-snuff-dialog-desktop.png`, `controls-snuff-dialog-phone.png`.
- **GHOSTS (9):** `ghosts-0-desktop.png`, `ghosts-0-phone.png`, `ghosts-1-desktop.png`, `ghosts-1-phone.png`, `ghosts-g-desktop.png`, `ghosts-g-phone.png`, `ghosts-g-plus-9-desktop-reduced.png`, `ghosts-g-plus-9-desktop.png`, `ghosts-g-plus-9-phone.png`.
- **GRAVEYARD (10):** `graveyard-card-keyboard-desktop.png`, `graveyard-card-keyboard-phone.png`, `graveyard-card-touch-desktop.png`, `graveyard-card-touch-phone.png`, `graveyard-large-desktop-reduced.png`, `graveyard-large-desktop.png`, `graveyard-large-phone.png`, `graveyard-large-wide.png`, `graveyard-small-desktop.png`, `graveyard-small-phone.png`.
- **New captures (D9):** Batch 1 adds `graveyard-one-phone.png`, `graveyard-one-desktop.png`, `graveyard-ten-phone.png`, `graveyard-ten-desktop.png`, `graveyard-empty-phone.png`, `graveyard-empty-desktop.png`, `graveyard-three-phone.png` (360 x 640) and `graveyard-three-desktop.png` (1920 x 1080). Batch 2 adds `graveyard-lamp-lit-desktop.png`, `graveyard-lamp-dark-desktop.png`, `graveyard-dawn-lit-desktop.png` and `graveyard-falling-star-halo-desktop-reduced.png`. Batch 3 adds `candle-shelf-0-desktop.png`, `candle-shelf-1-desktop.png`, `candle-shelf-5-desktop.png`, `candle-shelf-0-phone.png`, `candle-shelf-1-phone.png`, `candle-shelf-5-phone.png`, `candle-window-moon-start-desktop.png`, `candle-window-moon-half-desktop.png` and `candle-window-moon-set-desktop.png`. The two R7 room captures below, plus `ghosts-dawn-desktop.png` and `graveyard-dawn-lit-phone.png` added later, bring the final inventory to 87 files (34 `candle-*`, 20 `controls-*`, 10 `ghosts-*`, 23 `graveyard-*`).

- **R7 room follow-up captures (2):** `candle-top-drips-desktop.png` (1280 x 800) and `candle-top-drips-phone.png` (360 x 640), both 15 seconds after the third mark. The Batch 1 inventory grows from 70 to 72.

### Conventions

- Follow steering (`tech.md`, `structure.md`, `scene.md`, `product.md`): module boundaries, pure files DOM-free, "focus session" wording, all text in `src/strings.ts`, no new dependency, no test hook in shipped code.
- Styles only through `style.setProperty` and CSS files (CSP: no inline style or script). Every new animation has its reduced-motion still version (R12.5).
- Unit and property tests sit beside the source, browser checks in `e2e/`. Property tests are required sub-tasks and use `PROP_PARAMS`, tagged `Feature: night-and-graveyard, Property N: <title>`.
- No stored field, settings key or engine event is added (R12.7). The owner handles version control. Run no Git commands.
- Tick each task as it completes and add a short `Result:` line (what changed, one measured number).
- **Checkpoint procedure** (each batch's last task, in this order, then STOP for the owner's review):
  1. `npm run verify`.
  2. Measure raw JS+CSS bytes and maximum-content elements. Compare with the 165 000 / 490 stop-and-report thresholds and the 170 000 / 500 ceilings (owner decision before Batch 3; they were 155 000 / 490 and 160 000 / 500 from Batch 1 round 5, and 145 000 / 465 and 150 000 / 480 before that). At a threshold, stop and report; lower no minimum.
  3. GPU timing with `scripts/frame-budget.mjs` at 1920 x 1080 over 600 frames: median <= 17.5 ms, p95 <= 25 ms. In Batches 2 and 3 also run the graveyard at maximum content with the beam sweeping.
  4. Retake the listed screenshots, open each, and update `e2e/screenshot-list.ts` for any new name.
  5. One `costume-reviewer` run on the batch's visible changes. Address blocking findings.
  6. Record the results under the checkpoint task and stop.

## Tasks

### Batch 1 - Candle faults, stone text, graveyard layout (R7, R1, R2)

- [x] 1. Candle drip and dish seating (R7)
  - [x] 1.1 Drip outline from the rim ellipse and clamped bead width: `constants.ts`, `room.ts`.
    - _Requirements: R7.1-R7.4. Design: D5._
    - Result: `DRIP_TOP_Y` removed; `RIM`, `BODY_X` and `rimTopAt(x)`; side drips at x 276 and 324 with 16-unit beads flush with x 268 and 332, front drip 14 wide; lengths 78, 112, 58 and the marks unchanged. Ceilings raised to 150 000 bytes and 480 elements (R13.2, R13.3). Measured: no drip point outside x 268 to 332.
  - [x] 1.2 Landscape near rim height and the compact near rim, curved wax line and recess: `room.ts`, `scene.css`, setting tokens.
    - _Requirements: R7.5-R7.7, R7.9. Design: D5._
    - Result (owner decisions 1 and 2): landscape near rim 19 units (15.2 CSS px at 1280 × 800), rim ellipse `cy 862 ry 6`, recess `rx 60` behind the candle, contact shadow under the dish; compact near rim to the floor line (12.4 CSS px at 1470 × 1390), `HOLDER.rim` `cy 888.5 ry 2.5`, `HOLDER.inside` `cy 888.9 rx 54 ry 1.8`. Visible wax 53.55% at 1280 × 800 (floor 53.0%, it was 54.7%); compact wax foot lifted 4.6 units (0.46% of the height). No new token; Property 8 unchanged. visual-polish D2's visible-wax check is now 0.53.
  - [x] 1.3 Write property test for drip outlines in `src/scene/room.prop.test.ts` (PROP_PARAMS).
    - **Property 7: Drip outlines stay inside the wax with a rounded or clipped end** (amended by owner correction, 2026-11-28, R7.11: the 15% inset and the near-rim start; built in `room-furniture` task 13.8)
    - **Validates: Requirements 7.1, 7.2, 7.3**
    - Result: P7 over cx 268 to 332, length 50 to 140, width 4 to 24, plus the shipped drips; passes.
    - R7 follow-up: Property 7 checks the 24 CSS px full-length minimum and rounded beads, and the browser checks the per-drip switch and the near-rim clip below 6 CSS px of clearance. Full lengths at 1280 x 800 are 49.6, 65.6 and 40.0 CSS px.
    - Owner correction, 2026-11-28 (R7.11, built in `room-furniture` task 13.8): P7 now draws centres from 277.6 to 322.4 and asserts every outline point (beads and control points included) at least 9.6 units in from either side, the top edge starting on the near half of the rim ellipse (`rimNearAt`) and returning along it, and three different shipped centres (301.5, 314.2, 285); the inset also holds for centres given at or past the sides. Passes with the existing statements (inside the wax, rounded or clipped end, at least 24 CSS px, three lengths).
  - [x] 1.4 Browser checks: record the 1x near-rim height and wax-in-dish measurements at the five reference viewports.
    - _Requirements: R7.8, R12.4. Design: D5._
    - Result: `e2e/night-candle.spec.ts`. Near rim at the centre: 5.3 px (360 × 640), 12.4 (1470 × 1390), 15.2 (1280 × 800), 20.5 (1920 × 1080), 41 (3840 × 2160); wax in the dish 9 units compact, 14 landscape. Rim to recess / rim to what lies below: 1.91 / 2.07 (360 × 640, not asserted, under 2 px), 1.86 / 2.01, 1.62 / 1.57, 1.64 / 1.63, 1.64 / 1.63. On compact what lies below is the time band (the dish stands on the floor line). E15's dish samples moved to the new rim and recess.

- [x] 2. Stone text (R1)
  - [x] 2.1 Add `writable()` and `fitsOneLine()` to the pure graveyard files, centre the text block, drop the 1000 px gate on the two-line clamp: `geometry.ts`, `text.ts`, `view-dom.ts`, `graveyard.css`.
    - _Requirements: R1.1-R1.8. Design: D2._
    - Result (owner decision 3): `writable`, `crownTopBetween`, `fitsOneLine`, `stoneText` and the crown fit in `stoneFace` (`geometry.ts`; `text.ts` needed no change); the text is centred, the date has its own 4k sides; the 1000 px gate is gone. 3 134 of 10 000 sampled faces at k = 1 change shape. Not met, for the owner: **R1.6**. 1 737 of 10 000 faces have room for two intent lines, and in the browser "Unnamed watch" is cut on 41 of 45 placeholder stones (`e2e/night-graveyard.spec.ts` keeps that check strict and fails).
    - Correction (owner correction 1, 2026-11-25): a measured Alegreya Sans advance table (`ADVANCE`, `textWidth`, `wrapLines`) replaces the 0.52 em estimate; the text factor f is in [1, k], the largest at which the longest word fits one line; a word breaks inside only when it alone is wider than the line at 15.75 (`data-break-word`); side inset 4 (was 9); `stoneFace` lowers the crown for one line, then grows the face upward (to 70k back row, 74k front row, inside the hit rectangle), then lowers the crown further, then steps f down by 0.05. Measured: 8 263 of 10 000 placeholder faces change shape at k = 1 (4 235 grow taller); at k = 2.2 f is 1.94 to 2.2. **R1.6 now passes**: in the browser the placeholder is cut on 0 of 90 stones; "Inventory" breaks inside on 0 of 120.
  - [x] 2.2 Write property test for stone text in `src/graveyard/text.prop.test.ts` (PROP_PARAMS).
    - **Property 5: Stone text is centred and truncates only after the lines the face has room for**
    - **Validates: Requirements 1.1, 1.3, 1.4, 1.5**
    - Result: P5 over any id, every k and any intent; passes. Correction 1: P5 now also checks f in [1, k], whole words at 18f and the placeholder on every face; passes.

- [x] 3. Graveyard sizing and layout (R2)
  - [x] 3.1 Implement `k(n)`, the n = 1 rule, the compact and landscape rules for n = 2 to 4, the n >= 5 rows with the `g = min(w, ...)` cap, and the clamped per-stone offsets: `geometry.ts`, `plan.ts`.
    - _Requirements: R2.1-R2.5, R2.15. Design: D1._
    - Result: `stoneScale`, `stoneRows`, `stoneLayout`, `shelfShift`, `stonesCountY`, `returnRect`, `cardBounds`; `planView(visible, comp)`. First row at y 257, not 251 (the focus ring at 0.6 came within 2 px of the label's text); compact n = 4 at k 1.45 (owner decision 4); `STAND_RESERVE` removed. Measured: smallest stone 60 × 44.4 px at 360 × 640 (n = 7 to 10), landscape n = 10 spans 1 580 of 1 600 units at 1280 × 800.
  - [x] 3.2 Implement the stand, the 80 x 40 return control with its visible label and 44 px hit area, the landscape `CARD_BOUNDS`, the per-composition Shelf label and the added `placeCard` avoid rectangles: `place.ts`, `view-dom.ts`, `graveyard.css`.
    - _Requirements: R2.6-R2.14. Design: D1._
    - Result (owner decision 4): the stand frames the unchanged stub grid in both compositions (+5 Place elements); the shelf block and its label move down by the shift (52.6 at most, compact n = 4); the return control 80 × 40 with "Back to the room" visible and a 44 px `::after` target, at y 827.5 to 855.6. `placeCard` avoids the Count_Lines and the return control, and a floating-point hang in its push loop (found at 1470 × 1390) is fixed with a regression test. A resize across compositions rebuilds the view and keeps the focused item. Measured: stub wax to stand 10.8:1 to 12.2:1.
    - Correction (owner corrections 2 and 3, 2026-11-25): the stand follows the rows in use, one board per day shown, the back panel only behind those rows, legs and shadow 40 units below the lowest board (`STAND.legDrop`, `STAND.ground` removed); with one day the stand ends at y 626 (was 890). Hover and focus use a shaped outline (R12.10): per stone an `svg.stone-ring` with glow, dark band and a 3 px ivory line along the outline; per stub box-shadow rings on the wax and a wick glow; forced colours show a 3 px Highlight outline. Hit rectangles and 44 px targets unchanged. Open: the shelf Count_Line ("42 older days out of sight") now crosses the legs and shadow at 1280 × 800 (`graveyard-large-desktop.png`).
  - [x] 3.3 Extend `src/graveyard/geometry.prop.test.ts` for layout (PROP_PARAMS).
    - **Property 4: Stone layout**
    - **Validates: Requirements 2.1, 2.3, 2.4, 2.5, 2.15**
    - Result: P4 over n 0 to 10, any ids, the five viewports; Property 17 and room-art P11 now check the new layout; all pass.
  - [x] 3.4 Browser checks for R2 and R1 (five viewports, n = 0 to 10, text fit, hit sizes, stand contrast per D1). Add the eight Batch 1 captures including `graveyard-three-phone.png` and `graveyard-three-desktop.png` and update `e2e/screenshot-list.ts`.
    - _Requirements: R1, R2, R13.6, R13.7. Design: D1, D2, D9._
    - Result: `e2e/night-graveyard.spec.ts` (40 cases pass, the R1.6 check fails as reported); `graveyard-layout.spec.ts` and room-art D4 moved to the new geometry; 8 captures added, inventory 70 (`screenshot-list.ts`, E11). Corrections: the R1.6 check and "a 9-letter word never breaks inside" pass with real word rectangles; `graveyard-a11y.spec.ts` checks the shaped outline (stone and stub 15.8:1 to 15.9:1, at least 2 px).

- [x] 4. Checkpoint - Batch 1 ready to ship
  - Run the checkpoint procedure. Retake CANDLE, CONTROLS, GHOSTS and GRAVEYARD plus the eight Batch 1 captures: the drips and dish (R7) are in every room frame, so every room screenshot changes; the wall does not change in this batch.
  - _Requirements: R13. Design: D9._
  - Result (2026-11-25): `npm run verify`: 1 566 of 1 566 unit tests; Playwright 656 passed, 9 skipped, 1 failed (the R1.6 check). 135 566 raw JS and CSS bytes, 416 maximum-content elements (205 scene, 78 ghosts, 133 Place), under 145 000 / 465. GPU at 1920 × 1080 (Intel UHD Graphics, Direct3D 11): median 16.700 ms, p95 16.700 ms. All 70 screenshots retaken and opened. `costume-reviewer`: PASS with conditions, no blocking finding: the compact near rim reads thin at 360 × 640 (5.3 px), the return label is about 8 px at 360 × 640, and R1.6 stays open; advisories on the empty stand, the outer stones at the field's edges and the empty lower right on landscape. Waiting for the owner.
  - Graveyard re-check after owner corrections 1 to 3 (2026-11-25): `npm run verify`: 1 566 of 1 566 unit tests; Playwright 660 passed, 9 skipped, 1 failed (the controls text-placement test, 30 loads, past 30 s under load; 19 s alone; now `test.setTimeout(90_000)`, and it passes with its spec, night-graveyard and graveyard-a11y, 87 of 87). 140 641 raw JS and CSS bytes (under 145 000). Counted elements 430 (219 scene, 78 ghosts, 133 Place); the budget test does not count the stone rings (4 SVG elements per stone, 40 at maximum content), so the real total is 470, **over the 465 stop-and-report threshold**, under the 480 ceiling. GPU not re-run (no room change). 18 GRAVEYARD screenshots retaken and opened. `costume-reviewer`: PASS with conditions; its one blocking finding (the ellipsis on long intents) is R1.5 as amended; advisories: the ring is heavy on the focused stone, the shelf Count_Line crosses the stand legs. Waiting for the owner.
  - Closed (2026-11-25, owner item 4): `npm run verify` passes in full, exit 0: type check and lint clean, 1 566 of 1 566 unit tests (122 files), build, Playwright 661 passed, 9 skipped, 0 failed. R1.6: 0 of 90 placeholder stones cut; "Inventory" breaks inside on 0 of 120. E11 passes with 72 files. 140 641 raw JS and CSS bytes; 430 counted maximum-content elements (219 scene, 78 ghosts, 133 Place), 470 with the 40 uncounted stone-ring elements. Still open for the owner, not a verify failure: 470 is over the 465 stop-and-report threshold, and the shelf Count_Line crosses the stand legs at 1280 × 800.
  - Owner review, round 4 (2026-11-25; Batch 1 not yet accepted): (1) one shared ring (`ringSvg`), one 3 px line outside the item's outline plus a 2 px blurred glow, on the visible focus else the open card; counted by the budget (7 elements). (2) Landscape k 1.7 (n = 2 to 6) and 1.5 (n = 7 to 10), gaps at most one stone width, rows centred as a group, the front row half a pitch along, the 60% span removed; the 24 px edge holds at every reference viewport except 360 × 640 for n = 3 (−3.4 px) and n = 9, 10 (8.4 px) with the unchanged compact values, pinned by a test and open for the owner. (3) `shelfFrame`: the shelf Count_Line 8 units below the shadow with the return control below or beside it, or right of the stand on landscape; 16 units from the stones' Count_Line to the Shelf label. (4) The empty stand drawn as one day. (5) A plank back with a top rail (one path). (6) Bytes: the glyph table as two compact strings, the `--u` fallback and the duplicated forced-colours blocks removed, one stub outline and a shared SVG helper. Found on the way: a third wrapped line's ascenders showed under the clamp; `clampIntent` now writes only what two lines hold. `npm run verify`, one full run: 1 569 of 1 569 unit tests (122 files); Playwright 661 passed, 9 skipped, 0 failed. 141 301 raw JS and CSS bytes (target 138 500 not reached; costs reported). 438 maximum-content elements, all counted (219 scene, 78 ghosts, 134 Place, 7 ring). The 18 GRAVEYARD screenshots retaken and opened. `costume-reviewer` (all 18 opened): PASS with conditions, no blocking finding. GPU not re-run (no room change). Waiting for the owner.
  - Owner round 5 (2026-11-25; Batch 1 not yet accepted). A1: edge margin 24 CSS px landscape, 6 compact; compact n = 3 gaps 24.4 units at 360 × 640 (40 at 1470 × 1390); the separate shortfall test removed, the figure in Property 4. A2: ceilings 160 000 bytes and 500 elements, stop-and-report at 155 000 and 490 (`MAX_BUILT_CODE_BYTES`, `MAX_ELEMENTS`, `REPORT_AT`, `budget.test.ts`, `room-art-build.spec.ts`, tech.md, R13.2, R13.3). A3: `BACK_CLEAR` = 12; the shadow 168 each side; on landscape with too little room below the stand the return control stands left of the date labels (x −72). B: stones seated (`stoneBury`, `buriedOutline`, `visibleOutline`, `moundCap`, `frontSvg`); Property 4 checks the foot at least 6 below the mound across each stone; a browser check finds the front mound within 6 per channel of the mound beside it. C: one card layout (no lengthening or widening; the stretch came from the widening to a label's start, which the landscape `cardBounds` let reach x 20); labels avoided by their text width, the stone's mound grown by 8 is its own, other stones and stubs avoided where there is room; a browser check finds every stone card 310.2 px (1280 × 800), 417.5 (1920 × 1080) and 233.8 (360 × 640) wide over 17 cards from n = 2, 5 and 10, and every card (a stub's too) within 1 px of an unplaced copy. D: `DRIP_LIMITS` written by `render.ts` as `--drip-N-compact` and `--drip-N-landscape`, the data attributes removed, a check that no stylesheet uses typed `attr()`; Firefox and WebKit are not installed for Playwright, so the drip checks ran in Chromium only. `npm run verify`, one full run: 1 570 of 1 570 unit tests (122 files); Playwright 669 passed, 9 skipped, 1 failed: `controls-polish` "the phone settings panel covers the whole chooser row" (panel y 8, expected 0), caused by edits to `src/ui/layout.ts`, `src/ui/ui.css` and their tests made at 17:56 to 17:57 by another session working in the repository at the same time, not by this round. 144 686 raw JS and CSS bytes, 443 maximum-content elements (219 scene, 78 ghosts, 134 Place, 7 ring, 5 front mound), under 155 000 / 490. GPU at 1920 × 1080 (Intel UHD Graphics, Direct3D 11), 600 frames: median 16.700 ms, p95 16.700 ms. All 72 captures retaken; 24 changed (18 graveyard; 6 controls and ghosts phone captures, from the other session's `src/ui` edits), the two candle-top captures byte-identical; 26 opened. `costume-reviewer` (26 opened): PASS with conditions, no blocking finding. Waiting for the owner.
  - Round 5 note (owner acceptance with three corrections, 2026-11-25). (1) The phone Settings test is rewritten to the decided layout (the panel at the confirm dialog's 8 px compact margin plus insets, the chooser wholly inside it, samples from the chooser's top). It fails at all four viewports: the panel starts at y 8 but `#length` starts at y 4, so the chooser is not wholly inside the panel (360 × 640, 375 × 667, 480 × 800 and 768 × 1024; margins themselves match within 0 px). `ui.css` hides the chooser while the compact panel is open. Stopped and reported as asked; the panel is unchanged. (2) The cast shadow lies on the mound, after it in paint order, at 28% instead of 60%, every point 1k below the mound's top edge; no element added. (3) `stoneCrack` places each crack under the crown where there is 4k of room, else in the band below the text, at least 2 units from the glyphs whatever the texture's shift; P5 checks it. 16 graveyard captures retaken and opened (the two empty ones are unchanged). `npm run verify`: 1 570 of 1 570 unit tests; Playwright 669 passed, 9 skipped, 1 failed (the rewritten Settings test). 145 191 raw JS and CSS bytes. Batch 2 not started.
  - Round 7 note (owner, 2026-11-25: the mound read as a flat plate). The mound has no straight lower edge: it curves back under the stone, and one shared gradient (`#cw-mound-fade`) keeps it opaque past the buried foot (`MOUND_OPAQUE` 0.6), then fades it into the ground. A contact line at 35% of the shadow colour follows the mound's top edge across 6% to 94% of each stone. The cap in front of a stone is exactly the stone's width, and it and its night copy draw with crisp edges, so no lighter or darker hairline shows at the rim. The cast shadow starts right of the stone's edge and stays below the mound's top edge. Elements: Place 138 (+4 for the gradient and its stops), front 4 (the clip was replaced by a second copy of the caps under the mask, and a contact line added), total 446 (219 scene, 78 ghosts, 138 Place, 7 ring, 4 front). A browser check at 1920 × 1080 with two stones finds nothing darker than the ground just outside either edge over the 8 units above the mound line (worst −0.0010 luminance, against a −0.0015 tolerance). `npm run verify`: 1 570 of 1 570 unit tests; Playwright 670 passed, 9 skipped, 1 failed (the phone Settings test, still stopped for the owner's decision); 145 807 bytes. 16 graveyard captures retaken; graveyard-three-desktop and the four card captures opened at full size, the other 11 opened too.
  - Accepted (2026-11-25): the phone Settings test now checks what is seen (owner decision); `npm run verify` fully green, 1 570 of 1 570 unit tests, Playwright 671 passed, 9 skipped, 0 failed, 145 807 bytes, 446 elements.
- [x] 4a. Checkpoint - R7 room follow-up
  - Run the room checkpoint. Retake CANDLE, CONTROLS and GHOSTS, plus the two candle-top captures. Keep the graveyard captures.
  - _Requirements: R7, R13. Design: D5, D9._
  - Result (2026-11-25): Type check, lint, all 1 566 unit tests and the production build passed. Playwright reported 658 passed, 9 skipped and 2 failed. The controls text-placement timeout passed on retry alongside the R7 browser check. The known R1.6 graveyard placeholder failure remains (41 of 45 cut). The build measured 136 966 raw JS and CSS bytes and 430 maximum-content elements (219 scene, 78 ghosts, 133 Place). GPU timing at 1920 x 1080 on Intel UHD Graphics (Direct3D 11) was 16.700 ms median and p95 over 600 frames. All 54 room capture cases passed and their PNGs were inspected. The 18 graveyard PNGs retained their SHA-256 hashes. E11 passed with 72 files.
  - `costume-reviewer`: PASS for R7, with a subtle shade on the phone beads and a browser compatibility advisory for typed CSS `attr()`. The reviewer also reported a graveyard lint error. A fresh `npm run check` reproduced `no-useless-assignment` at `src/graveyard/geometry.ts:219`, after that file changed during the checkpoint. The room checks passed. The project-wide gate remains open.
  - Closed (2026-11-25, owner item 4): the lint error at `src/graveyard/geometry.ts:219` is gone (the round 3 rewrite of `stoneFace` removed the useless assignment; `npx eslint src/graveyard/geometry.ts` and `npm run check` are clean). The controls text-placement test has `test.setTimeout(90_000)` for its 30 loads. The R1.6 failure is fixed by owner correction 1 (0 of 90 cut). `npm run verify` passes in full, exit 0: 1 566 of 1 566 unit tests, Playwright 661 passed, 9 skipped, 0 failed. 140 641 raw JS and CSS bytes, 430 counted elements (219 scene, 78 ghosts, 133 Place). No room file changed since this checkpoint's GPU run (16.700 ms median and p95) and room captures.

### Batch 2 - Lighthouse, sky, daylight, grass (R3, R4, R5, R6)

- [x] 5. Lighthouse lamp and beam (R3)
  - [x] 5.1 Move the tower to x 540, add `lampLit` in `src/graveyard/lamp.ts`, the lit and dark glass, `--lamp-lit`, the tower rim token, and the tower rectangle in `placeCard`'s avoid list: `place.ts`, `view-dom.ts`, `graveyard.css`.
    - _Requirements: R3.1-R3.4, R3.9, R3.10. Design: D3._
  - [x] 5.2 Add the beam polygon in its clipped wrapper, the 10 s sweep, and the reduced-motion still angle: `place.ts`, `graveyard.css`.
    - _Requirements: R3.5-R3.8. Design: D3._

- [x] 6. Moon, stars and falling star (R4)
  - [x] 6.1 Merge the 30 background stars into one path at opacity 0.065, add `stateStarCount`, the 12 frozen `STATE_STAR_POSITIONS` and the state-star circles: `sky.ts`, `place.ts`, `graveyard.css`.
    - _Requirements: R4.1-R4.3, R4.13. Design: D3._
  - [x] 6.2 Add `previousDayKey`, `moonPhase`, the moon disc with its phase mask and `--moon-phase`, and `STRINGS.graveyard.moonText` with its hidden sentence on the graveyard group: `sky.ts`, `strings.ts`, `place.ts`, `view-dom.ts`.
    - _Requirements: R4.10-R4.12, R12.6, R12.8. Design: D3, C1 to C3._
  - [x] 6.3 Add `falling-star.ts` (`initialPlayedKey`, `eligibleSessionKey`), the Played key in `main.ts`, the streak and glow elements, and the reduced-motion halo: `falling-star.ts`, `main.ts`, `view-dom.ts`, `graveyard.css`.
    - _Requirements: R4.4-R4.9, R4.13. Design: D4, 1.1._
  - [x] 6.4 Write property test for the Played key in `src/graveyard/falling-star.prop.test.ts` (PROP_PARAMS).
    - **Property 6: The falling star plays at most once per Session key**
    - **Validates: Requirements 4.5, 4.6, 4.7**

- [x] 7. Daylight while the watch has burned out (R5)
  - [x] 7.1 Add the sun disc and the glow band from the published dawn stops, driven by the existing `--dawn`, with a still version under reduced motion: `place.ts`, `graveyard.css`.
    - _Requirements: R5.1-R5.9. Design: D3._

- [x] 8. Grass movement (R6)
  - [x] 8.1 Add the grass clumps, their sway and beam-lit tint, and the still version under reduced motion: `place.ts`, `graveyard.css`.
    - _Requirements: R6.1-R6.6. Design: D3, D9 (R6 line)._

- [x] 9. Sky properties and browser checks
  - [x] 9.1 Write property test for the sky in `src/graveyard/sky.prop.test.ts`, including the DST and `previousDayKey` cases (PROP_PARAMS).
    - **Property 3: The sky agrees with history and phase**
    - **Validates: Requirements 3.2, 3.3, 4.1, 4.2, 4.3, 4.10, 5.1, 5.7**
  - [x] 9.2 Extend `src/graveyard/ui-only.prop.test.ts` and `art-only.prop.test.ts` with the Batch 2 inputs (PROP_PARAMS).
    - **Property 9: The new art leaves engine state, stored history and settings unchanged**
    - **Validates: Requirements 12.7**
  - [x] 9.3 Browser checks for R3 to R6 (lamp states, beam clip, star radii and contrast, moon phases at 1x on the phone, falling star once, grass tint contrast). Add the four Batch 2 captures and update `e2e/screenshot-list.ts`.
    - _Requirements: R3-R6, R12, R13.6, R13.7. Design: D3, D4, D9._

- [x] 10. Checkpoint - Batch 2 ready to ship
  - Run the checkpoint procedure. Retake GRAVEYARD plus the four Batch 2 captures and the eight Batch 1 captures. Run the GPU timing for the graveyard with the beam sweeping.
  - Show the owner `graveyard-empty-phone.png` at 1x (360 x 640) for the background-star decision (D3). Confirm costume-review rows 1 and 3 and advisories 1, 2, 3 and 6 on the retaken screenshots.
  - _Requirements: R4.1, R13. Design: D3, D9._
  - Result (2026-11-25): tasks 5 to 9 built: `lamp.ts`, `sky.ts` (`todaysStubs`, `stateStarCount`, `previousDayKey`, `lastSevenDays`, `moonPhase`, `moonShadow`, `moonStep`), `falling-star.ts`, the sky in `placeSvg` (tower at 540 with its rim, lamp glass and glow, clipped beam, one background-star path at 0.065, 12 frozen state stars, the moon and its hidden sentence, sun and glow band, 15 grass clumps), the Played key in `main.ts`, P3 (`sky.prop.test.ts`), P6 (`falling-star.prop.test.ts`), P9 (ui-only, art-only), contrast pairs, `e2e/night-sky.spec.ts`, 4 captures (inventory 76), and case (b) in `scripts/frame-budget.mjs`. Differences from D3: moon r 30 at (456, 72) and five drawn phases (R4.10 fallback, eight not distinguishable at 1x on the phone even at r 30); beam half-angle 12°, rest angle 28° down-left; the sky stops no longer lighten at dawn (R5.2); the lighthouse stays in forced colours. `npm run verify`: 1 582 of 1 582 unit tests; Playwright 681 passed, 9 skipped, 0 failed. 152 884 bytes (under 155 000), 466 elements (219 scene, 78 ghosts, 158 Place, 7 ring, 4 front; under 490). GPU 1920 x 1080, 600 frames: room 16.700 / 16.700 ms, graveyard at maximum content 16.700 / 16.700 ms. 22 graveyard captures retaken and opened. `costume-reviewer` (22 opened): PASS with conditions. Waiting for the owner.

### Batch 3 - Window, Door, room shelf, wall (R8, R9, R10, R11)

- [x] 11. Not yet checked: ghost placement against the new room (first Batch 3 task; every later Batch 3 task depends on it)
  - Result "not yet checked" list (2026-11-26): item 1 done (11.1, three landscape sizes measured). Item 2 done (11.2 to 11.4, edited source, no fallback). Item 3 done (11.4, drift swept against every guard, minima recorded). Item 4 done (11.5, after the owner's ruling: the Door is lifted by exactly the shortfall on short compact viewports, at most 3 px; Door to Pause at least 8 px over 320 to 450 x 540 to 600 in the browser). Item 5 done (11.5: Door hit area 44.1 px wide at 360 x 540 and 44.1 at 320 x 540, 45 x 90 px at 360 x 640; return control 48 x 24 px face with a 44 x 44 px hit area at 360 x 640).
  - [x] 11.1 Apply the D6 landscape frame and CSS remap, then check in the browser that the rendered frame is `{10, 44, 152, 172}` at the three landscape sizes (item 1).
    - Result (2026-11-26): `LANDSCAPE_WINDOW` is `{10, 44, 152, 172}` and the `.frame`/`.window`/`.stars` rule is `translate(10px, 44px) scale(calc(152 / 120), calc(172 / 210)) translate(-240px, -50px)` (the design's matrix is right against `room.ts`: `.f-wood` is exactly the 240, 50, 120 x 210 rect). The landscape dawn field also depended on the glass: its apex must sit at the glass centre (light.prop D3), so `DAWN_FIELD.landscape.shift` went 140 to 219 (apex x 165 to 86) and the CSS matrix with it. `windowPoint` in `e2e/room-art-fixtures.ts` follows the x scale. Rendered `.f-wood` in room units: 1280 x 800 `{10, 44.000001, 152.0004, 172.0001}`, 1920 x 1080 `{9.99999, 44.0, 152.0004, 172.0001}`, 3840 x 2160 the same (new `room-art-wide.spec.ts`, 3 tests). The landscape frame mix went 72% to 62% (`--set-frame` into `--set-sill`) because the frame/glass contrast at lit-last-minute fell to 1.095 (minimum 1.10) at 1280 x 800 with the window 195 units farther from the light centre; it is now 1.109.
    - _Requirements: R8.1, R8.2. Design: D6, Ghost placement._
  - [x] 11.2 Edit `src/ghosts/slots.ts`, `src/ghosts/place.ts`, `src/ui/layout.ts` and `src/scene/constants.ts` with the new window, Door and room-shelf rectangles, guards and anchors (item 2).
    - Result (2026-11-26): `LANDSCAPE_WINDOW_GUARD` `{7, 38, 161, 184}`, `DOOR_RECT` `{20, 750, 75, 150}` (in `ui/layout.ts` and `graveyard/geometry.ts`), `DOOR_GUARD` `{10, 739, 95, 171}`, `ROOM_SHELF_LANDSCAPE` `{185, 62, 110, 40}` with guard `{181, 58, 118, 48}`, `ROOM_SHELF_COMPACT` `{14, 164, 110, 40}` with guard `{11, 161, 116, 46}` (both guards join `ghostGuards`), and the new anchors in `slots.ts` (portrait slots 3, 5, 7, 9, 11 up to y 367, 261, 473, 579, 685; landscape slot 0 to x 385). `graveyard.css` sizes the Door 75 x 150 and keeps its handle and bar at the D7 latch height (y 840.5) and x 80.5. Tests that pinned the old numbers were moved: the geometry and layout tests, the frozen Prototype comparison (now against its own recorded Door), `e2e` dawn sill sample, halo-below-frame (now halo-right-of-frame in landscape) and handle sample. Difference from the design: the compact room-shelf guard left no plan at 360 x 558..588 and a band near 402 x 702 to 436 x 738 (the 12 px lattice fallback in `planGhosts`), so the lattice step went 12 to 4 (no minimum lowered; the reference viewports use the design anchors and are unchanged; integer sweep 360..520 x 530..800 and a 3-unit sweep to 3840 x 2160 all give 12 anchors).
    - _Requirements: R8.10, R9.6, R9.8, R10.9, R13.5. Design: Ghost placement._
  - [x] 11.3 Re-run P1 on the edited source in `src/ghosts/place.prop.test.ts` (PROP_PARAMS).
    - **Property 1: Ghost placement is deterministic and append-stable**
    - Result (2026-11-26): P1 passes on the edited source (PROP_PARAMS; deterministic plan and append-stable placements at 360 x 640, 1280 x 800, 1920 x 1080, 3840 x 2160).
    - **Validates: Requirements 8.10, 9.8, 10.9, 13.5**
  - [x] 11.4 Re-run P2 on the edited source, with the swept drift extents against every guard and the recorded minima at all five viewports (item 3; PROP_PARAMS).
    - **Property 2: Ghost extents stay disjoint and clear of every guard**
    - Result (2026-11-26): P2 passes (PROP_PARAMS, sweep 360..3840 x 540..2160, drift 8 swept against every guard), and a new test records the minima at the five references. 360 x 640 and 1470 x 1390: area gap 4, guard clearance 3, swept ghost to guard 6.25, inset 1 (161 at 1470 x 1390), overflow-mark clearance 46. 1280 x 800, 1920 x 1080, 3840 x 2160: area gap 8, guard clearance 1, swept ghost to guard 5.59, inset 1, anchor triple span 73 (x) and 70 (y), overflow-mark clearance 21. All equal the design table. No R13.5 fallback used (room shelf kept, Door stays 75 x 150).
    - **Validates: Requirements 8.10, 9.6, 9.8, 10.9, 13.5**
  - [x] 11.5 Check the Door's 8 CSS px clearance to the controls on compact (item 4) and the 44 CSS px hit targets of the return control and the Door at 0.6 scale (item 5). On any failure, stop and report under R13.5.
    - Result (2026-11-26, after the owner's decisions; re-checked against the redrawn Door of 13.1): TICKED. (1) Door and Pause (R9.2 amended): `placeControls` returns `doorLift` (room units; `doorLiftPx` in `src/ui/layout.ts` takes the Door rectangle and the four zone controls and returns the shortfall to 8 px, using only the vertical part of the clearance for a control beside the Door). `main.ts` writes it once per change as `--door-lift` on `#app` (`style.setProperty`); `scene.css` moves `.door-wood` by `translateY(calc(var(--door-lift, 0) * -1px))` and `graveyard.css` lowers the Door button's and the shut Door's `top` by the same value, so they move together. Lift at the five reference viewports: 0. Largest lift over the sweep (320..600 x 540..900 at 1 px, then 320..3840 x 540..2200 every 10 px): 3.0 px = 5.56 room units at 324 x 540 (360 x 540: 3.0 px, 5.56 units; 320 x 540: 1.67 px, 3.1 units); inside the ghost guard (11 units) and under the 4 px stop. Browser check `e2e/door.spec.ts` (sampled grid, widths 320..450 and heights 540..600 every 10 px, the edges, 360 x 540, 360 x 594, 324 x 540, 321 x 599; lit and idle): the Door button or shut Door and the drawn Door agree within 0.5 px and stand at least 8 px (8 minus 0.05 for SVG rounding; the worst case measured 7.99) from Pause; lift 0 at the five references. (2) Door touch target (R13.5): `button.door::before` is a transparent box widening the hit area to 44 CSS px (each way, centred on the Door, only where the Door is smaller); the border, outline and handle stay on the Door, so the outline follows the arch (border radius 37.5 units). Measured by walking `elementFromPoint` from the centre: 45 x 82 px (box 44.16 x 81.16) at 360 x 540, 45 x 81 (44.13 x 80.13) at 320 x 540, 46 x 91 at 360 x 640 (drawn 45 x 90); no size was found where 44 is not reached; the box stays inside the Door's ghost guard and off Pause, Let it go dark and Settings. Return control unchanged: 48 x 24 px face with a 44 x 44 px hit area at 360 x 640. Earlier, before the ruling: NOT TICKED, R13.5 STOP: the hit targets hold and the Door clears the controls by 8 px at the four compact references, but not on short compact viewports. Door 45 x 90 px at 360 x 640 (browser); return control face 48 x 24 px with a 44 x 44 px hit area (`::after`, browser). Door-to-control gap at 360 x 640 is 18 px, 375 x 667 19.75, 768 x 1024 45.3, 1470 x 1390 293.8 (new layout test). Below about 600 px of height the Door (now standing on the floor line, R9.2) is nearer the Pause button than 8 px: 360 x 540 gives 5.0 px, 360 x 594 gives 7.7 px, and the 6 px grid over 360..1800 x 540..2200 has 134 compact viewports under 8 (all heights up to 594, widths up to 450, always the Pause button). The old Door ended 10 units above the floor line, which kept 8 px. Nothing lowered; the owner chooses (raise the Door off the floor in compact only, move Pause, or accept for heights under 600).
    - _Requirements: R9.6, R2.12, R12.4, R13.5. Design: Ghost placement._

- [x] 12. Window and moon (R8)
  - [x] 12.1 Add `windowMoonPosition` (clamped `t`, quantised to 0.5 unit), the `--moon-x` and `--moon-y` writes in `render.ts`, and the per-phase rule (snuffed at `t = 0`, burned-out sets): `src/scene/`.
    - Result (2026-11-26): the new `src/scene/moon.ts` holds `windowMoonPosition(phase, waxHeight)` (t clamped to [0, 1], x and y quantised to 0.5, start {258, 210}, end {342, 70}, burned-out y 265 and x 342; idle and snuffed t = 0; only the wax fraction drives it). The position is on the `SceneModel` as `moonX` and `moonY` (`model.ts` computes it, `types.ts` RANGES gain them), because `render.test.ts` forbids `render.ts` from reading the phase or the wax; `render.ts` writes `--moon-x` and `--moon-y` through its guarded write-on-change table. No engine state or stored field. Measured: 9 new unit tests in `moon.test.ts` (the model now has 21 fields, pinned in `types.test.ts`).
    - _Requirements: R8.4-R8.7. Design: D6._
  - [x] 12.2 Draw the moon disc, glow clipped to the pane and sill mask outside the remapped groups, with the still version under reduced motion: `room.ts`, `scene.css`.
    - Result (2026-11-26): disc radius 9 room units (fill `#dfe6f2`, 10.8 CSS px across at 360 x 640, 14.4 px at 1280 x 800), glow a static radial gradient (0.22 alpha to 0 at 18 units), both inside one `.moon-glass` group masked by the existing `cw-panes` mask (the glass; it ends at the sill, so the mask is also the sill mask and a disc set at y 265 is hidden). Landscape: `.moon-glass` joins the remap rule, and `.moon` undoes the matrix's scale with `scale(120 / 152, 210 / 172)` after its `translate(--moon-x, --moon-y)`, so the centre follows the same mapping and the net scale is 1 (a deviation from "outside the remapped groups": same result, no second clip path). Opacity is `1 - var(--dawn)`; the 3 s ease and the set slide run only when eased, and reduced motion has none. Measured by `e2e/night-window.spec.ts` (12 tests) at 360 x 640, 1280 x 800 and 1920 x 1080: the disc is round within 0.1 px and inside the glass at t = 0, 0.5 and 0.99, centre pixel within 8 of `#dfe6f2`, opacity 0 and `--moon-y` 265 at burned-out. Contrast 14.7:1 and 12.1:1 (unit test). Scene elements 219 to 226 (total 478), built bytes 156 953.
    - _Requirements: R8.3, R8.8, R8.9. Design: D6._

- [x] 13. Door (R9)
  - Result (2026-11-26): done (13.1). Door redrawn 75 x 150 with no net element added; lift and hit area as in 11.5.
  - [x] 13.1 Redraw the Door as 75 x 150 with arch, hinges, latch and threshold, with no transition in any mode: `constants.ts`, `room.ts`, `src/graveyard/` Door HTML. Re-check task 11.5 against the drawn Door.
    - Result (2026-11-26): `DOOR_WOOD` in `src/scene/setting.ts` (not `constants.ts`, where the Door's wood has always lived) is `arch {20, 750, 75, 150, r 37.5}`, four planks of 16.75 units (x 24..91, y 750..900), hinges at y 781.5 and 826.5, latch `{71.5, 832, 18, 17}` (centre y 840.5, the handle's height), threshold `{20, 895.5, 75, 4.5, highlightY 896.2}`; `room.ts` builds the arch from it. Difference from the design text: the arch's straight run ends at y 787.5 (top plus r), not 862.5. D7's `V862.5` is 900 minus 37.5, which would put the arc's top at 825 and make a 75 x 75 Door; 787.5 gives the 150-unit height with 112.5 units of straight jamb. The same elements as before (no `transition` or animation on the Door; scene.css and graveyard.css say so in a test): element delta 0 (maximum-content total 478, scene 226), bytes 156 953 to 157 838. The Door button and the shut Door have the arch border radius (37.5 units over 4.5) and keep the handle and bar at y 840.5. Tests moved: `setting.test.ts` (geometry), `scene.css.test.ts` (lift rule), `layout.test.ts` (lift sweep), `room-art-ghosts.spec.ts` E6 (`::before` is now the transparent hit-area box). Task 11.5 re-checked against the drawn Door (`e2e/door.spec.ts`).
    - _Requirements: R9.1-R9.7. Design: D7._

- [x] 14. Room shelf (R10)
  - Result (2026-11-26): done (14.1 to 14.3). The shelf adds 6 elements (design estimate 13): scene 226 to 232, maximum-content total 478 to 484 (stop line 490). Bytes 157 838 to 159 503 (under 165 000). countTodaysStubs (visible.ts) shares 	odaysStubs with the state stars; main.ts passes 	odaysStubCount every frame; 
ender.ts writes --shelf-count and the +n more text on change; scene.css clips one wax path and one wick path to min(count, 4) stubs with clip-path: inset(...) view-box. Wax-to-wall and wax-to-board contrast from the tokens is at least 3.67 (design 3:1); lit it is 2.05 to 2.46 in the lit states and 1.07 at snuffed (near-dark stub accepted). Property 8 in shelf.prop.test.ts and moon.prop.test.ts; browser checks in e2e/night-shelf.spec.ts (no captures).
  - [x] 14.1 Add `countTodaysStubs` in `src/graveyard/visible.ts`, pass `todaysStubCount` through `Scene.apply` and write `--shelf-count` in `render.ts`: `main.ts`, `src/scene/`.
    - _Requirements: R10.3, R10.4. Design: D7, 1.1._
  - [x] 14.2 Draw the shelf board, up to 4 stubs in `--stub-wax`, the overflow text from `STRINGS.graveyard.more`, in both compositions: `room.ts`, `scene.css`, `light.ts`.
    - _Requirements: R10.1, R10.2, R10.5-R10.8. Design: D7._
  - [x] 14.3 Write property test for stubs and window-moon progress in `src/graveyard/shelf.prop.test.ts` and a `windowMoonPosition` test beside `src/scene/light.prop.test.ts` (PROP_PARAMS).
    - **Property 8: Room shelf stub count and window-moon progress**
    - **Validates: Requirements 8.4, 10.2**

- [x] 15. Wall stripes (R11)
  - [x] 15.1 Add the non-adjacent stagger check (gap 12) to `build()` in `src/scene/setting.ts`, and test the joint-alignment coverage against the shipped seed.
    - _Requirements: R11.1-R11.3. Design: D8._
    - Result: Gap-12 check added to `build()` (shipped seed only: it needs 39 378 of 50 000 tries, other seeds keep the old rules so Property 14 still builds every seed). Worst aligned-joint column (joints within 6 units, share of the 628-unit tile) 40.1% (courses 0, 4, 6) -> 15.1% (course 6); every course pair keeps joints 12 units apart (min 12). Pinned in `setting.test.ts`.
  - [x] 15.2 The fix re-rolls the wall. Re-measure the seed-pinned room-art numbers named in D8 (block counts, accent share, joint and board contrast P14), and update the tests and steering where a number moved. No screenshot is retaken here: the wall's retake happens once, at the task 17 checkpoint.
    - _Requirements: R11, R13.7. Design: D8._
    - Result: Re-rolled wall: 42 -> 40 blocks, tone counts 12/11/11/6/2 -> 12/11/11/4/2, listed joints 40 -> 39 (null joint [[2,4]] only), mean joint width 5.54 -> 5.44, min 3.40 -> 3.60; tile 6196 -> 6049 chars. Updated `setting.test.ts` and `prototype.test.ts` (frozen tile compared with `wallTile(seed, false)`). E3 and P14 floors unchanged and pass; no steering number moved. Stripe browser check in `e2e/night-wall-stripes.spec.ts` (worst band 18.4% of rows, limit 50%); task 16.2 keeps the Batch 3 captures.

- [x] 16. Batch 3 properties and browser checks
  - [x] 16.1 Extend `ui-only.prop.test.ts` and `art-only.prop.test.ts` with the window moon, Door and room shelf (PROP_PARAMS).
    - **Property 9: The new art leaves engine state, stored history and settings unchanged**
    - **Validates: Requirements 12.7**
    - Result: `ui-only.prop.test.ts` adds the window moon (`windowMoonPosition`), the Door lift (`placeControls(w, h).doorLift` at 1 to 3 random viewports) and the room shelf (`countTodaysStubs` at two day keys) over every frozen state, and checks that frozen settings keep their stored form; `art-only.prop.test.ts` adds the art inputs `windowMoon`, `doorLift` and `roomShelf` (through the real `createScene` renderer with `todaysStubCount`) and checks the frozen settings after each input. Both carry the tag `Feature: night-and-graveyard, Property 9: ...` at PROP_PARAMS (300 runs); 1625 unit tests pass.
  - [x] 16.2 Browser checks for R8 to R11 (moon arc inside the glass, Door ratio and floor contact, shelf 0/1/5 stubs, stripe test of R11.2 at 1920 x 1080 and 3840 x 2160). Add the nine Batch 3 captures and update `e2e/screenshot-list.ts`.
    - _Requirements: R8-R11, R12, R13.6, R13.7. Design: D6, D7, D8, D9._
    - Result: Gaps filled: `e2e/night-window.spec.ts` now also checks that the disc centre lies on the arc point for t = 0, 0.5 and about 0.99; `e2e/door.spec.ts` checks the 75 by 150 Door at the five reference viewports (height / width = 2.000, 60 x 120 CSS px at 1280 x 800), and the lift grid tests keep the floor-contact exception. Shelf 0/1/5 (`night-shelf.spec.ts`) and the stripe test at 1920 x 1080 and 3840 x 2160 (`night-wall-stripes.spec.ts`) already existed. The nine Batch 3 captures are in `e2e/screenshots.spec.ts` and `e2e/screenshot-list.ts`; the inventory and E11 go from 77 to 86 files.

- [x] 16A. The burned-out room at dawn (R11A; owner's review at 3819 x 1876, 2026-11-25; not to be built until the owner says so)
  - [x] 16A.1 Time band: remove `.zone-dawn` and `--zone-bg-brightest`, keep `--zone-bg-darkest` in every phase with a fixed short shadow, and add at most a faint warm lift inside the window shaft above y 900. Update the room-art handoff tests that expect the bright band (`src/scene/scene.css.test.ts`, `src/ui/style.test.ts`, `src/scene/room.test.ts`, the e2e band samples at dawn) to the one rest colour and keep the text contrast checks.
    - _Requirements: R11A.1, R11A.2, R11A.7. Design: D8A._
    - Result: `.zone-dawn` (rule, rect and easing selector) and `--zone-bg-brightest` are removed; `.zone-rest` fills `--zone-bg-darkest` with a fixed `drop-shadow(0 -2px 3px var(--zone-bg-darkest))` in every phase. No warm lift was added (left to the costume reviewer at task 17). The text area reads #080b12 in idle, lit, paused, burned-out and snuffed (worst channel distance 0); ivory time text on the band is 15.83:1 in every phase. Scene elements 232 -> 231, maximum content 483.
  - [x] 16A.2 Ember: `EMBER` to `{ cx: 300, cy: 458, r: 6 }`, a 10 s `ember-fade` animation under `data-ember="on"`, hidden under reduced motion, set in `render.ts` only on a `lit` or `paused` to `burned-out` change seen in this page (none after a reload). Grep for other readers of `cooling` before removing it. Update the radius checks in `room.test.ts` and the opacity test in `scene.css.test.ts`.
    - _Requirements: R11A.3, R11A.4, R12.5, R12.7. Design: D8A._
    - Result: `EMBER = { cx: 300, cy: 458, r: 6 }`; `.ember { opacity: 0 }` plus `ember-fade` (10 s, linear, forwards) under `[data-settled][data-ease][data-ember="on"]`; `render.ts` keeps the last applied phase and sets `data-ember` on only for a lit or paused to burned-out change. The only readers of `cooling` were the scene model, its type, `render.ts` (`--cooling`), `scene.css` and tests, so the field and the property are removed. Browser: opacity 1 at the end, 0 after 10.3 s of real time (seeked: 1 at 0 s, 0.1 at 9 s, 0 at 10 s), none after a reload 2 s after the end, none under reduced motion.
  - [x] 16A.3 Ghosts at dawn: `data-dawn` on the ghost layer root from the phase, the two dawn opacity values, `.drift { animation: none }` in `ghosts.css`. Measure the paler outline against the dawn room and raise the values until 3:1 holds. Add the unit checks (same plan in `lit` and `burned-out`; no drift animation at dawn; lit values return). (Owner correction, 2026-11-28: the "no drift" part is superseded by R11A.8, built in `room-furniture` task 13.12; the paler values stay.)
    - _Requirements: R11A.5. Design: D8A._
    - Result: `layer.ts` takes the phase and writes `data-dawn`; `ghosts.css` adds `--ghost-opacity-dawn: 0.45`, `--ghost-stroke-opacity-dawn: 0.62` and `.drift { animation: none }` at dawn. A stroke of 0.55 gave 2.77:1 over the brightest room bound #566683, so it was raised to 0.62 (3.08:1 on the bound, 7.09:1 on the darkest). A fill of 0.3 left the eyes 2.06:1 on the body over the darkest dawn room (room-art D1), so it was raised to 0.45. Measured on the dawn room across the swept areas: outline worst 3.43:1 and eyes 3.30:1 at 1280 x 800, wide and 4K; 3.93:1 and 3.59:1 at 360 x 640. A new `src/ghosts/layer.test.ts` checks the same plan in lit and burned-out.
  - [x] 16A.4 Browser checks in `e2e/night-candle.spec.ts` and `e2e/ghosts.spec.ts`: band colour equals the rest colour in all five phases; ember absent at once after a reload while `burned-out`, present after a live burn-out at its end and 0 opacity 10 s later, absent under reduced motion; ghost positions and count equal in `lit` and `burned-out`, opacity lower, no drift. Run the unit and e2e suites for the files touched.
    - _Requirements: R11A.1-R11A.5, R13.6. Design: D8A._
    - Result: `e2e/night-candle.spec.ts` checks the band in five phases, the live ember, and the ember after a reload and under reduced motion; `e2e/ghosts.spec.ts` checks 12 ghosts (21 distractions) with equal slot, index, size, rest and mark in lit and burned-out, fill 0.55 -> 0.45 and stroke 0.8 -> 0.62, drift animations 12 -> 0, boxes unmoved over 1.5 s, and data-dawn cleared by a new Light. Old e2e checks updated: `scene.spec.ts` (band colour, ember), `controls.spec.ts` and `room-art-base.spec.ts` (time-text contrast floor 15.8 at dawn), `controls-polish.spec.ts` (shadow at dawn: room difference now above 4, measured 7). 34 of 34 pass in `night-candle` and `ghosts`.
- [x] 17. Checkpoint - Batch 3 ready to ship
  - Report the measured raw JS+CSS bytes first, before the rest of the procedure and before task 16.2 is accepted. Stop and report at the 165 000-byte or 490-element line (owner decision before Batch 3).
  - Run the checkpoint procedure. Retake CANDLE, CONTROLS, GHOSTS, GRAVEYARD and the Batch 3 captures. This is the one retake for the wall fix of task 15, which changes every screenshot that shows the wall. Confirm costume-review row 2 and advisories 4, 5 and 8.
  - The burned-out room changes of task 16A also change these captures, which are retaken in the same pass: `candle-burned-out-desktop.png`, `candle-burned-out-desktop-reduced.png` and `candle-burned-out-phone.png` (band, ember, ghosts at dawn) and `controls-invalid-length-dawn-desktop.png` (the band behind the length message). Any GHOSTS or other capture taken in `burned-out` is retaken too; the lit and idle captures change only through the wall fix. Open each and check: the band is the rest colour, the ember is a small point at the wick tip (a capture taken at the end shows it, one after 10 s shows none, the reduced-motion one shows none), and the ghosts are paler.
  - `costume-reviewer` rules on the ember and on the ghosts at dawn ("ghosts show this session's distractions, at rest once the session is over"), and confirms the band with the setting removed (R11A.6). Record the verdicts.
  - _Requirements: R13, R11A. Design: D9, D8A._
  - Result (2026-11-25): 159 722 raw JS and CSS bytes (under 165 000). `npm run verify`: 1 627 of 1 627 unit tests; Playwright 730 passed, 9 skipped, 0 failed. 483 maximum-content elements (231 scene, 78 ghosts, 163 Place, 7 ring, 4 front; under 490). GPU at 1920 × 1080, 600 frames (Intel UHD Graphics, Direct3D 11): lit room median 16.700 ms, p95 16.800 ms; graveyard at maximum content median 16.700 ms, p95 16.800 ms. One ghost placement solve (`planGhosts`, lattice step 4, in Node): 0.04 ms at 360 × 640 (the anchors fit), 1.3 ms mean and 3.2 ms worst at 360 × 540 (the lattice fallback); it runs only when the layout changes. All 87 captures retaken (86, plus `ghosts-dawn-desktop.png` from the review's condition C1), byte-identical across two full runs; the `costume-reviewer` opened all 86 retaken files and the agent opened 14 of them itself plus the new one. `costume-reviewer` (86 opened): PASS with conditions. C1 (no capture of ghosts at dawn) is closed by `ghosts-dawn-desktop.png`: 12 pale, still ghosts, no mark. Advisories for the owner: stub wax 2.05:1 to 2.46:1 against the wall under real light (3:1 from the tokens), the room shelf reads thin and its "+n more" text small, the Door bar and outline read flat, and the landscape window frame barely separates from the wall. Row 2, advisories 4, 5 and 8 confirmed; ember and dawn ghosts accepted; band confirmed with the setting removed by inspection; no warm lift wanted.
  - Owner corrections after the checkpoint (2026-11-25): (1) the Door's bar is dark iron with two brackets inside the plank group, the light outline is gone and the surround is a stone arch in the wall's tones; the requested 3:1 of the Door against the wall by the arch and planks was not reached (1.17:1 to 1.75:1; bar against planks 1.22:1 to 1.42:1), open for the owner. (2) The room shelf has a board with a front edge and two brackets, four stubs in the candle's wax gradient (10.8 to 12.6 CSS px tall at 360 × 640), and no "+n more" text in the room; guards and anchors unchanged. (3) Background stars at opacity 0.20 (2.86:1 to 3.28:1, state stars at least 3.60 times stronger; R4.1 amended). (4) The R11.2 browser stripe check removed (R11.2 names the joint-coverage unit test as the guard); the controls-polish shadow floor set to above 6. `npm run verify`: 1 630 unit tests; Playwright 734 passed, 9 skipped, 0 failed. 160 274 bytes; 488 elements. All 87 captures retaken and all changed; the `costume-reviewer` opened all 87: PASS with conditions (record the Door's open 3:1 point in the spec, done in D7 and R9; keep the forced-colours Door border and bar under test).
  - Closed (owner decisions, 2026-11-25): the Door's contrast is accepted as built and R9.5 is amended (planks and arch lit like the wall with no fixed contrast against it; identified by the amber handle at 3:1 or more against the planks when usable, the barred or unbarred shape, the focus outline, the accessible name and the forced-colours border and bar); D7, scene.md and README match. The background stars are accepted at 0.20 opacity as "starry but sparse". Final GPU timing on the final build at 1920 × 1080, 600 frames (Intel UHD Graphics, Direct3D 11): lit room median 16.700 ms, p95 16.700 ms; full graveyard (beam sweeping, grass stirring, 10 stones, 3 shelves, 12 state stars) median 16.700 ms, p95 16.700 ms; both within 17.5 / 25 ms. Final `npm run verify`: 1 630 of 1 630 unit tests; Playwright 734 passed, 9 skipped, 0 failed; 160 274 bytes; 488 elements (236 scene, 78 ghosts, 163 Place, 7 ring, 4 front).

### Close

- [x] 18. Documentation and usage log (after the Batch 3 checkpoint)
  - [x] 18.1 Update `README` (screenshot count 87, new features) and the state table in `.kiro/steering/product.md` (BRIEF is not edited).
    - _Requirements: R12.1, R13.7._
    - Result: README now says 87 screenshots (34 `candle-*`, 20 `controls-*`, 10 `ghosts-*`, 23 `graveyard-*`), lists the new features and has `night-and-graveyard` in its spec list. `product.md` gains rows for the lamp and beam, state stars, graveyard moon, window moon, room shelf and the Door's bar and handle, and the Dawn row now names the ember and paler ghosts. Door correction text fixed in design D7 and R9.5; the 3:1 Door contrast was recorded as open for the owner, and is now closed by the owner's decision (R9.5 amended).
  - [x] 18.2 Update `.kiro/steering/structure.md`: screenshot counts, new files (`lamp.ts`, `sky.ts`, `falling-star.ts`, their tests), new byte and element baselines in `tech.md`.
    - _Requirements: R13.2, R13.7._
    - Result: `structure.md` lists 87 screenshots, the new graveyard, scene, ghosts and e2e files (including `e2e/capture-freeze.ts`; the removed stripe spec is not listed). `tech.md` records the final baselines: 160 274 bytes, 488 elements, 16.700 / 16.800 ms for the lit room and the graveyard at maximum content. `scene.md` no longer asks for a Door border at 3:1.
  - [x] 18.3 Add the build's entry to `KIRO_USAGE.md` in the existing dated format.
    - _Requirements: R13._
    - Result: entries for items A to E, the task 11.5 stop, Batch 3 and the owner corrections with task 18, each with "Surface: Kiro IDE".

### Follow-up

- [x] 19. Owner corrections from 4K screenshots of the deployed build (2026-11-27; seven items, one round)
  - [x] 19.1 Lighthouse grass: four uneven clumps (5, 3, 7 and 3 blades, heights 5 to 12, leans −3 to 3) on the near hill's line, one path each; the beam-lit stir and the still lean kept. _R6.1._
    - Result: 15 clump paths became 4 (−11 elements).
  - [x] 19.2 Lamp room: a lantern with glazing bars, a cap and a gallery rail, a 20-unit glow clipped to the sky, the same lantern unlit when dark, and two windows and two bands on the tower. _R3 (9A)._
    - Result: +3 elements (bars, rail, windows and bands as one path each); lit and dark glass at least 3:1 by the stylesheet colours.
  - [x] 19.3 Moon at dawn: while `--dawn` is 1 the moon is mirrored about its centre so its lit side faces the sun, at 40% of its night strength (35% gave about 2.7:1 against the sky, under the 3:1 floor); unchanged at night; phase and hidden sentence unchanged. _R4.10A._
    - Result: one CSS transform and opacity; 3.08:1 at 40%.
  - [x] 19.4 State stars: while burned-out they count the sessions burned to the end on the local day the just-ended session ended (`stateStarCount(history, now, dayKeyOf, burnedOutAt)`); the falling star's eligibility and target follow the same day. _R4.2, R4.5, R4.6._
    - Result: a dawn restored after midnight shows its star; the room shelf stays on today (R10).
  - [x] 19.5 Graveyard shelf "+n more": at least 12 units from the stand's right edge at every viewport. _R2.18._
    - Result: 12.98 to 13.00 units measured at seven viewports.
  - [x] 19.6 Card placement: centred on its own item, 8 units below its mound or stub, else 8 above; shifted sideways only to stay inside the bounds; may cover labels, stones, stubs and the stand; the avoidance code removed. _R2.17, R2.11._
    - Result: at 2842 × 1491 with four stones and two shelf days, every card 8.00 units under its item and centred within 0.01.
  - [x] 19.7 Door seating in the room: end the Door at the wall's foot (`TABLE.y` 884), draw the floor in front of it and a stone threshold. _R9.1, R9.2, R9.6, R13.5._
    - First stopped (R13.5): keeping R9.1's 150-unit height means a Door at y 734 to 884, and its guard (11 above) then broke P1/P2 at 360 × 640 (area gap 2, minimum 4); the partial edits were reverted.
    - Result (owner decision, option 1, 2026-11-27): `DOOR_RECT` {20, 734, 75, 150} in `src/ui/layout.ts` and `src/graveyard/geometry.ts`; an explicit `DOOR_GUARD` {10, 739, 95, 155} with its top kept at 739; the Door wood drawn before the table, so the floor strip is in front of its foot; the threshold step {20, 879.5, 75, 4.5} ends at y 884. P1 and P2 pass with the recorded minima at the five reference viewports. With the guard's top 5 units below the Door's top there is no clearance above the Door: at 360 × 640 and 1470 × 1390 one ghost area (anchor [73, 685]) may overlap the arch apex by up to 2 units (about 1.2 CSS px at 360 × 640); landscape keeps 22 units. The compact lift is now 0 at every reference viewport and over 320 to 450 × 540 to 600; the hit area and the return control are unchanged. A browser check finds no Door pixel over the floor strip at 1280 × 800, 360 × 640 and 1920 × 1080.
  - Room shelf day rule (owner decision, 2026-11-27): `stubsOnStarDay(history, now, dayKeyOf, burnedOutAt)` in `src/graveyard/sky.ts` counts for both the state stars and the room shelf (`main.ts` passes the just-ended session's end time while burned-out); `countTodaysStubs` removed. A dawn restored the day after shows a state star and the stub on the room shelf (browser check). R10.2, R10.4, R10.5 and Property 8 amended. R4.10A records that 40% keeps the moon at the 3:1 floor.
  - Closing record (2026-11-27): 160 429 bytes; 480 elements (236 scene, 78 ghosts, 155 Place, 7 ring, 4 front). `npm run verify`: 1 644 of 1 644 unit tests; Playwright 743 passed, 9 skipped, 0 failed (16 workers; the worker count was not lowered). GPU at 1920 × 1080, 600 frames (Intel UHD Graphics, Direct3D 11): lit room median 16.700 ms, p95 16.800 ms; full graveyard median 16.700 ms, p95 16.800 ms. All 87 captures retaken, all 87 changed; the agent opened the checked ones and a 360 × 640 lit-and-dark lantern crop (lit: amber glass and beam; dark: dim glass, no beam), and the `costume-reviewer` opened all 87: PASS with conditions (tick 19.7, done; `graveyard-three-desktop.png` is 1920 × 1080 by the plan of D9, kept; the 2-unit apex overlap cannot be judged at 1x). Advisories: the ghosts' outline reads heavy, the barred Door reads as a dark panel at phone size, the beam is a flat wedge and the room-shelf stubs are small at phone size.

- [x] 20. Owner correction to the graveyard shelf (2026-11-28; seen at 1x at about 2544 x 1258 CSS px, at dawn, with stubs on three days)
  - [x] 20.1 Opaque shelf: the back panel (`.s-back`) is drawn at fill opacity 1 in a solid wood token, so no ground detail shows through. Test: a browser check at 2544 x 1258 at dawn finds no ground detail inside the back panel. _R2.20._
    - Result: the panel was `--set-board-front` at `fill-opacity: 0.55`, drawn above the ground, pebbles and blades, so they showed through; now `.s-back { fill: var(--set-earth-a); fill-opacity: 1; }`, where `--set-earth-a` is #5b4a3e (`src/graveyard/graveyard.css` lines 693 and 632), opaque. An existing token was reused because a new colour token failed the setting-token test. (An earlier version of this line named a token `--set-back` #5c4631; that token does not exist, and the line was corrected on 2026-11-28.)
  - [x] 20.2 The strip under the stubs: the HTML `.stub::after` bar (4 units, `--g-ground`, 5 units past each side, so the strips of a row joined and ended at the last stub) is removed outside forced colours; each stub gets a soft short shadow, one path per row (`b-shade`). Test: a browser check samples the plank between and right of the stubs and finds no flat strip; contrast of the wax is unchanged. _R2.20, R12.4._
    - Result: the strip was the stubs' own `::after` (a flat 4-unit bar in `--g-ground`, purple-grey, 5 units past each side; the strips of a row joined and ended at the last stub); +3 elements (one `b-shade` path per row), Place 159, total 518; 169 982 bytes (+129). Forced colours keep the `::after` board because the art is hidden there.
  - [x] 20.3 The broken plank lines: the two grain segments of each board (with a gap between 40% and 50% of its width, at two heights) are one continuous line at half opacity. Test: a browser check finds the plank line continuous. _R2.20._
    - Result: wood grain, so kept as one faint line.
  - [x] 20.4 Checkpoint: `npm run verify` green; bytes and elements against 180 000 / 550; retake every graveyard capture showing the shelf and open each at 1x; `costume-reviewer` on the shelf. _R2.20._
    - Result (2026-11-28): `npm run verify` green on the first run: 1 779 of 1 779 unit tests in 141 files; Playwright 811 passed, 9 skipped, 0 failed. No timeout, no rerun.
    - Result: 169 982 raw JS+CSS bytes in `dist/assets` (8 files) against 180 000 (stop line not reached). Maximum-content elements 518: scene 271, ghosts 78, Place 159, ring 7, front 3, against 550 (stop line not reached). The earlier figures were 169 853 bytes and 515 elements.
    - Result: all 23 `graveyard-*` captures retaken with CANDLEWATCH_SHOTS=1 (23 passed) and each opened at 1x. The 99-name inventory test passed in the verify run. Room captures were not retaken.
    - Result, findings (every capture, same for each group): the back panel is a solid brown board with no grass or pebbles showing through; there is no flat bar under the stubs, only a small soft shadow under each stub; each board has one continuous faint grain line; one row per day and one stub per finished session, with "+N more" beyond four; the wax is readable and the stubs look like candle stubs; nothing looks like a placeholder.
      - Empty, desktop and phone: the stand is empty, a bare board with two legs and its floor shadow, with "The shelf is bare."
      - One, desktop and phone: three rows (10, 9, 8 Nov), one stub each.
      - Small, desktop and phone: two rows (9, 8 Nov), one stub each.
      - Three, desktop (1920 x 1080) and phone: three rows, one stub each.
      - Ten, desktop and phone: three rows (10, 9, 8 Nov), one stub each.
      - Large, desktop, desktop reduced, phone and wide: rows 9, 8 and 7 Nov with 3, 2 and 4 stubs; "42 older days out of sight". The lowest row stands close to the bottom band on desktop, with nothing cut.
      - Card by keyboard and by touch, desktop and phone: the card sits over part of the stand and the stub under it stays readable; one stub per row.
      - Lamp lit, lamp dark, dawn lit (desktop and phone) and falling-star halo (reduced): the row of four stubs plus "+2 more" or "+1 more", then one stub on each of two lower rows; the stand's opacity and shadows are the same as in the others.
    - Result: no fault found, no code changed in this step.
    - Result, costume-reviewer (two passes, 2026-11-28):
      - Pass 1 opened graveyard-large-wide, graveyard-large-desktop, graveyard-large-phone, graveyard-dawn-lit-desktop and graveyard-empty-desktop. All PASS on the four checks: no ground detail through the shelf; no bar under the stubs, soft short shadows only; grain continuous or absent; one row per day and one stub per finished session, with the wax readable.
      - Pass 2 opened a temporary 2544 x 1258 dawn picture with stubs on three days (the owner's own case; it was in test-results/, not part of the inventory, and was deleted afterwards), plus graveyard-large-desktop-reduced, graveyard-dawn-lit-phone, graveyard-lamp-lit-desktop, graveyard-three-desktop and graveyard-card-touch-desktop. All PASS. In card-touch the card covers the lower rows by design.
      - No blocking finding.
      - Non-blocking findings: at 2544 the stub shadows read as small dark ellipses, slightly stronger than faint; the stand's ground shadow ends sharply; the shelf uses about 17% of a 2544-wide view, with empty board to the right of each row; on the phone the stub shadows are barely visible; "+N more" sits off the board at the right and is easy to miss; "Back to the room" is close to the day labels in the large captures, with no overlap; small dark ticks near some stone feet in the wide capture.
      - Who opened what: the checkpoint run opened all 23 graveyard-* captures; the reviewer passes opened the eleven files above.
  - [x] 20.5 KIRO_USAGE.md entry and the README entry count. _R2.20._

## Coverage check

| Requirement or property | Tasks |
|---|---|
| R1 | 2, 3.4 |
| R2 | 3, 3.4 |
| R3 | 5, 9.3 |
| R4 | 6, 9.3 |
| R5 | 7, 9.3 |
| R6 | 8, 9.3 |
| R7 | 1 |
| R8 | 11.1, 12, 16.2 |
| R9 | 11.5, 13, 16.2 |
| R10 | 14, 16.2 |
| R11 | 15, 16.2 |
| R11A | 16A.1 to 16A.4, 17 |
| R12 | Conventions; 6.2, 9.2, 9.3, 16.1, 16.2 |
| R13 | 1.4, 3.4, 11, checkpoints 4, 10, 17, 18 |
| P1, P2 | 11.3, 11.4 |
| P3 | 9.1 |
| P4 | 3.3 |
| P5 | 2.2 |
| P6 | 6.4 |
| P7 | 1.3 |
| P8 | 14.3 |
| P9 | 9.2, 16.1 |

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "2.2", "3.1"] },
    { "id": 2, "tasks": ["1.4", "3.2", "3.3"] },
    { "id": 3, "tasks": ["3.4"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1"] },
    { "id": 6, "tasks": ["5.2"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2"] },
    { "id": 9, "tasks": ["6.3"] },
    { "id": 10, "tasks": ["6.4", "7.1"] },
    { "id": 11, "tasks": ["8.1", "9.1"] },
    { "id": 12, "tasks": ["9.2", "9.3"] },
    { "id": 13, "tasks": ["10"] },
    { "id": 14, "tasks": ["11.1"] },
    { "id": 15, "tasks": ["11.2"] },
    { "id": 16, "tasks": ["11.3", "11.5"] },
    { "id": 17, "tasks": ["11.4"] },
    { "id": 18, "tasks": ["12.1"] },
    { "id": 19, "tasks": ["12.2"] },
    { "id": 20, "tasks": ["13.1"] },
    { "id": 21, "tasks": ["14.1"] },
    { "id": 22, "tasks": ["14.2"] },
    { "id": 23, "tasks": ["14.3", "15.1"] },
    { "id": 24, "tasks": ["15.2"] },
    { "id": 25, "tasks": ["16.1", "16.2"] },
    { "id": 26, "tasks": ["16A.1", "16A.2", "16A.3"] },
    { "id": 27, "tasks": ["16A.4"] },
    { "id": 28, "tasks": ["17"] },
    { "id": 29, "tasks": ["18.1", "18.2", "18.3"] }
  ]
}
```
