// The 21 screenshots of the candle scene (candle-scene design 11.4, requirement R13.3 to R13.5), and the 9 ghosts-* and 9
// graveyard-* screenshots of ghosts-and-graveyard (task 26.1, R11.10 to R11.13).
// docs/screenshots/candle-<state>-<size>[-reduced].png: seven states at desktop (1280x800) and phone (360x640),
// and the same seven at desktop with reduced motion. The tests do not compare pixels; a wrong state is caught by
// scene.spec.ts. Following scene.md, change the scene and these files must be retaken (this spec does it).
//
// Writing into docs/screenshots needs an explicit opt-in: set CANDLEWATCH_SHOTS=1 (PowerShell: $env:CANDLEWATCH_SHOTS = "1").
// A normal `npx playwright test` still renders every shot, but writes it under test-results/ (ignored by git), so the committed
// pictures are never changed by accident. Task 36 of controls-and-access sets the variable.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { KEEP_CLEAR_COLUMN_UNITS } from "../src/ui/layout";
import { fontsLoaded, judgeFigures, platformFonts, readFigures } from "./font-fixtures";
import { MIN, T0 } from "./controls-fixtures";
import {
  entryAt,
  ghostShotFixture,
  graveyardFixture,
  largeHistory,
  openGraveyardApp,
  openView,
  overlaps,
  press,
  readGhosts,
  sessionWith,
  settle,
  smallHistory,
  stageOf,
  stoneHistory,
  withDistractions,
  toPage,
  viewOf,
} from "./graveyard-fixtures";
import type { Fixture } from "./graveyard-fixtures";
import { FIXTURES as SCENE_FIXTURES, STATES, VIEWPORTS, openScene } from "./scene-fixtures";

test.describe.configure({ mode: "parallel" });

const OPT_IN = process.env["CANDLEWATCH_SHOTS"] === "1";
const DIR = join(process.cwd(), "docs", "screenshots");

const SHOTS = STATES.flatMap((fixture) => [
  { file: `candle-${fixture.name}-desktop.png`, fixture, viewport: VIEWPORTS.desktop, reducedMotion: false },
  { file: `candle-${fixture.name}-phone.png`, fixture, viewport: VIEWPORTS.phone, reducedMotion: false },
  { file: `candle-${fixture.name}-desktop-reduced.png`, fixture, viewport: VIEWPORTS.desktop, reducedMotion: true },
]);

for (const size of ["desktop", "phone"] as const) {
  const file = `candle-top-drips-${size}.png`;
  test(file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, file) : testInfo.outputPath(file);
    const scene = await openScene(browser, SCENE_FIXTURES.litThreeDrips, {
      viewport: VIEWPORTS[size], mobile: size === "phone",
    });
    try {
      const lengths = await scene.page.locator(".drip-full").evaluateAll((paths) =>
        paths.map((path) => ({ opacity: getComputedStyle(path).opacity, length: path.getBoundingClientRect().height })));
      expect(lengths.map(({ opacity }) => opacity)).toEqual(["1", "1", "1"]);
      expect(new Set(lengths.map(({ length }) => length)).size).toBe(3);
      expect(Math.min(...lengths.map(({ length }) => length))).toBeGreaterThanOrEqual(24);
      await scene.page.mouse.move(1, 1);
      await scene.page.screenshot({ path: target, animations: "disabled" });
    } finally {
      await scene.close();
    }
  });
}

test("there are 21 screenshots to take", () => {
  expect(SHOTS).toHaveLength(21);
  expect(new Set(SHOTS.map((s) => s.file)).size).toBe(21);
});

// --- ghosts-and-graveyard (task 26.1, R11.10 to R11.13): 9 ghosts-* and 9 graveyard-* pictures -------------------------------

type Size = "desktop" | "phone";
interface ExtraShot {
  readonly file: string;
  readonly fixture: Fixture;
  readonly size: Size;
  readonly reduced: boolean;
  /** Touch only: taps instead of the keyboard (the touch card). */
  readonly touch: boolean;
  readonly prepare?: (page: Page) => Promise<void>;
}

/** The ghost counts of R11.10: 0, 1, G = 12 and G + 9 = 21, during a 50-minute session 30 minutes in; the drawn ghosts were away
 * from 5 s to 5 minutes, so the pictures show the whole size range (first costume review advisory). */
const GHOST_COUNTS = [
  { name: "0", n: 0 },
  { name: "1", n: 1 },
  { name: "g", n: 12 },
  { name: "g-plus-9", n: 21 },
] as const;

const GHOST_SHOTS: ExtraShot[] = [
  ...GHOST_COUNTS.flatMap(({ name, n }) =>
    (["desktop", "phone"] as const).map((size) => ({ file: `ghosts-${name}-${size}.png`, fixture: ghostShotFixture(n), size, reduced: false, touch: false })),
  ),
  { file: "ghosts-g-plus-9-desktop-reduced.png", fixture: ghostShotFixture(21), size: "desktop", reduced: true, touch: false },
];

const smallFixture = graveyardFixture("idle-small", "idle", smallHistory);
const largeFixture = graveyardFixture("idle-large", "idle", largeHistory);
/** The view opened with the Door's key; its first Stone has the focus, so its card shows: Escape hides it for the plain view. */
const plainView = async (page: Page): Promise<void> => {
  await openView(page);
  await press(page, "Escape");
};
/** By keyboard: the view, then the second Stone (ArrowRight) shows its card. */
const keyboardCard = async (page: Page): Promise<void> => {
  await openView(page);
  await press(page, "ArrowRight");
};
/** By touch: the Door tapped (no card opens by itself, D24), the panel tapped (a tap-away that now clears nothing; kept so the route is the same), then the first Stub of the Shelf tapped. */
const touchCard = async (page: Page): Promise<void> => {
  await page.locator("#door").tap();
  await settle(page);
  const s = await stageOf(page);
  const corner = toPage({ x: 590, y: 795, w: 0, h: 0 }, s);
  await page.touchscreen.tap(corner.x, corner.y);
  await settle(page);
  await page.locator("#graveyard-shelf button.item").first().tap();
  await settle(page);
};

const GRAVEYARD_SHOTS: ExtraShot[] = [
  ...(["desktop", "phone"] as const).flatMap((size): ExtraShot[] => [
    { file: `graveyard-small-${size}.png`, fixture: smallFixture, size, reduced: false, touch: false, prepare: plainView },
    { file: `graveyard-large-${size}.png`, fixture: largeFixture, size, reduced: false, touch: false, prepare: plainView },
    { file: `graveyard-card-keyboard-${size}.png`, fixture: smallFixture, size, reduced: false, touch: false, prepare: keyboardCard },
    { file: `graveyard-card-touch-${size}.png`, fixture: smallFixture, size, reduced: false, touch: true, prepare: touchCard },
  ]),
  { file: "graveyard-large-desktop-reduced.png", fixture: largeFixture, size: "desktop", reduced: true, touch: false, prepare: plainView },
];

test("there are 9 ghosts-* and 9 graveyard-* screenshots to take", () => {
  expect(GHOST_SHOTS).toHaveLength(9);
  expect(GRAVEYARD_SHOTS).toHaveLength(9);
  expect(new Set([...GHOST_SHOTS, ...GRAVEYARD_SHOTS, ...SHOTS].map((s) => s.file)).size).toBe(39);
});

for (const shot of [...GHOST_SHOTS, ...GRAVEYARD_SHOTS]) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const viewport = shot.size === "phone" ? VIEWPORTS.phone : VIEWPORTS.desktop;
    // A phone is touch only, as in the other shots; the touch card at desktop size is a touch screen of that size.
    const app = await openGraveyardApp(browser, { fixture: shot.fixture, viewport, reducedMotion: shot.reduced, mobile: shot.size === "phone", touch: shot.touch });
    try {
      const { page } = app;
      if (shot.prepare) await shot.prepare(page);
      await fontsLoaded(page);
      if (!shot.touch && shot.size === "desktop") await page.mouse.move(1, 1);
      // What the picture must show, checked before it is taken (the tests do not compare pixels).
      const ghosts = await readGhosts(page);
      const view = await viewOf(page);
      const card = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>("#graveyard-card");
        return el !== null && !el.hidden;
      });
      if (shot.file.startsWith("ghosts-")) {
        const n = GHOST_COUNTS.find((c) => new RegExp(`^ghosts-${c.name}-(desktop|phone)(-reduced)?\\.png$`).test(shot.file))?.n ?? -1;
        expect(view).toBe("room");
        expect(ghosts.ghosts).toHaveLength(Math.min(n, 12));
        expect(ghosts.mark.shown).toBe(n > 12);
        if (n === 21) {
          // G + 9: no ghost and not the mark over the candle column or the Floor_Band (R11.10).
          const s = await stageOf(page);
          const column = toPage(KEEP_CLEAR_COLUMN_UNITS, s);
          const floorTop = s.oy + 900 * s.scale;
          for (const b of [...ghosts.ghosts.map((g) => g.rect), ...(ghosts.mark.rect ? [ghosts.mark.rect] : [])]) {
            expect(overlaps(b, column, 0.5)).toBe(false);
            expect(b.y + b.h).toBeLessThanOrEqual(floorTop + 0.5);
          }
        }
      } else {
        expect(view).toBe("graveyard");
        expect(card).toBe(shot.file.includes("-card-"));
      }
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | view ${view} | ghosts ${ghosts.ghosts.length} mark ${ghosts.mark.shown ? ghosts.mark.text : "none"} | card ${card} | label ${JSON.stringify(await page.locator("#scene").getAttribute("aria-label"))}`);
      expect(app.errors).toEqual([]);
    } finally {
      await app.close();
    }
  });
}

// night-and-graveyard task 17, costume review C1: the session's ghosts at dawn (R11A.5), pale and still on their anchors.
test("ghosts-dawn-desktop.png", async ({ browser }, testInfo) => {
  const file = "ghosts-dawn-desktop.png";
  const target = OPT_IN ? join(DIR, file) : testInfo.outputPath(file);
  if (OPT_IN) mkdirSync(DIR, { recursive: true });
  const app = await openGraveyardApp(browser, { fixture: withDistractions(12, "burned-out"), viewport: VIEWPORTS.desktop });
  try {
    const { page } = app;
    await fontsLoaded(page);
    await page.mouse.move(1, 1);
    const ghosts = await readGhosts(page);
    expect(await viewOf(page)).toBe("room");
    expect(ghosts.ghosts).toHaveLength(12);
    expect(ghosts.mark.shown).toBe(false);
    await expect(page.locator("#ghost-root svg")).toHaveAttribute("data-dawn", "true");
    await page.screenshot({ path: target, animations: "disabled" });
    console.log(`SHOT ${file} | phase burned-out | ghosts ${ghosts.ghosts.length}`);
    expect(app.errors).toEqual([]);
  } finally {
    await app.close();
  }
});

for (const shot of SHOTS) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    // A phone is touch only (`any-pointer: fine` is false), so the first-visit line says Tap, not the keys.
    const mobile = shot.viewport === VIEWPORTS.phone;
    const scene = await openScene(browser, shot.fixture, { viewport: shot.viewport, reducedMotion: shot.reducedMotion, mobile });
    try {
      const { page } = scene;
      // Both font families in place before the picture (a fallback serif has other figures), and the pointer off the controls.
      await fontsLoaded(page);
      await page.mouse.move(1, 1);
      await expect(page.locator("#ui button:hover, #ui input:hover")).toHaveCount(0);
      // "disabled" settles transitions and stops the smoke sway, so the same state always gives the same picture.
      await page.screenshot({ path: target, animations: "disabled" });
      // What the time text shows, for the screenshot log: the font that painted it and whether its figures are lining.
      const fonts = await platformFonts(page, "#time");
      expect(fonts.length).toBeGreaterThan(0);
      for (const font of fonts) expect(font, `${shot.file}: #time is painted with the web font ${JSON.stringify(fonts)}`).toMatchObject({ family: expect.stringMatching(/^Cormorant Garamond/), custom: true }); // the file's internal family name is "Cormorant Garamond Light" (Bold style)
      const figures = judgeFigures(await readFigures(page, "#time"));
      // A time text without digits (an invalid custom length) has no figures to judge; any other must be lining.
      const timeText = ((await page.locator("#time").textContent()) ?? "").trim();
      if (figures.count > 0) expect(figures.lining, `${shot.file}: lining figures ${JSON.stringify(figures)}`).toBe(true);
      else expect(timeText, `${shot.file}: #time without digits`).not.toMatch(/\d/);
      console.log(`SHOT ${shot.file} | #time font ${fonts.map((f) => f.family).join("+")} | text ${JSON.stringify(timeText)} | lining ${figures.count > 0 ? figures.lining : "n/a, no digits"} (${figures.count} digits, bottom spread ${figures.bottomSpreadEm.toFixed(3)} em, shortest ${figures.shortestEm.toFixed(2)} em) | first-visit line ${JSON.stringify(((await page.locator("#status").textContent()) ?? "").trim())}`);
    } finally {
      await scene.close();
    }
  });
}

// --- night-and-graveyard D9, Batch 1: the graveyard with one, three, ten and no stones -------------------------------------
const NIGHT_BATCH_1 = [
  { file: "graveyard-one-phone.png", history: stoneHistory(1), viewport: VIEWPORTS.phone, stones: 1 },
  { file: "graveyard-one-desktop.png", history: stoneHistory(1), viewport: VIEWPORTS.desktop, stones: 1 },
  { file: "graveyard-ten-phone.png", history: stoneHistory(10), viewport: VIEWPORTS.phone, stones: 10 },
  { file: "graveyard-ten-desktop.png", history: stoneHistory(10), viewport: VIEWPORTS.desktop, stones: 10 },
  { file: "graveyard-empty-phone.png", history: [], viewport: VIEWPORTS.phone, stones: 0 },
  { file: "graveyard-empty-desktop.png", history: [], viewport: VIEWPORTS.desktop, stones: 0 },
  { file: "graveyard-three-phone.png", history: stoneHistory(3), viewport: VIEWPORTS.phone, stones: 3 },
  { file: "graveyard-three-desktop.png", history: stoneHistory(3), viewport: VIEWPORTS.wide, stones: 3 },
] as const;

for (const shot of NIGHT_BATCH_1) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const phone = shot.viewport === VIEWPORTS.phone;
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`idle-${shot.stones}`, "idle", shot.history), viewport: shot.viewport, mobile: phone, touch: false });
    try {
      const { page } = app;
      // With no stone no card opens, and Escape would leave the view.
      if (shot.stones > 0) await plainView(page); else await openView(page);
      await fontsLoaded(page);
      if (!phone) await page.mouse.move(1, 1);
      expect(await viewOf(page)).toBe("graveyard");
      expect(await page.locator("#graveyard-stones button.item").count()).toBe(shot.stones);
      expect(await page.locator("#graveyard-card").isVisible()).toBe(false);
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | stones ${shot.stones} | ${shot.viewport.width} x ${shot.viewport.height}`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

// --- night-and-graveyard D9, Batch 2: the lamp lit and dark, the Dawn glow, the falling star's halo -------------------------
/** Three stones, three days of stubs, and four more stubs today: five state stars, the moon at 3 of 7. */
const skyHistory = [...stoneHistory(3), ...[1, 2, 3, 4].map((h) => entryAt({ endedAt: T0 - 8 * 60 * MIN + h * 60 * MIN, outcome: "burned-out", lengthMin: 25, intent: `Watch ${h}` }))];
const NIGHT_BATCH_2 = [
  { file: "graveyard-lamp-lit-desktop.png", fixture: graveyardFixture("sky-lit", "idle", skyHistory), reduced: false, lamp: "lit" },
  { file: "graveyard-lamp-dark-desktop.png", fixture: graveyardFixture("sky-dark", "idle", [...skyHistory, entryAt({ endedAt: T0 - 2 * 60 * MIN, outcome: "snuffed", lengthMin: 25, intent: "Let go" })]), reduced: false, lamp: "dark" },
  { file: "graveyard-dawn-lit-desktop.png", fixture: graveyardFixture("sky-dawn", "burned-out", skyHistory), reduced: false, lamp: "lit" },
  { file: "graveyard-falling-star-halo-desktop-reduced.png", fixture: graveyardFixture("sky-halo", "burned-out", skyHistory), reduced: true, lamp: "lit" },
  // Owner item 4b: the same dawn at 360 x 640 on a touch phone, to see the sun and the warm band at 1x.
  { file: "graveyard-dawn-lit-phone.png", fixture: graveyardFixture("sky-dawn-phone", "burned-out", skyHistory), reduced: false, lamp: "lit", phone: true },
] as const;

for (const shot of NIGHT_BATCH_2) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const phone = "phone" in shot;
    const app = await openGraveyardApp(browser, { fixture: shot.fixture, viewport: phone ? VIEWPORTS.phone : VIEWPORTS.desktop, reducedMotion: shot.reduced, mobile: phone, touch: false });
    try {
      const { page } = app;
      await plainView(page);
      await fontsLoaded(page);
      if (!phone) await page.mouse.move(1, 1);
      expect(await viewOf(page)).toBe("graveyard");
      expect(await page.locator("#graveyard svg.place").getAttribute("data-lamp")).toBe(shot.lamp);
      expect(await page.locator("#graveyard .p-halo").count()).toBe(shot.file.includes("-halo-") ? 1 : 0);
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | lamp ${shot.lamp} | state stars ${await page.locator("#graveyard .p-state-star").count()}`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

// --- night-and-graveyard D9, Batch 3: the room shelf with 0, 1 and 5 of Today's stubs, and the window moon's path -------------
// 21:37 UTC (as in night-shelf.spec.ts): no local midnight falls within the stubs' five minutes in any time zone.
const SHELF_NOW = T0 + 97 * MIN;
const shelfHistory = (n: number) => Array.from({ length: n }, (_, i) => entryAt({ endedAt: SHELF_NOW - (n - i) * MIN + 20_000, lengthMin: 5 }));
const NIGHT_BATCH_3_SHELF = ([0, 1, 5] as const).flatMap((n) => (["desktop", "phone"] as const).map((size) => ({ file: `candle-shelf-${n}-${size}.png`, n, size })));

for (const shot of NIGHT_BATCH_3_SHELF) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const phone = shot.size === "phone";
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`shelf-${shot.n}`, "idle", shelfHistory(shot.n)), now: SHELF_NOW, viewport: VIEWPORTS[shot.size], mobile: phone, touch: false });
    try {
      const { page } = app;
      await fontsLoaded(page);
      if (!phone) await page.mouse.move(1, 1);
      expect(await viewOf(page)).toBe("room");
      const shelf = await page.evaluate(() => {
        const scene = document.querySelector<HTMLElement>("#scene");
        return { phase: scene?.getAttribute("data-phase"), count: scene?.style.getPropertyValue("--shelf-count"), text: scene?.querySelectorAll("text").length ?? -1 };
      });
      expect(shelf).toEqual({ phase: "idle", count: String(shot.n), text: 0 });
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | phase ${shelf.phase} | Today's stubs ${shelf.count} | no overflow text`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

const NIGHT_BATCH_3_MOON = [
  { file: "candle-window-moon-start-desktop.png", fixture: SCENE_FIXTURES.litStart, phase: "lit", moon: { x: 250, y: 210 }, shown: true }, // the arc runs from x 250 to 351.5 (MOON in src/scene/moon.ts, room-furniture D2)
  { file: "candle-window-moon-half-desktop.png", fixture: SCENE_FIXTURES.litHalf, phase: "lit", moon: { x: 301, y: 140 }, shown: true }, // (250 + 351.5) / 2 = 300.75, written to the unit
  { file: "candle-window-moon-set-desktop.png", fixture: SCENE_FIXTURES.burnedOut, phase: "burned-out", moon: { x: 351.5, y: 265 }, shown: false },
] as const;

for (const shot of NIGHT_BATCH_3_MOON) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const scene = await openScene(browser, shot.fixture, { viewport: VIEWPORTS.desktop });
    try {
      const { page } = scene;
      await fontsLoaded(page);
      await page.mouse.move(1, 1);
      const moon = await page.evaluate(() => {
        const scene = document.querySelector("#scene") as Element;
        const style = getComputedStyle(scene);
        return {
          phase: scene.getAttribute("data-phase"),
          x: Number(style.getPropertyValue("--moon-x")),
          y: Number(style.getPropertyValue("--moon-y")),
          opacity: Number(getComputedStyle(document.querySelector(".moon-glass") as Element).opacity),
        };
      });
      expect(moon.phase).toBe(shot.phase);
      expect({ x: moon.x, y: moon.y }).toEqual(shot.moon);
      expect(moon.opacity).toBe(shot.shown ? 1 : 0);
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | phase ${moon.phase} | moon ${moon.x},${moon.y} | glass opacity ${moon.opacity}`);
    } finally { await scene.close(); }
  });
}

// --- room-furniture task 10.5 (R8.7, D7): the spider at the web, halfway and lowered, the stub shelf with 0, 4 and 5 of Today's stubs on the
// phone, and (owner addition) a short phone with 12 ghosts due, where the book shelf gives way and the overflow mark counts the ghosts that
// do not fit. SHELF.cap is 4, so 4 and 5 both show four stubs.
const SPIDER_PAUSED_AT = T0 + 5 * MIN;
const spiderFixture = (name: string, usedMs: number): Fixture => ({
  name, state: { phase: "paused", history: [], session: sessionWith(T0, 25, 0), pausedAt: SPIDER_PAUSED_AT }, now: SPIDER_PAUSED_AT + usedMs,
});
const FURNITURE_SPIDER = ([["web", 0, 0], ["half", 5 * MIN, 0.5], ["low", 10 * MIN - 1000, 1]] as const).flatMap(([name, used, level]) =>
  (["desktop", "phone"] as const).map((size) => ({ file: `candle-spider-${name}-${size}.png`, fixture: spiderFixture(`spider-${name}`, used), level, size })));

for (const shot of FURNITURE_SPIDER) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const phone = shot.size === "phone";
    const app = await openGraveyardApp(browser, { fixture: shot.fixture, viewport: VIEWPORTS[shot.size], mobile: phone, touch: false });
    try {
      const { page } = app;
      await fontsLoaded(page);
      if (!phone) await page.mouse.move(1, 1);
      const read = await page.evaluate(() => {
        const scene = document.querySelector("#scene") as Element;
        return { phase: scene.getAttribute("data-phase"), level: Number(getComputedStyle(scene).getPropertyValue("--spider-level") || 0) };
      });
      expect(read).toEqual({ phase: "paused", level: shot.level });
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | phase ${read.phase} | spider level ${read.level} | ${await page.locator("#spider-text").textContent()}`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

const FURNITURE_SHELVES = ([0, 4, 5] as const).map((n) => ({ file: `candle-shelves-${n}-phone.png`, n }));
for (const shot of FURNITURE_SHELVES) {
  test(shot.file, async ({ browser }, testInfo) => {
    const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`shelves-${shot.n}`, "idle", shelfHistory(shot.n)), now: SHELF_NOW, viewport: VIEWPORTS.phone, mobile: true, touch: false });
    try {
      const { page } = app;
      await fontsLoaded(page);
      const read = await page.evaluate(() => {
        const scene = document.querySelector<HTMLElement>("#scene");
        return { phase: scene?.getAttribute("data-phase"), count: scene?.style.getPropertyValue("--shelf-count"), bookshelf: scene?.getAttribute("data-bookshelf") };
      });
      expect(read).toEqual({ phase: "idle", count: String(shot.n), bookshelf: "on" });
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${shot.file} | Today's stubs ${read.count} (shown ${Math.min(shot.n, 4)}) | book shelf ${read.bookshelf}`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

test("ghosts-12-short-phone.png", async ({ browser }, testInfo) => {
  const file = "ghosts-12-short-phone.png";
  const target = OPT_IN ? join(DIR, file) : testInfo.outputPath(file);
  if (OPT_IN) mkdirSync(DIR, { recursive: true });
  const app = await openGraveyardApp(browser, { fixture: ghostShotFixture(12), viewport: { width: 360, height: 600 }, mobile: true, touch: false });
  try {
    const { page } = app;
    await fontsLoaded(page);
    const ghosts = await readGhosts(page);
    expect(await viewOf(page)).toBe("room");
    expect(await page.locator("#scene").getAttribute("data-bookshelf")).toBe("off");
    expect(ghosts.ghosts).toHaveLength(10);
    expect(ghosts.mark.shown).toBe(true);
    expect(ghosts.mark.text).toBe("+2");
    await page.screenshot({ path: target, animations: "disabled" });
    console.log(`SHOT ${file} | 360 x 600 | ghosts ${ghosts.ghosts.length} mark ${ghosts.mark.text} | book shelf off | label ${JSON.stringify(await page.locator("#scene").getAttribute("aria-label"))}`);
    expect(app.errors).toEqual([]);
  } finally { await app.close(); }
});

test.describe("room-art added screenshots", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(120_000);

  for (const shot of [
    { file: "candle-lit-half-wide.png", viewport: VIEWPORTS.wide },
    { file: "candle-lit-half-4k.png", viewport: { width: 3840, height: 2160 } },
  ]) {
    test(shot.file, async ({ browser }, testInfo) => {
      const target = OPT_IN ? join(DIR, shot.file) : testInfo.outputPath(shot.file);
      if (OPT_IN) mkdirSync(DIR, { recursive: true });
      const scene = await openScene(browser, SCENE_FIXTURES.litHalf, { viewport: shot.viewport });
      try {
        const { page } = scene;
        await fontsLoaded(page);
        await page.mouse.move(1, 1);
        await expect(page.locator("#ui button:hover, #ui input:hover")).toHaveCount(0);
        await page.screenshot({ path: target, animations: "disabled" });
        const fonts = await platformFonts(page, "#time");
        expect(fonts.length).toBeGreaterThan(0);
        for (const font of fonts) expect(font).toMatchObject({ family: expect.stringMatching(/^Cormorant Garamond/), custom: true });
        const figures = judgeFigures(await readFigures(page, "#time"));
        expect(figures.lining).toBe(true);
        console.log(`SHOT ${shot.file} | text ${JSON.stringify((await page.locator("#time").textContent())?.trim())} | lining ${figures.lining}`);
      } finally { await scene.close(); }
    });
  }

  test("graveyard-large-wide.png", async ({ browser }, testInfo) => {
    const file = "graveyard-large-wide.png";
    const target = OPT_IN ? join(DIR, file) : testInfo.outputPath(file);
    if (OPT_IN) mkdirSync(DIR, { recursive: true });
    const app = await openGraveyardApp(browser, { fixture: largeFixture, viewport: VIEWPORTS.wide });
    try {
      const { page } = app;
      await plainView(page);
      await fontsLoaded(page);
      await page.mouse.move(1, 1);
      expect(await viewOf(page)).toBe("graveyard");
      expect(await page.locator("#graveyard-card").isVisible()).toBe(false);
      await page.screenshot({ path: target, animations: "disabled" });
      console.log(`SHOT ${file} | view graveyard | ghosts ${(await readGhosts(page)).ghosts.length} | card false`);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
});
