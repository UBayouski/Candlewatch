/* eslint-disable @typescript-eslint/no-non-null-assertion */
// night-and-graveyard task 3.4: the graveyard's stone text (R1) and sizing and layout (R2) at the five reference viewports,
// for 0 to 10 stones. Geometry is checked against the pure rules in geometry.prop.test.ts; here the browser draws it.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { fitsOneLine } from "../src/graveyard/geometry";
import { moundTopAt } from "../src/graveyard/place";
import { STRINGS } from "../src/strings";
import type { HistoryEntry } from "../src/engine";
import { entryAt, graveyardFixture, openGraveyardApp, openView, press, stageOf, stoneHistory } from "./graveyard-fixtures";
import { MIN, T0 } from "./controls-fixtures";
import { fontsLoaded } from "./font-fixtures";
import { ratio, rgbAt } from "./room-art-fixtures";

// One test at a time: many 4K pages at once made Chromium fail to capture screenshots.
test.describe.configure({ mode: "default" });

const VIEWPORTS = [
  { name: "phone", width: 360, height: 640 },
  { name: "tall", width: 1470, height: 1390 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "wide", width: 1920, height: 1080 },
  { name: "4k", width: 3840, height: 2160 },
] as const;
const COUNTS = [0, 1, 2, 3, 4, 5, 6, 10] as const;

interface StoneRead {
  readonly id: string;
  readonly hit: { x: number; y: number; w: number; h: number };
  readonly intent: string;
  readonly wraps: boolean;
  readonly tw: number;
  readonly k: number;
  readonly dateCut: boolean;
  readonly intentCut: boolean;
  readonly textInside: boolean;
  /** The intent's size in room units, and per word: broken inside, and whether it fits the line at the smallest wrapped size. */
  readonly size: number;
  readonly words: readonly { readonly word: string; readonly broken: boolean; readonly fitsAtMin: boolean }[];
}

async function readStones(page: Page): Promise<StoneRead[]> {
  return page.locator("#graveyard-stones button.item").evaluateAll((nodes) => nodes.map((el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const art = getComputedStyle(el, "::before");
    const fx = r.x + parseFloat(art.left), fy = r.y + parseFloat(art.top), fw = parseFloat(art.width), fh = parseFloat(art.height);
    const date = el.querySelector<HTMLElement>(".stone-date")!, intent = el.querySelector<HTMLElement>(".stone-intent")!;
    const inside = (b: DOMRect) => b.x >= fx - 0.5 && b.right <= fx + fw + 0.5 && b.y >= fy - 0.5 && b.bottom <= fy + fh + 0.5;
    const wraps = el.hasAttribute("data-wrap-intent");
    // Real text metrics (owner correction 1): each word's rectangles, and its width at the smallest wrapped size (15.75 units).
    const u = parseFloat(getComputedStyle(el.closest("#graveyard") as Element).getPropertyValue("--u"));
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `400 ${15.75 * u}px "Alegreya Sans"`;
    const node = intent.firstChild as Text | null, text = intent.textContent ?? "";
    const words: { word: string; broken: boolean; fitsAtMin: boolean }[] = [];
    for (const m of text.matchAll(/\S+/g)) {
      const range = document.createRange();
      if (node) { range.setStart(node, m.index ?? 0); range.setEnd(node, (m.index ?? 0) + m[0].length); }
      const tops = new Set([...range.getClientRects()].map((b) => Math.round(b.top)));
      words.push({ word: m[0], broken: tops.size > 1, fitsAtMin: ctx.measureText(m[0]).width <= intent.clientWidth + 0.5 });
    }
    return {
      size: Number(s.getPropertyValue("--stone-is")), words,
      id: el.id, hit: { x: r.x, y: r.y, w: r.width, h: r.height }, intent: intent.textContent ?? "", wraps,
      tw: Number(s.getPropertyValue("--stone-tw")), k: Number(s.getPropertyValue("--stone-k")),
      dateCut: date.scrollWidth > date.clientWidth + 1,
      // A clamped line hides a whole line; the wrapped line box (14 units for 15.75-unit text) lets glyphs overflow it by a pixel or two.
      intentCut: wraps ? intent.scrollHeight > intent.clientHeight + parseFloat(getComputedStyle(intent).lineHeight) / 2 : intent.scrollWidth > intent.clientWidth + 1,
      textInside: inside(date.getBoundingClientRect()) && inside(intent.getBoundingClientRect()),
    };
  }));
}

for (const viewport of VIEWPORTS) for (const n of COUNTS) {
  test(`R1 and R2 at ${viewport.name} with ${n} stones`, async ({ browser }) => {
    test.setTimeout(90_000);
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`idle-${n}`, "idle", stoneHistory(n)), viewport: { width: viewport.width, height: viewport.height } });
    try {
      const { page } = app;
      await openView(page);
      // With no stone the focus is on the return control and no card shows; Escape would leave the view.
      if (n > 0) await press(page, "Escape");
      await fontsLoaded(page);
      const stage = await stageOf(page);
      const stones = await readStones(page);
      expect(stones).toHaveLength(n);
      const unnamedCut: string[] = [];
      for (const s of stones) {
        // R2.3: at least 44 CSS px, inside the viewport.
        expect(Math.min(s.hit.w, s.hit.h), s.id).toBeGreaterThanOrEqual(44 - 0.01);
        expect(s.hit.x).toBeGreaterThanOrEqual(-0.5);
        expect(s.hit.x + s.hit.w).toBeLessThanOrEqual(viewport.width + 0.5);
        // R1.1 as amended: the date and one intent line on every face; the date is never cut (the widest date is 2.83 em).
        expect(s.textInside, `${s.id} text inside its face`).toBe(true);
        expect(s.dateCut, `${s.id} date cut`).toBe(false);
        // R1.3: an intent that fits one line by the pure rule shows whole.
        if (!s.wraps && fitsOneLine(s.intent, s.tw, s.size)) expect(s.intentCut, `${s.id} "${s.intent}" cut`).toBe(false);
        // Owner correction 1: no word breaks inside unless it alone is wider than the line at the smallest size (real metrics).
        for (const w of s.words) if (w.fitsAtMin) expect(w.broken, `${s.id}: "${w.word}" broken inside`).toBe(false);
        if (s.intent === STRINGS.graveyard.noIntent && s.intentCut) unnamedCut.push(s.id);
      }
      // R2.5: no two stone hit rectangles overlap.
      for (let i = 0; i < stones.length; i++) for (const b of stones.slice(i + 1)) {
        const a = stones[i]!.hit;
        const gap = Math.max(b.hit.x - (a.x + a.w), a.x - (b.hit.x + b.hit.w), b.hit.y - (a.y + a.h), a.y - (b.hit.y + b.hit.h));
        expect(gap).toBeGreaterThanOrEqual(4 * stage.scale - 0.5);
      }
      // R2.12: the return control shows its label inside an 80 x 40 face and has a 44 px target.
      const back = await page.locator("#graveyard-back").evaluate((el) => {
        const text = el.querySelector<HTMLElement>(".back-text")!, after = getComputedStyle(el, "::after"), r = el.getBoundingClientRect();
        const t = text.getBoundingClientRect();
        return { text: text.textContent, visible: text.checkVisibility(), inside: t.x >= r.x && t.right <= r.right + 0.5 && t.y >= r.y && t.bottom <= r.bottom + 0.5,
          cut: text.scrollWidth > text.clientWidth + 1, hit: { w: parseFloat(after.width), h: parseFloat(after.height) }, bottom: r.bottom };
      });
      expect(back).toMatchObject({ text: STRINGS.graveyard.back, visible: true, inside: true, cut: false });
      expect(Math.min(back.hit.w, back.hit.h)).toBeGreaterThanOrEqual(44);
      expect(back.bottom).toBeLessThanOrEqual(stage.oy + 900 * stage.scale + 0.5);
      // R2.7: the stand stands under the stubs, and a stub's wax keeps 3:1 against the board behind it (R12.4).
      await expect(page.locator("#graveyard .place .p-stand")).toHaveCount(1);
      // The last stub: with no stone the view opens on the first stub, whose focus glow would stand beside its wax.
      const stub = await page.locator("#graveyard-shelf .stub-wax").last().boundingBox();
      if (stub) {
        const png = await page.screenshot({ animations: "disabled" });
        const wax = rgbAt(png, stub.x + stub.width / 2, stub.y + stub.height * 0.7);
        const beside = rgbAt(png, stub.x - 4, stub.y + stub.height * 0.7);
        const reading = ratio(wax, beside);
        console.log("R2.7 stub wax / stand", viewport.name, n, reading.toFixed(2));
        expect(reading).toBeGreaterThanOrEqual(3);
      }
      console.log("R1.6", viewport.name, n, "placeholder stones cut", unnamedCut.length, "of", stones.filter((s) => s.intent === STRINGS.graveyard.noIntent).length);
    } finally { await app.close(); }
  });
}

// R1.6: "Unnamed watch" shows in full, never broken inside a word, on every stone at every k and reference viewport (owner
// correction 1: the face is fitted to its intent, and the text sizes between 1 and k times today's).
test("R1.6: the placeholder shows in full on every stone", async ({ browser }) => {
  test.setTimeout(600_000);
  const cut: string[] = [];
  let total = 0;
  for (const viewport of VIEWPORTS) for (const n of COUNTS.filter((c) => c > 0)) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`idle-${n}`, "idle", stoneHistory(n)), viewport: { width: viewport.width, height: viewport.height } });
    try {
      await openView(app.page);
      await fontsLoaded(app.page);
      for (const s of await readStones(app.page)) if (s.intent === STRINGS.graveyard.noIntent) {
        total++;
        if (s.intentCut || s.words.some((w) => w.broken)) cut.push(`${viewport.name} n${n} ${s.id}`);
      }
    } finally { await app.close(); }
  }
  console.log("R1.6 placeholder cut", cut.length, "of", total);
  expect(cut, `${cut.length} of ${total} placeholder stones cut`).toEqual([]);
});

// Owner correction 1: a 9-letter word ("Inventory", 3.69 em) fits the narrowest wrapped line (62 units at 15.75 units), so it never
// breaks inside, at any k or reference viewport; measured with the browser's own metrics.
test("a 9-letter word never breaks inside", async ({ browser }) => {
  test.setTimeout(600_000);
  const broken: string[] = [];
  let seen = 0;
  for (const viewport of VIEWPORTS) for (const n of [1, 3, 4, 6, 10]) {
    const history = stoneHistory(n).map((e, i) => (e.outcome === "snuffed" ? { ...e, intent: i % 2 ? "Inventory" : "Inventory of the lamp room" } : e));
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`idle-word-${n}`, "idle", history), viewport: { width: viewport.width, height: viewport.height } });
    try {
      await openView(app.page);
      await fontsLoaded(app.page);
      for (const s of await readStones(app.page)) for (const w of s.words) if (w.word === "Inventory") {
        seen++;
        expect(w.fitsAtMin, `${viewport.name} n${n} ${s.id}`).toBe(true);
        if (w.broken) broken.push(`${viewport.name} n${n} ${s.id}`);
      }
    } finally { await app.close(); }
  }
  console.log("9-letter word", seen, "stones, broken", broken.length);
  expect(seen).toBeGreaterThan(0);
  expect(broken).toEqual([]);
});

// Owner correction C, Batch 1 round 5: one card layout. Every stone of these histories carries the same card content, so the cards
// opened from n = 2, 5 and 10 stones are the same width within 1 CSS px; and every card, a stub's too, is as wide as a fresh copy of
// itself that no placement touched (fitted to its content, never stretched).
const sameCard = (n: number): HistoryEntry[] => [
  ...Array.from({ length: n }, (_, i) => entryAt({ endedAt: T0 - 9 * 60 * MIN - (n - i) * MIN, outcome: "snuffed", lengthMin: 25, intent: "Mend the lamp", distractions: 1, timeAwayMs: 30_000 })),
  entryAt({ endedAt: T0 - 8 * 60 * MIN, outcome: "burned-out", lengthMin: 25, intent: "Read the log", distractions: 0, timeAwayMs: 0 }),
].sort((a, b) => a.endedAt - b.endedAt);

/** The shown card's width, and the width of an unplaced copy of it, in CSS px. */
const cardWidths = (page: Page): Promise<{ shown: number; fresh: number }> => page.evaluate(() => {
  const card = document.getElementById("graveyard-card") as HTMLElement;
  const copy = card.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  for (const name of ["--x", "--y", "--w", "--h"]) copy.style.removeProperty(name);
  card.after(copy);
  const fresh = copy.getBoundingClientRect().width;
  copy.remove();
  return { shown: card.getBoundingClientRect().width, fresh };
});

for (const viewport of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 360, height: 640 }]) {
  test(`one card layout at ${viewport.width} x ${viewport.height}: the same content gives the same width from 2, 5 and 10 stones and a stub`, async ({ browser }) => {
    test.setTimeout(90_000);
    const widths: { from: string; w: number }[] = [];
    for (const n of [2, 5, 10]) {
      const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`same-card-${n}`, "idle", sameCard(n)), viewport });
      try {
        const { page } = app;
        await openView(page);
        // Every stone in turn, by the keyboard (the card follows the focus), then the stub.
        for (let i = 0; i < n; i++) {
          if (i > 0) await press(page, "ArrowRight");
          expect(await page.locator("#graveyard-card").isVisible(), `card for stone ${i} of ${n}`).toBe(true);
          const { shown, fresh } = await cardWidths(page);
          expect(Math.abs(shown - fresh), `stone ${i} of ${n}: as wide as its content`).toBeLessThanOrEqual(1);
          widths.push({ from: `stone ${i} of ${n}`, w: shown });
        }
        await press(page, "Tab");
        expect(await page.evaluate(() => document.activeElement?.classList.contains("stub"))).toBe(true);
        const stub = await cardWidths(page);
        expect(Math.abs(stub.shown - stub.fresh), `stub of ${n}: as wide as its content`).toBeLessThanOrEqual(1);
      } finally {
        await app.close();
      }
    }
    const ws = widths.map((x) => x.w);
    console.log(`CARD ${viewport.width} widths ${Math.min(...ws).toFixed(1)} to ${Math.max(...ws).toFixed(1)} over ${ws.length} stone cards`);
    expect(Math.max(...ws) - Math.min(...ws), JSON.stringify(widths)).toBeLessThanOrEqual(1);
  });
}

// Owner correction B, Batch 1 round 5 (costume review condition): the mound drawn in front of each stone matches the mound beside it,
// so the seated stone shows no foot, seam or brighter patch. Sampled 6k units below the ground line: at the stone's centre (the cap in
// front) and 6 units left of its face (the mound behind, beside the stone); both lie inside the mound.
for (const viewport of [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 360, height: 640 }]) {
  test(`the mound in front of each stone matches the mound beside it at ${viewport.width} x ${viewport.height}`, async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("seated-5", "idle", stoneHistory(5)), viewport });
    try {
      const { page } = app;
      await openView(page);
      await press(page, "Escape");
      const points = await page.locator("#graveyard-stones button.item").evaluateAll((nodes) => nodes.map((el) => {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el), art = getComputedStyle(el, "::before");
        const u = parseFloat(getComputedStyle(el.closest("#graveyard") as Element).getPropertyValue("--u"));
        const k = parseFloat(s.getPropertyValue("--stone-k")), h = parseFloat(s.getPropertyValue("--stone-h"));
        const x = r.x + parseFloat(art.left), w = parseFloat(art.width), ground = r.y + parseFloat(art.top) + h * u;
        return { front: [x + w / 2, ground + 6 * k * u], beside: [x - 6 * u, ground + 6 * k * u] };
      }));
      expect(points.length).toBe(5);
      const png = await page.screenshot({ animations: "disabled" });
      for (const [i, p] of points.entries()) {
        const front = rgbAt(png, Math.round(p.front[0] ?? 0), Math.round(p.front[1] ?? 0)), beside = rgbAt(png, Math.round(p.beside[0] ?? 0), Math.round(p.beside[1] ?? 0));
        const diff = Math.max(...front.map((c, j) => Math.abs(c - (beside[j] ?? 0))));
        console.log(`SEATED ${viewport.width} stone ${i} front ${JSON.stringify(front)} beside ${JSON.stringify(beside)} diff ${diff}`);
        expect(diff, `stone ${i}: the mound in front matches the mound beside it`).toBeLessThanOrEqual(8);
      }
    } finally {
      await app.close();
    }
  });
}

// Owner correction, Batch 1 round 7: the stone stands in the earth. Just outside each stone's left and right edges, over the 8 units
// above the mound line there, no pixel is darker than the ground beside the mound (30 units further out at the same height): no dark
// seam between the light rim and the mound, and no shadow between the stone's edge and the mound.
test("at 1920 x 1080 with two stones, nothing darker than the ground stands just outside a stone's edges above the mound", async ({ browser }) => {
  const viewport = { width: 1920, height: 1080 };
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("seated-2", "idle", stoneHistory(2)), viewport });
  try {
    const { page } = app;
    await openView(page);
    await press(page, "Escape");
    await press(page, "Tab"); // the focus (and its ring) moves to the shelf
    const stage = await stageOf(page);
    const faces = await page.locator("#graveyard-stones button.item").evaluateAll((nodes) => nodes.map((el) => {
      const r = el.getBoundingClientRect(), s = getComputedStyle(el), art = getComputedStyle(el, "::before");
      return { x: r.x + parseFloat(art.left), y: r.y + parseFloat(art.top), w: parseFloat(art.width), h: parseFloat(s.getPropertyValue("--stone-h")), k: parseFloat(s.getPropertyValue("--stone-k")) };
    }));
    expect(faces.length).toBe(2);
    const png = await page.screenshot({ animations: "disabled" });
    const lumOf = (c: readonly number[]): number => {
      const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * ch(c[0] ?? 0) + 0.7152 * ch(c[1] ?? 0) + 0.0722 * ch(c[2] ?? 0);
    };
    const toU = (px: number, o: number): number => (px - o) / stage.scale, toPx = (u: number, o: number): number => o + u * stage.scale;
    for (const [i, f] of faces.entries()) {
      const rect = { x: toU(f.x, stage.ox), y: toU(f.y, stage.oy), w: f.w / stage.scale, h: f.h };
      for (const side of ["left", "right"] as const) {
        const edgeU = side === "left" ? rect.x : rect.x + rect.w, line = moundTopAt(rect, f.k, edgeU);
        const xs = Math.round(toPx(edgeU, stage.ox) + (side === "left" ? -1.5 : 1.5)), xg = Math.round(toPx(edgeU + (side === "left" ? -30 : 30), stage.ox));
        let worst = Infinity, at = 0;
        for (let y = Math.round(toPx(line - 8, stage.oy)); y < Math.round(toPx(line, stage.oy)) - 1; y++) {
          const d = lumOf(rgbAt(png, xs, y)) - lumOf(rgbAt(png, xg, y));
          if (d < worst) { worst = d; at = y; }
        }
        console.log(`EDGE 1920 stone ${i} ${side}: worst luminance against the ground ${worst.toFixed(4)} at y ${at}`);
        expect(worst, `stone ${i}, ${side} edge, y ${at}: darker than the ground beside the mound`).toBeGreaterThanOrEqual(-0.0015);
      }
    }
  } finally {
    await app.close();
  }
});

// Owner correction, 2026-11-28 (night-and-graveyard R2.19, room-furniture task 13.9): the stone's face is not darker toward its foot.
// With four stones, the median luminance of the face over the 8 units just above the mound line is no lower than over a band higher up,
// and the light edge keeps 3:1 against the ground beside the mound (R12.4).
for (const viewport of [{ width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
  test(`R2.19: at ${viewport.width} x ${viewport.height} with four stones, the face just above the mound is no darker than the face higher up, and the edge keeps 3:1`, async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`foot-${viewport.width}`, "idle", stoneHistory(4)), viewport });
    try {
      const { page } = app;
      await openView(page);
      await press(page, "Escape");
      await press(page, "Tab"); // the focus (and its ring) moves to the shelf
      const stage = await stageOf(page);
      const faces = await page.locator("#graveyard-stones button.item").evaluateAll((nodes) => nodes.map((el) => {
        const r = el.getBoundingClientRect(), s = getComputedStyle(el), art = getComputedStyle(el, "::before");
        return { x: r.x + parseFloat(art.left), y: r.y + parseFloat(art.top), w: parseFloat(art.width), h: parseFloat(s.getPropertyValue("--stone-h")), k: parseFloat(s.getPropertyValue("--stone-k")) };
      }));
      expect(faces.length).toBe(4);
      const png = await page.screenshot({ animations: "disabled" });
      const lumOf = (c: readonly number[]): number => {
        const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * ch(c[0] ?? 0) + 0.7152 * ch(c[1] ?? 0) + 0.0722 * ch(c[2] ?? 0);
      };
      const toU = (px: number, o: number): number => (px - o) / stage.scale, toPx = (u: number, o: number): number => o + u * stage.scale;
      const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
      for (const [i, f] of faces.entries()) {
        const rect = { x: toU(f.x, stage.ox), y: toU(f.y, stage.oy), w: f.w / stage.scale, h: f.h };
        const line = moundTopAt(rect, f.k, rect.x + rect.w / 2);
        const band = (fromU: number, toUnits: number): number => {
          const lums: number[] = [];
          for (let y = Math.round(toPx(fromU, stage.oy)); y < Math.round(toPx(toUnits, stage.oy)); y++) {
            for (let x = Math.round(toPx(rect.x + rect.w * 0.3, stage.ox)); x < Math.round(toPx(rect.x + rect.w * 0.7, stage.ox)); x++) lums.push(lumOf(rgbAt(png, x, y)));
          }
          return median(lums);
        };
        const foot = band(line - 9, line - 1), higher = band(line - 9 - 0.45 * f.h, line - 1 - 0.45 * f.h);
        console.log(`FOOT ${viewport.width} stone ${i}: face above the mound ${foot.toFixed(4)}, face higher up ${higher.toFixed(4)}`);
        expect(foot, `stone ${i}: a darker band above the mound line`).toBeGreaterThanOrEqual(higher - 0.002);
        // The light edge against the ground beside the mound (3:1, R12.4): the brightest pixel in the stone's left edge at half height.
        const yMid = Math.round(toPx(rect.y + f.h * 0.5, stage.oy)), xEdge = toPx(rect.x, stage.ox);
        let rim: [number, number, number] = [0, 0, 0];
        for (let x = Math.floor(xEdge) - 1; x <= Math.ceil(xEdge) + 4; x++) { const c = rgbAt(png, x, yMid); if (lumOf(c) > lumOf(rim)) rim = c as [number, number, number]; }
        const ground = rgbAt(png, Math.round(toPx(rect.x - 30, stage.ox)), Math.round(toPx(line - 4, stage.oy))) as [number, number, number];
        console.log(`EDGE ${viewport.width} stone ${i}: ${ratio(rim, ground).toFixed(2)}:1`);
        expect(ratio(rim, ground)).toBeGreaterThanOrEqual(3);
      }
    } finally {
      await app.close();
    }
  });
}

// Owner correction, 2026-11-28 (night-and-graveyard R2.20): seen at 1x at about 2544 x 1258, at dawn, with stubs on three days. The stand's
// back is opaque (no ground detail shows through), nothing flat stands under the stubs, and the plank line is one continuous line.
test("R2.20: at 2544 x 1258 at dawn with stubs on three days, the stand is opaque, no flat strip lies under the stubs and the plank line is continuous", async ({ browser }) => {
  test.setTimeout(90_000);
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("shelf-dawn-3", "burned-out", stoneHistory(0, 3)), viewport: { width: 2544, height: 1258 } });
  try {
    const { page } = app;
    await openView(page);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const geo = await page.evaluate(() => {
      const box = (el: Element) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
      return { back: box(document.querySelector(".p-stand .s-back") as Element), boards: [...document.querySelectorAll(".p-board .b-top")].map(box) };
    });
    expect(geo.boards.length).toBe(3);
    const lum = (c: readonly number[]): number => {
      const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * ch(c[0] ?? 0) + 0.7152 * ch(c[1] ?? 0) + 0.0722 * ch(c[2] ?? 0);
    };
    const withGround = await page.screenshot({ animations: "disabled" });
    // (a) Hide everything drawn under the stand in the setting (the ground, pebbles, blades, mounds): the panel's pixels must not change.
    await page.evaluate(() => {
      for (let el = (document.querySelector(".p-stand") as Element).previousElementSibling; el; el = el.previousElementSibling) (el as SVGElement).style.setProperty("display", "none");
    });
    const withoutGround = await page.screenshot({ animations: "disabled" });
    let worst = 0, counted = 0;
    for (let y = Math.ceil(geo.back.y) + 2; y < geo.back.y + geo.back.h - 2; y += 3) for (let x = Math.ceil(geo.back.x) + 2; x < geo.back.x + geo.back.w - 2; x += 3) {
      const a = rgbAt(withGround, x, y), b = rgbAt(withoutGround, x, y);
      worst = Math.max(worst, ...a.map((v, i) => Math.abs(v - (b[i] ?? 0)))); counted++;
    }
    console.log(`SHELF (a) panel ${Math.round(geo.back.w)} x ${Math.round(geo.back.h)} px, ${counted} samples, largest change with the ground hidden ${worst}`);
    expect(worst, "ground detail shows through the back panel").toBeLessThanOrEqual(2);
    // (b) and (c) per board, in units from the board's left edge (344 wide) and from its top (the old bar ran 1 to 5 units below it).
    for (const [i, board] of geo.boards.entries()) {
      const s = board.w / 344, at = (relX: number, relY: number): readonly number[] => rgbAt(withGround, board.x + relX * s, board.y + relY * s);
      const gaps = [84, 168], right = [245, 265, 285, 305, 325];
      for (const relY of [1.5, 4.5]) {
        const reference = at(285, relY);
        for (const relX of [...gaps, ...right]) {
          const diff = Math.max(...at(relX, relY).map((v, k) => Math.abs(v - (reference[k] ?? 0))));
          console.log(`SHELF (b) row ${i} y+${relY} x+${relX}: change from the plank right of the stubs ${diff}`);
          expect(diff, `row ${i}: a flat strip under the stubs at x+${relX}, y+${relY}`).toBeLessThanOrEqual(8);
        }
      }
      // (c) the grain line (1 unit, half opacity, 3 units below the top) is darker than the plank above it at every sample, gaps included.
      for (const relX of [12, 84, 168, 245, 285, 325]) {
        const above = lum(at(relX, 1.5));
        let low = Infinity;
        for (let relY = 2.2; relY <= 3.8; relY += 0.2) low = Math.min(low, lum(at(relX, relY)));
        console.log(`SHELF (c) row ${i} x+${relX}: plank ${above.toFixed(4)}, darkest on the line ${low.toFixed(4)}`);
        expect(low, `row ${i}: the plank line is missing at x+${relX}`).toBeLessThan(above * 0.9);
      }
    }
  } finally {
    await app.close();
  }
});
