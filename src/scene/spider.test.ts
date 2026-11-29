// The spider (room-furniture D4, R6): its level from the pause allowance, the property written once per quantised change, its drawing, its
// colour against the stones and the unchanged accessible name.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INITIAL_STATE, MS_PER_MINUTE, PAUSE_LIMIT_MS, step } from "../engine";
import type { State } from "../engine";
import { STRINGS } from "../strings";
import { DOOR_RECT, KEEP_CLEAR_COLUMN_UNITS, KEEP_CLEAR_WINDOW_UNITS, LANDSCAPE_COLUMN_GUARD, LANDSCAPE_WINDOW_GUARD } from "../ui/layout";
import { COBWEB, SHELF, SPIDER } from "./constants";
import { sceneModel } from "./model";
import { createScene } from "./render";
import type { SceneRoot } from "./render";
import { ROOM_SVG, SPIDER_LEGS } from "./room";

const T0 = 1_800_000_000_000;
const MIN = MS_PER_MINUTE;
const CSS = readFileSync(new URL("./scene.css", import.meta.url), "utf8");
const CODE = CSS.replace(/\/\*[\s\S]*?\*\//g, "");

const lit = (): State => step(INITIAL_STATE, { type: "light", length: 25 }, T0);
/** Paused one minute into a 25-minute session: the allowance starts at `T0 + MIN`. */
const PAUSED_AT = T0 + MIN;
const paused = (): State => step(lit(), { type: "pause" }, PAUSED_AT);
const level = (state: State, now: number, reducedMotion = false): number => sceneModel(state, now, { reducedMotion }).spiderLevel;

describe("spiderLevel (R6.2 to R6.5)", () => {
  it("is 0 in every phase but paused", () => {
    const resumed = step(paused(), { type: "resume" }, PAUSED_AT + 8 * MIN); // 8 of the 10 minutes used, but running again
    const burned = step(lit(), { type: "tick" }, T0 + 25 * MIN);
    const snuffed = step(lit(), { type: "snuff" }, T0 + 2 * MIN);
    expect(level(INITIAL_STATE, T0)).toBe(0);
    expect(level(lit(), T0 + 5 * MIN)).toBe(0);
    expect(level(resumed, PAUSED_AT + 9 * MIN)).toBe(0);
    expect(level(burned, T0 + 30 * MIN)).toBe(0);
    expect(level(snuffed, T0 + 3 * MIN)).toBe(0);
  });
  it("is 0 while paused with the allowance untouched", () => {
    expect(level(paused(), PAUSED_AT)).toBe(0);
    expect(level(paused(), PAUSED_AT - 5000)).toBe(0); // a clock that moved backwards cannot give more than the allowance
    expect(level(paused(), PAUSED_AT, true)).toBe(0);
  });
  it("is 0.5 at half the allowance and 1 when it is spent", () => {
    expect(level(paused(), PAUSED_AT + PAUSE_LIMIT_MS / 2)).toBe(0.5);
    expect(level(paused(), PAUSED_AT + PAUSE_LIMIT_MS / 2, true)).toBe(0.5);
    expect(level(paused(), PAUSED_AT + PAUSE_LIMIT_MS)).toBe(1);
    expect(level(paused(), PAUSED_AT + PAUSE_LIMIT_MS + 5 * MIN)).toBe(1); // past the end, still clamped
    expect(level(paused(), PAUSED_AT + PAUSE_LIMIT_MS, true)).toBe(1);
  });
  it("counts the allowance already used by earlier pauses", () => {
    const again = step(step(paused(), { type: "resume" }, PAUSED_AT + 5 * MIN), { type: "pause" }, PAUSED_AT + 6 * MIN);
    expect(level(again, PAUSED_AT + 6 * MIN)).toBe(0.5);
    expect(level(again, PAUSED_AT + 9 * MIN)).toBe(0.8);
  });
  it("is a multiple of 1/170, or of 1/8 under reduced motion, and never leaves [0, 1]", () => {
    for (let ms = -1000; ms <= PAUSE_LIMIT_MS + 3000; ms += 997) {
      const fine = level(paused(), PAUSED_AT + ms);
      const coarse = level(paused(), PAUSED_AT + ms, true);
      expect(Math.abs(fine * SPIDER.steps - Math.round(fine * SPIDER.steps)), `${ms} ms`).toBeLessThan(1e-9);
      expect(Math.abs(coarse * 8 - Math.round(coarse * 8)), `${ms} ms`).toBeLessThan(1e-9);
      for (const v of [fine, coarse]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(SPIDER.steps).toBe(170);
    expect(SPIDER.reducedSteps).toBe(8);
  });
  it("never decreases as the pause runs on", () => {
    let last = 0;
    for (let ms = 0; ms <= PAUSE_LIMIT_MS; ms += 503) {
      const v = level(paused(), PAUSED_AT + ms);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });
});

describe("--spider-level written once per quantised change (R6.5)", () => {
  function fakeRoot() {
    const properties = new Map<string, string>();
    const writes: string[] = [];
    const root: SceneRoot = {
      innerHTML: "",
      style: { setProperty: (name, value) => { properties.set(name, value); if (name === "--spider-level") writes.push(value); } },
      classList: { add: () => undefined },
      setAttribute: () => undefined,
    };
    return { root, properties, writes };
  }
  it("is written once per distinct quantised level over a whole pause, at most 171 times", () => {
    const f = fakeRoot();
    const scene = createScene(f.root);
    const state = paused();
    const seen: number[] = [];
    for (let ms = 0; ms <= PAUSE_LIMIT_MS; ms += 100) {
      const model = sceneModel(state, PAUSED_AT + ms);
      if (seen[seen.length - 1] !== model.spiderLevel) seen.push(model.spiderLevel);
      scene.apply(model);
    }
    expect(f.writes).toEqual(seen.map(String));
    expect(f.writes.length).toBeGreaterThan(100);
    expect(f.writes.length).toBeLessThanOrEqual(171);
    expect(f.properties.get("--spider-level")).toBe("1");
  });
  it("is written at most 9 times under reduced motion", () => {
    const f = fakeRoot();
    const scene = createScene(f.root);
    for (let ms = 0; ms <= PAUSE_LIMIT_MS; ms += 100) scene.apply(sceneModel(paused(), PAUSED_AT + ms, { reducedMotion: true }));
    expect(f.writes.length).toBeLessThanOrEqual(9);
    expect(f.writes[0]).toBe("0");
    expect(f.writes[f.writes.length - 1]).toBe("1");
  });
  it("writes nothing again for an unchanged level, and returns to 0 when the pause ends", () => {
    const f = fakeRoot();
    const scene = createScene(f.root);
    scene.apply(sceneModel(paused(), PAUSED_AT + 5 * MIN));
    scene.apply(sceneModel(paused(), PAUSED_AT + 5 * MIN));
    expect(f.writes).toEqual(["0.5"]);
    scene.apply(sceneModel(step(paused(), { type: "resume" }, PAUSED_AT + 5 * MIN), PAUSED_AT + 5 * MIN));
    expect(f.writes).toEqual(["0.5", "0"]);
  });
});

describe("the drawing (R6.1, R6.3, R6.9)", () => {
  const group = (cls: string): string => {
    const start = ROOM_SVG.indexOf(`<g class="${cls}">`);
    return start < 0 ? "" : ROOM_SVG.slice(start, ROOM_SVG.indexOf("</g></g>", start) + 8);
  };
  const rig = group("spider-rig");
  const threadRig = ROOM_SVG.slice(ROOM_SVG.indexOf('<g class="thread-rig">'), ROOM_SVG.indexOf("</g>", ROOM_SVG.indexOf('<g class="thread-rig">')) + 4);
  const rules = (sel: string): string => CODE.split("}").filter((r) => (r.split("{")[0] ?? "").includes(sel)).join("}");

  it("is one thread rig after the web in the setting group, and one spider rig of a body and one legs path above the night layer", () => {
    expect(ROOM_SVG.match(/<g class="spider"/g)).toHaveLength(1);
    expect(ROOM_SVG.match(/class="thread"/g)).toHaveLength(1);
    expect(threadRig.match(/<(g|path|ellipse)\b/g)).toHaveLength(2);
    // Owner correction, 2026-11-28 (task 14.1): two groups, the legs' pale edge, the body and the black legs.
    expect(rig.match(/<(g|path|ellipse)\b/g)).toHaveLength(5);
    expect(rig.match(/<path class="spider-edge" d="([^"]+)"/)?.[1]).toBe(rig.match(/<path class="spider-legs" d="([^"]+)"/)?.[1]);
    expect(rig.indexOf("spider-edge")).toBeLessThan(rig.indexOf("spider-body"));
    expect(rig.indexOf("spider-body")).toBeLessThan(rig.indexOf("spider-legs"));
    const setting = ROOM_SVG.indexOf('<g class="setting">'), night = ROOM_SVG.indexOf('<rect class="night"');
    const thread = ROOM_SVG.indexOf('<g class="thread-rig">');
    expect(thread).toBeGreaterThan(ROOM_SVG.indexOf('<g class="cobweb">'));
    expect(thread).toBeGreaterThan(setting);
    expect(thread).toBeLessThan(night);
    // Owner decision 2026-11-27 (spider visibility): the spider is state and is drawn above the night layer, before the window and the candle.
    const at = ROOM_SVG.indexOf('<g class="spider-rig">');
    expect(at).toBeGreaterThan(night);
    expect(at).toBeLessThan(ROOM_SVG.indexOf('<g class="window"'));
  });
  it("hangs the thread from the web's horizontal spoke, 65 units long at rest, in the strip's middle", () => {
    const x = SPIDER.x;
    expect(ROOM_SVG).toContain(`class="thread" d="M${x} ${SPIDER.anchorY}V${SPIDER.anchorY + SPIDER.rest}"`);
    expect(SPIDER.anchorY).toBe(COBWEB.hub.y);
    expect(COBWEB.hub.x - COBWEB.radius).toBeLessThan(x); // on the 180 degree spoke, which runs left from the hub
    expect(x).toBeLessThan(COBWEB.hub.x);
    expect(SPIDER.strip).toEqual({ x: 558, y: 331, w: 32, h: 200 });
    expect(x).toBe(SPIDER.strip.x + SPIDER.strip.w / 2);
    expect(SPIDER.anchorY + SPIDER.rest).toBe(SPIDER.strip.y);
  });
  it("keeps the thread's top at the web and lengthens it by 170 units as the spider goes down 170 units", () => {
    const thread = rules(".thread");
    expect(thread).toContain(`transform-origin: ${SPIDER.x}px ${SPIDER.anchorY}px`);
    expect(thread).toContain("scaleY(calc(1 + var(--spider-level, 0) * 170 / 65))");
    expect(CODE).toMatch(/\.spider\s*\{\s*transform:\s*translateY\(calc\(var\(--spider-level, 0\) \* 170px\)\)/);
    expect(SPIDER.travel).toBe(170);
    expect(SPIDER.rest * (1 + 170 / 65)).toBeCloseTo(SPIDER.rest + SPIDER.travel, 9);
    expect(SPIDER.rest).toBe(65);
  });
  it("moves up with the web in landscape, by the rig, so the inner transforms stay the level's", () => {
    // Owner correction, 2026-11-28 (R5.12): the landscape web's hub is (620, 16), so the rig moves by (20, -250); travel, level and rest stay.
    expect(rules(".candle-scene[data-landscape] .spider-rig")).toContain("translate(20px, -250px)");
    expect(rules(".candle-scene[data-landscape] .thread-rig")).toContain("translate(20px, -250px)");
    expect(COBWEB.hub.y + COBWEB.landscapeDy).toBe(COBWEB.landscapeHub.y);
    expect(COBWEB.hub.x + COBWEB.landscapeDx).toBe(COBWEB.landscapeHub.x);
    expect(SPIDER.landscapeStrip).toEqual({ x: SPIDER.strip.x + COBWEB.landscapeDx, y: SPIDER.strip.y + COBWEB.landscapeDy, w: 32, h: 200 });
    expect(SPIDER.landscapeStrip).toEqual({ x: 578, y: 81, w: 32, h: 200 });
    expect(SPIDER.travel).toBe(170);
    expect(rules(".candle-scene[data-landscape] .spider-rig")).not.toContain("--spider-level");
  });
  it("has one 1 s transition on the spider and thread only, after the first paint, and the blanket override removes it", () => {
    const transitions = CODE.split("}").filter((r) => /transition\s*:/.test(r) && /\.(?:spider|thread)\b/.test(r.split("{")[0] ?? ""));
    expect(transitions).toHaveLength(1);
    expect(transitions[0]).toContain('.candle-scene[data-settled="true"] .spider');
    expect(transitions[0]).toContain('.candle-scene[data-settled="true"] .thread');
    expect(transitions[0]).toContain("transition: transform 1s ease");
    const reduced = CODE.slice(CODE.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\.candle-scene \*\s*\{[^}]*transition: none !important/);
  });
  it("draws no glow, no filter and no inline colour; the body's only rim is the existing --sky-star token", () => {
    expect(rig).not.toMatch(/\b(?:fill|stroke|style|filter)=/);
    expect(threadRig).not.toMatch(/\b(?:fill|stroke|style|filter)=/);
    expect(rules(".spider")).not.toMatch(/filter|drop-shadow|glow|(?<!stroke-)opacity/);
    expect(rules(".spider-body")).not.toMatch(/filter|drop-shadow/);
    // Owner item 4 (2026-11-27) and correction 14.1 (2026-11-28): no ring round the body. The body's 2-unit stroke is painted under its black
    // fill (about 1 unit shows) and the legs have a 3-unit copy under the 1-unit black legs: an edge about 1 unit wide round the whole silhouette,
    // in the existing --sky-star token at 0.8 opacity, no new colour.
    expect(rules(".spider-body")).toContain("stroke: var(--sky-star); stroke-width: 2; paint-order: stroke; stroke-opacity: 0.8;");
    expect(rules(".spider-edge")).toContain("stroke: var(--sky-star); stroke-width: 3;");
    expect(rules(".spider-edge")).toContain("stroke-opacity: 0.8;");
    expect(rules(".spider-edge")).toContain("fill: none;");
  });
  it("dims only the edge, only with the flame out and no pause (idle, burned-out, snuffed); lit and paused keep 0.8 (R6.11)", () => {
    const dim = CODE.split("}").filter((r) => /stroke-opacity/.test(r) && /:is\(\.spider-body, \.spider-edge\)\s*$/.test((r.split("{")[0] ?? "").trim()));
    expect(dim).toHaveLength(1);
    const selector = dim[0]?.split("{")[0] ?? "";
    expect(selector).toContain('[data-phase="idle"]');
    expect(selector).toContain('[data-phase="burned-out"]');
    expect(selector).toContain('[data-phase="snuffed"]');
    expect(selector).not.toMatch(/"lit"|"paused"/);
    expect(selector.trim().endsWith(":is(.spider-body, .spider-edge)")).toBe(true);
    expect(dim[0]).toMatch(/stroke-opacity:\s*0\.45;/);
    // no position, size, glow or element changes: the only property is the edge's opacity
    expect((dim[0]?.split("{")[1] ?? "").trim()).toBe("stroke-opacity: 0.45;");
  });
  it("is hidden in forced colours with the setting (the hidden sentence carries the state)", () => {
    const forced = CODE.slice(CODE.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/\.setting, \.warm-tint, \.door-wood, \.stars, \.spider-rig \{ display: none; \}/);
  });
  it("keeps the body, the legs and the moving thread inside the strip at every level, compact and landscape", () => {
    const pts = [...SPIDER_LEGS.flat(), ...SPIDER_LEGS.flat().map(([x, y]): readonly [number, number] => [2 * SPIDER.x - x, y])];
    const body = SPIDER.body;
    pts.push([SPIDER.x - body.rx, body.cy - body.ry], [SPIDER.x + body.rx, body.cy + body.ry]);
    for (const [strip, dy, dx] of [[SPIDER.strip, 0, 0], [SPIDER.landscapeStrip, SPIDER.landscapeStrip.y - SPIDER.strip.y, SPIDER.landscapeStrip.x - SPIDER.strip.x]] as const) {
      for (const level of [0, 0.25, 0.5, 1]) {
        for (const [px, y] of pts) {
          const x = px + dx;
          expect(x, "x").toBeGreaterThanOrEqual(strip.x);
          expect(x, "x").toBeLessThanOrEqual(strip.x + strip.w);
          expect(y + dy + level * SPIDER.travel, `y at ${level}`).toBeGreaterThanOrEqual(strip.y);
          expect(y + dy + level * SPIDER.travel, `y at ${level}`).toBeLessThanOrEqual(strip.y + strip.h);
        }
        // the thread's moving part ends at the body's top and stays in the strip
        const bottom = SPIDER.anchorY + dy + SPIDER.rest + level * SPIDER.travel;
        expect(bottom).toBeLessThanOrEqual(strip.y + strip.h);
      }
    }
  });
  it("is clear of the candle column, the halo, the window, the stub shelf and the Door in both compositions", () => {
    const apart = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
      a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
    const strip = SPIDER.strip, land = SPIDER.landscapeStrip;
    expect(apart(strip, KEEP_CLEAR_COLUMN_UNITS)).toBe(true);
    expect(apart(strip, KEEP_CLEAR_WINDOW_UNITS)).toBe(true);
    expect(apart(strip, { x: SHELF.x, y: SHELF.y, w: SHELF.w, h: SHELF.h })).toBe(true);
    expect(apart(strip, DOOR_RECT)).toBe(true);
    expect(apart(land, LANDSCAPE_COLUMN_GUARD)).toBe(true);
    expect(apart(land, LANDSCAPE_WINDOW_GUARD)).toBe(true);
    expect(apart(land, { x: SHELF.x + SHELF.landscapeDx, y: SHELF.y + SHELF.landscapeDy, w: SHELF.w, h: SHELF.landscape.h })).toBe(true);
    expect(apart(land, DOOR_RECT)).toBe(true);
    // the halo (r 120 about (300, 410)) is 258 units from the nearest drawn point
    expect(Math.hypot(strip.x - 300, strip.y - 410)).toBeGreaterThan(120);
    expect(strip.x).toBeGreaterThan(300 + 120);
    expect(strip.x + strip.w).toBeLessThanOrEqual(600);
  });
});

describe("the body colour against the stones (R6.8)", () => {
  const token = (name: string): string => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(CODE)?.[1] ?? "";
  const lum = (hex: string): number => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
  };
  const ratio = (a: string, b: string): number => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
  };
  it("is at least 3:1 against every stone token at token level", () => {
    const body = token("--spider-body");
    expect(body).not.toBe("");
    for (let i = 0; i < 5; i++) {
      const stone = token(`--set-stone-${i}`);
      expect(stone, `stone ${i}`).not.toBe("");
      expect(ratio(body, stone), `against --set-stone-${i}`).toBeGreaterThanOrEqual(3);
    }
  });
  it("is used for the body and the legs, and for nothing else", () => {
    expect(CODE).toMatch(/\.spider-body\s*\{\s*fill:\s*var\(--spider-body\)/);
    expect(CODE).toMatch(/\.spider-legs\s*\{\s*stroke:\s*var\(--spider-body\)/);
    expect(CODE.match(/var\(--spider-body\)/g)).toHaveLength(2);
  });
});

describe("the accessible name (R6.7)", () => {
  it("is the flame mode's string with the distraction count, and never mentions the spider or a time, at every level", () => {
    for (const ms of [0, 5 * MIN, 10 * MIN]) {
      const m = sceneModel(paused(), PAUSED_AT + ms);
      let label = "";
      const root: SceneRoot = { innerHTML: "", style: { setProperty: () => undefined }, classList: { add: () => undefined }, setAttribute: (n, v) => { if (n === "aria-label") label = v; } };
      createScene(root).apply(m, { labelSuffix: "2 distractions" });
      expect(label).toBe(`${STRINGS.scene.paused} 2 distractions.`);
      expect(label).not.toMatch(/spider|\d:\d/i);
    }
  });
});
