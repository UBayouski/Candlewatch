---
inclusion: fileMatch
fileMatchPattern: ["src/scene/**", "**/*.css"]
---

# Candlewatch - Scene and visual rules

Applies when working on `src/scene/**` or any CSS. Remember the core rule: the costume is the function; every spooky element shows one piece of state, and a still setting is drawn only where the candle's light or the window's light falls on it (the Lit Setting rule, `product.md`).

## The look

- A dark, painterly room with deep blue-black walls, warm candlelight and ivory wax. When the candle burns out, early light enters through the window and falls across the stonework and tabletop. The surrounding wall stays darker.
- Nothing like a retro OS, not 1-bit, not a spreadsheet. It must look nothing like the other entries by the same author.
- SVG and CSS only: candle, wax drips, flame (layered radial gradients with a seeded flicker), light pool (radial mask whose radius follows the wax), ghosts (translucent shapes with eyes, a soft glow and a slow drift, in their own layer, `src/ghosts/`), and the setting (wall, table, holder, window frame), drawn in one group below the night layer so that the pool and the window's light light it.
- The Door at the left of the floor is a wooden door and shows one piece of state: usable (an amber handle, no bar) when no candle burns, barred (a dark iron bar with two brackets, no handle) while a session runs. It is 120 by 240 room units (`DOOR_RECT` `{ 20, 644, 120, 240 }`, shared with the graveyard's return control) with an arched top, four planks, two strap hinges, a latch plate, a threshold, a stone arch surround in wall tones and no light outline. The planks and the arch are lit like the wall and need no fixed contrast against it (owner decision, `night-and-graveyard` R9.5; measured 1.17:1 to 1.75:1). The Door is identified by its amber handle (at least 3:1 against the planks when usable, centred on its latch plate since the owner correction of 2026-11-28), its barred or unbarred shape, its focus line (owner correction, 2026-11-28: its own ivory border of at least 3 px on the arch and jambs, ending at the floor line, amber on hover), its accessible name, and the forced-colours border and bar. The graveyard view (`src/graveyard/`) runs edge to edge above the floor line. Individual weathered gravestones stand in staggered rows on the hillside. Their details appear on stone plaques. Burned wax stubs stand on the wooden shelves. The keeper's lighthouse sits on the horizon as still scenery.
- Room furniture (`room-furniture`):
  - Window: compact frame `{ 228, 50, 145, 210 }` (owner's option A′, 2026-11-27); landscape frame `{ -75, 44, 243, 275 }`. The moon stays inside the glass at every progress value.
  - Drips (owner correction, 2026-11-28, night-and-graveyard R7.11 as amended by task 22): all three start on the near rim and run down the front face, every point at least 5 units (about 8% of the width) in from either side, evenly spaced 17.5 units apart about the centre line at x 300 (first), 317.5 (second) and 282.5 (third), with at least 2 units of wax between any two drips at every height (5.9 measured, 4.5 with the shadows). Since task 23 the oldest drip is the longest: lengths 78 (first), 62 (second) and 50 (third).
    Owner correction, 2026-11-28 (R7.12): each drip has a shaded edge (`--wax-drip-edge`), a core 1.3 units smaller in the wax gradient, a soft shadow on the wax beside it and a small pale wax highlight on the bead (`--wax-drip-gloss`); the trail is 0.45 of the bead radius wide each side. Wax tones only; since task 22 the edge is `--wax-shade` 45% with #a08963 and the shadow is that tone at fill-opacity 0.7, and the edge against the wax beside it is 1.35 to 1.83:1 at 1280 x 800 and 1.40 to 1.87:1 at 1920 x 1080.
  - Stub shelf (shows the Shelf's finished sessions: today's stubs): `{ 10, 574, 150, 54 }` compact, four stubs of 24 units on a 34 pitch, shown exactly when `i < min(count, 4)`. Its board and brackets are lit setting.
  - Book shelf: three books, a jar and a cork, `{ 103, 284, 57, 64 }` compact, ending at x 160 outside the keep-clear column. Still setting in the setting group, tokens only, hidden in forced colours. It is omitted (`data-bookshelf="off"`) on the few compact viewports where 12 ghosts do not fit beside it, and on a phone it is about 30 by 35 px and reads as a small shelf. Owner correction, 2026-11-28: in the landscape composition it is its own drawing, `{ 444, 496, 108, 81 }` (task 14.4: right of the candle's column guard, which ends at x 426; five upright books, the tallest 60 units, and one lying flat, on a board with brackets, 67 units above the Door's arch).
  - Book spines (owner decision, 2026-11-28, room-furniture R5.11): four named setting tokens, `--set-spine-red` #a03a40, `--set-spine-green` #2f6b47, `--set-spine-blue` #3a58a8 and `--set-spine-ochre` #7a5f1e, muted, inside the room-art P8 luminance range, lit like the rest of the setting and clearly less bright and less saturated than the flame. They are the only setting colours with a hue of their own, and they are used only on the books.
  - Stub shelf, landscape (owner correction, 2026-11-28): `{ 200, 60, 150, 63 }`, the board 36 units from the window frame, its front edge 12 high and its brackets 1.5 times as tall, in wood tones.
  - Cobweb: still setting at the upper right (hub at x 600), in the setting group, existing tokens only. Owner correction, 2026-11-28: in landscape it is drawn 1.5 times larger (radius 105) about the hub (620, 16), fully inside the viewport; the spider rig moves by (20, -250) with it.
  - Spider: shows how much of the pause allowance is used (rest point at the web, travel 170 units, 8 steps under reduced motion). Owner decision, 2026-11-27: the spider rig is drawn above the night layer, with a `--spider-body` (#000000) silhouette, because no rim under the night layer reached 3:1 in real pixels. Owner correction, 2026-11-28 (task 14.1): no ring round the body; the body and all eight legs are black with a pale edge about 1 unit wide that follows the silhouette (`--sky-star` at `stroke-opacity: 0.8`, 3.37:1 or more against the wall), and while the flame is out and no pause runs (`idle`, `burned-out`, `snuffed`) the same edge at 0.45, at least 3.58:1. Owner correction, 2026-11-28 (task 14.2): the paused flame's halo is about twice as strong and 1.3 times as large (still blue, smaller and fainter than the lit halo). The thread stays in the setting group in its own `thread-rig`. A hidden, non-live sentence repeats the state for screen readers.
- The pool carries a warm tint and is not drawn in idle. The Window_Light and the wall fade toward the left and right edges by the Edge_Shade and the Wall_Veil. The zone's shadow is short so the table and the Holder stay lit (`room-art`).
- Responsive from a phone in portrait to a wide desktop.
- On landscape viewports with at least 360 CSS px of side gutter, frame the taller candle with the window above and left of the flame. Draw the dish's near rim over the raised wax foot and keep the lit table's front above the time band. Keep the same meet transform and time-band position. Use the original composition in portrait and narrow landscape.

## Reduced motion

- `prefers-reduced-motion: reduce` gets a still version: no flicker, no drift, ghosts as still silhouettes.
- Ghosts occupy the dark wall to either side of and above the candle. The viewport sets their placement areas and maximum size. A distraction that remains visible keeps its resting placement when the count grows. Up to twelve drift within their own areas, and the overflow mark counts the rest. Compact modals cover the artwork beneath them.
- The still version must still show every state, by size, colour and text. Never rely on motion alone to communicate state.

## Contrast

- The time text meets WCAG AA (4.5:1, or 3:1 if large text) against the room at every light level, including the darkest minute. Check the extremes, not just the default.
- Focus is always visible.
- Non-text graphics that carry state (a ghost's outline and eyes, the Door's handle against its planks, a Stone's edge, a Stub's wax) need 3:1 against what is next to them (the Door's bar is lit like the planks and is identified by its shape, R9.5); the tests compute it from the stylesheets.
- Setting colours stay between the room's darkest and brightest published stops, after lighting; the costume reviewer judges that none is mistaken for a state colour. Owner decision, 2026-11-28: the four book-spine tokens are the one exception to the wall-and-wood palette; they keep the same luminance range and lighting, and `scene.css.test.ts` keeps each below the flame in brightness and colourfulness and away from the flame, wax and halo colours.
- The scene's accessible name never contains a time; it ends with the distraction count in words.

## Naming

- No trademarks, logos or real product names anywhere (code, copy, assets, fonts' marketing names in UI).
- Never write the word "Pomodoro". Say "focus session".

## Screenshots stay current

Any change that alters what a user sees must retake the affected screenshots in `docs/screenshots/` before the work counts as done. This includes scene, CSS, copy and layout changes. State in the task summary which screenshots were retaken.
