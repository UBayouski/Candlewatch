// room-furniture task 10.4 (R6, R8.6, R8.9; design D4) and owner item 4 (spider visibility): the spider at none, half and all of the
// 10-minute pause allowance and at rest outside `paused`; its strip clear of every ghost area, the candle column and every control; the
// hidden sentence in both cases; the reduced-motion steps; and the body's contrast against the wall beside it from real browser pixels.
// (src/scene/costume.test.ts scans only src/scene, src/ghosts, src/graveyard and src/strings.ts, so the word is free to use here.)
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { pauseLeftMs } from "../src/engine";
import type { State } from "../src/engine";
import { SPIDER } from "../src/scene/constants";
import { STRINGS } from "../src/strings";
import { formatTime } from "../src/ui/format";
import { KEEP_CLEAR_COLUMN_UNITS, LANDSCAPE_COLUMN_GUARD, placeControls } from "../src/ui/layout";
import { FIXTURES, openApp } from "./controls-fixtures";
import { MIN, T0, VIEWPORTS, overlaps, readGhosts, rectOf, sessionWith, stageOf, toPage } from "./graveyard-fixtures";
import type { Fixture, Rect } from "./graveyard-fixtures";
import { hideInterface, patch, ratio, rgbAt, roomToPx } from "./room-art-fixtures";
import type { Colour } from "./room-art-fixtures";

const ALLOWANCE = 10 * MIN;
const PAUSED_AT = T0 + 5 * MIN;
/** A paused session (25 minutes, `n` distractions) looked at when `usedMs` of the allowance is used. */
const pausedWith = (usedMs: number, n = 0): Fixture => ({
  name: `paused-${usedMs}`,
  state: { phase: "paused", history: [], session: sessionWith(T0, 25, n), pausedAt: PAUSED_AT },
  now: PAUSED_AT + usedMs,
});
// The page's clock ends 40 ms after the fixture's `now`; "full" is 1 s before the allowance runs out (at the limit the session is snuffed).
const LEVELS = [["web", 0, 0], ["half", ALLOWANCE / 2, 0.5], ["low", ALLOWANCE - 1000, 1]] as const;

const level = (page: Page): Promise<number> => page.locator("#scene").evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--spider-level") || 0));
const bodyBox = (page: Page): Promise<Rect> => page.locator(".spider-body").evaluate((el) => {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
/** The body's centre in room units at `lvl`, in the page's composition (landscape moves the rig by (20, -250), owner correction 2026-11-28). */
const bodyCentre = (width: number, height: number, lvl: number) => {
  const land = placeControls(width, height).landscapeScene;
  return roomToPx(width, height, SPIDER.x + (land ? 20 : 0), SPIDER.body.cy + (land ? -250 : 0) + lvl * SPIDER.travel);
};

for (const [name, viewport] of [["phone", VIEWPORTS.phone], ["desktop", VIEWPORTS.desktop]] as const) {
  test(`${name}: the spider is at the web, halfway and fully lowered as the pause allowance is used, and at rest outside paused`, async ({ browser }) => {
    test.setTimeout(90_000);
    for (const [label, used, want] of LEVELS) {
      const app = await openApp(browser, { fixture: pausedWith(used), viewport, reducedMotion: true });
      try {
        const { page } = app;
        expect(await page.locator("#scene").getAttribute("data-phase")).toBe("paused");
        expect(await level(page), label).toBeCloseTo(want, 9);
        const box = await bodyBox(page), centre = bodyCentre(viewport.width, viewport.height, want);
        expect(Math.abs(box.x + box.w / 2 - centre.x), `${label} x`).toBeLessThanOrEqual(1);
        expect(Math.abs(box.y + box.h / 2 - centre.y), `${label} y`).toBeLessThanOrEqual(1);
        expect(app.errors).toEqual([]);
      } finally { await app.close(); }
    }
    for (const fixture of [FIXTURES.idle, FIXTURES.litStart, FIXTURES.litLastMinute, FIXTURES.burnedOut, FIXTURES.snuffed]) {
      const app = await openApp(browser, { fixture, viewport, reducedMotion: true });
      try {
        expect(await level(app.page), fixture.name).toBe(0);
        const box = await bodyBox(app.page), centre = bodyCentre(viewport.width, viewport.height, 0);
        expect(Math.abs(box.y + box.h / 2 - centre.y), fixture.name).toBeLessThanOrEqual(1);
      } finally { await app.close(); }
    }
  });

  test(`${name}: the hidden sentence says the spider waits, or that it lowers with the pause time left`, async ({ browser }) => {
    for (const [fixture, paused] of [[FIXTURES.litStart, false], [FIXTURES.idle, false], [pausedWith(0), true], [pausedWith(ALLOWANCE / 2), true], [pausedWith(ALLOWANCE - 1000), true]] as const) {
      const app = await openApp(browser, { fixture, viewport, reducedMotion: true });
      try {
        const { page } = app;
        const text = page.locator("#spider-text");
        const at = await page.evaluate(() => Date.now());
        const want = paused ? STRINGS.spider.lowers.replace("{time}", formatTime(pauseLeftMs(fixture.state as State, at))) : STRINGS.spider.waits;
        await expect(text).toHaveText(want);
        // Visually hidden, not live, not focusable.
        expect(await text.evaluate((el) => ({ live: el.getAttribute("aria-live"), tab: el.getAttribute("tabindex"), cls: el.className }))).toEqual({ live: null, tab: null, cls: "sr-only" });
      } finally { await app.close(); }
    }
  });
}

test("reduced motion: the level moves in eighths and the spider jumps without a transition", async ({ browser }) => {
  for (const reducedMotion of [false, true]) {
    // 3 minutes of 10 used: 0.3 in 1/170 steps (51 / 170), 0.25 in eighths.
    const app = await openApp(browser, { fixture: pausedWith(3 * MIN), viewport: VIEWPORTS.phone, reducedMotion });
    try {
      const { page } = app;
      expect(await level(page)).toBeCloseTo(reducedMotion ? 0.25 : 0.3, 9);
      const transition = await page.locator(".spider").evaluate((el) => getComputedStyle(el).transitionDuration);
      expect(transition).toBe(reducedMotion ? "0s" : "1s");
      const box = await bodyBox(page), centre = bodyCentre(360, 640, reducedMotion ? 0.25 : 0.3);
      // With motion the 1 s transition may still be running from the first paint; the still version is at its step at once.
      if (reducedMotion) expect(Math.abs(box.y + box.h / 2 - centre.y)).toBeLessThanOrEqual(1);
    } finally { await app.close(); }
  }
});

const REFERENCES = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const;
const CONTROLS = ["#length", "#intent-box", "#light", "#pause", "#resume", "#snuff", "#settings-button", "#time", "#status"];

for (const [width, height] of REFERENCES) {
  test(`${width} x ${height}: the spider strip touches no ghost area, the candle column or a control, at rest and fully lowered`, async ({ browser }) => {
    const land = placeControls(width, height).landscapeScene;
    for (const fixture of [{ ...FIXTURES.litStart, state: null } as Fixture, pausedWith(0, 12), pausedWith(ALLOWANCE - 1000, 12)]) {
      const lit = fixture.state === null;
      const app = await openApp(browser, { fixture: lit ? { name: "lit-12", state: { phase: "lit", history: [], session: sessionWith(T0, 25, 12), litSince: T0, awaySince: null }, now: T0 + 5 * MIN } : fixture, viewport: { width, height }, reducedMotion: true });
      try {
        const { page } = app;
        const stage = await stageOf(page);
        const strip = toPage(land ? SPIDER.landscapeStrip : SPIDER.strip, stage);
        const body = await bodyBox(page);
        expect(overlaps(body, strip, -0.5) && body.x >= strip.x - 0.5 && body.x + body.w <= strip.x + strip.w + 0.5 && body.y + body.h <= strip.y + strip.h + 0.5).toBe(true);
        const column = toPage(land ? LANDSCAPE_COLUMN_GUARD : KEEP_CLEAR_COLUMN_UNITS, stage);
        expect(overlaps(strip, column), "candle column").toBe(false);
        const ghosts = await readGhosts(page);
        expect(ghosts.ghosts).toHaveLength(12);
        for (const g of ghosts.ghosts) expect(overlaps(strip, g.rect), `ghost ${g.slot}`).toBe(false);
        if (ghosts.mark.rect) expect(overlaps(strip, ghosts.mark.rect), "overflow mark").toBe(false);
        for (const id of CONTROLS) {
          const r = await rectOf(page, id);
          if (r) expect(overlaps(strip, r), id).toBe(false);
        }
        expect(app.errors).toEqual([]);
      } finally { await app.close(); }
    }
  });
}

/**
 * Owner item 4 and task 14.1: the spider's contrast against the wall beside it, from the browser's own pixels (interface and ghosts hidden). The
 * figure is the brightest pixel over its silhouette (the pale --sky-star edge round the body and the legs), the wall a 3 x 3 patch 18 and 20
 * units to each side of the body's centre (past the legs); the worst side counts. The lit room's spider is always at the web, so "lit, lowered" sets --spider-level to 1 by hand to read
 * the wall where it would hang.
 */
async function spiderContrast(page: Page, width: number, height: number, lvl: number): Promise<number> {
  await hideInterface(page);
  const png = await page.screenshot({ animations: "disabled" });
  const centre = bodyCentre(width, height, lvl);
  const scale = placeControls(width, height).stage.scale;
  // Owner correction, 2026-11-28 (task 14.1): the pale edge follows the body and the eight legs (x 562 to 586, y 331 to 351 at rest), so the
  // brightest pixel is read over the whole silhouette (13 units to each side, 9 above and 17 below the body's centre) and the wall 18 and 20
  // units to each side, past the legs.
  let body: Colour = [0, 0, 0];
  for (let dx = -13; dx <= 13; dx += 0.5) for (let dy = -9; dy <= 17; dy += 0.5) {
    const c = rgbAt(png, centre.x + dx * scale, centre.y + dy * scale);
    if (c[0] + c[1] + c[2] > body[0] + body[1] + body[2]) body = c;
  }
  return Math.min(...[-20, -18, 18, 20].map((dx) => ratio(body, patch(png, centre.x + dx * scale, centre.y))));
}

for (const [name, viewport] of [["phone", VIEWPORTS.phone], ["desktop", VIEWPORTS.desktop], ["wide", VIEWPORTS.wide]] as const) {
  test(`${name}: the spider reaches 3:1 against the wall beside it, lit and paused, at the web and fully lowered`, async ({ browser }) => {
    const cases = [
      ["lit, at the web", FIXTURES.litStart, 0, false],
      ["lit, lowered", FIXTURES.litStart, 1, true],
      ["paused, at the web", pausedWith(0), 0, false],
      ["paused, lowered", pausedWith(ALLOWANCE - 1000), 1, false],
      // Owner correction, 2026-11-28 (R6.11): the flame is out and the session is not paused; the rim is dimmed and must still reach 3:1.
      ["idle (dim rim)", FIXTURES.idle, 0, false],
      ["burned-out (dim rim)", FIXTURES.burnedOut, 0, false],
      ["snuffed (dim rim)", FIXTURES.snuffed, 0, false],
    ] as const;
    const readings: Record<string, number> = {};
    for (const [label, fixture, lvl, force] of cases) {
      const app = await openApp(browser, { fixture, viewport, reducedMotion: true });
      try {
        const { page } = app;
        if (force) await page.locator("#scene").evaluate((el, v) => (el as HTMLElement).style.setProperty("--spider-level", String(v)), lvl);
        expect(await level(page)).toBe(lvl);
        readings[label] = +(await spiderContrast(page, viewport.width, viewport.height, lvl)).toFixed(2);
      } finally { await app.close(); }
    }
    console.log("SPIDER contrast", name, JSON.stringify(readings));
    for (const [label, value] of Object.entries(readings)) expect(value, label).toBeGreaterThanOrEqual(3);
  });
}
