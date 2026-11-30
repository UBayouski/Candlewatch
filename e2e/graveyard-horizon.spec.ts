// night-and-graveyard task 25 (owner correction, 2026-11-29, R2.21): no horizontal line or band edge across the Place at the end of
// the horizon haze (room y HORIZON_Y + HAZE = 284), by night with the lamp lit and dark and at dawn, at 1920 x 1080 and 1280 x 1024.
//
// The acceptance check reads the real pixels. Each row near the old line is reduced to one colour, the per-channel median over
// columns every 4 px across the viewport (stones, labels and the tower cover only a few columns, so the median is the ground). Then:
// - no seam: no row at the old line differs from the rows directly above and below it by more than neighbouring rows a little
//   further away differ from each other, plus one 8-bit level for rounding;
// - no band edge: the mean step over the three rows above the line and over the three rows below it differ by at most
//   0.75 levels per row (a ramp that stops dead changes from its full slope to none there).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { MIN, T0, press } from "./controls-fixtures";
import { entryAt, graveyardFixture, openGraveyardApp, openView, stoneHistory, viewOf } from "./graveyard-fixtures";
import type { Fixture } from "./graveyard-fixtures";
import { rgbAt } from "./room-art-fixtures";
import type { Colour } from "./room-art-fixtures";
import { HAZE, HAZE_TAIL, HORIZON_Y } from "../src/graveyard/place";

const LINE_Y = HORIZON_Y + HAZE;
const skyHistory = [...stoneHistory(3), ...[1, 2, 3, 4].map((h) => entryAt({ endedAt: T0 - 8 * 60 * MIN + h * 60 * MIN, outcome: "burned-out", lengthMin: 25, intent: `Watch ${h}` }))];
const CASES: readonly { name: string; fixture: Fixture; lamp: "lit" | "dark" }[] = [
  { name: "night, lamp lit", fixture: graveyardFixture("horizon-lit", "idle", skyHistory), lamp: "lit" },
  { name: "night, lamp dark", fixture: graveyardFixture("horizon-dark", "idle", [...skyHistory, entryAt({ endedAt: T0 - 2 * 60 * MIN, outcome: "snuffed", lengthMin: 25, intent: "Let go" })]), lamp: "dark" },
  { name: "dawn, lamp lit", fixture: graveyardFixture("horizon-dawn", "burned-out", skyHistory), lamp: "lit" },
];
const VIEWPORTS = [{ width: 1920, height: 1080 }, { width: 1280, height: 1024 }] as const;

/** The page row of a room y in the Place, from the Place's own transform. */
async function pageRowOf(page: Page, roomY: number): Promise<number> {
  return page.evaluate((y) => {
    const svg = document.querySelector<SVGSVGElement>("#graveyard svg.place");
    const m = svg?.getScreenCTM();
    if (!m) throw new Error("no Place");
    return m.d * y + m.f;
  }, roomY);
}

function rowProfile(png: Buffer, width: number, y: number): Colour {
  const columns: Colour[] = [];
  for (let x = 2; x < width - 2; x += 4) columns.push(rgbAt(png, x, y));
  const median = (c: 0 | 1 | 2) => { const v = columns.map((p) => p[c]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0; };
  return [median(0), median(1), median(2)];
}
const step = (a: Colour, b: Colour): number => Math.max(...[0, 1, 2].map((c) => Math.abs((a[c] ?? 0) - (b[c] ?? 0))));

for (const viewport of VIEWPORTS) {
  for (const c of CASES) {
    test(`task 25: no line at the end of the haze, ${c.name}, ${viewport.width} x ${viewport.height}`, async ({ browser }) => {
      const app = await openGraveyardApp(browser, { fixture: c.fixture, viewport, touch: false });
      try {
        const { page } = app;
        await openView(page);
        await press(page, "Escape");
        await page.mouse.move(1, 1);
        expect(await viewOf(page)).toBe("graveyard");
        expect(await page.locator("#graveyard svg.place").getAttribute("data-lamp")).toBe(c.lamp);
        const png = await page.screenshot({ animations: "disabled" });
        // The old line, and the new end of the eased haze 20 units lower, where a corner could have moved to.
        for (const [label, roomY] of [["old line", LINE_Y], ["eased end", LINE_Y + HAZE_TAIL]] as const) {
          const line = Math.round(await pageRowOf(page, roomY));
          const rows = new Map<number, Colour>();
          for (let y = line - 14; y <= line + 14; y++) rows.set(y, rowProfile(png, viewport.width, y));
          const at = (y: number): Colour => rows.get(y) ?? [0, 0, 0];
          const d = (y: number): number => step(at(y), at(y + 1)); // the step from row y to row y + 1
          // Neighbouring pairs a little away from the line, above and below.
          const reference = Math.max(...[-12, -11, -10, -9, -8, -7, -6, -5, -4, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => d(line + k)));
          const seam = Math.max(...[-1, 0, 1].map((k) => Math.max(d(line + k - 1), d(line + k))));
          const mean = (ks: readonly number[]) => ks.reduce((s, k) => s + d(line + k), 0) / ks.length;
          const above = mean([-4, -3, -2]), below = mean([1, 2, 3]);
          console.log(`HORIZON ${c.name} ${viewport.width}x${viewport.height} ${label} ${line} rows ${[-3, -2, -1, 0, 1, 2, 3].map((k) => at(line + k).join("/")).join(" ")} seam ${seam} reference ${reference} above ${above.toFixed(2)} below ${below.toFixed(2)}`);
          expect(seam, `a row at the ${label} stands out from its neighbours`).toBeLessThanOrEqual(reference + 1);
          expect(Math.abs(above - below), `the slope stops dead at the ${label}`).toBeLessThanOrEqual(0.75);
        }
        expect(app.errors).toEqual([]);
      } finally { await app.close(); }
    });
  }
}
