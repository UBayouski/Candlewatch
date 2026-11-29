/* eslint-disable @typescript-eslint/no-non-null-assertion */
// night-and-graveyard R7.12 (owner correction, 2026-11-28, task 21): the three drips read at 1x on desktop. Each drip's edge is measured
// against the wax beside it in the lit room, on a row across the trail and a row across the bead, at 1280 x 800 and 1920 x 1080.
// Under reduced motion the drips still appear at the same quarter marks.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FIXTURES, hideInterface, luminance, openScene, ratio, rgbAt } from "./room-art-fixtures";
import { MIN, T0 } from "./scene-fixtures";

type Row = { kind: "trail" | "bead"; y: number; left: number; right: number; besideLeft: number; besideRight: number };

/**
 * The rows across each shown drip, in page pixels: the trail at 30% of its length and the bead at its widest. The wax beside each edge is the
 * nearest point at least 3 units outside it that is 2 units clear of every shown drip and of any shadow drawn beside one (`.ds`).
 */
const dripRows = (page: Page): Promise<Row[][]> => page.evaluate(() => {
  const shown = [...document.querySelectorAll<SVGGElement>(".room .drip")].filter((g) => getComputedStyle(g).transform !== "matrix(1, 0, 0, 0, 0, 0)");
  const outlines = shown.map((g) => g.querySelector<SVGPathElement>(".drip-full")!);
  const shadows = shown.map((g) => g.querySelector<SVGPathElement>(".ds-full")).filter((p): p is SVGPathElement => p !== null);
  const shadowShift = (p: SVGPathElement) => { const m = p.transform.baseVal.consolidate()?.matrix; return [m?.e ?? 0, m?.f ?? 0] as const; };
  const covered = (x: number, y: number) => [-2, 0, 2].some((d) =>
    outlines.some((p) => p.isPointInFill(new DOMPoint(x + d, y))) ||
    shadows.some((p) => { const [sx, sy] = shadowShift(p); return p.isPointInFill(new DOMPoint(x + d - sx, y - sy)); }));
  return outlines.map((path) => {
    const box = path.getBBox(), ctm = path.getScreenCTM()!;
    const toPage = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(ctm);
    const edges = (y: number) => {
      let left = NaN, right = NaN;
      for (let x = box.x - 1; x <= box.x + box.width + 1; x += 0.05) {
        if (path.isPointInFill(new DOMPoint(x, y))) { if (Number.isNaN(left)) left = x; right = x; }
      }
      return { left, right };
    };
    const clear = (edge: number, out: number, y: number) => { let x = edge + out * 3; while (covered(x, y)) x += out * 0.25; return x; };
    const r = box.width / 2;
    return ([["trail", box.y + box.height * 0.3], ["bead", box.y + box.height - r]] as const).map(([kind, y]) => {
      const { left, right } = edges(y);
      const a = toPage(left, y), b = toPage(right, y);
      return { kind, y: a.y, left: a.x, right: b.x, besideLeft: toPage(clear(left, -1, y), y).x, besideRight: toPage(clear(right, 1, y), y).x };
    });
  });
});

/** The edge-to-wax contrast on each side: the darkest pixel within 2 px of the edge against the clear wax beside it. */
function readEdges(png: Buffer, rows: Row[][]) {
  return rows.map((drip) => drip.map((row) => {
    const sides = ([["left", row.left, row.besideLeft], ["right", row.right, row.besideRight]] as const).map(([side, edge, besideX]) => {
      let darkest = rgbAt(png, edge, row.y);
      for (let dx = -2; dx <= 2; dx++) {
        const c = rgbAt(png, edge + dx, row.y);
        if (luminance(c) < luminance(darkest)) darkest = c;
      }
      const beside = rgbAt(png, besideX, row.y);
      return { side, contrast: +ratio(darkest, beside).toFixed(3) };
    });
    return { kind: row.kind, widthPx: +(row.right - row.left).toFixed(1), sides };
  }));
}

for (const [name, viewport] of [["desktop", { width: 1280, height: 800 }], ["wide", { width: 1920, height: 1080 }]] as const) {
  test(`R7.12 ${name}: each drip's edge stands out from the wax beside it in the lit room`, async ({ browser }) => {
    const app = await openScene(browser, FIXTURES.litThreeDrips, { viewport, reducedMotion: true });
    try {
      await hideInterface(app.page);
      const rows = await dripRows(app.page);
      expect(rows).toHaveLength(3);
      const png = await app.page.screenshot({ animations: "disabled" });
      const read = readEdges(png, rows);
      const all = read.flat().flatMap((r) => r.sides.map((s) => s.contrast));
      console.log("R7.12", name, JSON.stringify(read), "lowest", Math.min(...all).toFixed(3));
      // Before task 21 the edges read 1.00 to 1.54 (most 1.00 to 1.09); after, 1.33 to 1.87; after task 22's respacing (with the edge mix at
      // 45% and the shadow at 0.7), 1.35 to 1.87. Floor 1.3, and a ceiling so it stays wax, not a stripe.
      expect(Math.min(...all)).toBeGreaterThanOrEqual(1.3);
      expect(Math.max(...all)).toBeLessThanOrEqual(2.2);
      // The trail was 4.0 to 4.6 CSS px at 1280 x 800 and 5.4 to 6.2 at 1920 x 1080; it is 1.25 times as wide now.
      const trails = read.map((d) => d[0]!.widthPx);
      expect(Math.min(...trails)).toBeGreaterThanOrEqual(name === "desktop" ? 4.9 : 6.6);
    } finally { await app.close(); }
  });
}

// The drips still appear at the quarter marks under reduced motion: 0.75, 0.5 and 0.25 of the wax, 6.25, 12.5 and 18.75 minutes into 25.
test("R7.12: under reduced motion the drips appear at the same quarter marks", async ({ browser }) => {
  for (const [minutes, count] of [[6.2, 0], [6.3, 1], [12.45, 1], [12.55, 2], [18.7, 2], [18.8, 3]] as const) {
    const app = await openScene(browser, { ...FIXTURES.litStart, now: T0 + minutes * MIN }, { viewport: { width: 1280, height: 800 }, reducedMotion: true });
    try {
      const shown = await app.page.evaluate(() => [...document.querySelectorAll(".room .drip")]
        .filter((g) => getComputedStyle(g).transform === "matrix(1, 0, 0, 1, 0, 0)" || getComputedStyle(g).transform === "none").length);
      expect(shown, `${minutes} minutes`).toBe(count);
    } finally { await app.close(); }
  }
});
