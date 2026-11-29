import { describe, expect, it } from "vitest";
import { DOOR_RECT, FLOOR_UNITS, placeControls } from "../ui/layout";
import type { Rect } from "../ui/layout";
import { ghostArea, planGhosts, separation } from "./place";
import { LANDSCAPE_ANCHORS, OVERFLOW_MARK, PORTRAIT_ANCHORS } from "./slots";

const right = (r: Rect) => r.x + r.w;
const bottom = (r: Rect) => r.y + r.h;

describe("the Overflow_Mark box of L5", () => {
  // "+9999" is five characters; the advance of a character is taken as 0.6 of the font size.
  const half = (5 * 0.6 * OVERFLOW_MARK.fontSize) / 2;
  const mark: Rect = { x: OVERFLOW_MARK.x - half, y: OVERFLOW_MARK.y - 22, w: 2 * half, h: 26 };

  it("spans x 488..560 and y 850..876 with its baseline inside", () => {
    expect([mark.x, right(mark), mark.y, bottom(mark)]).toEqual([488, 560, 850, 876]);
    expect(OVERFLOW_MARK.y).toBeGreaterThan(mark.y);
    expect(OVERFLOW_MARK.y).toBeLessThanOrEqual(bottom(mark));
  });

  it("lies in the right band, clear of the Door and the floor band", () => {
    expect(mark.x).toBeGreaterThanOrEqual(448);
    expect(right(mark)).toBeLessThanOrEqual(600);
    expect(bottom(mark)).toBeLessThan(FLOOR_UNITS);
    expect(separation(mark, DOOR_RECT)).toBeGreaterThan(0);
    for (const [w, h] of [[360, 640], [1280, 800]] as const) {
      const plan = planGhosts(placeControls(w, h));
      for (const anchor of plan.anchors) expect(separation(mark, ghostArea(anchor, plan.halfWidth, plan.halfHeight))).toBeGreaterThan(0);
    }
  });

  it("is legible: the font size times 0.6 is at least 12 (14.4 at 360 x 640)", () => {
    expect(OVERFLOW_MARK.fontSize * 0.6).toBeGreaterThanOrEqual(12);
  });
});

describe("the anchor tables", () => {
  it("keeps the compact table and holds the landscape table re-solved by owner correction, 2026-11-28 (R3.9)", () => {
    expect(PORTRAIT_ANCHORS).toEqual([
      [149, 199], [437, 211], [49, 305], [477, 317], [49, 199], [537, 211],
      [49, 411], [477, 423], [49, 517], [477, 529], [477, 635], [477, 741],
    ]);
    expect(LANDSCAPE_ANCHORS).toEqual([
      [506, 364], [502, 678], [-84, 726], [668, 534], [844, 562], [740, 802],
      [-250, 658], [98, 426], [1006, 610], [430, 80], [-414, 752], [1002, 818],
    ]);
    // The landscape plan uses the whole table at the three landscape references, at least 15 units from the Door.
    for (const [w, h] of [[1280, 800], [1920, 1080], [3840, 2160]] as const) {
      const plan = planGhosts(placeControls(w, h));
      expect(plan.anchors).toEqual(LANDSCAPE_ANCHORS);
      for (const anchor of plan.anchors) expect(separation(ghostArea(anchor, plan.halfWidth, plan.halfHeight), DOOR_RECT)).toBeGreaterThanOrEqual(15);
    }
  });
});
