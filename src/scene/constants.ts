import type { FlameMode } from "./types";

// --- the model (design 3.1) ---

/** "Last minute" threshold in ms (R5.1). */
export const GUTTER_MS = 60_000;
/** Smallest light radius while a candle exists (R7.2). */
export const LIGHT_MIN = 0.2;
/** Light radius at a whole candle. */
export const LIGHT_MAX = 1;
/** Radius in room units when `lightRadius` is 1. */
export const LIGHT_FULL_UNITS = 700;
/** Wax heights at which drips 1, 2 and 3 appear (R4.1). */
export const DRIP_MARKS = [0.75, 0.5, 0.25] as const;
/** Flicker seed when none is given. */
export const DEFAULT_SEED = 20261031;

// --- the flames (design 3.3) ---

export interface FlameLook {
  readonly flameHeight: number;
  readonly flameBlue: number;
  readonly flameRagged: number;
  readonly flameGlow: number;
  readonly smoke: number;
}

/** Fixed per mode (R5.5). Size is `flameHeight`, colour is `flameBlue`, shape is `flameRagged`. */
export const FLAME_LOOK: Readonly<Record<FlameMode, FlameLook>> = {
  unlit: { flameHeight: 0, flameBlue: 0, flameRagged: 0, flameGlow: 0, smoke: 0 },
  steady: { flameHeight: 1, flameBlue: 0, flameRagged: 0, flameGlow: 1, smoke: 0 },
  guttering: { flameHeight: 0.6, flameBlue: 0, flameRagged: 1, flameGlow: 0.55, smoke: 0 },
  // Owner correction, 2026-11-28 (task 14.2): the paused halo was too faint at 1x. flameGlow 0.35 becomes 0.75: the halo's opacity is 2.1 times
  // and its drawn radius (scale 0.5 + 0.5 * glow) 1.3 times as large. The flame itself (`flameHeight` 0.35, blue) is unchanged.
  paused: { flameHeight: 0.35, flameBlue: 1, flameRagged: 0, flameGlow: 0.75, smoke: 0 },
  smoke: { flameHeight: 0, flameBlue: 0, flameRagged: 0, flameGlow: 0, smoke: 1 },
};

// --- the flicker (design 4) ---

export interface FlickerAmplitude {
  /** Degrees. */
  readonly lean: number;
  readonly height: number;
  readonly glow: number;
  /** Occasional deeper dips (the sputter). */
  readonly sputter: boolean;
}

export const FLICKER_AMPLITUDE: Readonly<Record<FlameMode, FlickerAmplitude>> = {
  unlit: { lean: 0, height: 0, glow: 0, sputter: false },
  steady: { lean: 3, height: 0.06, glow: 0.08, sputter: false },
  paused: { lean: 1, height: 0.03, glow: 0.04, sputter: false },
  guttering: { lean: 7, height: 0.12, glow: 0.15, sputter: true },
  smoke: { lean: 0, height: 0, glow: 0, sputter: false },
};

/** Noise channels and their lattice step in ms (design 4.2). */
export const FLICKER_CHANNEL = { lean: 0, height: 1, glow: 2 } as const;
export const FLICKER_STEP_MS = { lean: 120, height: 70, glow: 90 } as const;

/** The sputter (design 4.4). */
export const DIP_WINDOW_MS = 1500;
export const DIP_WIDTH_MS = 400;
export const DIP_PROBABILITY = 0.35;
export const DIP_DEPTH_MIN = 0.25;
export const DIP_DEPTH_SPAN = 0.2;
export const DIP_GLOW_FACTOR = 0.9;

// --- the room (design 5.4), in room units ---

/** The window pane: portrait, soft-edged, constant (F3). Room units. Widened to 145 by room-furniture D2 (R2.1); its centre is x 300.5, y 155. */
export const WINDOW = { x: 228, y: 50, width: 145, height: 210, blur: 5 } as const;

/** The rim ellipse on top of the wax, in room units (R7.1). A drip starts on this ellipse. */
export const RIM = { cx: 300, cy: 480, rx: 32, ry: 6 } as const;
/** The candle body's x range (R7.2). Every point of a drip lies inside it. */
export const BODY_X = { x0: 268, x1: 332 } as const;

/**
 * The three drips (R4, design 5.5): a rounded runnel of wax with a bead at the end, hanging from the rim.
 * `x` is the centre, `length` runs from the rim ellipse at that x, `width` is the bead. The lengths differ so each one reads on its own.
 * Owner correction, 2026-11-28 (night-and-graveyard R7.11): every drip starts on the near (front) half of the rim and runs down the front
 * face, with every point at least DRIP_INSET (15% of the 64-unit body, 9.6 units) in from either side, so x 277.6 to 322.4. The centres are
 * 301.5, 314.2 and 285 (were 276, 324 and 298, the first two on the side edges): beads 293.5 to 309.5, 306.2 to 322.2 and 278 to 292.
 * The lengths, their order, the widths and the quarter marks are unchanged; the beads sit at different heights so none touches another.
 * Owner correction, 2026-11-28 (task 22, amends R7.11): 301.5 and 314.2 were 12.7 units apart, closer than a bead is wide, and 285 sat
 * further off, so the group looked lopsided. The inset is now 5 units (about 8%: x 273 to 327) and the centres are evenly spaced, 17.5 units
 * apart and symmetric about the centre line x 300: 300 (first), 317.5 (second, right) and 282.5 (third, left). Beads 292 to 308, 309.5 to
 * 325.5 and 275.5 to 289.5; widths kept. The smallest gap of wax between two drips at any height is pinned in `room.test.ts` (at least 2).
 * Owner correction, 2026-11-28 (task 23): the oldest drip is the longest: the first (x 300) is 78, the second (x 317.5) 62 and the third
 * 50. A first drip of 82 did not fit at full length on the phone in the last-quarter capture (a drip at the centre starts lower on the curved
 * rim), so the owner chose 78, which leaves about 2.75 units of room there. Centres, widths, inset, quarter marks, order of appearance and the
 * base clip are unchanged.
 */
export const DRIPS = [
  { x: 300, length: 78, width: 16 },
  { x: 317.5, length: 62, width: 16 },
  { x: 282.5, length: 50, width: 14 },
] as const;
/** About 8% of the candle body's 64-unit width: no drip point lies nearer than this to either side (R7.11 as amended by task 22). */
export const DRIP_INSET = 5;
/** 6 CSS px at the 1280 x 800 reference scale of 0.8. */
export const DRIP_CLEARANCE = 7.5;
/** Full candle height. The drawn height is `CANDLE_H * waxHeight` (R3.7). */
export const CANDLE_H = 420;
/** Full body height in the larger landscape composition. */
export const LANDSCAPE_CANDLE_H = 550;
/** The wax ends in the landscape dish, above the time band. */
export const LANDSCAPE_WAX_BASE_Y = 882;
/** Framed window after its landscape transform, in room units. */
export const LANDSCAPE_WINDOW = { x: -75, y: 44, width: 243, height: 275 } as const;
/** Raw JavaScript and CSS budget for the production build. */
export const MAX_BUILT_CODE_BYTES = 185_000;
/** The combined element ceiling at maximum content (scene, ghosts, Place and the graveyard's ring), and the stop-and-report lines (room-furniture R8.2). */
export const MAX_ELEMENTS = 560;
export const REPORT_AT = { bytes: 180_000, elements: 550 } as const;
/**
 * The stub shelf (room-furniture D3, R4), drawn in compact room units at {10, 574, 150, 54}; in the landscape composition CSS moves
 * it by (`landscapeDx`, `landscapeDy`). `cap` is the stubs drawn (`DEFAULT_LIMITS.K`); the rest
 * are not drawn and not written as text (the count lives in the graveyard). Stubs are `stubW` wide on a `pitch`, the first at
 * `stubX`; the board is `boardW` wide from `boardX`. `heights` are the stubs' heights in room units.
 * Owner correction, 2026-11-28 (R4.9): in the landscape composition the shelf is moved by (190, -514), so the board starts at x 204, 36 units
 * right of the window frame (right edge 168), and its front edge is drawn 12 high instead of 6 and its brackets 1.5 times as tall (CSS scales
 * those parts about their own top edge), so an empty board reads as a shelf. The landscape rectangle is `landscape`: {200, 60, 150, 63}.
 */
export const SHELF = {
  x: 10, y: 574, w: 150, h: 54, landscapeDx: 190, landscapeDy: -514, cap: 4,
  stubX: 18, stubW: 24, pitch: 34, boardX: 14, boardW: 142, heights: [34, 29, 33, 31],
  landscape: { x: 200, y: 60, w: 150, h: 63 }, landscapeFrontScale: 2, landscapeIronScale: 1.5,
} as const;
/**
 * The book shelf (room-furniture D3, R5), drawn in compact room units inside {103, 284, 57, 64}, narrowed by owner decision 2026-11-27 so it
 * ends at x 160 and lies outside the candle keep-clear box; the landscape composition draws `BOOK_SHELF_WIDE` instead
 * (owner correction, 2026-11-28) and hides this group. The
 * objects stand on `base` (333, the board's back edge): top face 333 to 336, front edge 336 to 342, brackets 342 to 348 (the
 * rectangle's bottom). Owner correction, 2026-11-28 (task 14.3, R5.13): four upright books of different heights and widths (the tallest 46,
 * at most a quarter of the Door's 240) and one lying flat (`flat`) at the right end; the jar and its cork were dropped to make room. `colour`
 * indexes `SPINES`; the compact room has no spare width for a fifth upright book at a readable size.
 */
export const BOOK_SHELF = {
  x: 103, y: 284, w: 57, h: 64, base: 333, boardX: 104, boardW: 56, bracketW: 12, bracketX: [108, 146],
  books: [
    { x: 106, w: 10, h: 46, colour: 0 }, { x: 117, w: 8, h: 33, colour: 1 }, { x: 126, w: 11, h: 41, colour: 2 }, { x: 138, w: 7, h: 28, colour: 4 },
    { x: 146, w: 13, h: 6, colour: 3, flat: true },
  ],
  bandOffset: 8, bandH: 4,
} as const;
/**
 * The landscape book shelf (owner correction, 2026-11-28, R5.10, R5.13 and R5.14, tasks 14.3 and 14.4): its own drawing in landscape room
 * units, in the group `bookshelf-wide` (hidden in the compact composition). Task 14.4 moved it right of the candle's column guard (x 426)
 * and task 14.3 scaled it to the books: the tallest is 60 units, a quarter of the Door's 240. The rectangle is
 * {444, 496, 108, 81}: the board's top face stands at `base` (556), 3 high, the front edge 559 to 567 and the brackets 567 to 577, so the shelf
 * ends 67 units above the Door's arch (y 644). Five upright books of different heights and widths and one (the last, `flat`) lying on the
 * board. `colour` indexes `SPINES`. Each upright book has two bands across the spine (`bands`: offset from the top and height); the flat book has none.
 */
export const BOOK_SHELF_WIDE = {
  x: 444, y: 496, w: 108, h: 81, base: 556, boardX: 446, boardW: 104, topH: 3, frontH: 8, bracketH: 10, bracketW: 16, bracketX: [454, 520],
  books: [
    { x: 448, w: 12, h: 50, colour: 0 }, { x: 461, w: 16, h: 60, colour: 1 }, { x: 478, w: 10, h: 42, colour: 2 },
    { x: 489, w: 14, h: 54, colour: 4 }, { x: 504, w: 11, h: 36, colour: 3 }, { x: 517, w: 30, h: 8, colour: 0, flat: true },
  ],
  bands: [{ offset: 8, h: 4 }, { offset: 17, h: 3 }],
} as const;
/**
 * Owner correction, 2026-11-28 (task 15, R5.10): the landscape shelf reads a little small, so the whole group (board, brackets and books) is drawn
 * 1.3 times larger, about its bottom-left corner (444, 577), by one transform on the group. `BOOK_SHELF_WIDE` keeps the unscaled geometry;
 * `BOOK_SHELF_WIDE_DRAWN` is the rectangle actually drawn: {444, 471.7, 140.4, 105.3}, the tallest book 78 units.
 */
export const BOOK_SHELF_WIDE_SCALE = 1.3;
export const BOOK_SHELF_WIDE_DRAWN = {
  x: BOOK_SHELF_WIDE.x, y: BOOK_SHELF_WIDE.y + BOOK_SHELF_WIDE.h - BOOK_SHELF_WIDE.h * BOOK_SHELF_WIDE_SCALE,
  w: BOOK_SHELF_WIDE.w * BOOK_SHELF_WIDE_SCALE, h: BOOK_SHELF_WIDE.h * BOOK_SHELF_WIDE_SCALE,
} as const;
/**
 * The five spine tokens (owner correction, 2026-11-28, R5.11 and R5.13, task 14.3): oxblood, bottle green, dull navy, ochre and worn brown,
 * muted and old. Indexed by a book's `colour`.
 */
export const SPINES = ["--set-spine-red", "--set-spine-green", "--set-spine-blue", "--set-spine-ochre", "--set-spine-brown"] as const;
/**
 * The cobweb (R5.5, R6; owner decision 2026-11-27): a quarter fan from the hub, `radius` 70, five spokes at these angles measured from the positive x axis in room
 * units (y down, so 100 to 180 degrees point down and to the left, into the room from a hub on the right edge) and three sagging rings.
 * Owner correction, 2026-11-28 (R5.12): in the landscape composition CSS scales it by `landscapeScale` (1.5, radius 105) about its hub and
 * puts the hub at (620, 16), so every point lies inside the viewport (y 0 is the top at 1280 x 800, 1920 x 1080 and 3840 x 2160). The spider
 * and its thread move by (`landscapeDx` 20, `landscapeDy` -250) with the hub. The hub is 20 units right of the compact one so the web (x 515
 * to 620) leaves room between the stub shelf and itself for one ghost area (150 wide).
 */
export const COBWEB = {
  hub: { x: 600, y: 266 }, landscapeHub: { x: 620, y: 16 }, landscapeDx: 20, landscapeDy: -250, landscapeScale: 1.5, radius: 70,
  angles: [100, 120, 140, 160, 180], rings: [24, 46, 68], sag: 1.5, pull: 0.9,
} as const;
/**
 * The spider (room-furniture R6, D4): it shows the share of the pause allowance used. The thread hangs from the web at (`x`, `anchorY`), a
 * point on the web's horizontal spoke; the spider's body centre rests `rest` units below it and CSS lowers it `travel` units straight down.
 * `strip` is the swept rectangle (body, legs and the moving part of the thread) in compact room units: its top-left corner is the rest point
 * (558, 331); the spider is drawn at x 574, the strip's middle. In landscape the rig moves up by `COBWEB.landscapeDy` with the web.
 * `steps` is the quantisation of the level: one step per room unit of travel, or 8 under reduced motion.
 */
export const SPIDER = {
  x: 574, anchorY: 266, rest: 65, travel: 170, steps: 170, reducedSteps: 8,
  strip: { x: 558, y: 331, w: 32, h: 200 }, landscapeStrip: { x: 578, y: 81, w: 32, h: 200 },
  body: { cy: 337, rx: 5, ry: 6 },
} as const;
/** The candle's base, the drip clip line and the top of the time-text zone. */
export const FLOOR_Y = 900;
/** The stub of an ended candle. */
export const STUB_H = 28;

// --- the ember (R11A.3) ---

/**
 * The ember on the wick tip: the watch has just ended (the first 10 s of `burned-out` in this page). 12 units across, three times
 * the wick's 4 units, so it stays on the wick tip and off the wax.
 */
export const EMBER = { cx: 300, cy: 458, r: 6 } as const;
