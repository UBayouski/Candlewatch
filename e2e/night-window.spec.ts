// night-and-graveyard task 12 (D6, R8): the window moon is round, lies inside the glass along its arc, and sets at the dawn.
import { expect, test } from "@playwright/test";
import { MOON } from "../src/scene/moon";
import { PANE_FRAME } from "../src/scene/setting";
import { placeControls } from "../src/ui/layout";
import { FIXTURES, MIN, T0, openScene } from "./scene-fixtures";
import { patch, roomToPx, windowPoint } from "./room-art-fixtures";

const lit = FIXTURES.litStart.state;
// t = 0, 0.5 and about 0.99 (about 15 s of wax left once the fixture's 5 s clock run has played; at t = 1 exactly the page settles to burned-out).
const STAGES = [
  { t: 0, fixture: FIXTURES.litStart },
  { t: 0.5, fixture: FIXTURES.litHalf },
  { t: 1, fixture: { name: "lit-end", state: lit, now: T0 + 25 * MIN - 20_000 } },
] as const;
const VIEWPORTS = [[360, 640], [1280, 800], [1920, 1080]] as const;

for (const [width, height] of VIEWPORTS) {
  test.describe(`${width} x ${height}`, () => {
    for (const { t, fixture } of STAGES) {
      test(`t = ${t}: the disc is round and inside the glass`, async ({ browser }) => {
        const scale = placeControls(width, height).stage.scale;
        const app = await openScene(browser, fixture, { viewport: { width, height }, reducedMotion: true });
        try {
          const rect = await app.page.locator(".moon-disc").evaluate((el) => {
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          });
          // The glass, from the compact pane box (x 236..365, y 58..250: PANES in src/scene/setting.ts, room-furniture D2) through the
          // composition's own mapping.
          const a = windowPoint(width, height, PANE_FRAME.x + PANE_FRAME.frame, PANE_FRAME.y + PANE_FRAME.frame);
          const b = windowPoint(width, height, PANE_FRAME.x + PANE_FRAME.w - PANE_FRAME.frame, PANE_FRAME.sillY);
          const lo = roomToPx(width, height, a.x, a.y), hi = roomToPx(width, height, b.x, b.y);
          console.log("D6 moon", width, height, t, JSON.stringify({ rect, glass: { lo, hi } }));
          expect(Math.abs(rect.width - rect.height)).toBeLessThanOrEqual(0.5);
          expect(rect.width / scale).toBeCloseTo(MOON.radius * 2, 0);
          expect(rect.x).toBeGreaterThanOrEqual(lo.x - 0.01);
          expect(rect.y).toBeGreaterThanOrEqual(lo.y - 0.01);
          expect(rect.x + rect.width).toBeLessThanOrEqual(hi.x + 0.01);
          expect(rect.y + rect.height).toBeLessThanOrEqual(hi.y + 0.01);
          // On the arc: the disc's centre is the arc's point for this t (MOON.start to MOON.end), mapped through the composition.
          const want = windowPoint(width, height, MOON.start.x + (MOON.end.x - MOON.start.x) * t, MOON.start.y + (MOON.end.y - MOON.start.y) * t);
          const centre = roomToPx(width, height, want.x, want.y);
          const step = MOON.step * scale + 0.75; // the position is quantised to half a unit, and t = 1 is about 0.99 here
          expect(Math.abs(rect.x + rect.width / 2 - centre.x), "arc x").toBeLessThanOrEqual(t === 1 ? 2 * scale + step : step);
          expect(Math.abs(rect.y + rect.height / 2 - centre.y), "arc y").toBeLessThanOrEqual(t === 1 ? 2 * scale + step : step);
          const opacity = await app.page.locator(".moon-glass").evaluate((el) => getComputedStyle(el).opacity);
          expect(Number(opacity)).toBe(1);
          if (t === 0.5) {
            // The pixel at the disc's centre is the disc colour (#dfe6f2), 3:1 or more against the pane.
            const png = await app.page.screenshot({ animations: "disabled" });
            const [r, g, bl] = patch(png, rect.x + rect.width / 2, rect.y + rect.height / 2);
            for (const [got, want] of [[r, 0xdf], [g, 0xe6], [bl, 0xf2]] as const) expect(Math.abs(got - want)).toBeLessThanOrEqual(8);
          }
        } finally { await app.close(); }
      });
    }

    test("burned out after the dawn: the moon is set and not drawn", async ({ browser }) => {
      const app = await openScene(browser, FIXTURES.burnedOut, { viewport: { width, height }, reducedMotion: true });
      try {
        const reading = await app.page.locator(".moon-glass").evaluate((el) => {
          const disc = el.querySelector(".moon-disc") as SVGGraphicsElement;
          return { opacity: getComputedStyle(el).opacity, moonY: getComputedStyle(document.querySelector("#scene") as Element).getPropertyValue("--moon-y").trim(), disc: disc.getBoundingClientRect().y };
        });
        expect(Number(reading.opacity)).toBe(0);
        expect(Number(reading.moonY)).toBe(MOON.setY);
      } finally { await app.close(); }
    });
  });
}
