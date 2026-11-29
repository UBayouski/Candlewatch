// room-furniture task 10.2 (R8.6; design D1, D2): the Door's rectangle, hit area and gap to Pause at the five reference viewports, the
// window frame inside the viewport, and the window's gap to Light at 360 x 640, measured in the browser.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { LANDSCAPE_WINDOW, WINDOW } from "../src/scene/constants";
import { DOOR_RECT, placeControls, stageBox } from "../src/ui/layout";
import { graveyardFixture, openGraveyardApp } from "./graveyard-fixtures";
import type { Rect } from "./graveyard-fixtures";
import { FIXTURES, openApp } from "./controls-fixtures";
import { hideInterface, rgbAt } from "./room-art-fixtures";

// Width, height and task 2.2's recorded gap from the shut Door to Pause, in CSS px.
const REFERENCES = [[360, 640, 27.6], [1470, 1390, 302.0], [1280, 800, 30.8], [1920, 1080, 49.3], [3840, 2160, 120.6]] as const;

const boxOf = (page: Page, selector: string): Promise<Rect> =>
  page.evaluate((s) => {
    const r = (document.querySelector(s) as Element).getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, selector);

/** The Euclidean gap between two rectangles (0 when they touch or overlap). */
const gap = (a: Rect, b: Rect): number =>
  Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));

for (const [width, height, recorded] of REFERENCES) {
  test(`${width} x ${height}: the Door is {20, 644, 120, 240}, its hit area is at least 44 px and it stays at least 8 px from Pause`, async ({ browser }) => {
    const viewport = { width, height };
    const { scale, ox, oy } = stageBox(width, height);
    const want = { x: ox + DOOR_RECT.x * scale, y: oy + DOOR_RECT.y * scale, w: DOOR_RECT.w * scale, h: DOOR_RECT.h * scale };
    expect(placeControls(width, height).doorLift, "no lift at a reference viewport").toBe(0);

    // Idle: the Door is a button on the drawn Door.
    const idle = await openGraveyardApp(browser, { fixture: graveyardFixture("door-ref-idle", "idle"), viewport, reducedMotion: true });
    try {
      const { page } = idle;
      const door = await boxOf(page, "#door");
      const drawn = await boxOf(page, ".w-surround");
      for (const [got, exp] of [[door.x, want.x], [door.y, want.y], [door.w, want.w], [door.h, want.h]] as const) expect(Math.abs(got - exp)).toBeLessThanOrEqual(0.5);
      for (const [got, exp] of [[drawn.x, want.x], [drawn.y, want.y], [drawn.w, want.w], [drawn.h, want.h]] as const) expect(Math.abs(got - exp)).toBeLessThanOrEqual(0.5);
      // Hit area: the point the Door takes is at least 44 x 44 CSS px around its centre (the Door is 72 x 144 px at the smallest scale).
      const hits = await page.evaluate(({ x, y, w, h }) => {
        const cx = x + w / 2, cy = y + h / 2, owner = (px: number, py: number) => document.elementFromPoint(px, py)?.closest("#door") !== null;
        return [owner(cx - 21.5, cy), owner(cx + 21.5, cy), owner(cx, cy - 21.5), owner(cx, cy + 21.5), owner(cx, cy)];
      }, door);
      expect(hits, `${width} x ${height}: hit area`).toEqual([true, true, true, true, true]);
      expect(Math.min(door.w, door.h)).toBeGreaterThanOrEqual(44);
      expect(idle.errors).toEqual([]);
    } finally { await idle.close(); }

    // Running: the shut Door against Pause.
    const lit = await openGraveyardApp(browser, { fixture: graveyardFixture("door-ref-lit", "lit"), viewport, reducedMotion: true });
    try {
      const { page } = lit;
      const shut = await boxOf(page, "#graveyard .door-shut");
      const pause = await boxOf(page, "#pause");
      const toPause = gap(shut, pause);
      console.log("FURNITURE door gap to Pause", `${width}x${height}`, toPause.toFixed(1));
      expect(toPause, `${width} x ${height}: gap to Pause (R1.6 floor 8)`).toBeGreaterThanOrEqual(8);
      expect(Math.abs(toPause - recorded), `${width} x ${height}: recorded gap`).toBeLessThanOrEqual(0.5);
      expect(lit.errors).toEqual([]);
    } finally { await lit.close(); }
  });

  test(`${width} x ${height}: the window frame lies inside the viewport`, async ({ browser }) => {
    const layout = placeControls(width, height);
    const { scale, ox, oy } = layout.stage;
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("window-ref", "lit"), viewport: { width, height }, reducedMotion: true });
    try {
      const frame = await boxOf(app.page, ".room .f-wood");
      const unit = layout.landscapeScene ? LANDSCAPE_WINDOW : WINDOW;
      // The frame renders at its room rectangle (compact {228, 50, 145, 210}, landscape {-75, 44, 243, 275}).
      for (const [got, exp] of [[frame.x, ox + unit.x * scale], [frame.y, oy + unit.y * scale], [frame.w, unit.width * scale], [frame.h, unit.height * scale]] as const) {
        expect(Math.abs(got - exp)).toBeLessThanOrEqual(0.5);
      }
      expect(frame.x).toBeGreaterThanOrEqual(0);
      expect(frame.y).toBeGreaterThanOrEqual(0);
      expect(frame.x + frame.w).toBeLessThanOrEqual(width);
      expect(frame.y + frame.h).toBeLessThanOrEqual(height);
    } finally { await app.close(); }
  });
}

test("360 x 640: the window ends at least 8 px from Light (measured 12.2 px)", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("window-light", "idle"), viewport: { width: 360, height: 640 }, reducedMotion: true });
  try {
    const frame = await boxOf(app.page, ".room .f-wood");
    const light = await boxOf(app.page, "#light");
    const toLight = gap(frame, light);
    console.log("FURNITURE window gap to Light 360x640", toLight.toFixed(1));
    expect(toLight).toBeGreaterThanOrEqual(8);
    // Task 4.2: the frame ends at x 223.8 (373 units at 0.6 px per unit) and Light starts at 236.
    expect(Math.abs(toLight - 12.2)).toBeLessThanOrEqual(0.5);
  } finally { await app.close(); }
});

// Owner correction, 2026-11-28 (room-furniture R2.8, task 13.6): at 3840 x 2160 the window frame shows no lighter column at its right edge and
// no darker patch under its sill, judged against the same samples at 1920 x 1080 (the same composition at half the scale). Interface and
// ghosts hidden, lit start, reduced motion.
test("3840 x 2160: no light strip on the frame's right edge and no dark notch under the sill, against 1920 x 1080", async ({ browser }) => {
  const lum = (c: readonly number[]): number => 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
  const read = async (width: number, height: number) => {
    const app = await openApp(browser, { fixture: FIXTURES.litStart, viewport: { width, height }, reducedMotion: true });
    try {
      const { page } = app;
      await hideInterface(page);
      const f = await boxOf(page, ".f-wood"), sill = await boxOf(page, ".f-sill");
      const png = await page.screenshot({ animations: "disabled" });
      const k = width / 1920; // device px per 1920 x 1080 px
      // Right edge: the frame's last pixel column against the frame 6 px (at 1920) further in, over the frame's height between the top
      // rail and the sill.
      let edge = -Infinity;
      for (let y = f.y + 20 * k; y < sill.y - 4 * k; y += k) {
        const last = lum(rgbAt(png, f.x + f.w - 0.5 - (k > 1 ? 0.5 : 0), y)), inner = lum(rgbAt(png, f.x + f.w - 6 * k, y));
        edge = Math.max(edge, last - inner);
      }
      // Under the sill: each column's first row below the sill against the row 4 px (at 1920) lower, across the sill.
      let notch = Infinity;
      for (let x = sill.x + 2 * k; x < sill.x + sill.w - 2 * k; x += k) {
        const near = lum(rgbAt(png, x, sill.y + sill.h + 0.5)), far = lum(rgbAt(png, x, sill.y + sill.h + 4 * k));
        notch = Math.min(notch, near - far);
      }
      return { edge, notch };
    } finally { await app.close(); }
  };
  const base = await read(1920, 1080), big = await read(3840, 2160);
  console.log("WINDOW R2.8", JSON.stringify({ "1920x1080": base, "3840x2160": big }));
  // No lighter column than at 1920 x 1080 (2 luminance steps of tolerance), and no darker patch (3 steps).
  expect(big.edge, "right edge lighter than at 1920 x 1080").toBeLessThanOrEqual(Math.max(base.edge, 0) + 2);
  expect(big.notch, "sill underside darker than at 1920 x 1080").toBeGreaterThanOrEqual(Math.min(base.notch, 0) - 3);
});
