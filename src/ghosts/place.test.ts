import { expect, it } from "vitest";
import { DOOR_RECT, placeControls } from "../ui/layout";
import { DOOR_GAP, bookShelfShown, ghostArea, ghostGuards, placeGhost, planGhosts, separation } from "./place";
import { DRIFT_UNITS, LANDSCAPE_ANCHORS, PORTRAIT_ANCHORS } from "./slots";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

it.each([[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]])(
  "uses the reference areas and preserves clearance at %i × %i",
  (width, height) => {
    const layout = placeControls(width, height);
    const plan = planGhosts(layout);
    const phone = layout.landscapeScene === false;
    expect(plan.anchors).toEqual(phone ? PORTRAIT_ANCHORS : LANDSCAPE_ANCHORS);
    expect(plan.maximum).toBe(phone ? 1 : 1.7);
    const { visible, guards } = ghostGuards(layout);
    const areas = plan.anchors.map(anchor => ghostArea(anchor, plan.halfWidth, plan.halfHeight));
    const pairGap = Math.min(...areas.flatMap((area, i) => areas.slice(i + 1).map(other => separation(area, other))));
    const guardGap = Math.min(...areas.flatMap(area => guards.map(guard => separation(area, guard))));
    const inset = Math.min(...areas.map(a => Math.min(
      a.x - visible.x, a.y - visible.y, visible.x + visible.w - a.x - a.w, visible.y + visible.h - a.y - a.h,
    )));
    // room-furniture R3: the landscape area gap is 12 (floor 8); the compact gap stays 4.
    expect(pairGap).toBe(phone ? 4 : 12);
    expect(guardGap).toBe(phone ? 3 : 1);
    expect(inset).toBe(width === 1470 ? 148 : 1);
    if (!phone) {
      const span = (axis: 0 | 1) => {
        const sorted = plan.anchors.map(anchor => anchor[axis]).sort((a, b) => a - b);
        return Math.min(...sorted.slice(2).map((value, i) => value - (sorted[i] ?? value)));
      };
      expect([span(0), span(1)]).toEqual([76, 66]);
      // Opposing resting offsets can shrink an anchor span by at most four units.
      expect(span(0) - 4).toBeGreaterThan(60);
      expect(span(1) - 4).toBeGreaterThan(60);
    }
    expect(placeGhost(plan, 0, 0, 1)?.scale).toBe(plan.maximum);
    console.log("D1 clearance", { width, height, pairGap, guardGap, inset });
  },
);

// room-furniture R3.8, owner decision 2026-11-27: the book shelf gives way first on compact viewports where 12 do not fit with it.
it.each([[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]])(
  "keeps the book shelf and all 12 ghosts at the reference viewport %i × %i",
  (width, height) => {
    const layout = placeControls(width, height);
    expect(bookShelfShown(layout)).toBe(true);
    const plan = planGhosts(layout);
    expect(plan.bookShelf).toBe(true);
    expect(plan.anchors).toHaveLength(12);
  },
);

it.each([[420, 700, 11], [360, 560, 10], [360, 600, 10], [460, 780, 12], [500, 840, 12], [540, 880, 12]])(
  "omits the book shelf and its guard in the compact band at %i × %i and places the largest pack that fits",
  (width, height, count) => {
    const layout = placeControls(width, height);
    expect(layout.landscapeScene).toBe(false);
    expect(bookShelfShown(layout)).toBe(false);
    const plan = planGhosts(layout);
    expect(plan.bookShelf).toBe(false);
    expect(plan.anchors).toHaveLength(count);
    // Deterministic: the same viewport gives the same plan, and the guard really is gone.
    expect(planGhosts(placeControls(width, height))).toEqual(plan);
    expect(ghostGuards(layout, false).guards).toHaveLength(ghostGuards(layout, true).guards.length - 1);
  },
);

it("never omits the book shelf in landscape", () => {
  expect(ghostGuards(placeControls(1280, 800), true).guards).toEqual(ghostGuards(placeControls(1280, 800)).guards);
});

// room-furniture R3.2 (task 10, a Property 4 counterexample): at 420 x 540 a lattice anchor at x -39 cleared the Door's guard by 1 but sat
// only 11 units from the Door, because the guard is 10 outside the Door's sides. The plan now checks the 13-unit gap against the Door itself.
it.each([[420, 540], [410, 540], [430, 540], [360, 540], [320, 568]])("keeps every ghost area 13 units from the Door at %i × %i", (width, height) => {
  const plan = planGhosts(placeControls(width, height));
  expect(plan.anchors.length).toBeGreaterThan(0);
  for (const anchor of plan.anchors) expect(separation(ghostArea(anchor, plan.halfWidth, plan.halfHeight), DOOR_RECT)).toBeGreaterThanOrEqual(DOOR_GAP);
});

// night-and-graveyard R11A.8 (owner correction, 2026-11-28): the dawn drift is a third of the lit one, so it lies inside the swept
// extent (DRIFT_UNITS in x and y) that the placement checks already use, and no placement minimum changes.
it("keeps the dawn drift inside the swept drift extent the placement checks use", () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "ghosts.css"), "utf8");
  const reach = (name: string): number => {
    const body = new RegExp(`@keyframes ${name} \\{([^@]*?)\\n\\}`).exec(css)?.[1] ?? "";
    const values = [...body.matchAll(/translate:\s*(-?[\d.]+)px (-?[\d.]+)px/g)].flatMap((m) => [Math.abs(Number(m[1])), Math.abs(Number(m[2]))]);
    return Math.max(...values);
  };
  expect(reach("ghost-drift")).toBeLessThanOrEqual(DRIFT_UNITS);
  expect(reach("ghost-drift-dawn")).toBeLessThanOrEqual(DRIFT_UNITS / 3 + 0.01);
  expect(reach("ghost-drift-dawn")).toBeLessThanOrEqual(DRIFT_UNITS);
});
