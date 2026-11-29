// room-furniture task 10.3 (R8.6; design D3, R3.8): the stub shelf's count and stub size at 360 x 640; the book shelf and the web drawn in
// every phase and unchanged by state; and on a short phone (360 x 600) with 12 ghosts due, the book shelf gives way and the ghosts that fit
// are drawn, with the overflow mark counting the rest. The cup was dropped by owner decision 2026-11-27, so there is none to test.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { HistoryEntry } from "../src/engine";
import { BOOK_SHELF, BOOK_SHELF_WIDE, COBWEB, SHELF, SPINES } from "../src/scene/constants";
import { bookCorners, wideBookCorners } from "../src/scene/room";
import { BOOK_SHELF_LANDSCAPE_GUARD } from "../src/ui/layout";
import { STRINGS } from "../src/strings";
import { DOOR_RECT, placeControls } from "../src/ui/layout";
import { hideInterface, patch, ratio, roomToPx } from "./room-art-fixtures";
import { FIXTURES, openApp } from "./controls-fixtures";
import { colourAt } from "./scene-fixtures";
import { entryAt, MIN, readGhosts, stageOf, T0, toPage, VIEWPORTS, withDistractions } from "./graveyard-fixtures";
import type { Fixture } from "./graveyard-fixtures";

// 21:37 UTC (as in night-shelf.spec.ts): no local midnight falls within the stubs' minutes in any time zone.
const NOW = T0 + 97 * MIN;
const stubs = (n: number): HistoryEntry[] => Array.from({ length: n }, (_, i) => entryAt({ endedAt: NOW - (n - i) * MIN + 20_000, lengthMin: 5 }));
const idleWith = (n: number): Fixture => ({ name: `furniture-shelf-${n}`, state: { phase: "idle", history: stubs(n) }, now: NOW });
const sum = (rgb: readonly number[]): number => rgb.reduce((a, b) => a + b, 0);

/** Stub places with wax drawn: the wax (y 600) is brighter than the wall above the tallest wick (y 566). Compact composition only. */
async function drawnStubs(page: Page): Promise<number> {
  const stage = await stageOf(page);
  let drawn = 0;
  for (let i = 0; i < SHELF.cap; i++) {
    const cx = SHELF.stubX + i * SHELF.pitch + SHELF.stubW / 2 + 3;
    const wax = toPage({ x: cx, y: 600, w: 0, h: 0 }, stage), wall = toPage({ x: cx, y: 566, w: 0, h: 0 }, stage);
    if (sum(await colourAt(page, wax.x, wax.y)) - sum(await colourAt(page, wall.x, wall.y)) > 60) drawn++;
  }
  return drawn;
}

test("360 x 640: the stub shelf shows min(count, 4) whole stubs, each at least 16 CSS px tall", async ({ browser }) => {
  expect(SHELF.cap).toBe(4);
  for (const [count, shown] of [[0, 0], [1, 1], [4, 4], [5, 4]] as const) {
    const app = await openApp(browser, { fixture: idleWith(count), viewport: VIEWPORTS.phone, reducedMotion: true });
    try {
      const { page } = app;
      expect(await page.locator("#scene").evaluate((el) => el.style.getPropertyValue("--shelf-count"))).toBe(String(count));
      expect(await drawnStubs(page), `stubs drawn for ${count}`).toBe(shown);
      const wax = await page.locator(".sh-wax").evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; }));
      expect(wax).toHaveLength(SHELF.cap);
      // R4.3: 24 units wide (14.4 px) and 29 to 34 units tall (17.4 to 20.4 px) at 0.6 px per unit; the floor is 16 px.
      for (const stub of wax) {
        expect(Math.abs(stub.w - SHELF.stubW * 0.6)).toBeLessThanOrEqual(0.5);
        expect(stub.h).toBeGreaterThanOrEqual(16);
      }
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  }
});

/** Every drawn part of the book shelf (the group of the composition: `.bookshelf` or, in landscape, `.bookshelf-wide`) and the web: box, fill, stroke, opacity and display. */
const readFurniture = (page: Page, wide: boolean) =>
  page.evaluate((group) => [...document.querySelectorAll(`${group}, ${group} *, .cobweb, .cobweb *`)].map((el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return { cls: el.getAttribute("class"), x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +r.width.toFixed(2), h: +r.height.toFixed(2),
      fill: s.fill, stroke: s.stroke, opacity: s.opacity, display: s.display, visibility: s.visibility };
  }), wide ? ".bookshelf-wide" : ".bookshelf");

for (const [name, viewport] of [["phone", VIEWPORTS.phone], ["desktop", VIEWPORTS.desktop]] as const) {
  test(`${name}: the books, the jar and the web are drawn in every phase and do not change with the state`, async ({ browser }) => {
    test.setTimeout(90_000);
    const wide = placeControls(viewport.width, viewport.height).landscapeScene;
    let reference: Awaited<ReturnType<typeof readFurniture>> | null = null;
    for (const fixture of [FIXTURES.idle, FIXTURES.litStart, FIXTURES.litLastMinute, FIXTURES.paused, FIXTURES.burnedOut, FIXTURES.snuffed]) {
      const app = await openApp(browser, { fixture, viewport, reducedMotion: true });
      try {
        const { page } = app;
        expect(await page.locator("#scene").getAttribute("data-bookshelf")).toBe("on");
        const parts = await readFurniture(page, wide);
        const classes = parts.map((p) => p.cls);
        // Compact: the shelf's group, board top and front, brackets, three books, one band path, the jar and its cork. Landscape (owner correction,
        // 2026-11-28): the wide group, board top and front, brackets, six books, the light and the dark band paths. Then the web's group, spokes and rings.
        expect(classes).toEqual(wide
          ? ["bookshelf-wide", "bs-top", "bs-front", "bs-iron", ...[1, 2, 3, 5, 4, 1].map((n) => `bkw bkw-${n}`), "bkw-band", "bkw-band-dark", "cobweb", "web-spokes", "web-rings"]
          : ["bookshelf", "bs-top", "bs-front", "bs-iron", "bk bk-1", "bk bk-2", "bk bk-3", "bk bk-5", "bk bk-4", "bk-band", "cobweb", "web-spokes", "web-rings"]);
        for (const p of parts) {
          expect(p.display, `${fixture.name} ${p.cls}`).not.toBe("none");
          expect(p.visibility, `${fixture.name} ${p.cls}`).toBe("visible");
          expect(Number(p.opacity), `${fixture.name} ${p.cls}`).toBe(1);
          expect(p.w * p.h, `${fixture.name} ${p.cls} has a box`).toBeGreaterThan(0);
        }
        if (reference === null) reference = parts;
        else expect(parts, `${fixture.name} equals idle`).toEqual(reference);
        expect(app.errors).toEqual([]);
      } finally { await app.close(); }
    }
  });
}

test("360 x 600 with 12 ghosts due: the book shelf gives way, 10 ghosts are drawn and the mark counts the other 2", async ({ browser }) => {
  const app = await openApp(browser, { fixture: withDistractions(12), viewport: { width: 360, height: 600 }, reducedMotion: true });
  try {
    const { page } = app;
    expect(await page.locator("#scene").getAttribute("data-bookshelf")).toBe("off");
    expect(await page.locator(".bookshelf").evaluate((el) => getComputedStyle(el).display)).toBe("none");
    // The stub shelf and the web stay.
    expect(await page.locator(".cobweb").evaluate((el) => getComputedStyle(el).display)).not.toBe("none");
    expect(await page.locator(".sh-top").evaluate((el) => getComputedStyle(el).display)).not.toBe("none");
    const reading = await readGhosts(page);
    // Task 8.2's sweep: 360 x 600 packs 10 anchors without the book shelf.
    expect(reading.ghosts).toHaveLength(10);
    expect(reading.mark.shown).toBe(true);
    expect(reading.mark.text).toBe(STRINGS.ghosts.overflow.replace("{n}", "2"));
    // The accessible count stays the engine's: 12.
    expect(await page.locator("#scene").getAttribute("aria-label")).toContain("12 distractions");
    expect(app.errors).toEqual([]);
  } finally { await app.close(); }
});

// --- Owner corrections, 2026-11-28 (tasks 13.2, 13.3): the landscape furniture and the spine colours ---------------------------------------

const LANDSCAPE_REFERENCES = [[1280, 800], [1920, 1080], [3840, 2160]] as const;
const unitsOf = (width: number, height: number) => {
  const { ox, oy, scale } = placeControls(width, height).stage;
  return (r: { x: number; y: number; w: number; h: number }) => ({ x: (r.x - ox) / scale, y: (r.y - oy) / scale, w: r.w / scale, h: r.h / scale });
};
type Box = { x: number; y: number; w: number; h: number };
type Pt = readonly [number, number];
const boxesOf = (page: Page, selector: string): Promise<Box[]> => page.locator(selector).evaluateAll((els) =>
  els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
const nth = <T>(list: readonly T[], i: number, what: string): T => {
  const v = list[i];
  if (v === undefined) throw new Error(`missing ${what} ${i}`);
  return v;
};
const boxOf = async (page: Page, selector: string): Promise<Box> => nth(await boxesOf(page, selector), 0, selector);

for (const [width, height] of LANDSCAPE_REFERENCES) {
  test(`${width} x ${height}: the landscape book shelf, stub shelf and web (R4.9, R5.10, R5.12)`, async ({ browser }) => {
    test.setTimeout(90_000);
    const toUnits = unitsOf(width, height);
    const app = await openApp(browser, { fixture: idleWith(4), viewport: { width, height }, reducedMotion: true });
    try {
      const { page } = app;
      expect(placeControls(width, height).landscapeScene).toBe(true);
      // Book shelf (tasks 14.3, 14.4): {444, 496, 108, 81} right of the candle, tallest book 60 (a quarter of the Door), six books, at least 60 units above the Door's arch.
      const shelfPage = await boxOf(page, ".bookshelf-wide");
      const { chooser, intent, light, lengthError, cells } = placeControls(width, height).setup;
      for (const c of [chooser, intent, light, ...(lengthError ? [lengthError] : []), ...cells]) {
        const gap = Math.max(c.x - shelfPage.x - shelfPage.w, shelfPage.x - c.x - c.w, c.y - shelfPage.y - shelfPage.h, shelfPage.y - c.y - c.h);
        expect(gap, "pre-session control clear of the book shelf (px)").toBeGreaterThan(0);
      }
      const shelf = toUnits(shelfPage);
      expect(shelf.x, "book shelf right of the candle's column guard").toBeGreaterThanOrEqual(426);
      expect(shelf.w, "book shelf width").toBeGreaterThanOrEqual(100);
      expect(shelf.h, "book shelf height").toBeGreaterThanOrEqual(100);
      // Task 15 (owner correction, 2026-11-28): drawn 1.3 times larger about the bottom-left corner (444, 577): {444, 471.7, 140.4, 105.3}.
      // The drawn ink starts at the board's left end, 2 units in from the rectangle's edge before the scale (446 -> 446.6).
      console.log("BOOKSHELF", `${width}x${height}`, JSON.stringify(shelf));
      expect(shelf.x, "ink's left edge: the board, 2 units in, scaled").toBeCloseTo(444 + 2 * 1.3, 0);
      expect(shelf.y + shelf.h, "bottom edge stays at 577").toBeCloseTo(577, 0);
      expect(shelf.x + shelf.w, "inside the drawn rectangle").toBeLessThanOrEqual(444 + 140.4 + 0.5);
      expect(shelf.y, "the tallest book's top is the drawn rectangle's top").toBeCloseTo(471.7, 0);
      const bookHeights = (await boxesOf(page, ".bookshelf-wide .bkw")).map(toUnits).map((b) => b.h);
      for (const h of bookHeights) expect(h, "book height").toBeLessThanOrEqual(DOOR_RECT.h / 4 * 1.3 + 0.5);
      expect(Math.max(...bookHeights), "tallest book about 78 units").toBeCloseTo(78, 0);
      // Twelve ghosts stay clear of the larger shelf's guard in the same viewport.
      const guard = BOOK_SHELF_LANDSCAPE_GUARD;
      expect(shelf.x, "guard left").toBeGreaterThanOrEqual(guard.x);
      expect(shelf.y, "guard top").toBeGreaterThanOrEqual(guard.y);
      expect(shelf.x + shelf.w, "guard right").toBeLessThanOrEqual(guard.x + guard.w);
      expect(shelf.y + shelf.h, "guard bottom").toBeLessThanOrEqual(guard.y + guard.h);
      expect(DOOR_RECT.y - (shelf.y + shelf.h), "gap to the Door's arch").toBeGreaterThanOrEqual(60);
      expect(await page.locator(".bookshelf-wide .bkw").count()).toBeGreaterThanOrEqual(5);
      expect(await page.locator(".bookshelf-wide .bkw").count()).toBeLessThanOrEqual(7);
      expect(await page.locator(".bookshelf").evaluate((el) => getComputedStyle(el).display)).toBe("none");
      for (const b of await boxesOf(page, ".bookshelf-wide .bkw")) expect(b.w * b.h).toBeGreaterThan(0);
      // Stub shelf: the board is at least 30 units from the window frame (right edge 168), four stubs lie inside it, the front edge and brackets show.
      const top = toUnits(await boxOf(page, ".sh-top"));
      expect(top.x - 168, "board to window frame").toBeGreaterThanOrEqual(30);
      const waxes = (await boxesOf(page, ".sh-wax")).map(toUnits);
      expect(waxes).toHaveLength(4);
      for (const w of waxes) {
        expect(w.x).toBeGreaterThanOrEqual(top.x - 0.5);
        expect(w.x + w.w).toBeLessThanOrEqual(top.x + top.w + 0.5);
      }
      const front = toUnits(await boxOf(page, ".sh-front"));
      expect(front.h, "front edge height").toBeGreaterThanOrEqual(11.5);
      const iron = toUnits(await boxOf(page, ".sh-iron"));
      expect(iron.h, "brackets height").toBeGreaterThanOrEqual(8.5);
      // Web: every drawn point inside the viewport, about 1.5 times the old radius.
      const web = await boxOf(page, ".cobweb");
      expect(web.x).toBeGreaterThanOrEqual(0);
      expect(web.y, "web top inside the viewport").toBeGreaterThanOrEqual(0);
      expect(web.x + web.w).toBeLessThanOrEqual(width);
      expect(web.y + web.h).toBeLessThanOrEqual(height);
      const webUnits = toUnits(web);
      expect(webUnits.w, "web width in units").toBeGreaterThanOrEqual(COBWEB.radius * 1.5 * 0.9);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

/**
 * Owner correction, 2026-11-28 (R5.11): each spine's contrast against the wall behind it under real light, from browser pixels (interface and
 * ghosts hidden, lit start). The spine is a 3 x 3 patch inside the body (past the bands); the wall is a patch 6 units above the book's top edge
 * (the bands of the compact books are measured as the ochre spine). Logged as "SPINE contrast" (WCAG ratio) and "rgb distance"; the spines
 * are told from the wall by hue, so the assertion is an RGB distance of at least 25. Setting needs no fixed contrast (night-and-graveyard R9.5).
 */
for (const [width, height] of [[360, 640], [1280, 800]] as const) {
  test(`${width} x ${height}: every spine colour shows against the wall behind it under real light`, async ({ browser }) => {
    test.setTimeout(90_000);
    const wide = placeControls(width, height).landscapeScene;
    const app = await openApp(browser, { fixture: FIXTURES.litStart, viewport: { width, height }, reducedMotion: true });
    try {
      const { page } = app;
      await hideInterface(page);
      const png = await page.screenshot({ animations: "disabled" });
      const mean = (pts: readonly Pt[]): Pt => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
      // The wall 6 units above the middle of a book's top edge (corners 1 and 2 are its top-left and top-right).
      // The landscape shelf is drawn 1.3 times larger about (444, 577) (task 15): map the unscaled corners the same way.
      const grow = (c: readonly Pt[]): readonly Pt[] => c.map((p): Pt => [444 + (p[0] - 444) * 1.3, 577 + (p[1] - 577) * 1.3]);
      const above = (c: readonly Pt[]): Pt => {
        const tl = nth(c, 1, "corner"), tr = nth(c, 2, "corner");
        return [(tl[0] + tr[0]) / 2, Math.min(tl[1], tr[1]) - 6];
      };
      const readings: Record<string, number> = {}, distances: Record<string, number> = {};
      const measure = (label: string, spine: readonly [number, number], wall: readonly [number, number]) => {
        const s = roomToPx(width, height, spine[0], spine[1]), w = roomToPx(width, height, wall[0], wall[1]);
        const a = patch(png, s.x, s.y), b = patch(png, w.x, w.y);
        readings[label] = +ratio(a, b).toFixed(2);
        distances[label] = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      };
      if (wide) {
        BOOK_SHELF_WIDE.books.forEach((b, i) => {
          // Below the second band (offset 30 + 4) and above the foot: 60% down the book along its own axis, an 8-unit strip.
          measure(`${SPINES[b.colour]} (book ${i})`, mean(grow(wideBookCorners(i, b.h * 0.6, 8))), above(grow(wideBookCorners(i))));
        });
      } else {
        BOOK_SHELF.books.forEach((_, i) => {
          const c = bookCorners(i).body;
          measure(`${SPINES[BOOK_SHELF.books[i]?.colour ?? 0] ?? ""} (book ${i})`, mean(c), above(c));
          if (i === 0) measure(`${SPINES[3]} (band of book 0)`, mean(bookCorners(i).band), above(c));
        });
      }
      console.log("SPINE contrast", width, height, JSON.stringify(readings), "rgb distance", JSON.stringify(distances));
      expect(Object.keys(readings).length).toBeGreaterThanOrEqual(wide ? 6 : 4);
      // The spines differ from the wall by hue more than by luminance (the room is dark); the floor is an RGB distance of 25 from the wall behind.
      for (const [label, value] of Object.entries(distances)) expect(value, label).toBeGreaterThanOrEqual(25);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}
