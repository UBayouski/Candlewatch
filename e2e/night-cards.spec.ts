// Owner corrections after deployment, 2026-11-26 (night-and-graveyard R2.16, R4.2, R2.7): the card stands directly below its
// item (below a stone's mound) or directly above it, 8 units away, centred on it; "+n more" keeps 12 units from the stand.
import { expect, test } from "@playwright/test";
import type { HistoryEntry } from "../src/engine";
import { MORE_GAP, STAND, compositionFor, moundLowest } from "../src/graveyard/geometry";
import { localDayKey } from "../src/graveyard/day-key";
import { planView } from "../src/graveyard/plan";
import { DEFAULT_LIMITS, visibleHistory } from "../src/graveyard/visible";
import { DAY, MIN, T0, entryAt, graveyardFixture, openGraveyardApp, openView, settle, stageOf, stoneHistory } from "./graveyard-fixtures";

const NOON = T0 - 8 * 60 * MIN;
const REFERENCE = [
  { width: 360, height: 640 },
  { width: 1470, height: 1390 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
  { width: 3840, height: 2160 },
  { width: 2842, height: 1491 },
  { width: 844, height: 390 },
] as const;

/** Two shelf days of six stubs each: the fifth and sixth of each day are hidden behind "+2 more". */
const crowded: HistoryEntry[] = [3, 1].flatMap((back) => Array.from({ length: 6 }, (_, i) => entryAt({ endedAt: NOON - back * DAY + i * 5 * MIN, outcome: "burned-out", lengthMin: 15 })));

test("owner correction 5: \"+n more\" keeps at least 12 units from the stand's right edge at every reference viewport", async ({ browser }) => {
  for (const viewport of REFERENCE) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`more-${viewport.width}`, "idle", crowded), viewport });
    try {
      const { page } = app;
      await openView(page);
      const stage = await stageOf(page);
      const lefts = await page.evaluate(() => [...document.querySelectorAll("#graveyard-shelf .day .more")].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().left; }));
      expect(lefts, `"+n more" texts at ${viewport.width} x ${viewport.height}`).toHaveLength(2);
      const standRight = stage.ox + (STAND.x + STAND.w) * stage.scale;
      for (const left of lefts) {
        const gapUnits = (left - standRight) / stage.scale;
        console.log(`MORE-GAP ${viewport.width}x${viewport.height}: ${gapUnits.toFixed(2)} units (${(left - standRight).toFixed(1)} px)`);
        expect(gapUnits, `gap at ${viewport.width} x ${viewport.height}`).toBeGreaterThanOrEqual(MORE_GAP - 0.01);
      }
    } finally { await app.close(); }
  }
});

for (const viewport of [{ width: 2842, height: 1491 }, { width: 360, height: 640 }, { width: 1280, height: 800 }]) {
  test(`owner correction 6: at ${viewport.width} x ${viewport.height} with four stones and two shelf days every card is centred on its item, 8 units below its mound or stub, or above it`, async ({ browser }) => {
    const history = stoneHistory(4, 2);
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`cards-${viewport.width}`, "idle", history), viewport });
    try {
      const { page } = app;
      await openView(page);
      const stage = await stageOf(page);
      const plan = planView(visibleHistory(history, { ...DEFAULT_LIMITS, dayKeyOf: localDayKey }), compositionFor(viewport.width, viewport.height));
      expect(plan.stones).toHaveLength(4);
      expect(plan.rows).toHaveLength(2);
      const mound = new Map(plan.stones.map((s) => [s.id, moundLowest(s.face)]));
      const ids = await page.evaluate(() => [...document.querySelectorAll("#graveyard button.item")].map((el) => el.id));
      expect(ids).toHaveLength(6);
      const b = plan.cardBounds;
      for (const id of ids) {
        await page.locator(`[id="${id}"]`).focus();
        await settle(page);
        const seen = await page.evaluate((itemId) => {
          const box = (el: Element | null): { x: number; y: number; w: number; h: number } | null => { if (el === null) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
          const card = document.getElementById("graveyard-card");
          return { item: box(document.getElementById(itemId)), card: card === null || card.hidden ? null : box(card) };
        }, id);
        expect(seen.item, id).not.toBeNull();
        expect(seen.card, `card of ${id}`).not.toBeNull();
        if (seen.item === null || seen.card === null) continue;
        const units = (r: { x: number; y: number; w: number; h: number }) => ({ x: (r.x - stage.ox) / stage.scale, y: (r.y - stage.oy) / stage.scale, w: r.w / stage.scale, h: r.h / stage.scale });
        const item = units(seen.item), card = units(seen.card);
        const lowest = mound.get(id) ?? item.y + item.h;
        // Centred on the item, unless the viewport's edge margin shifts it sideways.
        const shifted = Math.abs(card.x - b.left) < 1e-6 || Math.abs(card.x + card.w - b.right) < 1e-6;
        if (!shifted) expect(Math.abs(card.x + card.w / 2 - (item.x + item.w / 2)), `card of ${id} centred`).toBeLessThanOrEqual(1);
        const below = Math.abs(card.y - (lowest + 8)), above = Math.abs(card.y + card.h - (item.y - 8));
        console.log(`CARD ${viewport.width}x${viewport.height} ${id}: dx ${(card.x + card.w / 2 - (item.x + item.w / 2)).toFixed(2)}, below-offset ${(card.y - lowest).toFixed(2)}, above-offset ${(item.y - (card.y + card.h)).toFixed(2)}`);
        expect(below <= 1 || above <= 1, `card of ${id}: 8 units below the mound or stub (${below.toFixed(2)}) or above the item (${above.toFixed(2)})`).toBe(true);
        // Above only where no room remains below.
        if (above <= 1 && below > 1) expect(lowest + 8 + card.h, `card of ${id} had room below`).toBeGreaterThan(b.bottom);
        // Always inside the bounds.
        expect(card.y).toBeGreaterThanOrEqual(b.top - 1);
        expect(card.y + card.h).toBeLessThanOrEqual(b.bottom + 1);
      }
    } finally { await app.close(); }
  });
}
