// Property tests for the card placement and the layout (ghosts-and-graveyard design 3.4, decisions L10, D14, D16).
// Properties 16 and 17.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stageBox } from "../ui/layout";
import {
  TEXT_LINE_H,
  CARD_BOUNDS,
  CARD_GAP,
  CARD_MAX,
  EMPTY_LINE_Y,
  LABEL_Y,
  PANEL_RECT,
  RING_CLEAR_PX,
  RING_PX,
  COLUMNS,
  COMPACT,
  FIRST_ROW_Y,
  MIN_STONE_GAP,
  compositionFor,
  dateLabelRect,
  moreRect,
  placeCard,
  edgePx,
  BACK_CLEAR,
  STAND,
  shelfFrame,
  stoneFace,
  stoneLayout,
  stoneReach,
  stoneRect,
  stoneRows,
  stoneScale,
  stonesCountY,
  stubRect,
} from "./geometry";
import type { Composition, ShelfFrame } from "./geometry";
import { SEAT, moundTopAt, stoneBury } from "./place";
import type { Rect } from "./geometry";
import { PROP_PARAMS } from "./test-kit";

/** Every item the file lays out: stones 0..9 then stubs (rows 0..2, columns 0..3). */
const ITEMS: readonly Rect[] = [
  ...Array.from({ length: 10 }, (_, i) => stoneRect(i)),
  ...Array.from({ length: 3 }, (_, r) => Array.from({ length: 4 }, (_, j) => stubRect(r, j))).flat(),
];

/** Distance between two rectangles: 0 when they touch or overlap, else the larger of the axis gaps. */
function gap(a: Rect, b: Rect): number {
  const dx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
  const dy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h), 0);
  return Math.max(dx, dy);
}

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Full-width text line, 22 high, at y (L7). */
const textLine = (y: number): Rect => ({ x: 20, y, w: 560, h: TEXT_LINE_H });

const insideBounds = (c: Rect): boolean => c.y >= CARD_BOUNDS.top && c.y + c.h <= CARD_BOUNDS.bottom && c.x >= CARD_BOUNDS.left && c.x + c.w <= CARD_BOUNDS.right;

/** All the Property 16 checks for one item and one measured card size (R5.10, R5.11, L10 as amended by D16). */
function checkItem(item: Rect, size: { w: number; h: number }, lowest: number = item.y + item.h): void {
  const card = placeCard(item, size, CARD_BOUNDS, lowest);
  const w = Math.min(size.w, CARD_MAX.w);
  const h = Math.min(size.h, CARD_MAX.h);
  // One layout: always the measured size, never lengthened or widened; centred on the item unless the bounds shift it sideways.
  expect([card.w, card.h]).toEqual([w, h]);
  const centred = Math.min(Math.max(item.x + item.w / 2 - w / 2, CARD_BOUNDS.left), CARD_BOUNDS.right - w);
  expect(card.x).toBeCloseTo(centred, 9);
  expect(intersects(card, item)).toBe(false);
  expect(insideBounds(card), JSON.stringify(card)).toBe(true);
  // Owner correction after deployment, 2026-11-26 (R2.16): CARD_GAP below `lowest` when that fits the bounds, else CARD_GAP above the item.
  expect(CARD_GAP).toBe(8);
  if (lowest + CARD_GAP + h <= CARD_BOUNDS.bottom) expect(card.y).toBeCloseTo(lowest + CARD_GAP, 9);
  else expect(card.y + card.h).toBeCloseTo(item.y - CARD_GAP, 9);
}
const arbSize = fc.record({ w: fc.integer({ min: 1, max: 700 }), h: fc.integer({ min: 1, max: 400 }) });

describe("Feature: ghosts-and-graveyard, Property 16: The card never covers its item and stays on the stage", () => {
  it("covers the whole finite domain of items at the largest size", () => {
    expect(ITEMS).toHaveLength(22);
    for (const item of ITEMS) checkItem(item, CARD_MAX);
  });

  it("holds for any generated item, any measured card size and any mound depth", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: ITEMS.length - 1 }), arbSize, fc.integer({ min: 0, max: 30 }), (index, size, extra) => {
        const item = ITEMS[index] ?? stoneRect(0);
        // A stone's mound reaches below its hit rectangle; a stub's lowest point is its own bottom.
        checkItem(item, size, item.y + item.h + (index < 10 ? extra : 0));
      }),
      PROP_PARAMS,
    );
  });

  it("reaches both sides of the items often enough not to be luck", () => {
    const sample = fc.sample(fc.tuple(fc.integer({ min: 0, max: ITEMS.length - 1 }), arbSize), { numRuns: 2000, seed: 16 });
    let above = 0, below = 0;
    for (const [index, size] of sample) {
      const item = ITEMS[index] ?? stoneRect(0), card = placeCard(item, size);
      if (card.y < item.y) above++;
      else below++;
    }
    expect(Math.min(above, below)).toBeGreaterThanOrEqual(200);
  });

  it("covers labels, other items and the stand without moving for them", () => {
    // A second-row stone's card lies over the Shelf label's line: the old avoidance would have moved it.
    const item = stoneRect(5), card = placeCard(item, { w: 300, h: 180 });
    expect(card.y).toBe(item.y + item.h + CARD_GAP);
    expect(intersects(card, textLine(LABEL_Y.shelf))).toBe(true);
  });
});
// --- Property 17 ------------------------------------------------------------------------------------------------------

/** Limits S, D, K (L8): stones, day shelves, stubs per day. */
interface Limits {
  readonly S: number;
  readonly D: number;
  readonly K: number;
}
const DEFAULT_LIMITS: Limits = { S: 10, D: 3, K: 4 };

/** One view: stones drawn, and per day the stubs drawn and whether "+n more" shows. */
interface Scenario {
  readonly stones: number;
  readonly days: readonly { readonly stubs: number; readonly more: boolean }[];
}

/** A count in 0..max (min..max), the two ends weighted so the maxima are met often. */
const biased = (min: number, max: number): fc.Arbitrary<number> =>
  fc.oneof(
    { weight: 4, arbitrary: fc.constant(max) },
    { weight: 1, arbitrary: fc.constant(min) },
    { weight: 2, arbitrary: fc.integer({ min, max }) },
  );

const arbLimits: fc.Arbitrary<Limits> = fc.oneof(
  { weight: 3, arbitrary: fc.constant(DEFAULT_LIMITS) },
  {
    weight: 2,
    arbitrary: fc.record({ S: fc.integer({ min: 0, max: 10 }), D: fc.integer({ min: 0, max: 3 }), K: fc.integer({ min: 1, max: 4 }) }),
  },
);

const arbScenario: fc.Arbitrary<Scenario> = arbLimits.chain((lim) =>
  fc.record({
    stones: biased(0, lim.S),
    days: biased(0, lim.D).chain((n) =>
      fc.array(fc.record({ stubs: biased(1, lim.K), more: fc.oneof({ weight: 3, arbitrary: fc.constant(true) }, { weight: 1, arbitrary: fc.constant(false) }) }), { minLength: n, maxLength: n }),
    ),
  }),
);

/** A named rectangle: the name only makes a failure readable. */
interface Named {
  readonly name: string;
  readonly rect: Rect;
}

/** Every rectangle the view draws for a scenario (R4.10 to R4.12). Header and labels come from the L7 table. */
/** Every rectangle the view draws for a scenario on the compact composition (night-and-graveyard D1: the stones by `stoneLayout`,
 * the shelf block and the return control moved down by `shelfShift`; the stones' Count_Line drawn with ten stones). */
function viewRects(s: Scenario): Named[] {
  const countLine = s.stones === 10;
  const frame = shelfFrame(s.stones, COMPACT, countLine, s.days.length), d = frame.shift;
  const down = (r: Rect): Rect => ({ ...r, y: r.y + d });
  const out: Named[] = [
    { name: "graveyard label", rect: textLine(LABEL_Y.stones) },
    { name: "shelf label", rect: textLine(LABEL_Y.shelf + d) },
  ];
  // The shelf's Count_Line, and with no day the empty-state line, in the one slot under the stand (owner corrections 3 and 4).
  if (s.days.length > 0) out.push({ name: "shelf count line", rect: frame.count });
  if (countLine) out.push({ name: "stones count line", rect: textLine(stonesCountY(s.stones, COMPACT)) });
  const ids = Array.from({ length: s.stones }, (_, i) => `s${i}`);
  stoneLayout(ids, COMPACT, countLine).rects.forEach((rect, i) => out.push({ name: `stone ${i}`, rect }));
  if (s.stones === 0) out.push({ name: "stones empty line", rect: textLine(EMPTY_LINE_Y.stones) });
  s.days.forEach((day, r) => {
    out.push({ name: `date label ${r}`, rect: down(dateLabelRect(r)) });
    for (let j = 0; j < day.stubs; j++) out.push({ name: `stub ${r},${j}`, rect: down(stubRect(r, j)) });
    if (day.more) out.push({ name: `more ${r}`, rect: down(moreRect(r)) });
  });
  if (s.days.length === 0) out.push({ name: "shelf empty line", rect: frame.count });
  return out;
}

/** The stand's box: its back from the top, down past the shadow at its feet (R2.7). */
const standBox = (f: ShelfFrame): Rect => ({ x: STAND.x, y: f.top, w: STAND.w, h: f.foot + STAND.shadowRy - f.top });

const inside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

/** The layout checks for one scenario: all inside the panel, none touching another, the return control clear of all (R4.10, R4.11, R4.12). */
function checkLayout(s: Scenario): void {
  // Every check is computed first and the failures asserted once: one `expect` per pair made a run slow enough to time out under
  // the parallel suite. The checks themselves are unchanged.
  const all = viewRects(s);
  const failures: string[] = [];
  for (const a of all) if (!inside(a.rect, PANEL_RECT)) failures.push(`${a.name} outside the panel`);
  for (let i = 0; i < all.length; i++) {
    for (let k = i + 1; k < all.length; k++) {
      const a = all[i];
      const b = all[k];
      if (a !== undefined && b !== undefined && intersects(a.rect, b.rect)) failures.push(`${a.name} meets ${b.name}`);
    }
  }
  // The return control (R2.12, moved down with the shelf block): it must meet nothing, and it stays above the floor line.
  const frame = shelfFrame(s.stones, COMPACT, s.stones === 10, s.days.length), back = frame.back;
  for (const a of all) if (intersects(a.rect, back)) failures.push(`${a.name} meets the return control`);
  if (back.y + back.h > 900) failures.push("the return control crosses the floor line");
  // Owner correction 3, round 4: no text and not the return control crosses the stand, its legs or its shadow.
  const stand = standBox(frame);
  for (const a of [...all.filter((x) => !/^stub /.test(x.name)), { name: "return control", rect: back }]) if (intersects(a.rect, stand)) failures.push(`${a.name} meets the stand`);
  // The focus ring (D14): every item and the return control, grown by the ring's 6 px, keeps 2 px from every text line, at the
  // scale of each of the four viewports.
  const rings = [...all.filter((a) => /^(stone|stub) /.test(a.name)), { name: "return control", rect: back }];
  const texts = all.filter((a) => !/^(stone|stub) /.test(a.name));
  for (const scale of SCALES) {
    const grow = RING_PX / scale;
    for (const r of rings) {
      const ring: Rect = { x: r.rect.x - grow, y: r.rect.y - grow, w: r.rect.w + 2 * grow, h: r.rect.h + 2 * grow };
      for (const t of texts) {
        const clear = !intersects(ring, t.rect) && gap(ring, t.rect) * scale >= RING_CLEAR_PX - 1e-9;
        if (!clear) failures.push(`the ring of ${r.name} and ${t.name} at scale ${scale}`);
      }
    }
  }
  expect(failures).toEqual([]);
}
/** The stage scales of the four viewports of R4.10. */
const SCALES: readonly number[] = [
  [360, 640],
  [768, 1024],
  [1280, 800],
  [1920, 1080],
].map(([w, h]) => stageBox(w ?? 0, h ?? 0).scale);

const isMaxima = (s: Scenario): boolean => s.stones === 10 && s.days.length === 3 && s.days.every((d) => d.stubs === 4 && d.more);

describe("Feature: ghosts-and-graveyard, Property 17: The layout fits and does not overlap", () => {
  it("holds for the default limits at their maxima, with every day showing +n more", () => {
    const full: Scenario = { stones: 10, days: [0, 1, 2].map(() => ({ stubs: 4, more: true })) };
    expect(isMaxima(full)).toBe(true);
    checkLayout(full);
  });

  it("holds for the empty Stones Group and the empty Shelf", () => {
    checkLayout({ stones: 0, days: [] });
    checkLayout({ stones: 10, days: [] });
    checkLayout({ stones: 0, days: [{ stubs: 4, more: true }] });
  });

  it("holds for any generated counts up to the limits", () => {
    fc.assert(
      fc.property(arbScenario, (s) => {
        checkLayout(s);
      }),
      PROP_PARAMS,
    );
  });

  it("meets the maxima, an empty Stones Group and an empty Shelf often enough not to be luck", () => {
    const sample = fc.sample(arbScenario, { numRuns: 2000, seed: 17 });
    const count = (p: (s: Scenario) => boolean): number => sample.filter(p).length;
    expect(count(isMaxima)).toBeGreaterThanOrEqual(20);
    expect(count((s) => s.stones === 10)).toBeGreaterThanOrEqual(50);
    expect(count((s) => s.stones === 0)).toBeGreaterThanOrEqual(50);
    expect(count((s) => s.days.length === 0)).toBeGreaterThanOrEqual(50);
    expect(count((s) => s.days.some((d) => d.more))).toBeGreaterThanOrEqual(100);
  });

});

// --- night-and-graveyard, Property 4 ---------------------------------------------------------------------------------

const VIEWPORTS: readonly (readonly [number, number])[] = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]];
const COMPS: readonly { readonly vp: readonly [number, number]; readonly comp: Composition; readonly scale: number }[] = VIEWPORTS.map((vp) => ({
  vp, comp: compositionFor(vp[0], vp[1]), scale: stageBox(vp[0], vp[1]).scale,
}));
const sep = (a: Rect, b: Rect): number => Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));
/** The nearest any stone's drawing (its face, its mound 16k past the face, its ring) comes to the field's edge, in CSS px. */
function edgeOf(ids: readonly string[], comp: Composition): number {
  const n = ids.length, k = stoneScale(n, comp), backRow = n >= 5 ? Math.ceil(n / 2) : 0, reach = stoneReach(k, comp.scale);
  return Math.min(Infinity, ...stoneLayout(ids, comp, n === 10).rects.map((r, i) => {
    const face = stoneFace(ids[i] ?? "", r, i < backRow, k).rect;
    return Math.min(face.x - reach - comp.x0, comp.x1 - (face.x + face.w + reach)) * comp.scale;
  }));
}


describe("Feature: night-and-graveyard, Property 4: Stone layout", () => {
  it("k(n) is monotone non-increasing and meets the floors of R2.1 (compact n = 4 at 1.45, owner decision 4; landscape 1.7 and 1.5, owner correction 2)", () => {
    for (const { comp } of COMPS) {
      const landscape = comp.landscape;
      const ks = Array.from({ length: 10 }, (_, i) => stoneScale(i + 1, comp));
      for (let i = 1; i < ks.length; i++) expect(ks[i]).toBeLessThanOrEqual(ks[i - 1] ?? Infinity);
      expect(ks[0]).toBeGreaterThanOrEqual(2);
      expect(Math.min(...ks.slice(1, landscape ? 4 : 3))).toBeGreaterThanOrEqual(1.6);
      if (!landscape) expect(ks[3]).toBe(1.45);
      expect(Math.min(...ks.slice(4, 6))).toBeGreaterThanOrEqual(landscape ? 1.7 : 1.3);
      expect(Math.min(...ks)).toBeGreaterThanOrEqual(landscape ? 1.5 : 1);
      // Compact keeps its values.
      if (!landscape) expect(ks).toEqual([2.2, 1.7, 1.6, 1.45, 1.35, 1.35, 1, 1, 1, 1]);
    }
  });

  it("holds for any n from 0 to 10, any ids and the five reference viewports", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10 }).chain((n) => fc.uniqueArray(fc.string({ minLength: 1, maxLength: 24 }), { minLength: n, maxLength: n })),
        fc.constantFrom(...COMPS),
        fc.boolean(),
        (ids, { comp, scale }, countWanted) => {
          const n = ids.length, countLine = countWanted && n === 10, failures: string[] = [];
          const { k, rects } = stoneLayout(ids, comp, countLine);
          const rows = stoneRows(n, comp);
          if (rects.length !== n) failures.push(`${rects.length} rectangles for ${n} stones`);
          rects.forEach((r, i) => {
            // R2.3: at least 44 CSS px, inside the visible field, below the label clearance, above the floor line.
            if (Math.min(r.w, r.h) * scale < 44 - 1e-9) failures.push(`stone ${i} is ${r.w * scale} x ${r.h * scale} px`);
            if (r.x < comp.x0 - 1e-9 || r.x + r.w > comp.x1 + 1e-9) failures.push(`stone ${i} leaves the field`);
            if (r.y < FIRST_ROW_Y - 1e-9) failures.push(`stone ${i} rises into the label clearance`);
            // R2.15: compact stones stay in the stage columns.
            if (!comp.landscape && (r.x < COLUMNS.left - 1e-9 || r.x + r.w > COLUMNS.right + 1e-9)) failures.push(`stone ${i} leaves the columns`);
            if (r.w !== 100 * k || r.h !== 74 * k) failures.push(`stone ${i} is not 100 x 74 times k`);
            // R2.5: pairwise at least 4 units apart, offsets applied.
            for (const b of rects.slice(i + 1)) if (sep(r, b) < MIN_STONE_GAP - 1e-9) failures.push(`stone ${i} is ${sep(r, b)} from a neighbour`);
          });
          // R2.4 and R2.15: n = 2 to 4 is one centred group; neighbours no more than one hit width apart.
          if (n >= 2 && n <= 4) {
            const xs = rects.flatMap((r) => [r.x, r.x + r.w]), centre = (Math.min(...xs) + Math.max(...xs)) / 2;
            const want = comp.landscape ? (comp.x0 + comp.x1) / 2 : 300;
            if (Math.abs(centre - want) > (comp.landscape ? 1 : 15)) failures.push(`group centred at ${centre}, not ${want}`);
            if (comp.landscape && rows.length !== 1) failures.push("landscape 2 to 4 is not one row");
            if (!comp.landscape && rows.length !== (n === 4 ? 2 : 1)) failures.push("compact rows wrong");
            for (const row of rows) for (let i = 1; i < row.length; i++) {
              const g = (row[i]?.x ?? 0) - ((row[i - 1]?.x ?? 0) + (row[i - 1]?.w ?? 0));
              if (g > 100 * k + 1e-9) failures.push(`gap ${g} wider than a stone`);
              // n = 3 narrows its gaps below 40 only for the compact 6 px edge (owner decision A1, round 5).
              if (!comp.landscape && g < (n === 3 ? MIN_STONE_GAP : 40) - 1e-9) failures.push(`compact gap ${g} under 40`);
            }
          }
          // R2.5: from five stones two rows, the back row higher. Owner correction 2, round 4, on landscape: each row's gaps at most
          // one stone width (offsets applied), the two rows centred as a group, the front row half a pitch along the back row.
          if (n >= 5) {
            if (rows.length !== 2) failures.push("not two rows");
            if ((rows[0]?.[0]?.y ?? 0) >= (rows[1]?.[0]?.y ?? 0)) failures.push("back row not higher");
            if (comp.landscape) {
              const backCount = rows[0]?.length ?? 0;
              for (const row of [rects.slice(0, backCount), rects.slice(backCount)]) for (let i = 1; i < row.length; i++) {
                const g = (row[i]?.x ?? 0) - ((row[i - 1]?.x ?? 0) + (row[i - 1]?.w ?? 0));
                if (g > 100 * k + 1e-9) failures.push(`landscape gap ${g} wider than a stone`);
              }
              const [b0, b1] = rows[0] ?? [], f0 = rows[1]?.[0];
              if (b0 && b1 && f0 && Math.abs(f0.x - b0.x - (b1.x - b0.x) / 2) > 1e-6) failures.push("front row not half a pitch along");
              const xs = rows.flat().flatMap((r) => [r.x, r.x + r.w]), centre = (Math.min(...xs) + Math.max(...xs)) / 2;
              if (Math.abs(centre - (comp.x0 + comp.x1) / 2) > 1) failures.push(`rows centred at ${centre}`);
            }
          }
          // Owner correction 2, round 4: every stone, its mound (16k past the face) and its focus ring (RING_REACH_PX past the outline)
          // keep EDGE_PX inside the visible field.
          // Owner correction B, round 5: each stone's foot is SEAT or more below the mound's top edge across its whole width, for every
          // crown, lean and k, and the hit rectangle is unchanged by it.
          rects.forEach((r, i) => {
            const face = stoneFace(ids[i] ?? "", r, n >= 5 && i < (rows[0]?.length ?? 0), k), f = face.rect, foot = f.y + f.h + stoneBury(face);
            for (let s = 0; s <= 40; s++) {
              const x = f.x + (f.w * s) / 40, below = foot - moundTopAt(f, k, x);
              if (below < SEAT - 1e-9) failures.push(`stone ${i}: the foot is ${below.toFixed(2)} below the mound at x ${x.toFixed(1)}`);
            }
            if (r.w !== 100 * k || r.h !== 74 * k) failures.push(`stone ${i}: the hit rectangle changed`);
          });
          // 24 CSS px on landscape, 6 on compact (owner decision A1, round 5).
          const edge = edgeOf(ids, comp);
          if (edge < edgePx(comp) - 1e-6) failures.push(`a stone of ${n} reaches ${edge.toFixed(1)} px from the edge`);
          // The stones' Count_Line keeps 8 units below every stone (and 5 below its mound, Q50); the shelf label keeps 14 below the
          // stones or 16 below their Count_Line; the stand, its Count_Line and the return control stay clear and above the floor line.
          const bottom = Math.max(0, ...rects.map((r) => r.y + r.h));
          if (countLine && stonesCountY(n, comp) - bottom < Math.max(8, 9 * k + 5) - 1e-9) failures.push("count line too close");
          for (const days of [0, 1, 2, 3]) {
            const frame = shelfFrame(n, comp, countLine, days), d = frame.shift, back = frame.back, stand = standBox(frame);
            if (n > 0 && 463 + d - (countLine ? stonesCountY(n, comp) + 28 : bottom) < (countLine ? 16 : 14) - 1e-9) failures.push("shelf label too close");
            if (back.y + back.h > 900 + 1e-9) failures.push(`return control ends at ${back.y + back.h} with ${days} days`);
            if (frame.count.y + frame.count.h > 900 + 1e-9) failures.push(`shelf count line ends at ${frame.count.y + frame.count.h}`);
            if (intersects(frame.count, stand) || intersects(back, stand)) failures.push(`the count line or the return control meets the stand with ${days} days`);
            if (intersects(frame.count, back)) failures.push("the count line meets the return control");
            // Owner decision A3, round 5: 12 units from the legs, the shadow and every date label, and 12 above the bottom band.
            const legTop = 505 + d + 69, legH = frame.foot - legTop;
            const keep: Rect[] = [
              { x: STAND.x + STAND.legInset, y: legTop, w: STAND.legW, h: legH },
              { x: STAND.x + STAND.w - STAND.legInset - STAND.legW, y: legTop, w: STAND.legW, h: legH },
              { x: STAND.x + STAND.w / 2 - STAND.shadowRx, y: frame.foot - STAND.shadowRy, w: 2 * STAND.shadowRx, h: 2 * STAND.shadowRy },
              ...Array.from({ length: days }, (_, r) => ({ ...dateLabelRect(r), y: dateLabelRect(r).y + d })),
            ];
            for (const r of keep) if (sep(back, r) < BACK_CLEAR - 1e-9) failures.push(`the return control is ${sep(back, r).toFixed(1)} from the stand or a date label with ${days} days`);
            if (back.y + back.h > 900 - BACK_CLEAR + 1e-9) failures.push(`the return control ends ${(900 - back.y - back.h).toFixed(1)} above the band`);
            if (back.x < comp.x0 + 1e-9) failures.push("the return control leaves the field");
            if (frame.count.x + frame.count.w > comp.x1 - 20 + 1e-9) failures.push("the count line leaves the field");
          }
          expect(failures).toEqual([]);
        },
      ),
      PROP_PARAMS,
    );
  });
});
describe("night-and-graveyard: placeCard returns a finite card for any scale", () => {
  it("is finite and clear of its item for any measured height (the old hang at 1470 x 1390 cannot recur: no search remains)", () => {
    fc.assert(
      fc.property(fc.double({ min: 0.5, max: 3, noNaN: true }), fc.double({ min: 40, max: 400, noNaN: true }), (scale, px) => {
        const card = placeCard(stubRect(0, 0), { w: 300, h: px / scale });
        expect(Number.isFinite(card.y)).toBe(true);
        expect(intersects(card, stubRect(0, 0))).toBe(false);
      }),
      PROP_PARAMS,
    );
  });
});
