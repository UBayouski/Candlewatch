// room-furniture task 14.2 (owner correction, 2026-11-28; amends candle-scene R5 "paused: small, blue"): the paused flame's halo is about twice as
// strong and 1.3 times as large, and still cooler and smaller than the lit flame's warm pool. Measured from browser pixels: the halo's colour at
// half its radius to the left of the flame, against the same place with the halo switched off (the wall beside it), before (the old --flame-glow
// 0.35, set by hand) and after (0.75).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FIXTURES, openApp } from "./controls-fixtures";
import { MIN, T0, VIEWPORTS, sessionWith } from "./graveyard-fixtures";
import type { Fixture } from "./graveyard-fixtures";
import { hideInterface, patch, ratio } from "./room-art-fixtures";

const PAUSED_AT = T0 + 5 * MIN;
const paused: Fixture = { name: "paused-halo", state: { phase: "paused", history: [], session: sessionWith(T0, 25, 0), pausedAt: PAUSED_AT }, now: PAUSED_AT + MIN };

async function haloReading(page: Page, glow: number | null) {
  const scene = page.locator("#scene");
  if (glow !== null) await scene.evaluate((el, v) => (el as HTMLElement).style.setProperty("--flame-glow", String(v)), glow);
  const box = await page.locator(".halo").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.width / 2, opacity: Number(getComputedStyle(el).opacity) };
  });
  const x = box.cx - box.r * 0.5, y = box.cy;
  const on = patch(await page.screenshot({ animations: "disabled" }), x, y);
  await page.locator(".halo").evaluate((el) => ((el as unknown as SVGElement).style.display = "none"));
  const off = patch(await page.screenshot({ animations: "disabled" }), x, y);
  await page.locator(".halo").evaluate((el) => ((el as unknown as SVGElement).style.display = ""));
  return { radius: box.r, opacity: box.opacity, on, off, contrast: ratio(on, off) };
}

for (const [name, viewport] of [["phone", VIEWPORTS.phone], ["desktop", VIEWPORTS.desktop]] as const) {
  test(`${name}: the paused halo is about twice as strong and 1.3 times as large, still cool and smaller than the lit halo`, async ({ browser }) => {
    const app = await openApp(browser, { fixture: paused, viewport, reducedMotion: true });
    const lit = await openApp(browser, { fixture: FIXTURES.litStart, viewport, reducedMotion: true });
    try {
      await hideInterface(app.page);
      await hideInterface(lit.page);
      const after = await haloReading(app.page, null);
      const before = await haloReading(app.page, 0.35);
      const warm = await haloReading(lit.page, null);
      console.log("HALO", name, JSON.stringify({ before: { ...before, contrast: +before.contrast.toFixed(3) }, after: { ...after, contrast: +after.contrast.toFixed(3) }, litRadius: warm.radius, litOpacity: warm.opacity }));
      expect(after.opacity / before.opacity).toBeGreaterThan(1.9);
      expect(after.radius / before.radius).toBeGreaterThan(1.25);
      expect(after.radius / before.radius).toBeLessThan(1.35);
      expect(after.radius).toBeLessThan(warm.radius);
      expect(after.opacity).toBeLessThan(warm.opacity);
      expect(after.contrast).toBeGreaterThan(before.contrast);
      // cool: the halo's own colour pulls the wall towards blue, never towards amber (blue channel gains more than red)
      expect(after.on[2] - after.off[2]).toBeGreaterThan(after.on[0] - after.off[0]);
      expect(warm.on[0] - warm.off[0]).toBeGreaterThan(warm.on[2] - warm.off[2]);
    } finally { await app.close(); await lit.close(); }
  });
}
