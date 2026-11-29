/* eslint-disable @typescript-eslint/no-non-null-assertion */
// night-and-graveyard R7: the drips start on the rim and stay on the wax, and the candle stands in its dish
// at the five reference viewports, judged at 1x (task 1.4).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { placeControls, stageBox } from "../src/ui/layout";
import { FIXTURES, hideInterface, openScene, ratio, rgbAt } from "./room-art-fixtures";
import { MIN, T0, boxOf, maxPixelDistance, paletteColour } from "./scene-fixtures";
import { DRIP_INSET } from "../src/scene/constants";

// Owner correction, 2026-11-28 (R7.11, amended by task 22): at the half and last-quarter pictures every drip hangs from the near half of the
// rim and keeps DRIP_INSET (5 units, about 8% of the candle's width; was 9.6) clear of both side edges, so no drip touches a side edge.
for (const [name, viewport] of [["desktop", { width: 1280, height: 800 }], ["phone", { width: 360, height: 640 }]] as const) {
  test(`R7.11 ${name}: at half and in the last quarter no drip touches a side edge, and each starts on the near rim`, async ({ browser }) => {
    const { scale } = stageBox(viewport.width, viewport.height);
    for (const fixture of [FIXTURES.litHalf, FIXTURES.litThreeDrips, FIXTURES.litLastMinute]) {
      const app = await openScene(browser, fixture, { viewport, reducedMotion: true });
      try {
        const read = await app.page.evaluate(() => {
          const rect = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
          const shown = [...document.querySelectorAll(".room .drip")].filter((g) => getComputedStyle(g).transform !== "matrix(1, 0, 0, 0, 0, 0)");
          return {
            body: rect(document.querySelector(".room .body")!), rim: rect(document.querySelector(".room .head .rim")!),
            drips: shown.map((g) => rect(g.querySelector(".drip-full")!)),
          };
        });
        expect(read.drips.length, fixture.name).toBeGreaterThanOrEqual(2);
        const inset = DRIP_INSET * scale;
        const gaps: number[] = [];
        for (const d of read.drips) {
          gaps.push(d.x - read.body.x, read.body.x + read.body.w - (d.x + d.w));
          expect(d.x - read.body.x, `${fixture.name} left gap`).toBeGreaterThanOrEqual(inset - 0.5);
          expect(read.body.x + read.body.w - (d.x + d.w), `${fixture.name} right gap`).toBeGreaterThanOrEqual(inset - 0.5);
          expect(d.y, `${fixture.name} starts on the near half of the rim`).toBeGreaterThanOrEqual(read.rim.y + read.rim.h / 2 - 0.5);
        }
        console.log("R7.11", name, fixture.name, "drips", read.drips.length, "smallest gap to a side", Math.min(...gaps).toFixed(1), "px, inset", inset.toFixed(1), "px");
      } finally { await app.close(); }
    }
  });
}

test("Property 7 at 1280 x 800: wax drips switch from rounded beads to runs clipped at the dish", async ({ browser }) => {
  for (const elapsed of [19, 21, 22, 23, 24, 24.5, 24.9]) {
    const app = await openScene(browser, { ...FIXTURES.litThreeDrips, now: T0 + elapsed * MIN }, {
      viewport: { width: 1280, height: 800 }, reducedMotion: true,
    });
    try {
      const drips = await app.page.evaluate(() => {
        const dish = document.querySelector<SVGPathElement>(".h-front")!;
        const clip = document.querySelector<SVGPathElement>("#cw-drip-clip-landscape path")!;
        const head = document.querySelector<SVGGElement>(".head")!;
        const toDish = dish.getScreenCTM()!.inverse();
        const toHead = head.getScreenCTM()!.inverse();
        const toClip = new DOMMatrix(getComputedStyle(clip).transform).inverse();
        function dishTop(x: number): number {
          let top = dish.getBoundingClientRect().top;
          let bottom = top + 8;
          for (let i = 0; i < 16; i++) {
            const y = (top + bottom) / 2;
            if (dish.isPointInFill(new DOMPoint(x, y).matrixTransform(toDish))) bottom = y;
            else top = y;
          }
          return bottom;
        }
        return [...document.querySelectorAll<SVGPathElement>(".drip-full")].map((full) => {
          const run = full.nextElementSibling as SVGPathElement;
          const box = full.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const y = dishTop(x);
          // Owner correction, 2026-11-28 (R7.11): the drip hangs from the near rim, so its length is measured from its own top.
          const room = Math.min(dishTop(box.left), dishTop(box.right)) - box.top;
          const clipContains = (screenY: number) =>
            clip.isPointInFill(new DOMPoint(x, screenY).matrixTransform(toHead).matrixTransform(toClip));
          const runBox = run.getBoundingClientRect();
          return {
            length: box.height, room, full: getComputedStyle(full).opacity === "1",
            run: getComputedStyle(run).opacity === "1", reachesDish: runBox.bottom > y,
            visibleRun: Math.max(0, y - runBox.top),
            clippedAtDish: clipContains(y - 0.15) && !clipContains(y + 0.15),
          };
        });
      });
      expect(drips).toHaveLength(3);
      expect(new Set(drips.map((drip) => Math.round(drip.length))).size).toBe(3);
      for (const drip of drips) {
        expect(drip.clippedAtDish).toBe(true);
        expect(drip.full, JSON.stringify({ elapsed, ...drip })).toBe(drip.room >= drip.length + 6);
        expect(drip.run).toBe(!drip.full);
        if (drip.full) expect(drip.length).toBeGreaterThanOrEqual(24);
        else expect(drip.reachesDish).toBe(true);
        if (elapsed === 24.9) expect(drip.visibleRun).toBe(0);
      }
      console.log("R7 desktop", elapsed, drips.map(({ length, room, full }) => ({
        length: +length.toFixed(1), room: +room.toFixed(1), full,
      })));
    } finally {
      await app.close();
    }
  }
});

const VIEWPORTS = [
  { name: "phone", width: 360, height: 640 },
  { name: "tall", width: 1470, height: 1390 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "wide", width: 1920, height: 1080 },
  { name: "4k", width: 3840, height: 2160 },
] as const;

for (const viewport of VIEWPORTS) {
  test(`R7 ${viewport.name}: drips on the wax, near rim, curved line and recess`, async ({ browser }) => {
    const { width, height } = viewport;
    const layout = placeControls(width, height);
    const { scale } = stageBox(width, height);
    const app = await openScene(browser, FIXTURES.litStart, { viewport, reducedMotion: true });
    try {
      await hideInterface(app.page);
      // R7.1 to R7.3 in the browser: each drip's box lies inside the wax body's box, and its top is on the rim.
      const boxes = await app.page.evaluate(() => {
        const rect = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
        return {
          body: rect(document.querySelector(".room .body")!),
          rim: rect(document.querySelector(".room .head .rim")!),
          drips: [...document.querySelectorAll(".room .drip-full")].map(rect),
        };
      });
      expect(boxes.drips).toHaveLength(3);
      for (const d of boxes.drips) {
        expect(d.x).toBeGreaterThanOrEqual(boxes.body.x - 0.5);
        expect(d.x + d.w).toBeLessThanOrEqual(boxes.body.x + boxes.body.w + 0.5);
        expect(d.y).toBeGreaterThanOrEqual(boxes.rim.y - 0.5); // never above the rim's back edge
      }
      // The near rim at the centre column, read from the path's own geometry (units), then in CSS px.
      const selector = layout.landscapeScene ? ".h-front" : ".h-front-compact";
      const rim = await app.page.evaluate((sel) => {
        const path = document.querySelector(sel) as SVGGeometryElement;
        const svg = path.ownerSVGElement!;
        let top = Infinity, bottom = -Infinity;
        for (let y = 840; y <= 900; y += 0.1) {
          const p = new DOMPoint(300, y);
          if (path.isPointInFill(p)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
        }
        void svg;
        return { top, bottom };
      }, selector);
      const nearRimUnits = rim.bottom - rim.top;
      const nearRimPx = nearRimUnits * scale;
      const waxBase = layout.landscapeScene ? 882 : 900;
      const waxInDishUnits = Math.max(0, waxBase - rim.top);
      console.log("R7 1x", viewport.name, { composition: layout.landscapeScene ? "landscape" : "compact", scale, nearRimUnits: +nearRimUnits.toFixed(1), nearRimPx: +nearRimPx.toFixed(1), waxInDishUnits: +waxInDishUnits.toFixed(1) });
      // R7.5 and R7.6 as amended (owner decision 1): at least 14 CSS px at 1280 x 800, at least 10 CSS px at 1470 x 1390.
      if (width === 1280 && height === 800) expect(nearRimPx).toBeGreaterThanOrEqual(14);
      if (width === 1470 && height === 1390) expect(nearRimPx).toBeGreaterThanOrEqual(10);
      // The recess shows behind the candle as an ellipse wider than the wax (R7.5).
      const recessBox = await app.page.locator(".holder .h-in").boundingBox();
      expect(recessBox!.width).toBeGreaterThan(boxes.body.w);
      // R7.9 as amended (owner decision 2): the near rim against the recess above it and the contact shadow directly below it.
      const png = await app.page.screenshot({ animations: "disabled" });
      const s = stageBox(width, height);
      const at = (ux: number, uy: number) => rgbAt(png, s.ox + ux * s.scale, s.oy + uy * s.scale);
      const nearColour = layout.landscapeScene ? at(264, 875) : at(264, 893.5);
      const recess = layout.landscapeScene ? at(258, 862.4) : at(259, 888.9);
      const below = layout.landscapeScene ? at(300, 888.4) : at(300, 901);
      const rimToRecess = ratio(nearColour, recess), rimToShadow = ratio(nearColour, below);
      console.log("R7.9", viewport.name, { rimToRecess: +rimToRecess.toFixed(2), rimToShadow: +rimToShadow.toFixed(2) });
      // The colours are the same in room units at every size; at 360 x 640 the recess is under 2 px high, so it is read at the four others.
      if (scale >= 0.8) {
        expect(rimToRecess).toBeGreaterThanOrEqual(1.5);
        expect(rimToShadow).toBeGreaterThanOrEqual(1.5);
      }    } finally { await app.close(); }
  });
}

// --- R11A.1 to R11A.4 (task 16A.4): the burned-out room at dawn -------------------------------------------------------------------

test("R11A.1: the time band keeps its rest colour in all five phases", async ({ browser }) => {
  const worst: Record<string, number> = {};
  for (const fixture of [FIXTURES.idle, FIXTURES.litHalf, FIXTURES.paused, FIXTURES.burnedOut, FIXTURES.snuffed]) {
    const app = await openScene(browser, fixture, { viewport: { width: 1280, height: 800 }, reducedMotion: true });
    try {
      await app.page.addStyleTag({ content: "#ui { visibility: hidden !important }" });
      const rest = await paletteColour(app.page, "--zone-bg-darkest");
      expect(rest).toEqual([8, 11, 18]);
      worst[fixture.name] = await maxPixelDistance(app.page, await boxOf(app.page, ".zone-text-area"), rest);
      expect(await app.page.locator(".zone-dawn").count()).toBe(0);
    } finally { await app.close(); }
  }
  console.log("R11A.1 worst channel distance from #080b12 in the text area", worst);
  for (const [name, distance] of Object.entries(worst)) expect(distance, name).toBeLessThanOrEqual(2);
});

/** The ember's attribute, computed opacity and its CSS animation (name, duration), read in the page. */
const readEmber = (page: Page) => page.evaluate(() => {
  const ember = document.querySelector(".room .ember") as SVGCircleElement;
  const animations = ember.getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, duration: Number(a.effect?.getTiming().duration ?? 0) }));
  return { attr: document.querySelector("#scene")?.getAttribute("data-ember") ?? null, opacity: Number(getComputedStyle(ember).opacity), animations, r: ember.r.baseVal.value, cy: ember.cy.baseVal.value };
});

/** Seeks the ember's fade to `ms` and reads its opacity there (the CSS animation runs on the real clock, so the test seeks it). */
const emberAt = (page: Page, ms: number) => page.evaluate((t) => {
  const ember = document.querySelector(".room .ember") as SVGCircleElement;
  const fade = ember.getAnimations()[0];
  if (!fade) return NaN;
  fade.pause();
  fade.currentTime = t;
  return Number(getComputedStyle(ember).opacity);
}, ms);

test("R11A.3: a live burn-out shows the ember at its end, faded to 0 opacity 10 s later, and never again", async ({ browser }) => {
  const app = await openScene(browser, FIXTURES.litLastMinute, { viewport: { width: 1280, height: 800 } });
  try {
    const { page } = app;
    expect((await readEmber(page)).attr).toBe("off");
    // 30 s were left at 24.5 minutes; run the page's clock just past the end.
    await page.clock.runFor(30_100);
    await expect(page.locator("#scene")).toHaveAttribute("data-phase", "burned-out");
    const end = await readEmber(page);
    console.log("R11A.3 at the end", end);
    expect(end.attr).toBe("on");
    expect(end.r).toBe(6);
    expect(end.cy).toBe(458);
    expect(end.animations).toEqual([{ name: "ember-fade", duration: 10_000 }]);
    expect(end.opacity).toBeGreaterThan(0.5);
    // Real time: the fade ends 10 s after it starts and stays at 0 (fill forwards).
    await page.waitForTimeout(10_300);
    const later = await readEmber(page);
    console.log("R11A.3 10.3 s later (real time)", later);
    expect(later.opacity).toBe(0);
    const [start, before, atTen] = [await emberAt(page, 0), await emberAt(page, 9_000), await emberAt(page, 10_000)];
    console.log("R11A.3 seeked opacity at 0, 9 and 10 s", { start, before, atTen });
    expect(start).toBe(1);
    expect(before).toBeGreaterThan(0);
    expect(atTen).toBe(0);
    // The page's clock moving on does not bring it back.
    await page.clock.runFor(60_000);
    expect((await readEmber(page)).attr).toBe("on");
  } finally { await app.close(); }
});

test("R11A.4: a reload 2 s after the end shows no ember, and reduced motion shows none after a live burn-out", async ({ browser }) => {
  const reload = await openScene(browser, { name: "burned-out-2s", state: FIXTURES.burnedOut.state, now: T0 + 25 * MIN + 2_000 }, { viewport: { width: 1280, height: 800 } });
  try {
    const seen = await readEmber(reload.page);
    console.log("R11A.4 reload", seen);
    expect(seen).toMatchObject({ attr: "off", opacity: 0, animations: [] });
  } finally { await reload.close(); }

  const still = await openScene(browser, FIXTURES.litLastMinute, { viewport: { width: 1280, height: 800 }, reducedMotion: true });
  try {
    await still.page.clock.runFor(30_100);
    await expect(still.page.locator("#scene")).toHaveAttribute("data-phase", "burned-out");
    const seen = await readEmber(still.page);
    console.log("R11A.4 reduced motion", seen);
    expect(seen.opacity).toBe(0);
    expect(seen.animations).toEqual([]);
  } finally { await still.close(); }
});
