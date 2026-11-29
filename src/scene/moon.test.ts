import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { INITIAL_STATE, step } from "../engine";
import { MOON, moonProgress, windowMoonPosition } from "./moon";
import { sceneModel } from "./model";
import { PANES } from "./setting";

const T0 = Date.UTC(2026, 10, 10, 20, 0, 0);
const lit = step(INITIAL_STATE, { type: "light", length: 25 }, T0);

describe("windowMoonPosition (night-and-graveyard D6)", () => {
  it("starts at the lower left and ends at the upper right of the arc", () => {
    expect(windowMoonPosition("lit", 1)).toEqual({ x: 250, y: 210 });
    expect(windowMoonPosition("lit", 0)).toEqual({ x: 351.5, y: 70 });
    expect(windowMoonPosition("lit", 0.5)).toEqual({ x: 301, y: 140 });
  });
  it("clamps the progress to [0, 1]", () => {
    expect(windowMoonPosition("lit", 2)).toEqual({ x: 250, y: 210 });
    expect(windowMoonPosition("paused", -1)).toEqual({ x: 351.5, y: 70 });
    expect(windowMoonPosition("lit", Number.NaN)).toEqual({ x: 250, y: 210 });
  });
  it("quantises both coordinates to 0.5 room unit", () => {
    for (const w of [0.123, 0.377, 0.5019, 0.9991]) {
      const p = windowMoonPosition("lit", w);
      expect(p.x * 2).toBe(Math.round(p.x * 2));
      expect(p.y * 2).toBe(Math.round(p.y * 2));
      expect(Math.abs(p.x - (250 + 101.5 * (1 - w)))).toBeLessThanOrEqual(0.25 + 1e-9);
      expect(Math.abs(p.y - (210 - 140 * (1 - w)))).toBeLessThanOrEqual(0.25 + 1e-9);
    }
  });
  it("shows idle and snuffed at the start, and holds paused at the same progress as lit", () => {
    expect(windowMoonPosition("idle", 1)).toEqual({ x: 250, y: 210 });
    expect(windowMoonPosition("snuffed", 0)).toEqual({ x: 250, y: 210 });
    expect(windowMoonPosition("paused", 0.4)).toEqual(windowMoonPosition("lit", 0.4));
  });
  it("sets when burned out: below the sill, at the end of the arc's x", () => {
    expect(windowMoonPosition("burned-out", 0)).toEqual({ x: 351.5, y: 265 });
    expect(MOON.setY - MOON.radius).toBeGreaterThan(250);
  });
  it("progress depends on the wax fraction only", () => {
    expect(moonProgress("lit", 0.25)).toBe(0.75);
    expect(moonProgress("idle", 0.25)).toBe(0);
  });
  it("sceneModel carries the position: start in idle, half way at half wax, set after the end", () => {
    expect(sceneModel(INITIAL_STATE, T0)).toMatchObject({ moonX: 250, moonY: 210 });
    expect(sceneModel(lit, T0 + 12.5 * 60_000)).toMatchObject({ moonX: 301, moonY: 140 });
    expect(sceneModel(step(lit, { type: "tick" }, T0 + 25 * 60_000), T0 + 26 * 60_000)).toMatchObject({ moonX: 351.5, moonY: 265 });
    expect(sceneModel(step(lit, { type: "snuff" }, T0 + 7 * 60_000), T0 + 8 * 60_000)).toMatchObject({ moonX: 250, moonY: 210 });
  });
  it("the disc lies inside one pane at both ends of the arc", () => {
    const inside = (cx: number, cy: number) => PANES.some((p) => cx - MOON.radius >= p.x && cx + MOON.radius <= p.x + p.w && cy - MOON.radius >= p.y && cy + MOON.radius <= p.y + p.h);
    expect(inside(MOON.start.x, MOON.start.y)).toBe(true);
    expect(inside(MOON.end.x, MOON.end.y)).toBe(true);
  });
});

describe("the moon's colours", () => {
  const css = readFileSync(new URL("./scene.css", import.meta.url), "utf8");
  const hex = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1] ?? "";
  const lum = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const s = parseInt(h.slice(i, i + 2), 16) / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  it("the disc is #dfe6f2 and has at least 3:1 against both pane stops", () => {
    expect(hex("moon-disc").toLowerCase()).toBe("#dfe6f2");
    expect(ratio(hex("moon-disc"), hex("window-night"))).toBeGreaterThanOrEqual(14);
    expect(ratio(hex("moon-disc"), hex("window-moon"))).toBeGreaterThanOrEqual(12);
  });
});
