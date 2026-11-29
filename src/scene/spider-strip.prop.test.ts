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
      const { guards } = ghostGuards(layout, plan.bookShelf);
      for (const guard of guards) {
        if (own.includes(guard)) continue;
        expect(separation(strip, guard), `${w}x${h} strip to guard ${JSON.stringify(guard)}`).toBeGreaterThanOrEqual(0);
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
