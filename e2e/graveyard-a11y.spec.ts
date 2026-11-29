// E6: the accessibility tree, the focus indicator and the text contrast of the ghosts and the graveyard
// (ghosts-and-graveyard R4.14, R6.19, R7, R9.14, R10.1, R11.15 to R11.17; tasks 25.1 and 25.2).
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { STRINGS } from "../src/strings";
import {
  DAY,
  T0,
  graveyardFixture,
  largeHistory,
  liveTexts,
  openGraveyardApp,
  openView,
  press,
  readGhosts,
  settle,
  smallHistory,
  stageOf,
  storedState,
  toPage,
  viewOf,
  withDistractions,
} from "./graveyard-fixtures";
import type { Rect } from "./graveyard-fixtures";
import { colourAt } from "./scene-fixtures";
import { luminance as lum, ratio as ratioOf, rgbAt } from "./room-art-fixtures";

test.describe.configure({ mode: "parallel" });

/** "<day> <month>" of an instant in the browser's own calendar. */
const dateOf = (page: Page, t: number): Promise<string> =>
  page.evaluate(
    ({ t, months }) => {
      const d = new Date(t);
      return `${d.getDate()} ${months[d.getMonth()] ?? ""}`;
    },
    { t, months: [...STRINGS.graveyard.months] },
  );

// The small history's two days end at noon, two days and one day before the session of the fixtures (see graveyard-fixtures.ts).
const NOON = T0 - 8 * 60 * 60_000;

// --- 25.1: the tree ----------------------------------------------------------------

test.describe("E6: the accessibility tree of the view (ariaSnapshot)", () => {
  test("small history: heading, two named groups, each Item a button with its name and its description, the return button", async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-small", "idle", smallHistory) });
    try {
      const { page } = app;
      const d0 = await dateOf(page, NOON - 2 * DAY);
      const d1 = await dateOf(page, NOON - DAY);
      await openView(page);
      // Hand-written from the fixture: stones are the two snuffed entries, newest first; the Shelf has one stub per day, newest day first.
      const expected = [
        "- /children: deep-equal",
        `- heading "${STRINGS.graveyard.title}" [level=2]`,
        `- group "${STRINGS.graveyard.graveyardLabel}":`,
        `  - button "Unnamed watch, ${d1}": ${d1} Unnamed watch`,
        `  - text: "Here lies an unnamed watch. ${d1}. Length: 15 minutes. Distractions: 0. Time away: 0 seconds"`,
        `  - button "Write the report, ${d0}": ${d0} Write the report`,
        `  - text: "Here lies \\"Write the report\\". ${d0}. Length: 25 minutes. Distractions: 2. Time away: 1 minute 30 seconds"`,
        `- group "${STRINGS.graveyard.shelfLabel}":`,
        `  - paragraph: ${d1}`,
        `  - button "Unnamed watch, ${d1}"`,
        `  - text: "Burned to the end: an unnamed watch. ${d1}. Length: 25 minutes. Distractions: 0. Time away: 0 seconds"`,
        `  - paragraph: ${d0}`,
        `  - button "Review the draft, ${d0}"`,
        `  - text: "Burned to the end: Review the draft. ${d0}. Length: 50 minutes. Distractions: 1. Time away: 20 seconds"`,
        `- button "${STRINGS.graveyard.back}"`,
      ].join("\n");
      await expect(page.locator("#graveyard")).toMatchAriaSnapshot(expected);
      // The description is in the tree whether or not a card is shown: the card itself is aria-hidden and changes nothing.
      expect(await page.locator("#graveyard-card").isVisible()).toBe(true);
      await press(page, "Escape");
      expect(await page.locator("#graveyard-card").isVisible()).toBe(false);
      await expect(page.locator("#graveyard")).toMatchAriaSnapshot(expected);
      // Each Item names its description with aria-describedby.
      for (const item of await page.locator("#graveyard button.item").all()) {
        const descId = await item.getAttribute("aria-describedby");
        expect(descId).not.toBeNull();
        await expect(page.locator(`[id="${descId ?? ""}"]`)).toHaveCount(1);
      }
    } finally {
      await app.close();
    }
  });

  test("large history: ten stones, three days, the Count_Lines as text, no listbox, option or grid", async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-large", "idle", largeHistory) });
    try {
      const { page } = app;
      await openView(page);
      const snuffed = largeHistory.filter((e) => e.outcome === "snuffed").length;
      const tree = await page.locator("#graveyard").ariaSnapshot();
      for (const role of ["listbox", "option", "grid", "gridcell", "row"]) expect(tree).not.toMatch(new RegExp(`^\\s*- ${role}\\b`, "m"));
      const stonesTree = await page.getByRole("group", { name: STRINGS.graveyard.graveyardLabel }).ariaSnapshot();
      const shelfTree = await page.getByRole("group", { name: STRINGS.graveyard.shelfLabel }).ariaSnapshot();
      expect(stonesTree.match(/^\s*- button /gm)).toHaveLength(10);
      expect(stonesTree.match(/^\s*- text: /gm)).toHaveLength(10);
      expect(stonesTree).toContain(`- paragraph: ${snuffed - 10} older stones out of sight`);
      expect(shelfTree.match(/^\s*- paragraph: \d+ \w+$/gm)).toHaveLength(3);
      expect(shelfTree).toMatch(/- paragraph: \d+ older days out of sight/);
      await expect(page.locator("#graveyard")).toMatchAriaSnapshot(
        [`- heading "${STRINGS.graveyard.title}" [level=2]`, `- group "${STRINGS.graveyard.graveyardLabel}"`, `- group "${STRINGS.graveyard.shelfLabel}"`, `- button "${STRINGS.graveyard.back}"`].join("\n"),
      );
    } finally {
      await app.close();
    }
  });

  test("empty history: the two empty-state lines and no button but the return control", async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-empty", "idle", []) });
    try {
      const { page } = app;
      await openView(page);
      await expect(page.locator("#graveyard")).toMatchAriaSnapshot(
        [
          "- /children: deep-equal",
          `- heading "${STRINGS.graveyard.title}" [level=2]`,
          `- group "${STRINGS.graveyard.graveyardLabel}":`,
          `  - paragraph: ${STRINGS.graveyard.noStones}`,
          `- group "${STRINGS.graveyard.shelfLabel}":`,
          `  - paragraph: ${STRINGS.graveyard.noStubs}`,
          `- button "${STRINGS.graveyard.back}"`,
        ].join("\n"),
      );
    } finally {
      await app.close();
    }
  });

  for (const phase of ["idle", "lit", "paused", "burned-out", "snuffed"] as const) {
    const usable = phase === "idle" || phase === "burned-out" || phase === "snuffed";
    test(`${phase}: the Door is ${usable ? "a button" : "absent from the tree"} in the room`, async ({ browser }) => {
      const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`${phase}-small`, phase, smallHistory) });
      try {
        const { page } = app;
        const tree = await page.locator("#graveyard").ariaSnapshot();
        if (usable) expect(tree.trim()).toBe(`- button "${STRINGS.graveyard.door}"`);
        else expect(tree.trim()).toBe("");
      } finally {
        await app.close();
      }
    });
  }

  test("the live log gets exactly one line on open and one on leave", async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("snuffed-small", "snuffed", smallHistory) });
    try {
      const { page } = app;
      const before = (await liveTexts(page)).length;
      await openView(page);
      await press(page, "ArrowRight");
      await press(page, "Tab");
      expect((await liveTexts(page)).slice(before)).toEqual([STRINGS.graveyard.announceOpen]);
      await page.locator("#graveyard-back").click();
      await settle(page);
      expect(await viewOf(page)).toBe("room");
      expect((await liveTexts(page)).slice(before)).toEqual([STRINGS.graveyard.announceOpen, STRINGS.graveyard.announceLeave]);
    } finally {
      await app.close();
    }
  });

  const LABEL_CASES = [
    { name: "0", n: 0, settings: undefined },
    { name: "1", n: 1, settings: undefined },
    { name: "3", n: 3, settings: undefined },
    { name: "14 (over G)", n: 14, settings: undefined },
    { name: "3 with ghosts off", n: 3, settings: JSON.stringify({ v: 1, sound: true, ghosts: false, defaultLength: 25 }) },
    { name: "21 with ghosts off (over G)", n: 21, settings: JSON.stringify({ v: 1, sound: true, ghosts: false, defaultLength: 25 }) },
  ] as const;
  for (const c of LABEL_CASES) {
    test(`the scene label gives the exact count: ${c.name}`, async ({ browser }) => {
      const app = await openGraveyardApp(browser, { fixture: withDistractions(c.n, "lit"), ...(c.settings === undefined ? {} : { settings: c.settings }) });
      try {
        const { page } = app;
        const words = c.n === 1 ? "1 distraction" : `${c.n} distractions`;
        await expect(page.locator("#scene")).toHaveAttribute("aria-label", `${STRINGS.scene.steady} ${words}.`);
        const drawn = (await readGhosts(page)).ghosts.length;
        expect(drawn).toBe(c.settings === undefined ? Math.min(c.n, 12) : 0);
        const state = await storedState(page);
        expect(state.phase === "lit" ? state.session.distractions : -1).toBe(c.n);
      } finally {
        await app.close();
      }
    });
  }
});

// --- 25.2: the focus indicator and the contrast ------------------------------------------

type Rgb = [number, number, number];
const luminance = ([r, g, b]: Rgb): number => {
  const ch = (v: number): number => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: Rgb, b: Rgb): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
const parseRgb = (css: string): Rgb => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  if (m === null) throw new Error(`not a colour: ${css}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};
const IVORY: Rgb = [0xef, 0xe6, 0xcf];

/** The computed outline of the focused element, and its rectangle. */
const focusRing = (page: Page): Promise<{ id: string; width: string; style: string; color: string; offset: string; rect: Rect }> =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { id: el.id, width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset, rect: { x: r.x, y: r.y, w: r.width, h: r.height } };
  });

/**
 * The ring against what is next to it, below the element's lower edge at its middle: a 1 px column of 8 single pixels from the edge.
 * Rows 0 to 2 are the 3 px gap of the offset (the background the ring stands on), rows 3 to 5 the 3 px ring. Returns the contrast of
 * the brightest ring pixel against the gap pixel next to the element (row 1), with both read as single pixels, not averaged.
 */
async function ringContrast(page: Page, rect: Rect): Promise<{ ratio: number; ring: Rgb; gap: Rgb }> {
  const x = Math.round(rect.x + rect.w / 2);
  const y = Math.round(rect.y + rect.h);
  const png = await page.screenshot({ clip: { x, y, width: 1, height: 8 }, animations: "disabled" });
  const px = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(bitmap, 0, 0);
    const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return Array.from({ length: canvas.height }, (_, i) => [d[4 * i] ?? 0, d[4 * i + 1] ?? 0, d[4 * i + 2] ?? 0]);
  }, png.toString("base64"));
  const rows = px as Rgb[];
  const gap = rows[1] ?? [0, 0, 0];
  const ring = rows.slice(3, 6).reduce((a, b) => (luminance(b) > luminance(a) ? b : a));
  return { ratio: contrast(ring, gap), ring, gap };
}
/**
 * night-and-graveyard R12.10: the focused Item has no rectangle outline; it shows an outline that follows its shape. Read across the
 * outline as single pixels on a horizontal line: for a stone from 12 px outside its face's left edge to 12 px inside, at the face's
 * middle; for a stub from 12 px left of its wax to the wax. The brightest run (the ivory stroke) must be at least 2 px wide and at least
 * 3:1 against the darkest pixel within 4 px of it on each side (what is next to it). Forced colours: the system ring shows instead.
 */
async function checkShaped(page: Page, kind: "stone" | "stub", width: number): Promise<void> {
  await page.mouse.move(0, 0);
  const seen = await page.evaluate((k) => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    // The view's one ring (owner correction 1, round 4): on this item, a line whose visible half lies outside the outline.
    const ring = document.querySelector("#graveyard .item-ring") as Element;
    const common = { cls: el.className, outline: cs.outlineStyle, shown: getComputedStyle(ring).display, on: ring.getAttribute("data-for") === el.id,
      line: getComputedStyle(ring.querySelector(".ring-line") as Element).strokeWidth };
    if (k === "stone") {
      const art = getComputedStyle(el, "::before");
      return { ...common, x: r.x + parseFloat(art.left), y: r.y + parseFloat(art.top) + parseFloat(art.height) * 0.62 };
    }
    const wax = (el.querySelector(".stub-wax") as HTMLElement).getBoundingClientRect();
    return { ...common, x: wax.x, y: wax.y + wax.height / 2 };
  }, kind);
  expect(seen.cls).toContain(kind);
  expect(seen.outline, `${kind}: no rectangle outline`).toBe("none");
  expect(seen.shown).not.toBe("none");
  expect(seen.on, `${kind}: the ring is on the focused item`).toBe(true);
  // A 6 px stroke clipped to the outside of the outline: 3 px of it show.
  expect(parseFloat(seen.line) / 2).toBeGreaterThanOrEqual(2);
  const png = await page.screenshot({ animations: "disabled" });
  const xs = Array.from({ length: kind === "stone" ? 25 : 13 }, (_, i) => Math.round(seen.x) - 12 + i);
  const row: [number, number, number][] = xs.map((x) => rgbAt(png, x, Math.round(seen.y)));
  const ls = row.map((c) => lum(c));
  const top = Math.max(...ls), peak = ls.indexOf(top);
  const bright = ls.filter((l) => l >= top * 0.6).length;
  const near = (from: number, to: number): number => Math.min(...ls.slice(Math.max(0, from), Math.max(0, to)));
  const darkL = Math.min(near(peak - 6, peak - 1), near(peak + 2, peak + 7));
  const reading = ratioOf(row[peak] ?? [0, 0, 0], row[ls.indexOf(darkL)] ?? [0, 0, 0]);
  const dark = row[ls.indexOf(darkL)];
  console.log(`SHAPED ${width} ${kind} peak ${JSON.stringify(row[peak])} next ${JSON.stringify(dark)} ratio ${reading.toFixed(2)} bright px ${bright}`);
  expect(reading, `${kind} outline against what is next to it`).toBeGreaterThanOrEqual(3);
  expect(bright, `${kind} outline width in px`).toBeGreaterThanOrEqual(2);
  await page.emulateMedia({ forcedColors: "active" });
  const forced = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement as Element); return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) }; });
  expect(forced.style, `${kind} in forced colours`).toBe("solid");
  expect(forced.width).toBeGreaterThanOrEqual(2);
  await page.emulateMedia({ forcedColors: "none" });
}

test.describe("E6: the focus indicator", () => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 360, height: 640 },
  ]) {
    test(`the Door and the return control show the 3 px ivory ring, and a stone and a stub the shaped outline (R12.10), at least 3:1 (${viewport.width} x ${viewport.height})`, async ({ browser }) => {
      const app = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-small", "idle", smallHistory), viewport });
      try {
        const { page } = app;
        const check = async (id: string): Promise<void> => {
          await page.mouse.move(0, 0);
          const ring = await focusRing(page);
          expect(ring.id).toBe(id);
          expect(await page.evaluate(() => document.activeElement?.matches(":focus-visible"))).toBe(true);
          expect({ width: ring.width, style: ring.style, offset: ring.offset }, id).toEqual({ width: "3px", style: "solid", offset: "3px" });
          expect(parseRgb(ring.color), id).toEqual(IVORY);
          const measured = await ringContrast(page, ring.rect);
          expect(measured.ratio, `${id}: ring ${JSON.stringify(measured.ring)} against the gap ${JSON.stringify(measured.gap)}`).toBeGreaterThanOrEqual(3);
          console.log(`RING ${viewport.width} ${id} ${measured.ratio.toFixed(2)} ring ${JSON.stringify(measured.ring)} gap ${JSON.stringify(measured.gap)}`);
        };
        // The Door, by Tab from the start of the page (length, intent, Light, the Door). Owner correction, 2026-11-28 (room-furniture
        // R1.12): its focus line is its own ivory border on the drawn Door's edge, open at the foot, at least 3 px; no outline. Its 3:1 against
        // the wall is measured from pixels in e2e/door.spec.ts.
        for (let i = 0; i < 4; i++) await press(page, "Tab");
        await page.mouse.move(0, 0);
        const door = await page.evaluate(() => {
          const el = document.activeElement as Element, cs = getComputedStyle(el);
          return { id: el.id, focus: el.matches(":focus-visible"), outline: cs.outlineStyle, colour: cs.borderLeftColor, top: cs.borderTopColor,
            width: parseFloat(cs.borderLeftWidth), bottom: parseFloat(cs.borderBottomWidth) };
        });
        expect(door).toMatchObject({ id: "door", focus: true, outline: "none", bottom: 0 });
        expect(parseRgb(door.colour)).toEqual(IVORY);
        expect(door.top).toBe(door.colour);
        expect(door.width).toBeGreaterThanOrEqual(3);
        // An Item: the view opens on the first stone (with g: Enter is the room's Light key). Items show the shaped outline of
        // night-and-graveyard R12.10 instead of the rectangle; the Door and the return control keep the ring checked above.
        await openView(page);
        expect(await viewOf(page)).toBe("graveyard");
        await press(page, "Escape"); // the card covers what lies above the stone; hide it to read the outline's surroundings
        await checkShaped(page, "stone", viewport.width);
        // A Stub, then the return control.
        await press(page, "Tab");
        await checkShaped(page, "stub", viewport.width);
        await press(page, "Tab");
        await check("graveyard-back");
      } finally {
        await app.close();
      }
    });
  }
});

test.describe("E6: text contrast from the computed colours against the real backgrounds", () => {
  test("Item text, Count_Lines, empty lines and card text meet 4.5:1 and match the figures of contrast.test.ts (L11 as amended by D15, D16)", async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-large", "idle", largeHistory) });
    try {
      const { page } = app;
      await openView(page);
      const read = (selector: string) =>
        page.evaluate((s) => {
          const el = document.querySelector(s);
          if (el === null) throw new Error(`no ${s}`);
          const r = el.getBoundingClientRect();
          return { color: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor, rect: { x: r.x, y: r.y, w: r.width, h: r.height } };
        }, selector);
      // Q55: the Place replaced the uniform panel; measure each affected text against its real neighbours.
      const worstBacking=async(selector:string):Promise<number>=>{
        const stage=await stageOf(page);
        const readings=await page.locator(selector).evaluateAll(els=>els.filter(el=>el.checkVisibility()).map(el=>{const r=el.getBoundingClientRect();return {color:getComputedStyle(el).color,rect:{x:r.x,y:r.y,w:r.width,h:r.height},name:el.textContent};}));
        expect(readings.length,selector).toBeGreaterThan(0);
        let worstOverall=Infinity;
        for(const {rect:r,color,name} of readings){
          const xs=[r.x-3,r.x+r.w/2,r.x+r.w+3],ys=[r.y-3,r.y+r.h/2,r.y+r.h+3];
          const points=[[xs[0],ys[0]],[xs[1],ys[0]],[xs[2],ys[0]],[xs[2],ys[1]],[xs[2],ys[2]],[xs[1],ys[2]],[xs[0],ys[2]],[xs[0],ys[1]]] as [number,number][];
          let worst={ratio:Infinity,pixel:[0,0]};
          for(const [x,y] of points){
            // On landscape the Place runs edge to edge, and the shelf's Count_Line may stand right of the stand, past the stage
            // (owner correction 3, round 4): every sample stays inside the viewport.
            expect(x).toBeGreaterThanOrEqual(0);expect(x).toBeLessThanOrEqual((page.viewportSize()?.width??0));
            expect(y).toBeGreaterThanOrEqual(stage.oy);expect(y).toBeLessThanOrEqual(stage.oy+1000*stage.scale);
            const ratio=contrast(parseRgb(color),await colourAt(page,x,y));if(ratio<worst.ratio)worst={ratio,pixel:[x,y]};
          }
          console.log(`CONTRAST Q55 ${name}: worst ${worst.ratio.toFixed(3)} at ${worst.pixel.join(",")}`);
          expect(worst.ratio,`${selector} ${name} at ${worst.pixel}`).toBeGreaterThanOrEqual(4.5);
          worstOverall=Math.min(worstOverall,worst.ratio);
        }
        return worstOverall;
      };
      const stone = await read("#graveyard-stones button.item");
      const facePx = await colourAt(page, stone.rect.x + stone.rect.w / 2, stone.rect.y + stone.rect.h * 0.85); // below the two text lines


      const stoneText = contrast(parseRgb((await read("#graveyard-stones .stone-date")).color), facePx);
      expect(stoneText).toBeGreaterThanOrEqual(4.5);

      const countLine = await worstBacking("#graveyard-stones-count, #graveyard-shelf-count");
      const dayLabel = await worstBacking("#graveyard-shelf .day-label");
      // The stone's existing card draws on the opaque plaque.
      await press(page, "ArrowRight");
      const card = await read("#graveyard-card");
      expect(parseRgb(card.bg)).toEqual([0x24, 0x27, 0x37]);
      const cardText = contrast(parseRgb(card.color), parseRgb(card.bg));
      expect(cardText).toBeGreaterThanOrEqual(4.5);
      // The return control: the same warm fill (D17).
      expect(parseRgb((await read("#graveyard-back")).bg)).toEqual([0x1a, 0x13, 0x0d]);
      console.log(`CONTRAST stone text ${stoneText.toFixed(2)} | Count_Line ${countLine.toFixed(2)} | day label ${dayLabel.toFixed(2)} | card ${cardText.toFixed(2)}`);
    } finally {
      await app.close();
    }
    // The empty-state lines.
    const empty = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-empty", "idle", []) });
    try {
      const { page } = empty;
      await openView(page);
      const color = await page.evaluate(() => getComputedStyle(document.querySelector("#graveyard-stones .empty") as Element).color);
      const box = toPage({ x: 590, y: 795, w: 0, h: 0 }, await stageOf(page));
      const c = contrast(parseRgb(color), await colourAt(page, box.x, box.y));
      expect(c).toBeGreaterThanOrEqual(4.5);
      console.log(`CONTRAST empty line ${c.toFixed(2)}`);
    } finally {
      await empty.close();
    }
  });

  for (const phase of ["lit", "burned-out", "snuffed"] as const) {
    test(`the Overflow_Mark is ivory and at least 4.5:1 against the room around it (${phase})`, async ({ browser }) => {
      const app = await openGraveyardApp(browser, { fixture: withDistractions(21, phase) });
      try {
        const { page } = app;
        const mark = (await readGhosts(page)).mark;
        expect(mark.shown).toBe(true);
        const fill = await page.evaluate(() => getComputedStyle(document.querySelector("#ghost-root .overflow") as Element).fill);
        expect(parseRgb(fill)).toEqual(IVORY);
        const r = mark.rect;
        expect(r).not.toBeNull();
        if (r === null) return;
        // The room just left, right, above and below the text box; the lowest contrast of the four counts.
        const around = [
          await colourAt(page, r.x - 3, r.y + r.h / 2),
          await colourAt(page, r.x + r.w + 3, r.y + r.h / 2),
          await colourAt(page, r.x + r.w / 2, r.y - 3),
          await colourAt(page, r.x + r.w / 2, r.y + r.h + 3),
        ];
        const worst = Math.min(...around.map((px) => contrast(IVORY, px)));
        console.log(`CONTRAST Overflow_Mark (${phase}) worst ${worst.toFixed(2)} against ${JSON.stringify(around)}`);
        expect(worst).toBeGreaterThanOrEqual(4.5);
      } finally {
        await app.close();
      }
    });
  }
});
