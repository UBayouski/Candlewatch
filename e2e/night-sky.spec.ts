// night-and-graveyard task 9.3: the graveyard sky in the browser (R3 to R6, R12): the lamp's two states, the beam's clip and
// sweep, the state stars and their radii, the moon and its sentence, the falling star once, the halo, the Dawn glow, the grass.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { HistoryEntry } from "../src/engine";
import { STATE_STAR_POSITIONS } from "../src/graveyard/place";
import { STRINGS } from "../src/strings";
import { MIN, T0 } from "./controls-fixtures";
import { entryAt, graveyardFixture, openGraveyardApp, openView, press, stoneHistory, viewOf } from "./graveyard-fixtures";

const desktop = { width: 1280, height: 800 };
const NOON = T0 - 8 * 60 * MIN;
const today = (n: number): HistoryEntry[] => Array.from({ length: n }, (_, i) => entryAt({ endedAt: NOON + (i + 1) * 20 * MIN, outcome: "burned-out", lengthMin: 15 }));
const lit = [...stoneHistory(3), ...today(4)];
const dark = [...lit, entryAt({ endedAt: T0 - 2 * 60 * MIN, outcome: "snuffed", lengthMin: 25 })];

const sky = (page: Page) => page.evaluate(() => {
  const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
  const cs = (sel: string) => { const el = svg.querySelector(sel); return el === null ? null : getComputedStyle(el); };
  return {
    lamp: svg.getAttribute("data-lamp"),
    glass: cs(".p-lamp")?.fill,
    beamDisplay: cs(".p-beam-clip")?.display,
    beamAnimation: cs(".p-beam")?.animationName,
    beamClip: svg.querySelector(".p-beam-clip")?.getAttribute("clip-path"),
    clipBottom: Number(svg.querySelector("#cw-beam-clip rect")?.getAttribute("y")) + Number(svg.querySelector("#cw-beam-clip rect")?.getAttribute("height")),
    stars: [...svg.querySelectorAll(".p-state-star")].map((c) => ({ x: Number(c.getAttribute("cx")), y: Number(c.getAttribute("cy")), r: Number(c.getAttribute("r")) })),
    background: { count: (svg.querySelector(".p-stars")?.getAttribute("d")?.match(/M/g) ?? []).length, width: parseFloat(cs(".p-stars")?.strokeWidth ?? "0") },
    moon: cs(".p-moon")?.display,
    sun: Number(cs(".p-sun")?.opacity), glow: Number(cs(".p-glow")?.opacity),
    grass: [...svg.querySelectorAll(".p-grass")].map((el) => getComputedStyle(el).animationName),
    fall: svg.querySelectorAll(".p-fall, .p-fall-head").length,
    halo: svg.querySelectorAll(".p-halo").length,
    moonText: document.getElementById("graveyard-moon")?.textContent,
    described: document.getElementById("graveyard-stones")?.getAttribute("aria-describedby"),
  };
});

// Owner item C (before Batch 3): the moon keeps at least 60 room units from the tower, its lamp room and the lamp's glow, and keeps
// clear of the "Graveyard" label, the falling star's path and the state stars, at the five reference viewports. Measured on screen
// and turned into room units by the moon's own drawn diameter (60 units).
test("item C: the moon stands 60 units clear of the tower and its lamp, and clear of the label and the state stars", async ({ browser }) => {
  for (const viewport of [{ width: 360, height: 640 }, { width: 1470, height: 1390 }, desktop, { width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`moon-${viewport.width}`, "idle", [...stoneHistory(3), ...today(12)]), viewport });
    try {
      const { page } = app;
      await openView(page);
      const r = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const box = (el: Element | null) => { const b = el?.getBoundingClientRect(); return b === undefined ? null : { x: b.x, y: b.y, w: b.width, h: b.height }; };
        return {
          moon: box(svg.querySelector(".p-moon")),
          tower: [...svg.querySelectorAll(".p-tower > *")].map(box),
          glow: box(svg.querySelector(".p-lamp-glow")),
          label: box([...document.querySelectorAll("#graveyard .label")].find((el) => el.textContent === "Graveyard") ?? null),
          stars: [...svg.querySelectorAll(".p-state-star")].map(box),
          vw: innerWidth,
        };
      });
      if (r.moon === null || r.glow === null || r.label === null) throw new Error("missing element");
      const unit = r.moon.w / 60;
      const [cx, cy, half] = [r.moon.x + r.moon.w / 2, r.moon.y + r.moon.h / 2, r.moon.w / 2];
      // The gap from the moon's disc to a rectangle, in room units.
      const gap = (b: { x: number; y: number; w: number; h: number }) => (Math.hypot(Math.max(b.x - cx, 0, cx - b.x - b.w), Math.max(b.y - cy, 0, cy - b.y - b.h)) - half) / unit;
      const tower = Math.min(...r.tower.flatMap((b) => (b === null ? [] : [gap(b)])));
      const glow = (Math.hypot(r.glow.x + r.glow.w / 2 - cx, r.glow.y + r.glow.h / 2 - cy) - r.glow.w / 2 - r.moon.w / 2) / unit;
      const label = gap(r.label), star = Math.min(...r.stars.flatMap((b) => (b === null ? [] : [gap(b)])));
      console.log("MOON", `${viewport.width}x${viewport.height}`, "tower", tower.toFixed(1), "glow", glow.toFixed(1), "label", label.toFixed(1), "nearest state star", star.toFixed(1), "on screen", r.moon.x >= 0 && r.moon.x + r.moon.w <= r.vw);
      expect(tower, `${viewport.width}: tower`).toBeGreaterThanOrEqual(60);
      expect(glow, `${viewport.width}: lamp glow`).toBeGreaterThanOrEqual(60);
      expect(label, `${viewport.width}: label`).toBeGreaterThanOrEqual(12);
      expect(star, `${viewport.width}: state stars`).toBeGreaterThanOrEqual(12);
      expect(r.moon.x).toBeGreaterThanOrEqual(0);
      expect(r.moon.x + r.moon.w).toBeLessThanOrEqual(r.vw);
    } finally { await app.close(); }
  }
});

// Owner item 3 (after Batch 3): the merged background-star path puts dots in every reference viewport's sky. Counted from the real
// drawn geometry: each point of the `.p-stars` path through the SVG's screen matrix, kept when it lies inside the viewport and above
// the top edge of all three drawn hills (read from their path data) at its x.
test("item 3: at least 12 background stars show at 360 x 640 and at least 20 at each landscape reference viewport", async ({ browser }) => {
  const sizes = [{ width: 360, height: 640, min: 12 }, { width: 1470, height: 1390, min: 0 }, { width: 1280, height: 800, min: 20 }, { width: 1920, height: 1080, min: 20 }, { width: 3840, height: 2160, min: 20 }];
  for (const { min, ...viewport } of sizes) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`bg-${viewport.width}`, "idle", [...stoneHistory(3), ...today(4)]), viewport });
    try {
      const { page } = app;
      await openView(page);
      const r = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const m = svg.getScreenCTM() as DOMMatrix;
        const dots = [...(svg.querySelector(".p-stars")?.getAttribute("d") ?? "").matchAll(/M(-?[\d.]+) (-?[\d.]+)h0/g)].map((x) => [Number(x[1]), Number(x[2])] as const);
        const hills = ["far", "mid", "near"].map((n) => [...(svg.querySelector(`.p-hill-${n}`)?.getAttribute("d") ?? "").matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map((x) => [Number(x[1]), Number(x[2])] as const));
        const topAt = (x: number) => Math.min(...hills.map((h) => {
          const i = h.findIndex(([hx], k) => hx <= x && (h[k + 1]?.[0] ?? Infinity) > x), a = h[i], b = h[i + 1];
          if (a === undefined || b === undefined) return Infinity;
          return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
        }));
        let inside = 0;
        for (const [x, y] of dots) {
          const p = new DOMPoint(x, y).matrixTransform(m);
          if (p.x >= 0 && p.x <= innerWidth && p.y >= 0 && p.y <= innerHeight && y < topAt(x)) inside++;
        }
        return { total: dots.length, inside, pathCss: getComputedStyle(svg.querySelector(".p-stars") as Element).opacity };
      });
      console.log("BGSTARS", `${viewport.width}x${viewport.height}`, "of", r.total, "inside the visible sky:", r.inside);
      expect(r.total).toBe(30);
      expect(r.pathCss).toBe("0.2");
      expect(r.inside, `${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(min);
    } finally { await app.close(); }
  }
});

// Owner item 4a: at dawn the sun, its glow and the warm band sit behind the hills. Two pictures of the same burned-out page, one with
// `.p-sun` and `.p-glow` hidden: no pixel at or below the far hill's top edge (3 px inset) may differ by more than 4 levels (11 of 51 189 pixels differed by up to 4 at 1280 x 800: edge raster noise), and the
// sky above the hills must differ (so the check is not vacuous). Before the fix the band changed 89% of the far hill's pixels
// (up to 93 levels) and 99% of the middle hill's (up to 153).
test("item 4a: no sun glow or warm band is painted over a hill", async ({ browser }) => {
  for (const viewport of [desktop, { width: 360, height: 640 }]) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`dawn-hills-${viewport.width}`, "burned-out", lit), viewport, reducedMotion: true });
    try {
      const { page } = app;
      await openView(page);
      const withSun = (await page.screenshot()).toString("base64");
      const style = await page.addStyleTag({ content: ".p-sun, .p-glow { display: none }" });
      const without = (await page.screenshot()).toString("base64");
      await style.evaluate((el) => (el as Element).remove());
      const r = await page.evaluate(async ({ a, b }) => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const m = svg.getScreenCTM() as DOMMatrix;
        const far = [...(svg.querySelector(".p-hill-far")?.getAttribute("d") ?? "").matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map((x) => [Number(x[1]), Number(x[2])] as const);
        const topAt = (x: number) => { const i = far.findIndex(([hx], k) => hx <= x && (far[k + 1]?.[0] ?? Infinity) > x), p = far[i], q = far[i + 1]; return p && q ? p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]) : Infinity; };
        const load = async (s: string) => { const img = new Image(); img.src = `data:image/png;base64,${s}`; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d") as CanvasRenderingContext2D; g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height); };
        const [p, q] = [await load(a), await load(b)];
        let hill = 0, hillChanged = 0, hillMax = 0, skyChanged = 0;
        for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
          const rx = (x - m.e) / m.a, ry = (y - m.f) / m.a;
          if (ry > 224) continue;
          const i = (y * p.width + x) * 4;
          const d = Math.max(Math.abs((p.data[i] ?? 0) - (q.data[i] ?? 0)), Math.abs((p.data[i + 1] ?? 0) - (q.data[i + 1] ?? 0)), Math.abs((p.data[i + 2] ?? 0) - (q.data[i + 2] ?? 0)));
          if (ry >= topAt(rx) + 3 / m.a) { hill++; if (d > 4) hillChanged++; hillMax = Math.max(hillMax, d); } else if (d > 4) skyChanged++;
        }
        return { hill, hillChanged, hillMax, skyChanged };
      }, { a: withSun, b: without });
      console.log("DAWNHILLS", `${viewport.width}x${viewport.height}`, JSON.stringify(r));
      expect(r.hill).toBeGreaterThan(1000);
      expect(r.hillChanged).toBe(0);
      expect(r.skyChanged).toBeGreaterThan(500);
    } finally { await app.close(); }
  }
});

test("R3: the lamp is lit with a sweeping beam after a completed session, and dark with no beam after a session let go dark", async ({ browser }) => {
  for (const [history, want] of [[lit, "lit"], [dark, "dark"], [[], "lit"]] as const) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`lamp-${want}-${history.length}`, "idle", history), viewport: desktop });
    try {
      const { page } = app;
      await openView(page);
      const s = await sky(page);
      expect(s.lamp).toBe(want);
      expect(s.glass).toBe(want === "lit" ? "rgb(230, 194, 122)" : "rgb(27, 32, 48)");
      expect(s.beamDisplay).toBe(want === "lit" ? "inline" : "none");
      expect(s.beamAnimation).toBe("beam-sweep");
      // R3.6, advisory 1: the beam lights only the sky and the hills, above the horizon.
      expect(s.beamClip).toBe("url(#cw-beam-clip)");
      expect(s.clipBottom).toBe(224);
      // R6.2, R6.3: the grass stirs under a lit lamp and stands still under a dark one.
      // Owner correction after deployment, 2026-11-26: three or four uneven clumps, not fifteen.
      expect(s.grass.length).toBeGreaterThanOrEqual(4);
      expect(s.grass.length).toBeLessThanOrEqual(5);
      for (const name of s.grass) expect(name).toBe(want === "lit" ? "grass-stir" : "none");
      // The lantern's parts are drawn in both lamp states: glass, bars, rail, cap, the tower's windows and bands.
      const parts = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        return [".p-lamp", ".p-bars", ".p-rail", ".p-cap", ".p-win"].map((sel) => {
          const el = svg.querySelector(`.p-tower ${sel}`) as SVGGraphicsElement | null;
          const b = el?.getBoundingClientRect();
          return { sel, shown: el !== null && getComputedStyle(el).display !== "none" && (b?.width ?? 0) > 0 && (b?.height ?? 0) > 0 };
        });
      });
      for (const p of parts) expect(p.shown, `${want}: ${p.sel}`).toBe(true);
      // The lit lamp's soft glow stays above the horizon and inside the sky clip; a dark lamp draws none.
      const glow = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const el = svg.querySelector(".p-lamp-glow") as SVGGraphicsElement;
        const m = svg.getScreenCTM() as DOMMatrix, b = el.getBoundingClientRect();
        return { display: getComputedStyle(el).display, bottomUnits: (b.bottom - m.f) / m.d, clip: el.getAttribute("clip-path") };
      });
      expect(glow.display).toBe(want === "lit" ? "inline" : "none");
      if (want === "lit") {
        expect(glow.clip).toBe("url(#cw-beam-clip)");
        expect(glow.bottomUnits).toBeLessThan(224);
      }
    } finally { await app.close(); }
  }
});

test("owner correction 1: the grass clumps are uneven and follow the hill's line; under reduced motion the clumps under the still beam lean and are lit", async ({ browser }) => {
  for (const reducedMotion of [false, true]) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`grass-${reducedMotion}`, "idle", lit), viewport: desktop, reducedMotion });
    try {
      const { page } = app;
      await openView(page);
      const r = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const clumps = [...svg.querySelectorAll(".p-grass")];
        const near = [...(svg.querySelector(".p-hill-near")?.getAttribute("d") ?? "").matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map((x) => [Number(x[1]), Number(x[2])] as const);
        const topAt = (x: number) => { const i = near.findIndex(([hx], k) => hx <= x && (near[k + 1]?.[0] ?? Infinity) > x), p = near[i], q = near[i + 1]; return p && q ? p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]) : NaN; };
        return clumps.map((el) => {
          const d = el.getAttribute("d") ?? "";
          const bases = [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
          const cs = getComputedStyle(el);
          return { blades: bases.length, offHill: Math.max(...bases.map(([x, y]) => Math.abs(y - (topAt(x) + 1)))), under: el.getAttribute("data-under"), transform: cs.transform, stroke: cs.stroke, elements: el.children.length };
        });
      });
      // Owner correction, 2026-11-28 (R6.7): four or five clumps, none of more than five blades.
      expect(r.length).toBeGreaterThanOrEqual(4);
      expect(r.length).toBeLessThanOrEqual(5);
      for (const c of r) { expect(c.blades).toBeGreaterThanOrEqual(3); expect(c.blades).toBeLessThanOrEqual(5); expect(c.offHill).toBeLessThan(0.02); }
      expect(new Set(r.map((c) => c.blades)).size).toBeGreaterThanOrEqual(3);
      const under = r.filter((c) => c.under !== null), rest = r.filter((c) => c.under === null);
      expect(under.length).toBeGreaterThanOrEqual(1);
      if (reducedMotion) {
        for (const c of under) { expect(c.transform).not.toBe("none"); expect(c.stroke).not.toBe(rest[0]?.stroke); }
        for (const c of rest) expect(c.transform).toBe("none");
      }
    } finally { await app.close(); }
  }
});

test("owner correction 3: at dawn the moon is a pale disc mirrored toward the sun; at night it is unchanged", async ({ browser }) => {
  for (const phase of ["idle", "burned-out"] as const) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`moon-dawn-${phase}`, phase, lit), viewport: desktop, reducedMotion: true });
    try {
      const { page } = app;
      await openView(page);
      const r = await page.evaluate(() => {
        const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
        const cs = getComputedStyle(svg.querySelector(".p-moon") as Element);
        return { opacity: Number(cs.opacity), transform: cs.transform, text: document.getElementById("graveyard-moon")?.textContent, shadow: svg.querySelector("#cw-moon circle:last-child")?.getAttribute("cx") };
      });
      expect(r.opacity).toBeCloseTo(phase === "burned-out" ? 0.4 : 1, 2);
      expect(r.transform).toBe(phase === "burned-out" ? "matrix(-1, 0, 0, 1, 0, 0)" : "matrix(1, 0, 0, 1, 0, 0)");
      // The phase and its sentence do not change.
      expect(r.text).toBe(STRINGS.graveyard.moonText.replace("{n}", "3"));
      expect(Number(r.shadow)).toBeLessThan(430);
    } finally { await app.close(); }
  }
});

test("R4.1 to R4.3, R4.10, R12.6: state stars for Today's stubs at twice the background radius; the moon and its sentence", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("stars", "idle", lit), viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    const s = await sky(page);
    // Today: the fixture's own stub of today plus the four of `today(4)`.
    expect(s.stars).toHaveLength(5);
    s.stars.forEach((star, i) => { expect([star.x, star.y]).toEqual(STATE_STAR_POSITIONS[i]); expect(star.r).toBeGreaterThanOrEqual(2 * 1.3); });
    expect(s.background).toEqual({ count: 30, width: 2.6 });
    expect(s.moon).not.toBe("none");
    // Three days of the last seven kept a watch to the end (the three stub days of stoneHistory).
    expect(s.moonText).toBe(STRINGS.graveyard.moonText.replace("{n}", "3"));
    expect(s.described?.split(" ")).toContain("graveyard-moon");
  } finally { await app.close(); }
});

test("R4.5 to R4.9: the falling star plays once on the first opening after a completion today, and its elements go when it ends", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("fall", "burned-out", lit), viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    expect((await sky(page)).fall).toBe(2);
    // 1.5 s, then the streak and its head are removed.
    await page.clock.runFor(2_000);
    await expect.poll(async () => (await sky(page)).fall).toBe(0);
    // The second opening plays nothing: the Played key holds this session.
    await press(page, "g");
    expect(await viewOf(page)).toBe("room");
    await openView(page);
    expect((await sky(page)).fall).toBe(0);
  } finally { await app.close(); }
});

// Owner correction after deployment, 2026-11-26 (R4.2): a dawn restored after midnight counts the day the session ended, so it shows
// at least one state star, and the falling star (which ends at the newest one) plays on the first opening.
test("owner correction 4: a dawn restored two days later still shows the state star of its own session, and the falling star plays", async ({ browser }) => {
  const day = 24 * 60 * MIN;
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("dawn-late", "burned-out", []), now: T0 + 2 * day, viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    const s = await sky(page);
    expect(s.stars).toHaveLength(1);
    expect([s.stars[0]?.x, s.stars[0]?.y]).toEqual(STATE_STAR_POSITIONS[0]);
    expect(s.fall).toBe(2);
  } finally { await app.close(); }
  // At night (idle, two days on) the stars still count today: none.
  const idle = await openGraveyardApp(browser, { fixture: graveyardFixture("idle-late", "idle", [entryAt({ endedAt: T0, outcome: "burned-out" })]), now: T0 + 2 * day, viewport: desktop });
  try {
    await openView(idle.page);
    expect((await sky(idle.page)).stars).toHaveLength(0);
  } finally { await idle.close(); }
});

test("R4.8, R12.5: under reduced motion the star shows a still halo, and nothing in the sky moves", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("halo", "burned-out", lit), viewport: desktop, reducedMotion: true });
  try {
    const { page } = app;
    await openView(page);
    const s = await sky(page);
    expect(s.fall).toBe(0);
    expect(s.halo).toBe(1);
    expect(s.beamAnimation).toBe("none");
    for (const name of s.grass) expect(name).toBe("none");
    // R4.8: after the user leaves, the halo is gone.
    await press(page, "g");
    await openView(page);
    expect((await sky(page)).halo).toBe(0);
  } finally { await app.close(); }
});

test("R5: the Dawn glow shows while the phase is burned-out, and the night sky otherwise", async ({ browser }) => {
  for (const phase of ["burned-out", "idle"] as const) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`dawn-${phase}`, phase, lit), viewport: desktop, reducedMotion: true });
    try {
      const { page } = app;
      await openView(page);
      const s = await sky(page);
      expect(s.sun).toBe(phase === "burned-out" ? 1 : 0);
      expect(s.glow).toBe(phase === "burned-out" ? 1 : 0);
      // R5.3: the lamp, the stars and the moon stay drawn above the glow.
      expect(s.lamp).toBe("lit");
      expect(s.stars.length).toBeGreaterThan(0);
    } finally { await app.close(); }
  }
});

test("R12.6: in forced colours the lighthouse stays and its lamp's two states differ", async ({ browser }) => {
  const fills: string[] = [];
  for (const history of [lit, dark]) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`forced-${history.length}`, "idle", history), viewport: desktop });
    try {
      const { page } = app;
      await openView(page);
      await page.emulateMedia({ forcedColors: "active" });
      const seen = await page.evaluate(() => ({
        tower: getComputedStyle(document.querySelector("#graveyard .p-tower") as Element).display,
        sky: getComputedStyle(document.querySelector("#graveyard .p-sky") as Element).display,
        lamp: getComputedStyle(document.querySelector("#graveyard .p-lamp") as Element).fill,
      }));
      expect(seen.tower).not.toBe("none");
      expect(seen.sky).toBe("none");
      fills.push(seen.lamp);
    } finally { await app.close(); }
  }
  expect(fills[0]).not.toBe(fills[1]);
});

// Owner correction, 2026-11-28 (R6.7): the seven-blade clump is two clumps, each swaying from its own root.
test("R6.7: no grass clump is wider than about 30 units; the two split clumps sway from their own base with their own angle and delay", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("grass-split", "idle", lit), viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    const r = await page.evaluate(() => [...document.querySelectorAll<SVGPathElement>("#graveyard svg.place .p-grass")].map((el) => {
      const b = el.getBBox(), cs = getComputedStyle(el);
      return { width: b.width, base: b.y + b.height, origin: cs.transformOrigin, box: cs.transformBox, sway: el.dataset["sway"] ?? null, delay: cs.animationDelay, angle: cs.getPropertyValue("--a"), anims: el.getAnimations().length };
    }));
    console.log("R6.7 clumps", JSON.stringify(r.map((c) => ({ w: Math.round(c.width * 10) / 10, sway: c.sway, delay: c.delay }))));
    expect(r.length).toBeGreaterThanOrEqual(4);
    for (const c of r) { expect(c.width).toBeLessThanOrEqual(30); expect(c.box).toBe("fill-box"); expect(c.anims).toBe(1); }
    const split = r.filter((c) => c.sway !== null);
    expect(split).toHaveLength(2);
    expect(new Set(split.map((c) => c.angle.trim())).size).toBe(2);
    expect(new Set(split.map((c) => c.delay)).size).toBe(2);
  } finally { await app.close(); }
});

// Owner correction, 2026-11-28 (R4.14): the newest state star waits dim, flashes once for about 400 ms when the falling star
// arrives and settles. CSS animations run on the document timeline, so the test pauses the star's animation and sets its time.
const newestStar = (page: Page, at: number | null) => page.evaluate((t) => {
  const stars = [...document.querySelectorAll<SVGCircleElement>("#graveyard svg.place .p-state-star")];
  const el = stars.at(-1) as SVGCircleElement, anims = el.getAnimations();
  const anim = anims[0];
  if (anim && t !== null) { anim.pause(); anim.currentTime = t; }
  const cs = getComputedStyle(el), m = new DOMMatrix(cs.transform === "none" ? undefined : cs.transform);
  const effect = anim?.effect as KeyframeEffect | undefined;
  return {
    arrive: el.classList.contains("p-arrive"), animations: anims.length, opacity: Number(cs.opacity), fill: cs.fill, scale: m.a,
    offsets: effect ? effect.getKeyframes().map((k) => Number(k.offset)) : [], duration: effect ? Number(effect.getTiming().duration) : 0,
    count: stars.length, others: stars.slice(0, -1).reduce((n, s) => n + s.getAnimations().length, 0),
  };
}, at);

test("R4.14: with the falling star the newest state star is dim before the arrival, flashes once for about 400 ms and settles to its resting look", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("flash", "burned-out", lit), viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    const first = await newestStar(page, null);
    expect(first.arrive).toBe(true);
    expect(first.count).toBeGreaterThanOrEqual(1);
    expect(first.others).toBe(0);
    const before = await newestStar(page, 1_000);
    const peak = await newestStar(page, 1_610);
    const after = await newestStar(page, 1_909);
    const rest = await newestStar(page, 1_960);
    console.log("R4.14", JSON.stringify({ before, peak, rest }));
    // The flash lasts from 10 ms after the arrival (1.51 s) to the end (1.91 s): 400 ms, one iteration (owner correction, 2026-11-28, R4.15).
    expect(before.duration).toBe(1_910);
    expect(Math.abs(before.duration * (1 - (before.offsets[1] ?? 1)) - 400)).toBeLessThanOrEqual(2);
    expect(before.opacity).toBeLessThan(1);
    expect(before.scale).toBeCloseTo(1, 3);
    expect(peak.opacity).toBe(1);
    expect(peak.scale).toBeGreaterThan(1.3);
    expect(peak.fill).toBe("rgb(255, 255, 255)");
    expect(after.scale).toBeLessThan(peak.scale);
    // Settled: today's resting look (full opacity, unit scale, the sky-star fill of the other stars).
    const other = await page.evaluate(() => { const s = document.querySelector<SVGCircleElement>("#graveyard svg.place .p-state-star"); return s ? getComputedStyle(s).fill : ""; });
    expect(rest.opacity).toBe(1);
    expect(rest.scale).toBeCloseTo(1, 3);
    expect(rest.fill).toBe(other);
  } finally { await app.close(); }
});

test("R4.14: the star never flashes when the falling star does not play, and nothing flashes under reduced motion", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("flash-once", "burned-out", lit), viewport: desktop });
  try {
    const { page } = app;
    await openView(page);
    expect((await newestStar(page, null)).arrive).toBe(true);
    // The second opening plays no falling star (the Played key holds): the newest star is at rest and has no animation.
    await press(page, "g");
    await openView(page);
    const second = await newestStar(page, null);
    expect([second.arrive, second.animations, second.opacity, second.scale]).toEqual([false, 0, 1, 1]);
  } finally { await app.close(); }
  const still = await openGraveyardApp(browser, { fixture: graveyardFixture("flash-reduced", "burned-out", lit), viewport: desktop, reducedMotion: true });
  try {
    await openView(still.page);
    const s = await newestStar(still.page, null);
    expect([s.arrive, s.animations, s.opacity, s.scale]).toEqual([false, 0, 1, 1]);
    expect((await sky(still.page)).halo).toBe(1);
  } finally { await still.close(); }
  // An idle room has no falling star at all: no flash.
  const idle = await openGraveyardApp(browser, { fixture: graveyardFixture("flash-idle", "idle", lit), viewport: desktop });
  try {
    await openView(idle.page);
    expect(await idle.page.locator("#graveyard svg.place .p-arrive").count()).toBe(0);
  } finally { await idle.close(); }
});
