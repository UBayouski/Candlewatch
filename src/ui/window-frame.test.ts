// room-furniture D2 (R2.6): the window frame lies inside the viewport at the five reference viewports, with wall above it on landscape.
import { describe, expect, it } from "vitest";
import { LANDSCAPE_WINDOW, WINDOW } from "../scene/constants";
import { placeControls, stageBox } from "./layout";

const REFERENCE = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const;
/** Wall above the landscape frame, in room units (R2.6). */
const MIN_WALL_ABOVE_UNITS = 44;

describe("the window frame at the reference viewports (room-furniture R2.6)", () => {
  for (const [w, h] of REFERENCE) {
    it(`${w} x ${h}: the frame lies inside the viewport`, () => {
      const p = placeControls(w, h);
      const { scale, ox, oy } = stageBox(w, h);
      const f = p.landscapeScene ? LANDSCAPE_WINDOW : WINDOW;
      const [left, top] = [ox + f.x * scale, oy + f.y * scale];
      const [right, bottom] = [left + f.width * scale, top + f.height * scale];
      expect(left, "left").toBeGreaterThanOrEqual(0);
      expect(top, "top").toBeGreaterThanOrEqual(0);
      expect(right, "right").toBeLessThanOrEqual(w);
      expect(bottom, "bottom").toBeLessThanOrEqual(h);
    });
  }
  it("is landscape at 1280 x 800, 1920 x 1080 and 3840 x 2160, and compact at 360 x 640 and 1470 x 1390", () => {
    expect(REFERENCE.map(([w, h]) => placeControls(w, h).landscapeScene)).toEqual([false, false, true, true, true]);
  });
  it("leaves at least 44 room units of wall above the landscape frame, and at 360 x 640 the frame's top is 50 CSS px down", () => {
    expect(LANDSCAPE_WINDOW.y).toBeGreaterThanOrEqual(MIN_WALL_ABOVE_UNITS);
    for (const [w, h] of REFERENCE) {
      const p = placeControls(w, h);
      if (!p.landscapeScene) continue;
      const { scale, oy } = stageBox(w, h);
      expect(oy + LANDSCAPE_WINDOW.y * scale - oy, `${w} x ${h}`).toBeGreaterThanOrEqual(MIN_WALL_ABOVE_UNITS * scale - 1e-9);
    }
    expect(stageBox(360, 640).oy + WINDOW.y * stageBox(360, 640).scale).toBeCloseTo(50, 9);
  });
});
