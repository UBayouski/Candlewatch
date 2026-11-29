// Fixtures and helpers for the scene's browser tests (candle-scene design 11.1, 11.2).
// Every stored session is built in Node with the engine and the storage key names, never by hand.
import { expect } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { INITIAL_STATE, serializeHistory, serializeSession, step } from "../src/engine";
import type { State } from "../src/engine";
import { HISTORY_KEY, SESSION_KEY } from "../src/storage/storage";
import { chromium } from "@playwright/test";
import { CAPTURE_ARGS, CAPTURE_FREEZE, CAPTURING } from "./capture-freeze";
import { fontsLoaded } from "./font-fixtures";

export const T0 = Date.UTC(2026, 10, 10, 20, 0, 0);
export const MIN = 60_000;

const lit = (lengthMin = 25): State => step(INITIAL_STATE, { type: "light", length: lengthMin }, T0);

export interface Fixture {
  /** Screenshot name: the state, e.g. `lit-half`. */
  readonly name: string;
  /** The stored state, or null for a first visit (nothing stored). */
  readonly state: State | null;
  /** The faked clock when the page is looked at. */
  readonly now: number;
}

export const FIXTURES = {
  idle: { name: "idle", state: null, now: T0 },
  litStart: { name: "lit-start", state: lit(), now: T0 },
  litHalf: { name: "lit-half", state: lit(), now: T0 + 12.5 * MIN },
  // 18.8 minutes (was 19): since the drips start on the near rim (room-furniture 13.8, R7.11), drip 2's full length on the compact dish
  // ends at a head offset of 316.26 units, which 19 minutes (319.2) passes; 18.8 minutes (315.84) is after drip 3's mark (18.75).
  litThreeDrips: { name: "lit-three-drips", state: lit(), now: T0 + 18.8 * MIN },
  litLastMinute: { name: "lit-last-minute", state: lit(), now: T0 + 24.5 * MIN },
  paused: { name: "paused", state: step(lit(), { type: "pause" }, T0 + 10 * MIN), now: T0 + 11 * MIN },
  burnedOut: { name: "burned-out", state: step(lit(), { type: "tick" }, T0 + 25 * MIN), now: T0 + 26 * MIN },
  burnedOutAfterBreak: { name: "burned-out-after-break", state: step(lit(), { type: "tick" }, T0 + 25 * MIN), now: T0 + 31 * MIN },
  snuffed: { name: "snuffed", state: step(lit(), { type: "snuff" }, T0 + 7 * MIN), now: T0 + 8 * MIN },
  /** Stored as lit; the clock is long past completion, so the reload settles it into the dawn. */
  litPastCompletion: { name: "lit-past-completion", state: lit(), now: T0 + 40 * MIN },
  /** Stored as paused; the clock is past the 10-minute pause limit, so the reload settles it into smoke. */
  pausedPastLimit: { name: "paused-past-limit", state: step(lit(), { type: "pause" }, T0 + 10 * MIN), now: T0 + 21 * MIN },
} as const satisfies Record<string, Fixture>;

/** The seven states of the screenshots (burned-out is shot inside the break). */
export const STATES = [
  FIXTURES.idle,
  FIXTURES.litStart,
  FIXTURES.litHalf,
  FIXTURES.litLastMinute,
  FIXTURES.paused,
  FIXTURES.burnedOut,
  FIXTURES.snuffed,
] as const;

export const VIEWPORTS = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 360, height: 640 },
  tablet: { width: 768, height: 1024 },
  wide: { width: 1920, height: 1080 },
} as const;

export interface OpenOptions {
  readonly viewport?: { readonly width: number; readonly height: number };
  readonly reducedMotion?: boolean;
  /** A phone: touch only, no fine pointer (ny-pointer: fine is false), so the first-visit line says Tap, not the keys. */
  readonly mobile?: boolean;
}

export interface OpenScene {
  readonly page: Page;
  close(): Promise<void>;
}

/**
 * Opens the page with the fixture stored and the clock frozen at the fixture's `now` (design 11.2).
 * The page loads with the clock paused exactly 5 s before `now`, then the clock is run to 40 ms after `now`: animation frames are 16 ms apart, so this
 * guarantees the last frame is drawn at or after `now`, never before an exact quarter mark. The flicker is a pure function
 * of the frozen time, so the same fixture draws the same pixels every time. Waits until the scene has painted twice.
 */
export async function openScene(browser: Browser, fixture: Fixture, options: OpenOptions = {}): Promise<OpenScene> {
  // A capture run draws each picture in a fresh browser: a browser shared by earlier pages rasterised some edges 1 level apart.
  const own = CAPTURING ? await chromium.launch({ args: CAPTURE_ARGS }) : null;
  const context = await (own ?? browser).newContext({
    viewport: options.viewport ?? VIEWPORTS.desktop,
    reducedMotion: options.reducedMotion ? "reduce" : "no-preference",
    hasTouch: options.mobile === true,
    isMobile: options.mobile === true,
  });
  const page = await context.newPage();
  // A capture run stops the infinite animations before the load, so two runs give the same bytes (owner item E).
  if (CAPTURING) await page.addInitScript(CAPTURE_FREEZE);
  if (fixture.state !== null) {
    await page.addInitScript(
      ({ sessionKey, historyKey, session, history }) => {
        if (session !== null) localStorage.setItem(sessionKey, session);
        localStorage.setItem(historyKey, history);
      },
      {
        sessionKey: SESSION_KEY,
        historyKey: HISTORY_KEY,
        session: serializeSession(fixture.state),
        history: serializeHistory(fixture.state.history),
      },
    );
  }
  // The clock starts paused at the load instant (pauseAt is the first clock call, so no wall time is counted between installing and pausing):
  // the page loads at exactly that instant however long the load takes, and the frames keep the 16 ms grid from it. Nothing then
  // depends on the machine's speed (the old `install` let the clock run during the load and failed when the load took over 4.9 s).
  // The current Playwright docs recommend `install` slightly early, load, then `pauseAt`. This repo pauses first because that order failed
  // on loads over 4.9 s, and it relies on `pauseAt` installing the clock itself (true in 1.65.0; re-check on any Playwright upgrade; the
  // guard test is in e2e/fixtures-imports.spec.ts).
  await page.clock.pauseAt(fixture.now - 5000);
  await page.goto("/");
  // Run, not jump: every timer and frame of the 5 s after the load fires at its own instant, as when the clock ran during the load.
  await page.clock.runFor(5040);
  await expect(page.locator("#scene")).toHaveAttribute("data-settled", "true");
  // The web fonts load after the page does; every picture and every measurement is taken with both families in place.
  await fontsLoaded(page);
  // Wait for CSS transitions only: the smoke sway is an infinite animation and never finishes.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a instanceof CSSTransition)
        .map((a) => a.finished),
    ),
  );
  return { page, close: async () => { await context.close(); await own?.close(); } };
}

export interface SceneReading {
  readonly role: string | null;
  readonly ariaLabel: string | null;
  readonly flame: string | null;
  readonly phase: string | null;
  readonly settled: string | null;
  readonly ease: string | null;
  readonly animateDrips: string | null;
  readonly animateSmoke: string | null;
  readonly props: Record<string, number>;
}

const PROPERTY_NAMES = [
  "--wax-height",
  "--drips",
  "--flame-height",
  "--flame-blue",
  "--flame-ragged",
  "--flame-glow",
  "--smoke",
  "--stub",
  "--light-radius",
  "--dawn",
  "--flicker-lean",
  "--flicker-height",
  "--flicker-glow",
] as const;

/** The attributes and computed custom properties of `#scene`. */
export async function readScene(page: Page): Promise<SceneReading> {
  return page.evaluate((names) => {
    const el = document.querySelector("#scene");
    if (!el) throw new Error("no #scene");
    const style = getComputedStyle(el);
    const props: Record<string, number> = {};
    for (const n of names) props[n] = Number(style.getPropertyValue(n).trim());
    return {
      role: el.getAttribute("role"),
      ariaLabel: el.getAttribute("aria-label"),
      flame: el.getAttribute("data-flame"),
      phase: el.getAttribute("data-phase"),
      settled: el.getAttribute("data-settled"),
      ease: el.getAttribute("data-ease"),
      animateDrips: el.getAttribute("data-animate-drips"),
      animateSmoke: el.getAttribute("data-animate-smoke"),
      props,
    };
  }, PROPERTY_NAMES);
}

/** A computed palette colour of `#scene`, as [r, g, b]. */
export async function paletteColour(page: Page, name: string): Promise<[number, number, number]> {
  const hex = await page.evaluate((n) => getComputedStyle(document.querySelector("#scene") as Element).getPropertyValue(n).trim(), name);
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export async function boxOf(page: Page, selector: string): Promise<Box> {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return box;
}

/**
 * The largest per-channel distance between the pixels of the page region `box` and the colour `rgb`.
 * The region is captured as a PNG and decoded in the page (createImageBitmap and a canvas), test code only.
 */
export async function maxPixelDistance(page: Page, box: Box, rgb: [number, number, number]): Promise<number> {
  const png = await page.screenshot({ clip: box, animations: "disabled" });
  return page.evaluate(
    async ({ base64, target }) => {
      const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no 2d context");
      ctx.drawImage(bitmap, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let worst = 0;
      for (let i = 0; i < data.length; i += 4) {
        for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs((data[i + c] ?? 0) - (target[c] ?? 0)));
      }
      return worst;
    },
    { base64: png.toString("base64"), target: rgb },
  );
}

/** The mean colour of a 3 x 3 patch of the page centred on (x, y), as [r, g, b]. Test code only. */
export async function colourAt(page: Page, x: number, y: number): Promise<[number, number, number]> {
  const png = await page.screenshot({ clip: { x: Math.round(x) - 1, y: Math.round(y) - 1, width: 3, height: 3 }, animations: "disabled" });
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const sum = [0, 0, 0];
    const n = data.length / 4;
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (data[i + c] ?? 0);
    return sum.map((v) => v / n) as [number, number, number];
  }, png.toString("base64"));
}

/** The computed `stop-color` of the first element matching `selector`, as [r, g, b] in 0..255. */
export async function stopColour(page: Page, selector: string): Promise<[number, number, number]> {
  const text = await page.evaluate((s) => getComputedStyle(document.querySelector(s) as Element).stopColor, selector);
  const nums = (text.match(/-?\d*\.?\d+/g) ?? []).slice(0, 3).map(Number);
  const scale = text.startsWith("color(") ? 255 : 1;
  return nums.map((v) => v * scale) as [number, number, number];
}
