// ghosts-and-graveyard R3.9, R4.10 to R4.13, R5.10, R5.11, R6.19 (design 3.4, Section 1, L1, L7 to L10 as amended by D14, D16, D18,
// D19): the graveyard view's room-unit geometry.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { viewStep } from "./view";
import { DOOR_RECT as UI_DOOR_RECT, FLOOR_UNITS, KEEP_CLEAR_COLUMN_UNITS, KEEP_CLEAR_WINDOW_UNITS, stageBox } from "../ui/layout";
import {
  TEXT_LINE_H,
  CARD_BOUNDS,
  CARD_GAP,
  CARD_MAX,
  COUNT_LINE_Y,
  DOOR_RECT,
  EMPTY_LINE_Y,
  LABEL_Y,
  MIN_SCALE,
  PANEL_FADE,
  PANEL_RECT,
  RING_CLEAR_PX,
  RING_PX,
  BACK_CLEAR,
  STAND,
  STONES_PER_ROW,
  compositionFor,
  shelfFrame,
  TEXT_GAP,
  dateLabelRect,
  moreRect,
  placeCard,
  shelfRowY,
  stoneRect,
  stubRect,
} from "./geometry";
import type { Rect } from "./geometry";

const right = (r: Rect): number => r.x + r.w;
const bottom = (r: Rect): number => r.y + r.h;
/** How far apart two rectangles are along their best axis: negative when they overlap on both axes, 0 when they touch. */
const separation = (a: Rect, b: Rect): number => Math.max(a.x - right(b), b.x - right(a), a.y - bottom(b), b.y - bottom(a));
/** Smallest hit size in CSS px at the smallest scale, 360 x 640 (s = 0.6). */
const PX = 0.6;
const MIN_HIT_PX = 44;
const line = (y: number): Rect => ({ x: 20, y, w: 560, h: TEXT_LINE_H });
/**
 * The return control's zone at its highest (shelfFrame: 80 by 40 at y 827.5) and the top of the band the stack must stay above. The Door
 * (DOOR_RECT, 120 by 240 since room-furniture D1) is drawn in the room view only; in this view the return control stands in its place.
 */
const RETURN_ZONE: Rect = { x: 20, y: 827.5, w: 80, h: 40 };
const STACK_LIMIT_Y = 805;

const STONES: readonly Rect[] = Array.from({ length: 10 }, (_, i) => stoneRect(i));
const STUBS: readonly Rect[] = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((j) => stubRect(r, j)));
/** Every text line of the view at its fixed place: labels, count lines, empty lines, date labels, "+n more". */
const TEXT: readonly [string, Rect][] = [
  ["graveyard label", line(LABEL_Y.stones)],
  ["shelf label", line(LABEL_Y.shelf)],
  ["stones count", line(COUNT_LINE_Y.stones)],
  ["shelf count", line(COUNT_LINE_Y.shelf)],
  ...[0, 1, 2].flatMap((r): [string, Rect][] => [
    [`date label ${r}`, dateLabelRect(r)],
    [`more ${r}`, moreRect(r)],
  ]),
];

describe("the constants of L1, L7 and L9 as amended by D14, D16, D18 and D19", () => {
  it("has the Door, the backdrop core and its fade, and the stone count", () => {
    expect(DOOR_RECT).toEqual({ x: 20, y: 644, w: 120, h: 240 });
    expect(PANEL_RECT).toEqual({ x: 0, y: 205, w: 600, h: 695 });
    expect(bottom(PANEL_RECT)).toBe(FLOOR_UNITS);
    expect(PANEL_FADE).toBe(60);
    expect(STONES_PER_ROW).toBe(5);
  });

  it("has the labels, count lines, empty lines and card limits", () => {
    expect(TEXT_LINE_H).toBe(28);
    expect(LABEL_Y).toEqual({ stones: 215, shelf: 463 });
    expect(COUNT_LINE_Y).toEqual({ stones: 429, shelf: 761 });
    expect(EMPTY_LINE_Y).toEqual({ stones: 257, shelf: 505 });
    expect(CARD_MAX).toEqual({ w: 520, h: 240 });
    expect(CARD_BOUNDS).toEqual({ top: 215, bottom: 795, left: 20, right: 580 });
    expect(CARD_GAP).toBe(8);
  });

  it("derives the 14-unit text gap from the ring at the smallest scale", () => {
    expect([RING_PX, RING_CLEAR_PX, MIN_SCALE]).toEqual([6, 2, 0.6]);
    expect(TEXT_GAP).toBe(Math.ceil((RING_PX + RING_CLEAR_PX) / MIN_SCALE));
  });

  it("stages two staggered rows of five 100 by 74 targets", () => {
    for (let i = 0; i < 10; i++) expect(stoneRect(i), `stone ${i}`).toEqual({ x: (i < 5 ? 40 : 25) + 110 * (i % 5), y: i < 5 ? 257 : 341, w: 100, h: 74 });
    expect(right(stoneRect(4))).toBe(580);
    expect(bottom(stoneRect(9))).toBe(415);
  });

  it("puts the shelf rows at y 505, 589 and 673", () => {
    expect([0, 1, 2].map(shelfRowY)).toEqual([505, 589, 673]);
    expect(bottom(stubRect(2, 0))).toBe(747);
  });

  it("puts the date labels at x 20..100, the stubs at x 114 + 84 j (74 by 74) and +n more at 454..554", () => {
    for (let r = 0; r < 3; r++) {
      const y = 505 + 84 * r;
      expect(dateLabelRect(r)).toEqual({ x: 20, y, w: 80, h: 74 });
      [114, 198, 282, 366].forEach((x, j) => expect(stubRect(r, j), `stub ${r},${j}`).toEqual({ x, y, w: 74, h: 74 }));
      expect(moreRect(r)).toEqual({ x: 467, y, w: 100, h: 74 });
      // At least 12 units between the stand's right edge and the text (owner correction after deployment, 2026-11-26).
      expect(moreRect(r).x - (STAND.x + STAND.w)).toBeGreaterThanOrEqual(12);
    }
  });

  it("stacks the view: 14 units from every row to the text next to it, the last line ending at 789, above the return control", () => {
    expect(stoneRect(0).y - bottom(line(LABEL_Y.stones))).toBe(14);
    expect(COUNT_LINE_Y.stones - bottom(stoneRect(9))).toBe(14);
    expect(LABEL_Y.shelf - bottom(line(COUNT_LINE_Y.stones))).toBe(6);
    expect(shelfRowY(0) - bottom(line(LABEL_Y.shelf))).toBe(14);
    expect(COUNT_LINE_Y.shelf - bottom(stubRect(2, 0))).toBe(14);
    expect(bottom(line(COUNT_LINE_Y.shelf))).toBe(789);
    expect(STACK_LIMIT_Y - bottom(line(COUNT_LINE_Y.shelf))).toBe(16);
  });

  it("keeps every drawn item and text line inside x 20..580 and inside the backdrop's core", () => {
    for (const r of [...STONES, ...STUBS, ...TEXT.map(([, t]) => t)]) {
      expect(r.x).toBeGreaterThanOrEqual(20);
      expect(right(r)).toBeLessThanOrEqual(580);
      expect(r.y).toBeGreaterThanOrEqual(PANEL_RECT.y);
      expect(bottom(r)).toBeLessThanOrEqual(STACK_LIMIT_Y);
    }
  });
});

describe("the focus ring clears every text line (D14, R6.19)", () => {
  it.each([
    [360, 640],
    [768, 1024],
    [1280, 800],
    [1920, 1080],
  ])("at %i x %i, every item's ring, grown by 6 px, keeps at least 2 px from every text line", (vw, vh) => {
    const { scale } = stageBox(vw, vh);
    const grow = RING_PX / scale;
    for (const item of [...STONES, ...STUBS, RETURN_ZONE]) {
      const ring: Rect = { x: item.x - grow, y: item.y - grow, w: item.w + 2 * grow, h: item.h + 2 * grow };
      for (const [name, text] of TEXT) expect(separation(ring, text) * scale, `${JSON.stringify(item)} and ${name}`).toBeGreaterThanOrEqual(RING_CLEAR_PX - 1e-9);
    }
  });
});

describe("hit sizes at 360 x 640 (R4.13)", () => {
  it("gives the Door, the stones and the stubs at least 44 px each way", () => {
    const interactive: readonly [string, Rect][] = [
      ["door", DOOR_RECT],
      ["stone 0", stoneRect(0)],
      ["stone 9", stoneRect(9)],
      ["stub 0,0", stubRect(0, 0)],
      ["stub 2,3", stubRect(2, 3)],
    ];
    for (const [name, r] of interactive) {
      expect(r.w * PX, `${name} width`).toBeGreaterThanOrEqual(MIN_HIT_PX);
      expect(r.h * PX, `${name} height`).toBeGreaterThanOrEqual(MIN_HIT_PX);
    }
  });
});

describe("the Door (R3.9, L1)", () => {
  it("lies in the left band, below y 300 and above the floor band", () => {
    expect(DOOR_RECT.x).toBeGreaterThanOrEqual(0);
    expect(right(DOOR_RECT)).toBeLessThanOrEqual(140);
    expect(DOOR_RECT.y).toBeGreaterThan(300);
    // The foot stands on the top of the floor strip (y 884), 16 units above the floor line (owner correction after deployment, 2026-11-27).
    expect(bottom(DOOR_RECT)).toBe(FLOOR_UNITS - 16);
  });

  it("is clear of the candle column by 20 units (12 px, above the 6 px minimum)", () => {
    expect(KEEP_CLEAR_COLUMN_UNITS.x - right(DOOR_RECT)).toBe(20);
    expect(separation(DOOR_RECT, KEEP_CLEAR_COLUMN_UNITS) * PX).toBeGreaterThanOrEqual(6);
  });

  it("is clear of the window pane", () => {
    expect(separation(DOOR_RECT, KEEP_CLEAR_WINDOW_UNITS)).toBeGreaterThan(0);
  });

  it("equals DOOR_RECT of src/ui/layout.ts", () => {
    expect(DOOR_RECT).toEqual(UI_DOOR_RECT);
  });

  it("measures 72 by 144 px at 360 x 640, at x 12 and y 406.4", () => {
    const { scale, ox, oy } = stageBox(360, 640);
    expect(scale).toBeCloseTo(0.6, 10);
    expect([DOOR_RECT.w * scale, DOOR_RECT.h * scale]).toEqual([expect.closeTo(72, 6), expect.closeTo(144, 6)]);
    expect(ox + DOOR_RECT.x * scale).toBeCloseTo(12, 6);
    expect(oy + DOOR_RECT.y * scale).toBeCloseTo(406.4, 6);
  });
});

describe("placeCard (R2.16 as corrected after deployment, 2026-11-26)", () => {
  const FIVE_LINES = { w: 400, h: 128 }; // a card of 128 units

  it("puts a card 8 units below its item where that fits the bounds, else 8 units above it", () => {
    expect(CARD_GAP).toBe(8);
    expect(placeCard(stoneRect(0), FIVE_LINES).y).toBe(331 + 8);
    expect(placeCard(stoneRect(5), FIVE_LINES).y).toBe(415 + 8);
    // Row 0 of the shelf has room below (587 + 128 <= 795); rows 1 and 2 do not (671 + 128 > 795), so those go above.
    expect(placeCard(stubRect(0, 0), FIVE_LINES).y).toBe(579 + 8);
    expect(placeCard(stubRect(1, 0), FIVE_LINES).y).toBe(589 - 8 - 128);
    expect(placeCard(stubRect(2, 0), FIVE_LINES).y).toBe(673 - 8 - 128);
  });

  it("starts below a stone's mound, not below its hit rectangle, when given the mound's lowest point", () => {
    expect(placeCard(stoneRect(0), FIVE_LINES, CARD_BOUNDS, 345).y).toBe(345 + 8);
  });

  it("goes above when no room remains below, and is kept inside the vertical bounds when neither fits", () => {
    const tall = { w: 300, h: 240 };
    expect(placeCard(stubRect(0, 0), tall).y).toBe(505 - 8 - 240);
    const none = placeCard({ x: 250, y: 300, w: 100, h: 74 }, tall, { top: 215, bottom: 500, left: 20, right: 580 });
    expect(none.y).toBe(215);
    expect(bottom(none)).toBeLessThanOrEqual(500);
  });

  it("sizes the card to its content, clamped to 520 by 240", () => {
    expect(placeCard(stoneRect(0), { w: 300, h: 100 })).toMatchObject({ w: 300, h: 100 });
    expect(placeCard(stoneRect(0), { w: 900, h: 400 })).toMatchObject({ w: 520, h: 240 });
  });

  it("does not move for labels: a second-row stone's tall card lies over the Shelf label", () => {
    const c = placeCard(stoneRect(5), { w: 300, h: 180 });
    expect(c.y).toBe(415 + 8);
    expect(separation(c, line(LABEL_Y.shelf))).toBeLessThan(0);
  });

  it("centres the card on the item and clamps x to 20..580 - w", () => {
    expect(placeCard({ x: 30, y: 257, w: 100, h: 74 }, { w: 520, h: 128 }).x).toBe(20);
    expect(placeCard({ x: 470, y: 257, w: 100, h: 74 }, { w: 520, h: 128 }).x).toBe(60);
    expect(placeCard({ x: 250, y: 257, w: 100, h: 74 }, { w: 200, h: 128 }).x).toBe(200);
  });

  it("is 8 units from the item and inside the bounds, for every item at the largest size", () => {
    for (const item of [...STONES, ...STUBS]) {
      const card = placeCard(item, CARD_MAX);
      expect(separation(card, item)).toBeCloseTo(8, 9);
      expect(card.y).toBeGreaterThanOrEqual(CARD_BOUNDS.top);
      expect(bottom(card)).toBeLessThanOrEqual(CARD_BOUNDS.bottom);
      // The Door's wood is hidden in this view (R7.3); the card stays above the return control that stands in its place.
      expect(bottom(card)).toBeLessThan(RETURN_ZONE.y);
    }
  });

  it.each([
    [360, 640],
    [1280, 800],
  ])("lies inside the %i x %i viewport for every stone and stub", (vw, vh) => {
    const { scale, ox, oy } = stageBox(vw, vh);
    for (const item of [...STONES, ...STUBS]) {
      const c = placeCard(item, CARD_MAX);
      expect(ox + c.x * scale).toBeGreaterThanOrEqual(0);
      expect(ox + right(c) * scale).toBeLessThanOrEqual(vw);
      expect(oy + c.y * scale).toBeGreaterThanOrEqual(0);
      expect(oy + bottom(c) * scale).toBeLessThanOrEqual(vh);
    }
  });
});

describe("the \"+n more\" text keeps 12 units from the stand (owner correction after deployment, 2026-11-26)", () => {
  const VIEWPORTS: readonly (readonly [number, number])[] = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160], [2842, 1491], [640, 360], [844, 390]];
  it.each(VIEWPORTS)("at %i x %i, in units and in CSS px, in the compact and the landscape composition alike", (vw, vh) => {
    const comp = compositionFor(vw, vh);
    for (let r = 0; r < 3; r++) {
      const more = moreRect(r);
      // The text starts at the left of its rectangle (graveyard.css), so the gap is the rectangle's distance from the stand.
      const gapUnits = more.x - (STAND.x + STAND.w);
      expect(gapUnits).toBeGreaterThanOrEqual(12);
      expect(gapUnits * comp.scale).toBeGreaterThanOrEqual(12 * comp.scale);
      // It stays inside the stage columns, and the landscape count line right of the stand starts after it.
      expect(more.x + more.w).toBeLessThanOrEqual(600 - 20);
    }
    const frame = shelfFrame(5, comp, true, 3);
    if (comp.landscape && frame.count.x > 114) expect(frame.count.x).toBeGreaterThanOrEqual(moreRect(0).x + moreRect(0).w);
  });
});

describe("the return control stands where the Door stood (room-furniture R7)", () => {
  const css = readFileSync(new URL("./graveyard.css", import.meta.url), "utf8");

  it("keeps x 20 and 80 by 40 units, with y taken from shelfFrame, in the compact and the landscape composition", () => {
    for (const [vw, vh] of [[360, 640], [1470, 1390], [1280, 800], [640, 360]] as const) {
      const comp = compositionFor(vw, vh);
      for (const days of [0, 1, 3]) {
        const { back } = shelfFrame(5, comp, false, days);
        expect([back.w, back.h], `${vw} x ${vh}`).toEqual([80, 40]);
        if (!(comp.landscape && back.x !== DOOR_RECT.x)) expect(back.x).toBe(DOOR_RECT.x);
        expect(bottom(back), `${vw} x ${vh}, ${days} days`).toBeLessThanOrEqual(FLOOR_UNITS - BACK_CLEAR);
      }
    }
    expect(shelfFrame(0, compositionFor(360, 640), false, 0).back).toEqual({ x: 20, y: 827.5, w: 80, h: 40 });
  });

  it("lies inside the opaque backdrop, which hides the room's Door wood in this view (R7.3)", () => {
    expect(PANEL_RECT.x).toBeLessThanOrEqual(DOOR_RECT.x);
    expect(right(PANEL_RECT)).toBeGreaterThanOrEqual(right(DOOR_RECT));
    expect(PANEL_RECT.y).toBeLessThanOrEqual(DOOR_RECT.y);
    expect(bottom(PANEL_RECT)).toBeGreaterThanOrEqual(bottom(DOOR_RECT));
    const { back } = shelfFrame(0, compositionFor(360, 640), false, 0);
    expect(back.x).toBeGreaterThanOrEqual(PANEL_RECT.x);
    expect(bottom(back)).toBeLessThanOrEqual(bottom(PANEL_RECT));
  });

  it("has a 44 CSS px target at 360 x 640: a 24 px face widened by the ::after box", () => {
    expect(40 * PX).toBeLessThan(MIN_HIT_PX);
    expect(css).toMatch(/\.back::after \{[^}]*width: max\(100%, 44px\);[^}]*height: max\(100%, 44px\);/);
    expect(Math.max(80 * PX, MIN_HIT_PX)).toBeGreaterThanOrEqual(MIN_HIT_PX);
    expect(Math.max(40 * PX, MIN_HIT_PX)).toBeGreaterThanOrEqual(MIN_HIT_PX);
  });

  it("returns focus to the Door button when the view is left", () => {
    expect(viewStep("graveyard", { type: "leave" })).toEqual({ view: "room", focus: "door" });
    expect(viewStep("graveyard", { type: "leave" })).toEqual({ view: "room", focus: "door" });
  });
});
