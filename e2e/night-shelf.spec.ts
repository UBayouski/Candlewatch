/* eslint-disable @typescript-eslint/no-non-null-assertion */
// night-and-graveyard R10 (task 14, the browser part of 16.2): the room shelf holds 0, 1 and 5 of Today's stubs at 360 x 640 and
// 1280 x 800: the drawn stub count, the "+1 more" text at 5, the shelf inside the window's light field, and the ghosts clear of it.
// No captures here (tasks 16.2 and 17 take them).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { HistoryEntry } from "../src/engine";
import { LANDSCAPE_WINDOW, SHELF, WINDOW } from "../src/scene/constants";
import { windowLightAt } from "../src/scene/light";
import {
  ROOM_SHELF_COMPACT, ROOM_SHELF_LANDSCAPE, STUB_SHELF_COMPACT_GUARD, STUB_SHELF_LANDSCAPE_GUARD,
} from "../src/ui/layout";
import { openApp } from "./controls-fixtures";
import { colourAt } from "./scene-fixtures";
import { entryAt, graveyardFixture, MIN, openGraveyardApp, openView, overlaps, readGhosts, stageOf, T0, toPage, VIEWPORTS } from "./graveyard-fixtures";
import type { Fixture } from "./graveyard-fixtures";

// 21:37 UTC: no local midnight falls within five minutes before it in any time zone (offsets are multiples of 15 minutes).
const NOW = T0 + 97 * MIN;
const stubsEndingBefore = (now: number, n: number): HistoryEntry[] =>
  Array.from({ length: n }, (_, i) => entryAt({ endedAt: now - (n - i) * MIN + 20_000, lengthMin: 5 }));
const idleWith = (n: number): Fixture => graveyardFixture(`shelf-${n}`, "idle", stubsEndingBefore(NOW, n));
const SIZES = [["phone", VIEWPORTS.phone], ["desktop", VIEWPORTS.desktop]] as const;

const isLandscape = (page: Page): Promise<boolean> => page.locator("#scene").evaluate((el) => el.hasAttribute("data-landscape"));
/** A point of the shelf, in room units, as page pixels (the landscape composition moves the shelf by the CSS offset). */
async function shelfPoint(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const stage = await stageOf(page);
  const land = await isLandscape(page);
  const box = toPage({ x: x + (land ? SHELF.landscapeDx : 0), y: y + (land ? SHELF.landscapeDy : 0), w: 0, h: 0 }, stage);
  return { x: box.x, y: box.y };
}
const sum = (rgb: readonly number[]): number => rgb.reduce((a, b) => a + b, 0);

/** Each of the four stub places: is wax drawn there? Wax is brighter than the wall just above the stub's wick. */
async function drawnStubs(page: Page): Promise<number> {
  let drawn = 0;
  for (let i = 0; i < SHELF.cap; i++) {
    const cx = SHELF.stubX + i * SHELF.pitch + SHELF.stubW / 2 + 3; // off the wick
    // room-furniture D3: the board's top face is y 613 and the stubs are 29 to 34 tall, so y 600 is inside every stub; y 566 is wall above
    // the tallest stub's wick (top 579 less the wick).
    const wax = await shelfPoint(page, cx, 600);
    const wall = await shelfPoint(page, cx, 566);
    const [a, b] = [sum(await colourAt(page, wax.x, wax.y)), sum(await colourAt(page, wall.x, wall.y))];
    if (a - b > 60) drawn++;
  }
  return drawn;
}

for (const [name, viewport] of SIZES) {
  test(`the room shelf at ${name} ${viewport.width} x ${viewport.height}: 0, 1 and 5 of Today's stubs`, async ({ browser }) => {
    for (const [count, drawnExpected] of [[0, 0], [1, 1], [5, 4]] as const) {
      const app = await openApp(browser, { fixture: idleWith(count), now: NOW, viewport, reducedMotion: true });
      try {
        const { page } = app;
        const read = await page.evaluate(() => {
          const scene = document.querySelector<HTMLElement>("#scene")!;
          return {
            count: scene.style.getPropertyValue("--shelf-count"), texts: scene.querySelectorAll("text").length, more: scene.querySelector(".sh-more") !== null,
            board: !!scene.querySelector(".sh-top") && !!scene.querySelector(".sh-front"),
          };
        });
        expect(read.board, "the board is drawn even when empty (R10.7)").toBe(true);
        expect(read.count).toBe(String(count));
        // No text in the room at any count, including 5 (owner correction 2): four stubs, and the rest only in the graveyard.
        expect(read.texts).toBe(0);
        expect(read.more).toBe(false);
        expect(await drawnStubs(page), `${name}: stubs drawn for ${count}`).toBe(drawnExpected);
        // Everything drawn sits inside the shelf's ghost guard; the board, brackets and stubs inside the shelf rectangle.
        const land = await isLandscape(page);
        const rect = land ? ROOM_SHELF_LANDSCAPE : ROOM_SHELF_COMPACT;
        const guard = toPage(land ? STUB_SHELF_LANDSCAPE_GUARD : STUB_SHELF_COMPACT_GUARD, await stageOf(page));
        const box = toPage(rect, await stageOf(page));
        const parts = await page.evaluate(() =>
          Array.from(document.querySelectorAll(".sh-top, .sh-front, .sh-iron, .sh-wick, .sh-wax"), (el) => {
            const r = el.getBoundingClientRect();
            return { sel: `.${el.getAttribute("class")}`, x: r.x, y: r.y, w: r.width, h: r.height };
          }));
        expect(parts.length).toBe(8);
        const stubs = parts.filter((p) => p.sel.startsWith(".sh-wax"));
        for (const part of parts) {
          expect(part.x, part.sel).toBeGreaterThanOrEqual(box.x - 1);
          expect(part.x + part.w, part.sel).toBeLessThanOrEqual(box.x + box.w + 1);
          expect(part.y, part.sel).toBeGreaterThanOrEqual(box.y - 1);
          expect(part.y + part.h, part.sel).toBeLessThanOrEqual(box.y + box.h + 1);
          expect(part.x, `${part.sel} in guard`).toBeGreaterThanOrEqual(guard.x);
          expect(part.x + part.w, `${part.sel} in guard`).toBeLessThanOrEqual(guard.x + guard.w);
          expect(part.y, `${part.sel} in guard`).toBeGreaterThanOrEqual(guard.y);
          expect(part.y + part.h, `${part.sel} in guard`).toBeLessThanOrEqual(guard.y + guard.h);
        }
        // Each drawn stub is at least 16 CSS px tall (room-furniture R4.3; 29 to 34 units at 0.6 px per unit is 17.4 to 20.4).
        for (const stub of stubs.slice(0, drawnExpected)) expect(stub.h, `${name}: stub height in CSS px`).toBeGreaterThanOrEqual(16);
        // Inside the window's light field in room units: lit by the window at every level (night, snuffed), clear of the window frame.
        const ru = land ? { x: ROOM_SHELF_LANDSCAPE.x, y: ROOM_SHELF_LANDSCAPE.y } : { x: ROOM_SHELF_COMPACT.x, y: ROOM_SHELF_COMPACT.y };
        for (const [dx, dy] of [[0, 0], [rect.w, 0], [0, rect.h], [rect.w, rect.h]] as const)
          for (const r of [1, 0.2]) expect(windowLightAt(ru.x + dx, ru.y + dy, r, 0), `light at corner ${dx},${dy}`).toBeGreaterThan(0.3 * windowLightAt(300, 155, r, 0));
        const frame = land ? LANDSCAPE_WINDOW : WINDOW;
        expect(overlaps({ x: ru.x, y: ru.y, w: rect.w, h: rect.h }, { x: frame.x, y: frame.y, w: frame.width, h: frame.height })).toBe(false);
        expect(app.errors).toEqual([]);
      } finally {
        await app.close();
      }
    }
  });

  test(`the ghosts stay clear of the room shelf at ${name} (12 ghosts, 5 stubs)`, async ({ browser }) => {
    // A lit session five minutes in with 12 distractions; five stubs ended in the five minutes before.
    const base = graveyardFixture("shelf-ghosts", "lit", [], 12);
    const history = Array.from({ length: 5 }, (_, i) => entryAt({ endedAt: T0 + (i + 1) * 50_000, lengthMin: 5 }));
    const fixture = { ...base, state: { ...base.state, history } } as Fixture;
    const app = await openApp(browser, { fixture, viewport, reducedMotion: true });
    try {
      const { page } = app;
      const stubs = await page.locator("#scene").evaluate((el) => el.style.getPropertyValue("--shelf-count"));
      expect(stubs).toBe("5");
      const reading = await readGhosts(page);
      expect(reading.ghosts).toHaveLength(12);
      const land = await isLandscape(page);
      const shelf = toPage(land ? ROOM_SHELF_LANDSCAPE : ROOM_SHELF_COMPACT, await stageOf(page));
      for (const ghost of reading.ghosts) expect(overlaps(ghost.rect, shelf), `ghost ${ghost.slot} over the shelf`).toBe(false);
      if (reading.mark.rect) expect(overlaps(reading.mark.rect, shelf)).toBe(false);
      expect(app.errors).toEqual([]);
    } finally {
      await app.close();
    }
  });
}

// R10.4 (owner correction after deployment, 2026-11-27): the room shelf follows the state stars' day rule. A dawn restored on the day after
// the session ended shows the session's star in the graveyard and its stub on the room shelf; at night (idle) on that day both are empty.
test("a dawn restored two days after the session shows a state star in the graveyard and the same session's stub on the room shelf", async ({ browser }) => {
  const day = 24 * 60 * MIN;
  const viewport = VIEWPORTS.desktop;
  const dawn = await openGraveyardApp(browser, { fixture: graveyardFixture("shelf-dawn-late", "burned-out", []), now: T0 + 2 * day, viewport, reducedMotion: true });
  try {
    const { page } = dawn;
    expect(await page.locator("#scene").evaluate((el) => el.style.getPropertyValue("--shelf-count")), "stubs on the room shelf").toBe("1");
    expect(await drawnStubs(page), "stub drawn on the room shelf").toBe(1);
    await openView(page);
    expect(await page.locator("#graveyard .p-state-star").count(), "state stars in the graveyard").toBeGreaterThanOrEqual(1);
    expect(dawn.errors).toEqual([]);
  } finally { await dawn.close(); }
  // The same history at night, two days on: today has no stub, so neither the shelf nor the sky shows one.
  const night = await openGraveyardApp(browser, { fixture: graveyardFixture("shelf-idle-late", "idle", [entryAt({ endedAt: T0, outcome: "burned-out" })]), now: T0 + 2 * day, viewport, reducedMotion: true });
  try {
    const { page } = night;
    expect(await page.locator("#scene").evaluate((el) => el.style.getPropertyValue("--shelf-count"))).toBe("0");
    await openView(page);
    expect(await page.locator("#graveyard .p-state-star").count()).toBe(0);
  } finally { await night.close(); }
});
