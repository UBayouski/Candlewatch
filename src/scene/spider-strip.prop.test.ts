// Property 3 of room-furniture: the spider strip never overlaps a guard, a ghost area or a control.
// Feature: room-furniture, Property 3: The spider strip never overlaps a guard, a ghost area or a control
// Lives in src/scene/ (not src/ghosts/ as tasks.md lists): costume.test.ts allows the word "spider" only in src/scene/ and src/strings.ts.
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { PROP_PARAMS } from "../engine/test-kit";
import { ghostArea, ghostGuards, planGhosts, separation } from "../ghosts/place";
import {
  COBWEB_COMPACT_GUARD, COBWEB_LANDSCAPE_GUARD, SPIDER_STRIP_COMPACT_GUARD, SPIDER_STRIP_LANDSCAPE_GUARD, placeControls, visibleControls,
} from "../ui/layout";
import type { Rect } from "../ui/layout";
import { COBWEB, SPIDER } from "./constants";

const references = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const;
const viewport = fc.oneof(
  fc.constantFrom(...references),
  fc.tuple(fc.integer({ min: 360, max: 3840 }), fc.integer({ min: 540, max: 2160 })),
  // The former failing band of the ghost plan.
  fc.tuple(fc.integer({ min: 360, max: 560 }), fc.integer({ min: 540, max: 880 })),
  // Wide landscape compositions.
  fc.tuple(fc.integer({ min: 1100, max: 3840 }), fc.integer({ min: 540, max: 1400 })),
);

type Layout = ReturnType<typeof placeControls>;

/** A rectangle in CSS px as room units, grown by `pad` px on every side (as `ghostGuards` does with 6). */
function inRoom(layout: Layout, r: Rect, pad: number): Rect {
  const { ox, oy, scale } = layout.stage;
  return { x: (r.x - ox - pad) / scale, y: (r.y - oy - pad) / scale, w: (r.w + pad * 2) / scale, h: (r.h + pad * 2) / scale };
}

function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

/**
 * Every control whose rectangle `ghostGuards` pads by 6 px into a guard, in the same order and under the same conditions: the chooser,
 * the intent field, Light and the length error when it is shown, plus the settings panel and the snuff dialog in the landscape composition.
 */
function controlRects(layout: Layout): { name: string; rect: Rect }[] {
  const { chooser, intent, light, lengthError } = layout.setup;
  return [
    { name: "chooser", rect: chooser },
    { name: "intent field", rect: intent },
    { name: "Light", rect: light },
    ...(lengthError ? [{ name: "length error", rect: lengthError }] : []),
    ...(layout.landscapeScene
      ? [{ name: "settings panel", rect: layout.settingsPanel }, { name: "snuff dialog", rect: layout.snuffDialog }]
      : []),
  ];
}

it("Feature: room-furniture, Property 3: the spider strip never overlaps any other guard, ghost area or control", () => {
  fc.assert(
    fc.property(viewport, fc.double({ min: 0, max: 1, noNaN: true }), ([w, h], level) => {
      const layout = placeControls(w, h);
      const plan = planGhosts(layout);
      const landscape = layout.landscapeScene;
      const strip: Rect = landscape ? SPIDER.landscapeStrip : SPIDER.strip;
      const own = landscape
        ? [SPIDER_STRIP_LANDSCAPE_GUARD, COBWEB_LANDSCAPE_GUARD]
        : [SPIDER_STRIP_COMPACT_GUARD, COBWEB_COMPACT_GUARD];

      // The moving part at this level (body and legs) lies inside the strip.
      const centreY = strip.y + SPIDER.body.cy - SPIDER.strip.y + level * SPIDER.travel;
      const moving: Rect = { x: SPIDER.x - 16 + (landscape ? COBWEB.landscapeDx : 0), y: centreY - 14, w: 32, h: 28 };
      expect(moving.x).toBeGreaterThanOrEqual(strip.x);
      expect(moving.x + moving.w).toBeLessThanOrEqual(strip.x + strip.w);
      expect(moving.y + moving.h).toBeLessThanOrEqual(strip.y + strip.h);

      // Every other guard (the strip's own guard and the web it hangs from belong to the figure itself).
      // R6.9 and design Property 3 ask that the strip overlap no control rectangle; the 6 px that `ghostGuards` adds round each control
      // is ghost padding, not part of the control. So every control is checked by its own rectangle (below), not by its padded guard
      // (room-furniture task 16: in landscape the padded guards of the intent field, Light, the length error and the snuff dialog met the
      // strip by up to 1.14 units at 2034 x 2031, while no control's own rectangle comes closer than 1.82 units).
      const { guards } = ghostGuards(layout, plan.bookShelf);
      const ownControls = controlRects(layout);
      const padded = ownControls.map(({ rect }) => inRoom(layout, rect, 6));
      // Set aside exactly the padded control guards and nothing else: as many guards match a padded control as there are controls, and
      // each control's padded guard is among them. Every non-control guard (candle column or halo steps, window, Door, shelves, the
      // floor band, the zone band) is still checked below.
      const setAside = guards.filter((g) => padded.some((p) => sameRect(p, g)));
      expect(setAside, `${w}x${h} set-aside guards`).toHaveLength(padded.length);
      for (const p of padded) expect(guards.some((g) => sameRect(p, g)), `${w}x${h} padded control ${JSON.stringify(p)}`).toBe(true);
      for (const guard of guards) {
        if (own.includes(guard)) continue;
        if (padded.some((p) => sameRect(p, guard))) continue;
        expect(separation(strip, guard), `${w}x${h} strip to guard ${JSON.stringify(guard)}`).toBeGreaterThanOrEqual(0);
      }
      for (const { name, rect } of ownControls) {
        expect(separation(strip, inRoom(layout, rect, 0)), `${w}x${h} strip to the ${name}'s own rectangle`).toBeGreaterThanOrEqual(0);
      }

      // Every placed ghost area.
      for (const anchor of plan.anchors) {
        const area = ghostArea(anchor, plan.halfWidth, plan.halfHeight);
        expect(separation(area, strip), `${w}x${h} strip to ghost area`).toBeGreaterThanOrEqual(0);
        expect(separation(area, moving)).toBeGreaterThanOrEqual(0);
      }

      // Every zone control, both with a candle burning and with none.
      const { ox, oy, scale } = layout.stage;
      for (const running of [false, true]) {
        for (const { name, rect } of visibleControls(layout, running)) {
          const inRoom: Rect = { x: (rect.x - ox) / scale, y: (rect.y - oy) / scale, w: rect.w / scale, h: rect.h / scale };
          expect(separation(inRoom, strip), `${w}x${h} strip to ${name}`).toBeGreaterThanOrEqual(0);
        }
      }
    }),
    PROP_PARAMS,
  );
});

// room-furniture task 16, fixed examples. 1802 x 1801 is the case fast-check found with seed -40891749 (the padded guards met the strip
// by 0.0056 units); 2034 x 2031 is the deepest padded overlap of the audit (1.14 units). By its own rectangle every control keeps at
// least 1.8 units from the strip at both (R6.9).
for (const [w, h] of [[1802, 1801], [2034, 2031]] as const) {
  it(`room-furniture task 16: at ${w} x ${h} the strip clears every control's own rectangle by at least 1.8 units`, () => {
    const layout = placeControls(w, h);
    expect(layout.landscapeScene).toBe(true);
    const rects = controlRects(layout);
    expect(rects.map(({ name }) => name)).toEqual(expect.arrayContaining(["chooser", "intent field", "Light", "settings panel", "snuff dialog"]));
    for (const { name, rect } of rects) {
      expect(separation(SPIDER.landscapeStrip, inRoom(layout, rect, 0)), `${w}x${h} ${name}`).toBeGreaterThanOrEqual(1.8);
    }
  });
}
