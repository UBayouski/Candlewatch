# Requirements Document

## Introduction

Candlewatch is entered in the Costume Contest. After `night-and-graveyard` the room has a window, a Door and one small shelf, but the owner's review of the 4K and phone screenshots finds three faults: beside a 420-unit candle (550 in the landscape composition) the 75 × 150 Door reads as a mouse hole, the window and the room shelf are small, and the wall is bare. This spec makes the Door and the window larger, replaces the one small shelf with two wall shelves, adds a cobweb, and adds a spider that hangs from the web and lowers on its thread as the pause allowance runs out. Every change stays inside the costume rule of `product.md`: anything that moves or changes shows one piece of state, and a still setting is drawn only where the candle's light or the window's light falls on it.

This spec amends `night-and-graveyard` (R9.1, R9.2, R9.6, R10.1, R10.3, R13.2, R13.3, R13.5 and decision D7, listed in "Amendments"). The amended spec is closed and its files are not edited: where this spec and `night-and-graveyard` disagree, this spec wins.

The current build establishes the baseline. Numbers come from `src/ui/layout.ts`, `src/scene/constants.ts`, `src/scene/setting.ts`, `src/scene/room.ts`, `src/scene/scene.css`, `src/graveyard/geometry.ts`, `src/graveyard/graveyard.css`, `src/ghosts/slots.ts`, `src/ghosts/place.ts` and their tests, `src/engine/` and `src/strings.ts`.

- **Door.** `DOOR_RECT` is `{ x: 20, y: 734, w: 75, h: 150 }` (45 × 90 CSS px at 360 × 640), standing on the top of the floor strip (y 884). The arch has radius 37.5. `DOOR_WOOD` draws four 16.75-unit planks, two hinges, a latch plate and, while a focus session runs, a bar (y 819 to 829) and two brackets. `door-wood` is 28 elements. The amber handle is an 11-unit disc on the button, 85 units below its top. `DOOR_GUARD` is `{ x: 10, y: 739, w: 95, h: 155 }`: its top is 5 units below the Door's top, and at the compact reference viewports the nearest ghost area (anchor `[73, 685]`) overlaps the Door's rectangle by 2 units at the arch's apex (night-and-graveyard R9.6, task 19.7).
- **Window.** The compact window is `{ x: 240, y: 50, w: 120, h: 210 }` (`KEEP_CLEAR_WINDOW_UNITS`, guard `{ x: 235, y: 44, w: 130, h: 222 }`). The landscape window is `LANDSCAPE_WINDOW = { x: 10, y: 44, width: 152, height: 172 }`, a CSS remap of the compact frame, glass, stars and moon (guard `LANDSCAPE_WINDOW_GUARD = { x: 7, y: 38, w: 161, h: 184 }`).
- **Room shelf.** One shelf, `SHELF`: compact `{ x: 14, y: 164, w: 110, h: 40 }` (guard `{ x: 11, y: 161, w: 116, h: 46 }`), landscape `{ x: 185, y: 62, w: 110, h: 40 }` (guard `{ x: 181, y: 58, w: 118, h: 48 }`). Four stubs 14 units wide and 18 to 21 high on a pitch of 20 (8.4 × 10.8 to 12.6 CSS px at 0.6). Eight elements.
- **Ghosts.** `PORTRAIT_ANCHORS` and `LANDSCAPE_ANCHORS` in `src/ghosts/slots.ts`. A ghost area is 96 × 102 units on the phone (maximum size 1) and 150 × 158 landscape (maximum 1.7). The recorded minima, asserted in `src/ghosts/place.prop.test.ts` and `place.test.ts`: area gap 4 compact and 8 landscape, guard clearance 3 compact and 1 landscape, viewport inset 1, swept ghost to guard above 0, overflow-mark clearance 46 compact and 21 landscape, landscape anchor triple span above 60 in x and y (73 and 70 today, and above 64 after the drift allowance of `place.test.ts`).
- **Pause allowance.** `PAUSE_LIMIT_MS` is 600 000. `pauseLeftMs(state, now)` is exported by `src/engine/index.ts`, is in `[0, PAUSE_LIMIT_MS]`, counts earlier closed pauses, and is 0 outside `paused`. The status line while paused is `STRINGS.status.pauseLeft`, "Pause left {time}". So the share of the allowance used is `1 - pauseLeftMs / PAUSE_LIMIT_MS`.
- **Budget.** Measured with `npm run build` in this spec's first run: `dist/` holds 119 198 bytes of JavaScript and 41 231 bytes of CSS, 160 429 in all. Maximum-content elements are 480 (236 scene, 78 ghosts, 155 Place, 7 ring, 4 front). The ceilings are 170 000 bytes and 500 elements with stop-and-report at 165 000 and 490 (`MAX_BUILT_CODE_BYTES`, `MAX_ELEMENTS`, `REPORT_AT`).

**Build order.** One batch, one checkpoint, in this order: R3's guard and anchor constants cannot be final until the shapes of R1, R2, R4, R5 and R6 are fixed, so the plan builds the shapes first (R1, R2, R4, R5, R6, R7), then re-solves the ghosts (R3) against the real constants, then the budgets and captures (R8). The work runs no Git command.

## Glossary

- **Reference viewports**: 360 × 640, 1470 × 1390, 1280 × 800, 1920 × 1080 and 3840 × 2160 CSS px. Stage scales are 0.6, 1.39, 0.8, 1.08 and 2.16. The compact composition applies at the first two and the landscape composition at the other three.
- **Stage**: the 600 × 1000 room-unit area that `stageBox` fits into the viewport. **Room unit**: one unit of that area.
- **Compact composition** and **landscape composition**: the two room framings (`data-landscape` on `.candle-scene`).
- **Door**: the arched wooden door at the left of the floor and its button, `DOOR_RECT`. **Door guard**: the ghost guard `DOOR_GUARD`.
- **Window frame**: the rectangle of the window's frame in room units after the composition's remap. **Glass**: the four panes inside it.
- **Stub shelf**: the wall shelf that holds one wax stub per session burned to the end on the star day (night-and-graveyard R10). **Book shelf**: the second wall shelf, still setting only. **Shelves**: both.
- **Star day**: the day of `now`, or while the phase is `burned-out` the day the just-ended session ended (night-and-graveyard R4.2). **Cap**: 4 stubs (`DEFAULT_LIMITS.K`).
- **Cobweb**: the still web in the upper corner of the wall at the right of the candle. **Hub**: the point where the web's spokes meet, at x 600.
- **Spider**: the one moving element added here. **Thread**: its line to the web. **Rest point**: the spider's position when it shows no pause used. **Lowest point**: its position when the allowance is spent. **Travel**: the distance between them, 170 room units.
- **Allowance used**: while the phase is `paused`, `1 - pauseLeftMs(state, now) / PAUSE_LIMIT_MS`, clamped to [0, 1]. In every other phase it is 0.
- **Spider level**: the allowance used, quantised by the scene model, in [0, 1]. **Reduced-motion steps**: 8 (levels 0, 1/8, … 1).
- **Spider strip**: the room-unit rectangle swept by the thread, the spider and its legs over the full travel.
- **Placement guards**: the rectangles in `ghostGuards` that ghost areas must stay clear of. **Ghost area**: `ghostArea(anchor, halfWidth, halfHeight)`.
- **Setting group**: the `<g class="setting">` in `room.ts`, below the night layer.
- **Ceilings**: the build limits in R8.
- **Pause text**: `STRINGS.status.pauseLeft`, "Pause left {time}".

## Requirements

### Requirement 1: Door

**User Story:** As a user looking at the room, I want the Door to be a proper door beside the candle, so that it does not read as a mouse hole or a dark panel.

#### Acceptance Criteria

1. THE Door SHALL be 120 room units wide and 240 high (1.6 times 75 × 150, ratio 2:1), at `DOOR_RECT = { x: 20, y: 644, w: 120, h: 240 }`, in both compositions. THE arch SHALL have radius 60, with tangent points at y 704.
2. THE Door's foot SHALL stand on the top of the floor strip (y 884), with the floor strip drawn in front of it and a stone threshold whose bottom edge is at y 884, as night-and-graveyard R9.2 requires. THE threshold SHALL be `{ x: 16, y: 878, w: 128, h: 6 }`, and no Door pixel SHALL lie over the strip.
3. THE Door button, its border, its focus outline and its hit rectangle SHALL follow the new size: the border radius is 60 units at the top corners and 6 at the foot; the hit rectangle is at least 44 × 44 CSS px and contains the arch (72 × 144 CSS px at 360 × 640).
4. THE Door SHALL keep its state: an amber handle and no bar while it is usable (`idle`, `burned-out`, `snuffed`), a bar with two brackets and no handle while a focus session runs (`lit`, `paused`). THE handle SHALL be an 18-unit disc (10.8 CSS px at 360 × 640), centred 145 units below the Door's top and 24 units from its right edge, with at least 3:1 contrast against the planks as today.
5. THE Door SHALL keep its accessible name, its position in the Tab order and the keyboard behaviour it has now.
6. WHEN the viewport is compact, THE Door SHALL keep at least 8 CSS px from every visible zone control (Pause or Resume, Let it go dark, Settings). THE measured gap SHALL be reported for each reference viewport (design D1). THE Door's lift (`Placement.doorLift`) SHALL be 0 at every reference viewport, and over 320 to 450 × 540 to 600 it SHALL not exceed 4 CSS px.
7. THE drawn Door SHALL read as a door at 1× at 360 × 640 (72 × 144 CSS px). THE art SHALL draw four planks of 28 units (16.8 CSS px), each with a lit left edge, a joint between neighbours at least 2.4 units wide, two strap hinges 38 units long and 9 high, and a latch plate. WHILE a focus session runs, THE bar SHALL be 108 units wide and 18 high (10.8 CSS px), in `--set-iron` with a 2-unit lit top edge in `--set-iron-hi`, carried by two brackets 14 units wide and 30 high; the bar, its brackets and the hinge straps SHALL together cover at most 18% of the Door's area below the arch's tangent line (16.1% by the design's numbers, against 21 600 square units).
8. THE Door's wood SHALL follow the Lit Setting rule: planks, arch, hinges and bar are in the setting group, lit by the candle's pool and the window's light, and the Door SHALL have no transition in any mode.
9. THE redrawn Door SHALL use no new colour: every fill and stroke comes from the existing setting tokens (`--set-plank-a`, `--set-plank-b`, `--set-plank-joint`, `--set-table-edge`, `--set-iron`, `--set-iron-hi`, `--set-rivet`, `--set-surround`, `--set-threshold`, `--set-joint`).
10. THE Door in forced colours SHALL keep its CanvasText border and bar.
11. Owner correction, 2026-11-28 (amends R1.4): THE amber handle sits on the lower-left corner of its back plate. THE handle and its back plate SHALL be centred on each other (the handle centred on the plate, or the plate on the handle), in both compositions and in the graveyard's Door button (R7.4). THE handle's size, its place on the Door, its state (amber and no bar while the Door is usable; no handle while a focus session runs) and its 3:1 contrast against the planks SHALL not change. THE browser check SHALL measure the handle's centre against the plate's centre at the five reference viewports.
12. Owner correction, 2026-11-28 (amends R1.3): THE visible focus outline and hover outline of the Door SHALL follow the visible Door (the arch and the jambs, ending at the floor line) as one clean line, with no part of the line drawn around the larger hit area. THE 44 CSS px hit area MAY stay larger than the visible Door and SHALL stay invisible. THE focus outline SHALL stay at least 2 CSS px wide and at least 3:1 against what is next to it, and THE Door SHALL keep its forced-colours border. THE work SHALL add two captures of the Door with the keyboard focus, `controls-door-focus-desktop.png` and `controls-door-focus-phone.png`.

### Requirement 2: Window

**User Story:** As a user looking at the room, I want a bigger window, so that the moon in it reads from across the room and the wall is less bare.

#### Acceptance Criteria

1. IN the landscape composition, THE window frame SHALL be 243 × 275 room units at `{ x: -75, y: 44, w: 243, h: 275 }` (1.6 times 152 × 172 in width and height), with 44 units of wall above it. THE frame's right edge (x 168) SHALL stay 6 units left of the candle column guard (x 174).
2. IN the compact composition, THE window frame SHALL be 145 room units wide and 210 high at `{ x: 228, y: 50, w: 145, h: 210 }` (about 1.21 times today's 120 in width, the same height). THIS is an owner decision dated 2026-11-27 (option A′, design D2). THE width is limited by the intent field's 120 CSS px minimum in the stacked variant of `src/ui/layout.ts`, which fails between 361 and 370 CSS px wide and 640 to 654 high if the right edge passes 373 units (option A at 152 wide failed 85 such viewports, worst 116.4 px at 361 × 640), and by the Light button's 8 px clearance (12.2 px at the narrowest viewport with A′). No control moves, the stacked variant is not changed and the 120 px intent minimum stays.
3. THE compact window SHALL keep at least 8 CSS px to the Light button and to the intent field, with the intent field at least 120 CSS px wide, at every compact viewport from 360 CSS px wide up, and its top SHALL stay at least 50 CSS px below the viewport top so that the layout variant is unchanged at 360 × 640.
4. THE window frame, glass, stars and moon SHALL be one CSS remap of the frame's own drawing in every composition (translate and scale; the moon scaled back so the disc stays round), so that the panes, the stars and the moon keep their present geometry in window units. THE moon and its glow SHALL stay inside the glass at every progress value, and THE moon's disc SHALL keep at least 3:1 contrast against the pane (night-and-graveyard R8.9).
5. THE window frame SHALL lie inside the viewport at every reference viewport, with its glass, sill and moon fully visible.
6. THE window SHALL stay a light source and a setting: no new state, no new element, and the window's light SHALL not change.
7. THE layout's keep-clear rectangle for the window pane (`KEEP_CLEAR_WINDOW_UNITS`), the compact window guard, `LANDSCAPE_WINDOW`, `LANDSCAPE_WINDOW_GUARD` and the layout tests SHALL be updated together.
8. Owner correction, 2026-11-28: AT 3840 × 2160 THE window frame SHALL show no light strip on its right edge and no dark notch under the sill (at about (792, 470) in CSS pixels). THE work SHALL find the cause of both, record it in the task, and remove it. THE browser check SHALL sample the frame's right edge and the sill's underside at 3840 × 2160 and find no lighter column and no darker patch than the pixels next to them; the tolerance SHALL be taken from the same samples at 1920 × 1080, where the artefacts are absent. THE window's geometry, light and guards SHALL not change. Closed by owner decision, 2026-11-28: no strip found; the step under the sill is wall geometry (task 13.6).

### Requirement 3: Ghost placement is re-solved

**User Story:** As a user with distractions, I want every ghost to keep its place on the dark wall around the bigger Door, window and shelves, so that none hides a shelf, the Door, the spider or a control.

#### Acceptance Criteria

1. THE earlier owner ruling against moving the phone ghost anchors (night-and-graveyard task 19.7) SHALL be lifted for this spec. THE anchors in `PORTRAIT_ANCHORS` and `LANDSCAPE_ANCHORS` and the guards in `src/ui/layout.ts` SHALL be re-solved for all 12 slots at all five reference viewports against the new Door, window, shelves, cobweb and spider strip.
2. THE Door guard SHALL start above the Door's top with at least 8 room units of clearance. THE guard SHALL be `{ x: 10, y: 634, w: 140, h: 260 }`: 10 units above the Door's top, 10 outside each side and 10 below its foot. THE 2-unit apex overlap recorded in night-and-graveyard R9.6, R13.5 and D7 SHALL no longer occur: every ghost area SHALL be at least 13 room units from `DOOR_RECT`.
3. THE re-solve SHALL keep every existing minimum, at every reference viewport: area gap at least 4 compact and 8 landscape; guard clearance at least 3 compact and 1 landscape; viewport inset at least 1; swept ghost (with the full drift) to guard above 0; overflow-mark clearance at least 46 compact and 21 landscape; and, landscape, the anchor triple span above 64 in x and in y. NO minimum SHALL be lowered.
4. THE guards SHALL be, in room units: the compact window `{ 223, 44, 155, 222 }` (the owner's option A′, R2.2); the landscape window `{ -79, 38, 253, 287 }`; the Door `{ 10, 634, 140, 260 }`; the stub shelf and the book shelf, the cobweb and the spider strip as design D3 and D4 list. THE old room shelf guards (`ROOM_SHELF_COMPACT_GUARD`, `ROOM_SHELF_LANDSCAPE_GUARD`) SHALL be removed.
5. THE ghost slot order SHALL put the slots nearest the candle first, as today's tables do, and a ghost that stays visible SHALL keep its slot (`visibleGhosts` is unchanged).
6. IF a minimum cannot hold at some reference viewport with the new constants, THEN THE work SHALL stop and report instead of lowering it. THE design records that every minimum holds (design "Ghost placement").
7. `src/ghosts/place.prop.test.ts` (visual-polish P1 and P2, and the R13.5 minima test), `place.test.ts` and `slots.test.ts` SHALL be updated to the new tables and SHALL pass.
   (Owner correction, 2026-11-28, task 14.4: IF the landscape book shelf moves right of the candle (R5.14), THE landscape anchors and guards are re-solved again under every minimum of R3.9; see R5.14 for the fallback.)
8. THE ghosts SHALL be unchanged in look, size, drift and the overflow mark. Owner decision, 2026-11-27, amending the earlier "`planGhosts` SHALL not change":
   1. THE book shelf and its guard SHALL be omitted on compact viewports where 12 ghosts do not fit with the book shelf's guard. This is a rule on the viewport only (`bookShelfShown(layout)` in `src/ghosts/place.ts`), so the drawing (`data-bookshelf="off"` on the scene root, hidden by `scene.css`) and the plan always agree. THE stub shelf, the cobweb and the spider strip SHALL always keep their guards.
   2. WHERE 12 ghosts still do not fit, `planGhosts` SHALL place the largest number that fits, each area keeping every minimum (inset at least 1, separation at least 1 to every guard and to every other area), and the overflow mark SHALL count the rest. It SHALL never fall back to zero ghosts while at least one fits. The scene's accessible count stays the engine's full distraction count.
   3. WHEN the viewport is 360 × 640, 1470 × 1390, 1280 × 800, 1920 × 1080 or 3840 × 2160, THE book shelf SHALL be shown and `planGhosts` SHALL place all 12 ghosts.
9. Owner correction, 2026-11-28: THE landscape ghost anchors and guards SHALL be re-solved at 1280 × 800, 1920 × 1080 and 3840 × 2160 against the larger landscape book shelf, the moved landscape stub shelf and the larger landscape cobweb (R4.9, R5.10, R5.12). THE compact anchors, guards and rectangles SHALL not move. EVERY landscape minimum SHALL hold at all three viewports: area gap 12 between pairs, guard clearance 1, viewport inset 1, swept ghost to guard 7.491, overflow-mark clearance 93, gap 15 to `DOOR_RECT` (and at least 13, R3.2), and the anchor triple span above 64 in x and in y. NO minimum SHALL be lowered. IF one cannot hold, THEN THE work SHALL stop and report. `place.prop.test.ts`, `place.test.ts` and `slots.test.ts` SHALL be updated to the new landscape tables and SHALL pass.

### Requirement 4: Stub shelf

**User Story:** As a user who has finished focus sessions today, I want the stubs on the wall shelf to be big enough to count at a glance on my phone, so that I can see my day without opening the graveyard.

#### Acceptance Criteria

1. THE stub shelf SHALL keep its meaning exactly: one burned wax stub per session burned to the end on the star day, up to the cap of 4, drawn as 4 stubs and no text when there are more, and drawn empty when there are none (night-and-graveyard R10.2 to R10.7 unchanged). THE count SHALL come from `stubsOnStarDay` through `Scene.apply`'s `todaysStubCount` as today.
2. IN the compact composition, THE stub shelf SHALL be drawn at `{ x: 10, y: 574, w: 150, h: 54 }`, directly above the Door, with its ghost guard `{ x: 7, y: 571, w: 156, h: 60 }`. IN the landscape composition, THE same drawing SHALL be moved by a translation of (180, -514) to `{ x: 190, y: 60, w: 150, h: 54 }`, with its guard `{ x: 187, y: 57, w: 156, h: 60 }`.
3. EACH stub SHALL be 24 room units wide and 29 to 34 high (14.4 CSS px wide and 17.4 to 20.4 high at 360 × 640), on a pitch of 34 units, with a wick, in the candle's own wax gradient (`cw-wax-grad`, `--wax-ivory` and `--wax-shade`), with no flame and no glow. THE stubs SHALL be at least 16 CSS px high at 360 × 640 (night-and-graveyard R10.3 asked for 10).
4. THE board SHALL read as a shelf: a top face 3 units high, a front edge 6 high, two iron brackets under it, and a soft cast shadow on the wall under the board. THE board SHALL be 142 units wide.
5. THE stubs' wax (the shade end) SHALL keep at least 3:1 contrast against the board's top face and the wall behind it at token level, as night-and-graveyard R10.3 requires. THE measured ratio under real light SHALL be reported in the task record.
6. THE stub shelf SHALL be a still setting lit by the window's light and the candle's pool at every light level, and SHALL not enter the keep-clear column, the halo or the window.
7. WHERE reduced motion is requested, THE shelf SHALL show the same stubs, with no animation.
8. THE shelf's stub clip SHALL be re-derived for the pitch of 34: stub `i` (0 to 3) is shown exactly when `i < min(count, 4)`.
9. Owner correction, 2026-11-28 (amends R4.2 for the landscape composition only): AT 1280 × 800 the landscape stub shelf is a thin plank that touches the window's corner and, empty, reads as a floating plank at 1×. IN the landscape composition THE stub shelf SHALL be a real board with a visible front edge and visible brackets, at least 30 room units from the window frame (the frame's right edge is x 168), and wide enough for the stub cap of 4 (R4.3). WHEN the shelf holds no stub, it SHALL still read as a shelf at 1× at 1280 × 800, as `costume-reviewer` judges. THE landscape drawing MAY differ from the translated compact drawing. THE compact rectangle, its guard and its anchors SHALL not move, and R4.1, R4.3 (stub size and count), R4.5 and R4.8 SHALL hold unchanged.

### Requirement 5: Book shelf and cobweb (still setting)

**User Story:** As a user looking at the room, I want a few books and small objects on a second shelf and a cobweb in a corner, so that the wall looks lived in without any of it pretending to be state.

#### Acceptance Criteria

1. THE room SHALL draw a book shelf holding three books of different heights and leans, and a squat jar with a cork (the small pewter cup was dropped, owner decision 2026-11-27, see R5.2). NOTHING on it SHALL move or change with the session, the history or the phase.
2. IN the compact composition, THE book shelf SHALL be drawn at `{ x: 103, y: 284, w: 57, h: 64 }`, with its guard `{ x: 101, y: 281, w: 61, h: 70 }` (narrowed by owner decision 2026-11-27 so it ends at x 160 and lies outside the candle keep-clear box: moving it left would have put it on the left-column ghost areas, so the cup was dropped instead). IN the landscape composition, THE same drawing SHALL be moved and drawn at the landscape size, `{ x: 24, y: 530, w: 96, h: 96 }`, with its guard `{ x: 19, y: 525, w: 106, h: 106 }`.
3. THE books SHALL be 9 to 11 units wide and 32 to 44 high; one SHALL lean 12° to the right; each SHALL show a spine band. THE jar SHALL be 14 units wide.
4. THE book shelf SHALL use only existing setting tokens for every fill and stroke (books: `--set-plank-b`, `--set-frame`, `--set-surround` with `--set-table-edge` bands; jar: `--set-dish` with a `--set-plank-a` cork; cup: `--set-dish-rim`; board and brackets as the stub shelf). NO book, jar or cup SHALL use the wax gradient or any colour a state element uses.
5. THE room SHALL draw a cobweb in the upper-right corner of the wall at the right of the candle: a quarter fan with its hub at x 600 and radius 70, with five spokes, three sagging rings and thread-thin strokes in `--set-joint`. IN the compact composition THE hub SHALL be at (600, 266), below the Light row and the second ghost pair; IN the landscape composition THE same drawing SHALL be moved up by 266 units, to hub (600, 0). THE web's guard SHALL be `{ x: 530, y: 266, w: 70, h: 74 }` compact and `{ x: 530, y: 0, w: 70, h: 74 }` landscape.
6. THE book shelf and the web SHALL be in the setting group, below the night layer, so that the window's light and the candle's pool light them at every level, and SHALL resemble no state element (no wax colour, no amber, no flame shape, no ghost shape).
7. THE web SHALL be a still element in every phase and under reduced motion, and SHALL carry no state.
8. EVERY state SHALL stay readable with the setting removed (the costume rule): hiding the setting group SHALL leave the stubs, the Door state and the spider's position readable by their own parts (R6.8).
9. IN forced colours, THE shelves, the books and the web SHALL be hidden with the rest of the setting, as the room shelf is today.
10. Owner correction, 2026-11-28 (amends R5.1 to R5.3 and the landscape part of R5.2): AT 1280 × 800 the landscape book shelf is about 65 px wide and sits on the Door's arch. IN the landscape composition THE book shelf SHALL be about twice its present width and height, with five to seven books that read as books at 1× at 1280 × 800 (different heights, one or two leaning), on a board with visible brackets, and SHALL stand at least 60 room units clear of the Door's arch, or on the other side of the candle if that composes better. THE compact book shelf (three books, a jar, `{ x: 103, y: 284, w: 57, h: 64 }` and its guard) SHALL not move or change shape. THE shelf SHALL stay a still setting in the setting group, in forced colours hidden, with nothing on it moving or changing.
11. Owner correction, 2026-11-28 (amends R5.4, which limited the books to existing setting tokens, and the steering rule that limits setting colours): THE books' spines are in the wall's own colours and disappear. IN both compositions THE spines SHALL be muted colours: a deep red, a bottle green, a dark blue and one ochre or tan. THE colours SHALL be new named setting tokens (`--set-` tokens, names set in the design), SHALL be lit like the rest of the setting (drawn only where the candle's light or the window's light reaches, through the same lighting as the other setting tokens), and SHALL be clearly less bright and less saturated than the flame. THE ochre or tan spine SHALL not be the wax gradient, the Door's amber or the flame's colour. THE tokens SHALL stay inside the luminance range of room-art P8 (`L(#05070d)` to `L(#566683)`); IF a spine cannot show its hue inside that range, THEN THE work SHALL stop and report. THE steering text that limits setting colours (`.kiro/steering/scene.md`) and the tests that read the rule (`scene.css.test.ts` and the setting tests) SHALL be amended together as an owner decision dated 2026-11-28. THE task record SHALL report each spine's contrast against the wall behind it under real light, in both compositions, from browser pixels.
12. Owner correction, 2026-11-28 (amends R5.5 for the landscape composition only): AT 1280 × 800 the landscape cobweb is cut off by the top of the viewport and hardly shows. IN the landscape composition THE cobweb SHALL lie fully inside the visible wall at 1280 × 800, 1920 × 1080 and 3840 × 2160, and SHALL be drawn about 1.5 times larger than now (radius about 105 instead of 70). THE spider's travel (170 units), level, quantisation, hidden sentence and meaning (R6.1 to R6.7) SHALL not change. THE spider strip and the web's guard MAY move and grow with the web, and R6.9 and R3.9 SHALL hold. THE compact cobweb (hub (600, 266), radius 70) SHALL not change. THE web SHALL stay a still setting in the setting group, with thread-thin strokes and existing tokens, as R5.5 and R5.7 require.
13. Owner correction, 2026-11-28 (task 14.3; amends R5.1 to R5.3, R5.10 and R5.11): THE books are too tall (the tallest is over half the Door's height) and the red, green and blue are too pure for this room. IN both compositions THE tallest book SHALL be at most one quarter of the Door's height (240 / 4 = 60 room units), and THE board and brackets SHALL be scaled to match. THE shelf SHALL hold four or five upright books of clearly different heights and widths and one book lying flat. THE spine colours SHALL be muted and old: oxblood, bottle green, dull navy, ochre and worn brown, each told apart from the wall beside it in the lit room (the four `--set-spine-*` tokens of R5.11 are re-valued and a fifth, worn brown, MAY be added; they stay inside the room-art P8 range and below the flame in brightness and colourfulness). THE books SHALL stay still setting: no state, no motion. THE task record SHALL report the element count change.
14. Owner correction, 2026-11-28 (task 14.4; amends R5.10, R3.9 and the landscape part of R5.2): ON landscape every furniture piece stands left of the candle, and the right wall is bare during a session with no ghosts. THE work SHALL try the smaller book shelf (R5.13) to the right of the candle at about its present height, and SHALL re-solve the landscape ghost anchors. EVERY landscape minimum of R3.9 SHALL stay, and the pre-session controls SHALL not cover the shelf at 1280 × 800. IF 12 ghosts no longer fit at a reference viewport, or the controls collide, THEN THE book shelf SHALL stay on the left and the task record SHALL say so. THE compact composition SHALL not change and no ghost minimum SHALL get worse there.
15. Owner correction, 2026-11-28 (task 15; amends R5.13 and R5.14 for the landscape composition only): THE landscape book shelf reads a little small on the wall. THE landscape shelf, its brackets and its books SHALL be drawn 1.3 times their R5.13 size, about the shelf's bottom-left corner (444, 577), so the tallest book is about 78 units; the drawn rectangle is {444, 471.7, 140.4, 105.3} and its guard grows with it. EVERY landscape ghost minimum of R3.9 SHALL hold without moving an anchor, and the pre-session controls SHALL not touch the shelf at 1280 × 800. IF either fails, THEN 1.2 times SHALL be tried, and IF that fails too, nothing SHALL change and the task record SHALL say so. THE compact composition SHALL not change.

### Requirement 6: Spider

**User Story:** As a user who has paused, I want a spider that creeps down its thread as my pause allowance is used, so that I can see at a glance how much of the allowance is gone.

#### Acceptance Criteria

1. THE room SHALL draw one spider hanging from the cobweb on a thread. THE spider SHALL show exactly one piece of state: the share of the pause allowance used. IT SHALL move for no other reason.
2. THE scene model SHALL compute `spiderLevel` as a pure function of the state and `now`: WHILE the phase is `paused`, the allowance used is `1 - pauseLeftMs(state, now) / PAUSE_LIMIT_MS`, clamped to [0, 1]; in every other phase it is 0. THE model SHALL read the allowance only through `pauseLeftMs` and `PAUSE_LIMIT_MS` from `src/engine/index.ts`.
3. WHILE the phase is not `paused`, or WHILE the allowance used is 0, THE spider SHALL sit at its rest point at the web. WHILE the phase is `paused`, THE spider SHALL hang at distance `level × 170` room units below its rest point, so its centre is at y = 343 + level × 170 in the compact composition (y = 77 + level × 170 in the landscape composition, where the web group is moved up by 266), and THE thread SHALL reach from the web to the spider. IT SHALL reach its lowest point when the allowance is spent.
4. THE spider SHALL not change position with any other state: not with the time left, the flame, the light, the distractions, the ghosts, the history, the dawn or the settings.
5. IN the model, THE level SHALL be quantised to steps of 1/170 (one room unit of travel). WHERE reduced motion is requested, THE level SHALL be quantised to 8 steps (multiples of 1/8) and THE spider SHALL change position in those steps with no transition or animation. WHERE motion is allowed, THE spider's change of position MAY ease over 1 s, and its return to the rest point when the pause ends MAY ease over the same time; no other animation SHALL run.
6. THE spider's level SHALL be written to one custom property (`--spider-level`) through the existing write-on-change helper, so it is written only when the quantised value changes (at most 170 times in a 10-minute pause).
7. THE spider SHALL have a visually hidden sentence for screen readers, placed after the status line in the interface, not live. THE sentence SHALL be `STRINGS.spider.waits`, "The spider waits in its web.", while the spider is at the rest point, and `STRINGS.spider.lowers`, "The spider is lowering on its thread. Pause left {time}.", while the phase is `paused`, where `{time}` is filled with `formatTime(pauseLeftMs(state, now))`, the same text and the same value the status line shows ("Pause left {time}"). THE sentence SHALL add no focusable element and SHALL not change the scene's accessible name.
8. THE spider SHALL be readable without the setting group's other parts: its own position against the web and the thread, with its black body (`--spider-body`, #000000) at least 3:1 against the wall stones at token level (`--spider-body` against the darkest stone, `--set-stone-2`: 3.04:1) and a 2-unit rim in `--sky-star`. Owner decision, 2026-11-27 (task 10): the spider sits above the night layer, because no rim under the night layer reached 3:1 in real pixels (best 2.62:1 paused at the web; even a white body gave 3.02:1). It measures 5.90 to 7.35:1 against the wall in the browser. WHERE forced colours hide the setting group, THE state SHALL stay available as text in the status line and in the hidden sentence. Owner correction, 2026-11-28 (task 14.1, R6.12): the 2-unit rim round the body is replaced by a pale edge about 1 unit wide that follows the whole silhouette (body and eight legs), in `--sky-star` at 0.8 opacity; the measured contrast is 3.37:1 or more in the lit and paused room.
9. THE spider strip SHALL never overlap the candle column, the halo, any control rectangle or any ghost area, over the whole travel, at every reference viewport. IT SHALL be `{ x: 558, y: 331, w: 32, h: 200 }` in the compact composition and `{ x: 558, y: 65, w: 32, h: 200 }` in the landscape composition, and its ghost guard SHALL be `{ x: 550, y: 340, w: 48, h: 192 }` compact and `{ x: 550, y: 74, w: 48, h: 192 }` landscape, together with the web's guard (R5.5).
10. Owner decision, 2026-11-27 (task 10), amending the earlier "in the setting group": THE spider rig SHALL be drawn above the night layer, after the night rect, with a `--spider-body` body and a 2-unit `--sky-star` rim, and SHALL be hidden in forced colours with the setting. THE thread SHALL stay in the setting group in its own `thread-rig`, lit like the wall. THE spider and its thread SHALL be the only moving elements in the room's furniture besides the Door's bar. THE spider SHALL not be a light source and SHALL have no glow.
11. Owner correction, 2026-11-28 (amends R6.8 and R6.10): WHILE the flame is out and the session is not paused (the phases `idle`, `burned-out` and `snuffed`), THE white rim is the only bright thing on the wall and reads as a stray dot. IN those phases THE spider's 2-unit rim SHALL be drawn as dim as still keeps 3:1 contrast against what is behind it. WHILE the phase is `paused`, and while it is `lit`, THE rim SHALL stay as it is now (R6.8, `--sky-star`). THE dimmer rim SHALL use the existing `--sky-star` token at a lower opacity or an existing token (no new colour), SHALL add no element and no glow, SHALL change neither the spider's position nor its hidden sentence, and SHALL hold under reduced motion. THE task record SHALL report the measured contrast of the dim rim against the wall behind it, from browser pixels, at the phone and desktop references; it SHALL be at least 3:1.
12. Owner correction, 2026-11-28 (task 14.1; amends R6.8, and R6.10 and R6.11 where they describe the rim): AT 1280 × 800 the `--sky-star` rim is a circle round the body only, so the spider reads as a white ring with a dot, and in the dark room as an eye. THE circle SHALL be removed. THE whole silhouette (the body and all eight legs) SHALL be black (`--spider-body`) with a thin pale edge about 1 unit wide that follows the silhouette, in the dimmest existing token that still gives the figure 3:1 against the wall beside it: `--sky-star` at a lower opacity (no new colour, no glow). THE spider SHALL read as a spider, with its legs visible, at 1× at 360 × 640 and 1280 × 800 in the lit, the paused and the dark (`idle`, `burned-out`, `snuffed`) room. THE task record SHALL report the measured contrast in each room at each viewport, from browser pixels. THE dim edge of R6.11 SHALL follow the same silhouette edge, and R6.8's "2-unit rim in `--sky-star`" is replaced by this edge. THE spider's position, travel, level, hidden sentence and the one added `spider-edge` element (the legs' pale copy) SHALL not change anything else.

### Requirement 7: Graveyard return control

**User Story:** As a user in the graveyard, I want the way back to the room to stay where the Door was, so that focus and my eyes return to the same place.

#### Acceptance Criteria

1. `DOOR_RECT` in `src/graveyard/geometry.ts` and in `src/ui/layout.ts` SHALL be the same rectangle, `{ x: 20, y: 644, w: 120, h: 240 }`, and a test SHALL compare them.
2. THE return control SHALL keep its left edge at `DOOR_RECT.x` (x 20), its size 80 × 40 room units and its label, and its y SHALL still come from `shelfFrame`; the Door's new width SHALL not change the control's rectangle, because the stand's legs and shadow (x 112 and right) keep `BACK_CLEAR` (12 units) from its right edge.
3. THE return control's visible face SHALL not overlap the Door's drawing at any reference viewport: the graveyard view SHALL hide the room's Door wood (as it does today), so the control SHALL stand over the Place and not over a Door.
4. THE graveyard's Door button (CSS) SHALL take the new size (width 120, height 240, hit area, border radius, handle) from the same constants as the room's Door.
5. THE return control SHALL keep its 44 CSS px hit target, its accessible name, its position in the Tab order and its focus return to the Door button.
6. THE graveyard SHALL otherwise be unchanged.

### Requirement 8: Budgets, review, captures and the costume rule

**User Story:** As a maintainer, I want the added furniture to fit the build and frame budgets and to be reviewed and photographed, so that the work can ship on its own.

#### Acceptance Criteria

1. EVERY moving or changing element added by this spec SHALL show exactly one piece of state, and every still element SHALL be a lit setting, as the table below lists. `costume-reviewer` SHALL confirm the rows marked "propose".

   | Element | Shows | Source |
   |---|---|---|
   | Door (R1) | A usable Door or a running session (unchanged) | phase |
   | Window (R2) | Nothing of its own: a lit setting and the window's light source; the window moon still shows session progress | none; `waxFraction` for the moon |
   | Stub shelf (R4) | Sessions completed on the star day, capped at 4 (unchanged) | history, `now` |
   | Spider (R6), propose | The share of the pause allowance used; at the web while not paused | phase, `pauseLeftMs` |
   | Thread (R6) | The same as the spider: its length is the spider's drop | phase, `pauseLeftMs` |
   | Book shelf, books, jar, cup (R5) | Nothing: lit setting | none |
   | Cobweb (R5) | Nothing: lit setting | none |
   | Setting (walls, boards, brackets, frame, door wood) | Nothing of its own: where the candle's or the window's light reaches | none |

2. THE built JavaScript plus CSS in `dist/` SHALL total at most 185 000 raw bytes (up from 170 000), with stop-and-report at 180 000. THE maximum-content element count across the scene SVG, the ghost layer, Place and the focus ring SHALL be at most 560 (up from 500), with stop-and-report at 550. THIS SHALL amend night-and-graveyard R13.2 and R13.3, which it supersedes: their ceilings and report lines no longer apply. THE first task SHALL raise `MAX_BUILT_CODE_BYTES`, `MAX_ELEMENTS` and `REPORT_AT` in `src/scene/constants.ts`, and the matching figures in `src/scene/budget.test.ts` (title and comments), `e2e/room-art-build.spec.ts` and `.kiro/steering/tech.md`, together. THE existing filter restrictions SHALL hold: none of `feTurbulence`, `feDisplacementMap`, `feMorphology` or `feConvolveMatrix`, and no CSS filter on a group repainted each frame.
3. THE work SHALL record the measured total bytes and elements at its checkpoint. THE start is 160 429 bytes and 480 elements. IF a measured total passes 180 000 bytes or 550 elements, THEN THE work SHALL stop and report. THE design's estimate is 167 400 bytes and 489 elements.
4. THE GPU limits of `tech.md` SHALL hold at 1920 × 1080 over 600 real-clock frames with GPU rasterisation: median at most 17.5 ms and 95th percentile at most 25 ms, measured for (a) the lit room, with the spider at the web, and (b) the graveyard at maximum content. THE work SHALL also measure the lit room in `paused` with the spider moving. THE work SHALL record the renderer and the intervals. Default software timings are information only.
5. `npm run verify` SHALL pass at the checkpoint, and the properties of the table below SHALL pass.
6. THE browser checks SHALL confirm: the Door's rectangle, hit area and gap to Pause at the reference viewports; the window frame inside the viewport; the stub count and size at 360 × 640; the books, jar, cup and web present in every phase and unchanged by state; the spider's position at 0, half and full allowance and at rest outside `paused`; no overlap of the spider strip with a ghost area, the candle column or a control; and the hidden sentence in both cases.
7. THE work SHALL retake every screenshot that shows the room (`candle-*`, `controls-*`, `ghosts-*`) and every graveyard capture that shows the Door or the return control, and SHALL record which. THE work SHALL add nine captures: the spider at the web, half lowered and fully lowered, each on desktop (1920 × 1080) and on phone (360 × 640), as `candle-spider-web-desktop.png`, `candle-spider-half-desktop.png`, `candle-spider-low-desktop.png` and the three `-phone.png` names; and the two shelves with 0, 4 (the cap) and 5 stubs on the phone, as `candle-shelves-0-phone.png`, `candle-shelves-4-phone.png` and `candle-shelves-5-phone.png`. THE inventory in `e2e/screenshot-list.ts` SHALL grow from 87 to 96 names, and README and `structure.md` SHALL state the new count.
8. `costume-reviewer` SHALL give a PASS for every visible change, SHALL rule on the spider row, and SHALL judge at 1× at every reference viewport that the Door reads as a door, the barred Door does not read as a dark panel, the stubs can be counted on the phone, and no new element looks like a placeholder or an ornament. THE work SHALL record each verdict and address blocking findings.
9. THE reduced-motion rule SHALL hold: the spider changes position in 8 steps with no animation, and nothing else added here animates.
10. THE keyboard order, focus visibility, accessible names, touch targets (at least 44 CSS px), the scene's accessible name (ending in the distraction count, with no time) and forced-colours support SHALL stay as today, with one addition: the one visually hidden spider sentence of R6.7. NO new element SHALL take focus.
11. THE work SHALL add no stored data, no setting, no storage key and no engine behaviour, and SHALL not import from `src/page/` or `src/audio/`. All new copy SHALL be in `src/strings.ts` under `STRINGS.spider`.
12. THE work SHALL update `.kiro/steering/product.md` (the state table), `scene.md` (the Door's size and the new furniture), `structure.md`, `tech.md` and the README where they describe the shipped look, and SHALL add an entry to `KIRO_USAGE.md` in its existing dated format. `docs/BRIEF.md` SHALL not be edited.
13. THE steering rules SHALL apply: inline SVG and CSS only, no inline style or script, fonts unchanged, the words "focus session" and no trademarks.

### Requirement 9: Owner corrections of 2026-11-28 (measurement, captures and records)

**User Story:** As the owner, I want the faults I found in the final review corrected, measured and photographed inside this spec, so that the batch ships on its own.

#### Acceptance Criteria

1. Owner correction, 2026-11-28: THE room corrections R1.11, R1.12, R2.8, R3.9, R4.9, R5.10, R5.11, R5.12 and R6.11, THE candle drips of `night-and-graveyard` R7.11 and THE graveyard and dawn corrections of `night-and-graveyard` R2.19, R4.14, R6.7 and R11A.8 SHALL be built in this spec's task 13, in one batch with one checkpoint. THE amended criteria of `night-and-graveyard` stay in that spec's requirements, and this spec's task 13 owns their tasks.
2. Owner correction, 2026-11-28: THE costume rule SHALL hold for every correction. THE new spine tokens, the landscape shelves and the landscape web are still setting lit by the candle or the window and show no state. THE dimmer spider rim, the falling-star flash and the dawn ghost drift show the state they showed before and no new one. `costume-reviewer` SHALL judge each at 1× at every reference viewport, and no new element SHALL look like a placeholder or an ornament.
3. Owner correction, 2026-11-28: THE two new captures `controls-door-focus-desktop.png` and `controls-door-focus-phone.png` SHALL grow the inventory in `e2e/screenshot-list.ts`, README and `structure.md` from 97 to 99 names (22 `controls-*`). THE work SHALL retake every capture that changes, including `ghosts-dawn-desktop.png` and the `burned-out` captures, and SHALL record which. EVERY capture in the inventory SHALL be opened at 1×, split between the checkpoint run and `costume-reviewer`, and the record SHALL name which of them opened which.
4. Owner correction, 2026-11-28: THE ceilings of R8.2 SHALL hold for the batch: at most 185 000 bytes and 560 elements, stop and report at 180 000 bytes or 550 elements (166 690 bytes and 502 elements before task 13). THE checkpoint SHALL report bytes and elements by group, and the GPU frame intervals at 1920 × 1080 over 600 frames for the lit room, the full graveyard and the paused room, against the limits of R8.4. `npm run verify` SHALL pass.
5. Owner correction, 2026-11-28: THE steering and README text that describes the shipped look SHALL be updated where a correction changes it: `scene.md` (setting colours, the landscape shelves and web, the dim rim, the dawn ghosts), `product.md` (the Dawn row, "a paler still ghost"), `structure.md` and the README (99 captures, the dawn ghosts), `tech.md` (the new baselines). `docs/BRIEF.md` SHALL not be edited.
6. Owner correction, 2026-11-28: THE work SHALL add one `KIRO_USAGE.md` entry dated the day of the work, with "Surface: Kiro IDE".
7. Record correction, 2026-11-28 (owner): THE spider layer decision (above the night layer, `--spider-body` #000000 body, 2-unit `--sky-star` rim; R6.8, R6.10) was made on 2026-11-27, not 2026-11-28. The criteria, design, tasks, `scene.md` and `KIRO_USAGE.md` SHALL carry the date 2026-11-27 for that decision.
8. Owner correction, 2026-11-28 (task 14.2; amends the paused flame of `candle-scene` R5, "phase `paused`: small, blue, upright", for its halo only): IN the paused room the blue halo is barely visible at 1×, so the flame seems to give no light. THE paused halo SHALL be about twice as strong (opacity 0.35 to 0.75) and about 1.3 times its radius (the drawn radius 81 to 105 room units), through the `paused` row of `FLAME_LOOK` (`flameGlow`). THE flame itself (its height, blue colour and shape) SHALL not change. THE paused halo SHALL stay clearly cooler (blue) and smaller and fainter than the lit flame's warm halo (radius 120, opacity 1), so paused and lit cannot be confused. THE task record SHALL report the halo's measured contrast against the wall beside it, before and after, from browser pixels at 360 × 640 and 1280 × 800.
9. Owner correction, 2026-11-28 (task 14.5): THE preview image `public/og-image.png` SHALL be remade last, from the retaken `candle-lit-half-desktop.png` after tasks 14.1 to 14.4, filling the whole 1200 × 630 with the room and no side bars, cropping the height so that the flame, the candle and the time text stay in the frame (the control row MAY be cropped). THE work SHALL open the image and check it. `render.yaml`'s `no-cache` rule for `/og-image.png` stays.
10. Owner correction, 2026-11-28 (task 14): THE tasks 14.1 to 14.5 SHALL be built in one batch with one checkpoint (14.6) and one `KIRO_USAGE.md` entry (14.7); the ceilings of R9.4 hold (at most 185 000 bytes and 560 elements, stop and report at 180 000 bytes or 550 elements), and the costume rule of R9.2 holds for each correction.

## Amendments to night-and-graveyard

This spec supersedes the following criteria of the closed `night-and-graveyard` spec. The closed spec's files stay as they are, with one exception: at the owner's request of 2026-11-28 its criteria R2.19, R4.14, R6.7, R7.11, R11A.8 and R13.11 (and the notes in R11A.5, its table, its Non-Goals and Property 7) carry the owner corrections of that date, and its design and tasks carry matching notes.

| Closed criterion | Was | Now |
|---|---|---|
| R9.1 | Door at least 150 high and 70 wide; compact fallback to 120 high | Door 240 × 120 (R1.1); the compact fallback no longer applies |
| R9.2 | Door y 734 to 884; guard top at 739, 5 units below the apex | Door y 644 to 884; guard top at 634, 10 units above the apex (R1.1, R3.2) |
| R9.6 | Guard `{ 10, 739, 95, 155 }`; 2-unit apex overlap accepted | Guard `{ 10, 634, 140, 260 }`; every ghost area at least 13 units from the Door (R3.2) |
| R10.1, R10.3 | One shelf `{ 14, 164, 110, 40 }`; stubs 18 to 40 high, at least 10 CSS px at 360 × 640 | Stub shelf `{ 10, 574, 150, 54 }`; stubs 29 to 34 high, at least 16 CSS px (R4) |
| R13.2 | At most 170 000 bytes, report at 165 000 | At most 185 000, report at 180 000 (R8.2) |
| R13.3 | At most 500 elements, report at 490 | At most 560, report at 550 (R8.2) |
| R13.5 | Anchors and guards as recorded; minima kept | New anchors and guards; every minimum kept (R3) |
| D7 | Door 75 × 150, `DOOR_GUARD`, the room shelf and their anchors | The numbers of this spec's design |
| R2.16 | Stone seated in its mound, with a darkened foot and a contact shadow | Owner correction, 2026-11-28: no darkening at the foot, the rim runs into the mound, the contact shadow on the mound (R2.19 of that spec; built here, R9.1) |
| R4.5 | The falling star ends at the newest state star | Owner correction, 2026-11-28: that star flashes once for about 400 ms on arrival (R4.14 of that spec; built here) |
| R6.1 | 3 or 4 clumps, at most 28 units wide | Owner correction, 2026-11-28: the seven-blade clump becomes two clumps of 3 or 4 blades, none wider than about 30 units (R6.7 of that spec; built here) |
| R7.1, R7.2 | A drip starts on the rim and stays inside the wax | Owner correction, 2026-11-28: it starts at the near rim and lies at least 15% of the candle's width in from either edge (R7.11 of that spec; built here) |
| R11A.5 | Ghosts at dawn are paler and still | Owner correction, 2026-11-28: paler, drifting at about a third of the speed and distance, still under reduced motion (R11A.8 of that spec; replaces the "still" part of the owner decision of 2026-11-25; built here) |

## Expected Cost

The start is the measured baseline of the final `night-and-graveyard` build: 160 429 raw JS and CSS bytes (119 198 JS, 41 231 CSS) and 480 maximum-content elements (236 scene, 78 ghosts, 155 Place, 7 ring, 4 front). The ceilings are 185 000 bytes and 560 elements. Estimates are for planning; the checkpoint measures the real values and the design records them.

| Req | Change | Bytes | Elements | Cumulative bytes | Cumulative elements |
|---|---|---:|---:|---:|---:|
| Start | Measured `npm run build` and `budget.test.ts` | 0 | 0 | 160 429 | 480 |
| R1 | Door redrawn: 28 elements become 20 (rivets merged into two paths); larger numbers; graveyard CSS | +0.9 kB | -8 | 161 329 | 472 |
| R2 | Compact and landscape remap rules; constants | +0.6 kB | 0 | 161 929 | 472 |
| R3 | Guards and anchor tables; layout constants | +0.3 kB | 0 | 162 229 | 472 |
| R4 | Larger stubs, shadow, new clip | +0.6 kB | +1 | 162 829 | 473 |
| R5 | Book shelf (10 elements) and web (2) | +2.4 kB | +12 | 165 229 | 485 |
| R6 | Spider (4 elements), model field, render property, pure function, strings, hidden sentence, CSS | +2.1 kB | +4 | 167 329 | 489 |
| R7 | `DOOR_RECT` and graveyard Door CSS | +0.1 kB | 0 | 167 429 | 489 |
| R8 | Ceilings, tests and captures (test files and PNGs are not in `dist/`) | 0 | 0 | 167 429 | 489 |
| **Total** | | **+7.0 kB** | **+9** | **167 429** | **489** |

The margin to the ceilings is 17.6 kB and 71 elements, and to the stop-and-report lines 12.6 kB and 61 elements. No stop condition is reached. The GPU cost is expected to stay flat: the spider moves by `transform` only and writes one custom property on change, the new setting is static, and the elements added to the scene are 9 net.

## Property-Based Tests

Use the existing fast-check `PROP_PARAMS` in colocated property tests.

| Property | Statement | Requirements |
|---|---|---|
| P1 | For any engine state and `now`, `spiderLevel` is 0 unless the phase is `paused`; while paused it is the quantised `1 - pauseLeftMs / PAUSE_LIMIT_MS` in [0, 1]; for a fixed paused state it never decreases as `now` grows; and under reduced motion it is a multiple of 1/8. | R6.2, R6.3, R6.5 |
| P2 | For any two states in the same phase with the same `pauseLeftMs`, the spider level is the same whatever the intent, length, distractions, history or flame mode: the spider shows the allowance and nothing else. | R6.1, R6.4 |
| P3 | For any level in [0, 1] and each reference viewport, the spider strip is disjoint from the candle column guard, every control rectangle and every ghost area of the planned anchors. | R6.9 |
| P4 | (Visual-polish P2, amended by owner decision 2026-11-27, R3.8: at the five reference viewports `planGhosts` places all 12 with the book shelf; at any other viewport it places at least one, the book shelf is omitted only on a compact viewport where 12 do not fit with its guard, each placed area keeps every minimum, and the overflow mark counts the rest.) For any history and each reference viewport, the placement keeps the recorded minima (area gap, guard clearance, inset, swept ghost, overflow mark, landscape triple span); the Door guard's top is at least 8 units above the Door's top; every ghost area is at least 13 units from `DOOR_RECT`; and ghost identities stay stable on append. | R3.2, R3.3, R3.5, R3.7 |
| P5 | For any count of today's stubs, the stub shelf shows `min(count, 4)` stubs: stub `i` is inside the clip exactly when `i < min(count, 4)`, and every stub is at least 16 CSS px high at 360 × 640. | R4.1, R4.3, R4.8 |
| P6 | For any engine state sequence, the book shelf, the jar, the cup and the web markup and custom properties are identical in every phase: still setting changes with no state. | R5.1, R5.7 |
| P7 | For any viewport from 360 × 540 to 1500 × 1500 on the compact composition, the Door's gap to every visible zone control is at least 8 CSS px or `doorLift` restores it, and the lift is 0 at the five reference viewports. | R1.6 |
| P8 | For any paused state and `now`, the hidden sentence equals `STRINGS.spider.lowers` filled with the same `formatTime(pauseLeftMs)` text as the status line; for any other state it equals `STRINGS.spider.waits`. | R6.7 |
| P9 | The new art leaves the engine state, the stored history and the stored settings unchanged for any event sequence (extends `src/graveyard/ui-only.prop.test.ts` and `art-only.prop.test.ts`). | R8.11 |

## Decisions to Record in the Design

- **D1. Door.** Rectangle, arch, planks, hinges, bar, brackets, latch, handle, threshold, the graveyard CSS, and the gap to Pause at each viewport.
- **D2. Window.** Compact and landscape frames, the remap, the conflict at 1.6 times in compact, the guards.
- **D3. Shelves.** Both shelves' rectangles in both compositions, stubs, books, objects, the cobweb.
- **D4. Spider.** The anchor, thread, travel, level, steps, custom property, CSS, hidden sentence and strip.
- **D5. Return control.** `DOOR_RECT` in both modules and the return control's rectangle.
- **D6. Ghost placement.** The guards, anchors, per-viewport minima and verdict.
- **D7. Budgets and review.** The estimate per requirement, the measurements, the captures and the review.
- **D8. Owner corrections of 2026-11-28 (task 13).** The spine token names and values and their contrasts, the landscape shelves and web numbers, the re-solved landscape anchors and guards, the dim rim, the 4K artefact cause, the Door handle and outline, the drip positions, the stone seating, the two grass clumps, the star flash and the dawn drift with its swept-extent check. Written into `design.md` as each sub-task is done.

## Open Questions

- **Q1. Compact window at 1.6 times. Resolved: option A′ (owner, 2026-11-27).** The compact window cannot reach 1.6 times (192 units) without moving the Light button or lowering the 120 px intent minimum. The owner chose a 145 × 210 window at `{ 228, 50 }` (about 1.21 times wider), guard `{ 223, 44, 155, 222 }`. Option A (152 wide) broke the intent minimum in the stacked variant; options B and C were not chosen (design D2).
- **Q2. The web's corner.** The room has no ceiling or side wall, so the web's hub is at the stage's right edge (x 600) and, on the phone, below the Light row. `costume-reviewer` judges whether it reads as a corner at 1×. The fallback is a half web hanging from the viewport's top edge in the landscape composition only.
- **Q3. A second pause.** `pauseLeftMs` counts earlier pauses, so a second pause in the same focus session starts with the spider already lowered by the allowance used so far. Default: accept this, because the spider shows the allowance used.
- **Q4. Spider colour.** The body is a dark silhouette (`--set-spider`, a new token equal to `--set-dish-in`), because every setting token must stay between `#05070d` and `#566683`. The costume reviewer may ask for a rim.

## Non-Goals

- New engine states, events, stored fields, settings or storage keys.
- Changing the pause allowance, the Pause button, the status line or the page title.
- Sound for the spider, or any spider behaviour other than its position.
- Changing the ghosts' look, size, drift or overflow mark, or `planGhosts`.
- Changing the graveyard view other than the Door and the return control's shared constants.
- Themes other than the one room, and stock Halloween ornaments: the cobweb and the spider are still setting and state respectively, and nothing else spooky is added.
