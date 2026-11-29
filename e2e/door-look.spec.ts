/* eslint-disable @typescript-eslint/no-non-null-assertion */
// night-and-graveyard owner correction 1: the drawn Door's look, measured on lit pixels (interface hidden, the room art only):
// the iron bar against the planks, and the Door (stone arch and planks) against the wall beside it. The numbers are printed for the report.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { FIXTURES, VIEWPORTS, openScene } from "./scene-fixtures";
import { hideInterface, ratio, rgbAt, roomToPx } from "./room-art-fixtures";
import type { Colour } from "./room-art-fixtures";

const PHASES = [["idle", FIXTURES.idle], ["lit-start", FIXTURES.litStart], ["lit-half", FIXTURES.litHalf], ["paused", FIXTURES.paused]] as const;
const SIZES = [["1280x800", VIEWPORTS.desktop], ["360x640", VIEWPORTS.phone]] as const;

const mean = (colours: Colour[]): Colour => [0, 1, 2].map((i) => colours.reduce((a, c) => a + c[i]!, 0) / colours.length) as Colour;
const hex = (c: Colour): string => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** The mean of the pixels in a box given in room units (a pixel box of at least 2 by 2). */
function boxMean(png: Buffer, w: number, h: number, x0: number, y0: number, x1: number, y1: number): Colour {
  const a = roomToPx(w, h, x0, y0), b = roomToPx(w, h, x1, y1), out: Colour[] = [];
  for (let y = Math.round(a.y); y <= Math.max(Math.round(b.y), Math.round(a.y) + 1); y++) {
    for (let x = Math.round(a.x); x <= Math.max(Math.round(b.x), Math.round(a.x) + 1); x++) out.push(rgbAt(png, x, y));
  }
  return mean(out);
}

async function shot(page: Page): Promise<Buffer> {
  await hideInterface(page);
  return page.screenshot({ animations: "disabled" });
}

for (const [sizeName, viewport] of SIZES) {
  for (const [phaseName, fixture] of PHASES) {
    test(`${phaseName} at ${sizeName}: the bar and the Door against what is next to them`, async ({ browser }, testInfo) => {
      const scene = await openScene(browser, fixture, { viewport });
      try {
        const { width: w, height: h } = viewport;
        // A close-up of the whole page as a user sees it (interface on), kept in the test output for the reviewer.
        const a = roomToPx(w, h, 0, 634), b = roomToPx(w, h, 150, 894);
        await scene.page.screenshot({ path: testInfo.outputPath(`door-${phaseName}-${sizeName}.png`), clip: { x: Math.max(0, a.x), y: a.y, width: b.x - a.x, height: b.y - a.y } });
        const png = await shot(scene.page);
        const barred = phaseName === "lit-start" || phaseName === "lit-half" || phaseName === "paused";
        const bx = (x0: number, y0: number, x1: number, y1: number): Colour => boxMean(png, w, h, x0, y0, x1, y1);
        // The Door is 120 by 240 at {20, 644} (room-furniture D1, DOOR_WOOD in src/scene/setting.ts): planks 24 to 136 (28 wide, joints at
        // 52, 80, 108), fibre lines at x 30, 36, 58, 64, 86, 92, 114, 120. Samples sit in plank faces clear of the fibre and the hinges.
        const plankA = bx(40, 852, 44, 858), plankB = bx(70, 852, 74, 858), plankA2 = bx(96, 852, 100, 858);
        const planks = mean([plankA, plankB, plankA2]);
        // The wall beside the Door: left of it, right of it, and in the wall corner outside the arch, each a block face (mean of a small box).
        const walls = [bx(8, 784, 14, 790), bx(146, 784, 152, 790), bx(26, 650, 30, 654)];
        const wall = mean(walls);
        const ring = bx(21.5, 829, 23, 835); // the left jamb's stone, between two mortar courses
        const crown = bx(78, 645, 82, 648);   // the arch's keystone course, above the planks
        const result: Record<string, number | string> = {
          planks: hex(planks), wall: hex(wall), ring: hex(ring),
          planksVsWall: +ratio(planks, wall).toFixed(2), plankAVsWall: +ratio(plankA, wall).toFixed(2), plankBVsWall: +ratio(plankB, wall).toFixed(2),
          ringVsWall: +ratio(ring, wall).toFixed(2), crownVsWall: +ratio(crown, wall).toFixed(2),
        };
        // The Door against the wall by its best cross-boundary pair: the darkest and the lightest of the Door's parts against the wall.
        result["doorBestVsWall"] = +Math.max(...[plankA, plankB, ring, crown].map((c) => ratio(c, wall))).toFixed(2);
        if (barred) {
          // The bar is x 26 to 134, y 782 to 800 (brackets 26 to 40 and 120 to 134, latch plate x 90.6 to 119.4, y 786.4 to 813.6 since the
          // owner correction of 2026-11-28): body between the brackets and the latch; the second plank below sits right of the plate.
          const barBody = bx(46, 788, 62, 794), barBody2 = bx(66, 788, 84, 794);
          const above = [bx(70, 768, 74, 774), bx(96, 768, 100, 774)], below = [bx(70, 806, 74, 812), bx(124, 808, 128, 814)];
          result["barBody"] = hex(barBody);
          result["barVsPlankAbove"] = +Math.min(ratio(barBody, above[0]!), ratio(barBody2, above[1]!)).toFixed(2);
          result["barVsPlankBelow"] = +Math.min(ratio(barBody, below[0]!), ratio(barBody2, below[1]!)).toFixed(2);
          // The edge: the lightest row of pixels across the bar's top and bottom edge, against the bar body and against the plank.
          const top = roomToPx(w, h, 75, 782), bottom = roomToPx(w, h, 75, 800);
          let edge: Colour = barBody;
          for (const p of [top, bottom]) for (let dy = -2; dy <= 2; dy++) {
            const c = rgbAt(png, p.x, p.y + dy);
            if (c[0] + c[1] + c[2] > edge[0] + edge[1] + edge[2]) edge = c;
          }
          result["edgeVsBar"] = +ratio(edge, barBody).toFixed(2);
          result["edgeVsPlank"] = +Math.max(ratio(edge, above[0]!), ratio(edge, below[0]!)).toFixed(2);
          result["barOrEdgeVsPlank"] = Math.max(+result["barVsPlankAbove"], +result["barVsPlankBelow"], +result["edgeVsPlank"]);
        }
        console.log("DOORLOOK", sizeName, phaseName, JSON.stringify(result));
        // Measured floors (not the 3:1 target): the room is dark and the Door is lit only as the wall is, so the lit pixels of anything darker than
        // the planks stay near 1.5:1 at best (pure black on these planks is under 1.6). The floors below keep the bar and the arch from fading further;
        // the 3:1 state cue of the usable Door is the amber handle (the E6 test), and the barred state is the handle's absence plus this bar.
        expect(Number(result["doorBestVsWall"]), "the Door's best part against the wall").toBeGreaterThanOrEqual(1.1);
        if (barred) {
          expect(Number(result["barOrEdgeVsPlank"]), "the bar or its edge against the planks").toBeGreaterThanOrEqual(1.15);
          expect(Number(result["edgeVsBar"]), "the lighter iron edge against the bar").toBeGreaterThanOrEqual(1.25);
        }
        expect(await scene.page.locator(".w-bar").evaluate((e) => getComputedStyle(e).display !== "none")).toBe(barred);
      } finally {
        await scene.close();
      }
    });
  }
}
