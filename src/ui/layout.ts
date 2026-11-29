// Where the controls and text go (controls-and-access R8.2 to R8.7, R10.6; design section 6).
// Pure: a viewport size in, pixel rectangles out. It keeps its own copy of the few scene numbers it must avoid
// (the scene is not imported); layout.test.ts compares them with src/scene/constants.ts and the halo markup.

export const ZONE_WIDTHS = { pause:98, resume:110, snuff:140, settings:111, gap:8, anchor:16 } as const;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Stage {
  /** CSS pixels per room unit. */
  readonly scale: number;
  /** Left edge of the 600-unit-wide stage, in CSS pixels. */
  readonly ox: number;
  /** Top edge of the 1000-unit-high stage, in CSS pixels. */
  readonly oy: number;
}

export interface Placement {
  readonly mode: "compact" | "wide";
  readonly landscapeScene: boolean;
  /** Where the setup controls go: a row across the top, a grid left of the window pane, or a column beside the stage. */
  readonly variant: "top-row" | "left-region" | "column";
  readonly stage: Stage;
  /** The floor line: the candle base, the clip line of the light, the top of the zone. */
  readonly floorY: number;
  /** The floor line to the bottom of the viewport, full width. */
  readonly zone: Rect;
  /** The scene's `.zone-text-area`: X(110)..X(490), the floor line to Y(1000). */
  readonly textArea: Rect;
  readonly timeSize: number;
  readonly time: Rect;
  /** The status line while Pause and Let it go dark are shown. */
  readonly statusRunning: Rect;
  /** The status line in `idle` and the ended phases (wider; two lines when there is room). */
  readonly statusResting: Rect;
  readonly setup: {
    readonly chooser: Rect;
    /** The place for the length message directly under the chooser in the wide layout; null in the compact layout (the status line carries it). */
    readonly lengthError: Rect | null;
    readonly cells: readonly [Rect, Rect, Rect, Rect];
    readonly intent: Rect;
    readonly light: Rect;
  };
  readonly zoneControls: {
    readonly pause: Rect;
    readonly resume: Rect;
    readonly snuff: Rect;
    readonly settings: Rect;
    /** True in the wide mode: the buttons show their text. */
    readonly labelled: boolean;
  };
  readonly snuffDialog: Rect;
  readonly settingsPanel: Rect;
  /** Keep-clear rectangles in CSS pixels: the candle column, the window pane, the Door and the 12 ghost cells. */
  readonly keepClear: { readonly column: Rect; readonly windowPane: Rect; readonly door: Rect };
  /**
   * How far the Door is lifted off the floor line, in room units (night-and-graveyard R9.2, R9.6): zero unless its foot on the floor line
   * would leave less than `DOOR_CLEARANCE` CSS px to a zone control; then exactly the amount that restores `DOOR_CLEARANCE`.
   */
  readonly doorLift: number;
}

/** Touch target, gap between controls, margin to the viewport edge, pad around the keep-clear column and the window pane (px). */
export const T = 44;
export const G = 8;
export const M = 8;
export const PAD_COLUMN = 6;
export const PAD_WINDOW = 1;

/** The room is 600 by 1000 units (candle-scene 5.1). */
export const ROOM_W = 600;
export const ROOM_H = 1000;
export const FLOOR_UNITS = 900;
/** Where the candle is, and the highest point of the halo over every wax height (circle centre 410, radius 120). */
export const CANDLE_AXIS_UNITS = 300;
export const HALO_TOP_UNITS = 290;

/** Room units, copied from the scene and guarded by layout.test.ts: the candle, flame, halo and idle pool over every wax height. */
export const KEEP_CLEAR_COLUMN_UNITS: Rect = { x: 160, y: 260, w: 280, h: 640 };
/** The window pane (blur not counted). */
export const KEEP_CLEAR_WINDOW_UNITS: Rect = { x: 228, y: 50, w: 145, h: 210 };
/** The compact window's ghost guard for the frame { 228, 50, 145, 210 } (room-furniture D2, option A'). */
export const WINDOW_GUARD: Rect = { x: 223, y: 44, w: 155, h: 222 };
/**
 * The landscape window includes clearance for the transformed frame { -75, 44, 243, 275 } and blur. Owner decision 2026-11-27: width
 * 252, so it ends at x 173, before LANDSCAPE_COLUMN_GUARD.x (174), and still covers the frame, which ends at x 168.
 */
export const LANDSCAPE_WINDOW_GUARD: Rect = { x: -79, y: 38, w: 252, h: 287 };
export const LANDSCAPE_COLUMN_GUARD: Rect = { x: 174, y: 160, w: 252, h: 740 };

/**
 * The Door (x 20..140, y 644..884), in room units; its foot stands on the top of the floor strip (room-furniture D1, R1.1). Written
 * here, not imported: src/ui/ does not import src/graveyard.
 */
export const DOOR_RECT: Rect = { x: 20, y: 644, w: 120, h: 240 };
/**
 * The Door's ghost guard, explicit and not derived from the Door: x 10..150, y 634..894 (140 by 260), that is 10 units outside each
 * side, 10 above the top and 10 below the foot (room-furniture R3.2).
 */
export const DOOR_GUARD: Rect = { x: 10, y: 634, w: 140, h: 260 };

/** The least distance (CSS px) between the Door and any visible control (R9.6). */
export const DOOR_CLEARANCE = 8;

/**
 * The lift of the Door, in CSS px, that keeps `DOOR_CLEARANCE` between its foot (a rectangle standing above `controls`) and each
 * control: zero where the clearance already holds, otherwise exactly the shortfall (a control beside the Door, `dx` away, needs only
 * the vertical part of the clearance, sqrt(clearance^2 - dx^2)).
 */
export function doorLiftPx(door: Rect, controls: readonly Rect[]): number {
  let lift = 0;
  for (const c of controls) {
    const dx = Math.max(0, c.x - (door.x + door.w), door.x - (c.x + c.w));
    if (dx >= DOOR_CLEARANCE) continue;
    const need = Math.sqrt(DOOR_CLEARANCE * DOOR_CLEARANCE - dx * dx);
    const gap = c.y - (door.y + door.h);
    lift = Math.max(lift, need - gap);
  }
  return lift;
}

/** The stub shelf, landscape and compact (room-furniture D3). Its ghost guards are below. */
export const ROOM_SHELF_LANDSCAPE: Rect = { x: 200, y: 60, w: 150, h: 63 };
export const ROOM_SHELF_COMPACT: Rect = { x: 10, y: 574, w: 150, h: 54 };

/**
 * Ghost guards for the room furniture (room-furniture "Ghost placement"), each covering its shape as drawn with a margin.
 * The compact web guard and spider-strip guard meet at y 340 and together cover the thread and the spider at rest from the web's
 * spoke down to the strip's end. Owner correction, 2026-11-28 (R3.9, R4.9, R5.10, R5.12): the landscape guards follow the landscape
 * drawings: the stub shelf {200, 60, 150, 63}, the book shelf {444, 496, 108, 81} (right of the candle since task 14.4) and the web (hub (620, 16), radius 105, x 515 to 620, so it ends at
 * about y 124); the landscape strip guard starts at y 90, 9 below the spider's rest top (y 81), and overlaps the web guard down to y 128.
 */
export const STUB_SHELF_COMPACT_GUARD: Rect = { x: 7, y: 571, w: 156, h: 60 };
export const STUB_SHELF_LANDSCAPE_GUARD: Rect = { x: 197, y: 57, w: 156, h: 69 };
export const BOOK_SHELF_COMPACT_GUARD: Rect = { x: 101, y: 281, w: 61, h: 70 };
export const BOOK_SHELF_LANDSCAPE_GUARD: Rect = { x: 440, y: 467, w: 149, h: 114 }; // task 15: the shelf drawn 1.3 times larger, {444, 471.7, 140.4, 105.3}, with margins at least 3.9
export const COBWEB_COMPACT_GUARD: Rect = { x: 530, y: 266, w: 70, h: 74 };
export const COBWEB_LANDSCAPE_GUARD: Rect = { x: 510, y: 0, w: 114, h: 128 };
export const SPIDER_STRIP_COMPACT_GUARD: Rect = { x: 550, y: 340, w: 48, h: 192 };
export const SPIDER_STRIP_LANDSCAPE_GUARD: Rect = { x: 570, y: 90, w: 48, h: 192 };

/** Frozen room-art Prototype geometry, retained for its snapshot test. */
export const GHOST_CELLS: readonly Rect[] = [10, 500].flatMap((x) => [0, 1, 2, 3, 4, 5].map((row) => ({ x, y: 215 + 95 * row, w: 90, h: 95 })));

/** The zone text area (candle-scene): room units. */
const TEXT_AREA_UNITS = { x: 110, y: 900, w: 380, h: 100 } as const;

/** Wide mode needs this much free space on each side of the stage (px). */
export const WIDE_MIN_SIDE = 360;
/** The top row needs the window pane to start at least this far below the viewport top (px). */
export const TOP_ROW_MIN_WINDOW_TOP = 50;
/** Compensates the float rounding of `oy + 50 s` (exactly 50 at 360 x 640). */
const EPS = 1e-9;

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

/** The scene's own scaling rule (`viewBox 0 0 600 1000`, `meet`): where the stage sits in a viewport. */
export function stageBox(vw: number, vh: number): Stage {
  const w = Math.max(1, vw);
  const h = Math.max(1, vh);
  const scale = Math.min(w / ROOM_W, h / ROOM_H);
  return { scale, ox: (w - ROOM_W * scale) / 2, oy: (h - ROOM_H * scale) / 2 };
}

/**
 * The rectangles of every control and text for a viewport, in CSS pixels. Defined for any size; the rules of R8.3 are guaranteed from
 * 360 x 640 up (best effort below, design 6.7).
 */
export function placeControls(vw: number, vh: number): Placement {
  const width = Math.max(1, vw);
  const height = Math.max(1, vh);
  const stage = stageBox(width, height);
  const { scale: s, ox, oy } = stage;
  const X = (u: number): number => ox + u * s;
  const Y = (u: number): number => oy + u * s;

  const floorY = Y(FLOOR_UNITS);
  const zoneH = height - floorY;
  const cx = X(CANDLE_AXIS_UNITS);
  const wide = ox >= WIDE_MIN_SIDE;
  const landscapeScene = wide && width > height;
  const textArea = rect(X(TEXT_AREA_UNITS.x), floorY, TEXT_AREA_UNITS.w * s, TEXT_AREA_UNITS.h * s);
  const toPx = (r: Rect): Rect => rect(X(r.x), Y(r.y), r.w * s, r.h * s);
  const windowPx = toPx(landscapeScene ? LANDSCAPE_WINDOW_GUARD : KEEP_CLEAR_WINDOW_UNITS);
  const column = toPx(landscapeScene ? LANDSCAPE_COLUMN_GUARD : KEEP_CLEAR_COLUMN_UNITS);

  // The zone, both modes: buttons centred vertically, the time text under the floor line, the status line under it.
  const by = floorY + (zoneH - T) / 2;
  const timeSize = wide ? clamp(zoneH - 28, 32, 44) : 36;
  const timeW = Math.round(3.1 * timeSize);
  // The time text starts at the top of the text area, so the two-line status line under it ends at least 8 px above the bottom edge.
  const time = rect(cx - timeW / 2, floorY, timeW, timeSize);
  const statusY = time.y + time.h;

  let pause: Rect;
  let snuff: Rect;
  let settings: Rect;
  let statusRunning: Rect;
  let statusResting: Rect;
  if (wide) {
    pause = rect(textArea.x - ZONE_WIDTHS.anchor - ZONE_WIDTHS.pause, by, ZONE_WIDTHS.pause, T);
    snuff = rect(textArea.x + textArea.w + ZONE_WIDTHS.anchor, by, ZONE_WIDTHS.snuff, T);
    settings = rect(snuff.x + snuff.w + ZONE_WIDTHS.gap, by, ZONE_WIDTHS.settings, T);
    statusRunning = rect(textArea.x, statusY, textArea.w, 20);
    const half = Math.max(0, Math.min(cx - M, settings.x - G - cx));
    statusResting = rect(cx - half, statusY, 2 * half, 20);
  } else {
    pause = rect(M, by, T, T);
    settings = rect(width - M - T, by, T, T);
    snuff = rect(settings.x - G - T, by, T, T);
    const runningHalf = Math.max(0, Math.min(cx - (pause.x + T + G), snuff.x - G - cx));
    statusRunning = rect(cx - runningHalf, statusY, 2 * runningHalf, 20);
    const restHalf = Math.max(0, Math.min(cx - M, settings.x - G - cx));
    statusResting = rect(cx - restHalf, statusY, 2 * restHalf, zoneH >= 80 ? 36 : 20);
  }

  // The setup controls (idle and the ended phases), always above the floor line.
  let variant: Placement["variant"];
  let chooser: Rect;
  let lengthError: Rect | null = null;
  let cells: [Rect, Rect, Rect, Rect];
  let intent: Rect;
  let light: Rect;
  let snuffDialog: Rect;
  let settingsPanel: Rect;
  if (wide) {
    variant = "column";
    const cw = Math.min(360, ox - 48);
    const x0 = width - 24 - cw;
    chooser = rect(x0, 96, cw, T);
    const cell = (cw - 3 * G) / 4;
    cells = [0, 1, 2, 3].map((i) => rect(x0 + i * (cell + G), 96, cell, T)) as [Rect, Rect, Rect, Rect];
    // The message sits on a fill (the room behind it is too bright for the error colour): a 20 px line with 4 px padding all round.
    lengthError = rect(x0, 144, cw, 28);
    intent = rect(x0, 180, cw, T);
    light = rect(x0, 240, cw, 52);
    snuffDialog = rect(x0, 96, cw, 260);
    settingsPanel = rect(24, 96, cw, 360);
  } else {
    const topRow = windowPx.y >= TOP_ROW_MIN_WINDOW_TOP - EPS;
    variant = topRow ? "top-row" : "left-region";
    const rowY = topRow ? 56 : 108;
    if (topRow) {
      const cell = (width - 2 * M - 3 * G) / 4;
      chooser = rect(M, 4, width - 2 * M, T);
      cells = [0, 1, 2, 3].map((i) => rect(M + i * (cell + G), 4, cell, T)) as [Rect, Rect, Rect, Rect];
    } else {
      chooser = rect(M, 4, 116, 96);
      cells = [0, 1, 2, 3].map((i) => rect(M + (i % 2) * (54 + G), 4 + Math.floor(i / 2) * (T + G), 54, T)) as [Rect, Rect, Rect, Rect];
    }
    const rowClears = rowY + 52 <= Y(215) - EPS;
    if (topRow || rowClears) {
      intent = rect(M, rowY, Math.max(0, windowPx.x - G - M), T);
      light = rect(width - M - 116, rowY, 116, 52);
    } else {
      // Below this limit there is no room for a second compact row. The intent field
      // and Light stack right of the window pane instead, above the cells (ghosts-and-graveyard task 1.3, found by P10).
      const x0 = windowPx.x + windowPx.w + G;
      intent = rect(x0, 4, Math.max(0, width - M - x0), T);
      light = rect(width - M - 116, 4 + T + G, 116, 52);
    }
    // Anchored to the top and no taller than the space above the halo's highest point (design 6.6).
    snuffDialog = rect(M, M, width - 2 * M, Math.max(0, Y(HALO_TOP_UNITS) - 2 * M));
    settingsPanel = { ...snuffDialog, h: Math.min(280, Math.max(0, height - 2 * M)) };
  }

  const resume = wide ? rect(textArea.x - ZONE_WIDTHS.anchor - ZONE_WIDTHS.resume, by, ZONE_WIDTHS.resume, T) : pause;
  const doorLift = doorLiftPx(toPx(DOOR_RECT), [pause, resume, snuff, settings]) / s;

  return {
    mode: wide ? "wide" : "compact",
    landscapeScene,
    variant,
    stage,
    floorY,
    zone: rect(0, floorY, width, zoneH),
    textArea,
    timeSize,
    time,
    statusRunning,
    statusResting,
    setup: { chooser, lengthError, cells, intent, light },
    zoneControls: { pause, resume, snuff, settings, labelled: wide },
    snuffDialog,
    settingsPanel,
    keepClear: { column, windowPane: windowPx, door: toPx(DOOR_RECT) },
    doorLift,
  };
}

/**
 * The visible controls in DOM order, which is the Tab order and the reading order (R10.6, design 12.2):
 * chooser, intent, Light, then Settings when no candle burns; Pause or Resume, Let it go dark, Settings while one does.
 */
export type ControlName = "chooser" | "intent" | "light" | "pause" | "snuff" | "settings";
export const DOM_ORDER_SETUP: readonly ControlName[] = ["chooser", "intent", "light", "settings"];
export const DOM_ORDER_RUNNING: readonly ControlName[] = ["pause", "snuff", "settings"];

export function visibleControls(p: Placement, running: boolean): { name: ControlName; rect: Rect }[] {
  const rects: Record<ControlName, Rect> = {
    chooser: p.setup.chooser,
    intent: p.setup.intent,
    light: p.setup.light,
    pause: p.zoneControls.pause,
    snuff: p.zoneControls.snuff,
    settings: p.zoneControls.settings,
  };
  return (running ? DOM_ORDER_RUNNING : DOM_ORDER_SETUP).map((name) => ({ name, rect: rects[name] }));
}
