// room-furniture D2 (R2.1, R2.4, R2.5, R2.6): the wider window's glass, the moon and its glow inside it, in both compositions.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDSCAPE_WINDOW, WINDOW } from "./constants";
import { MOON, windowMoonPosition } from "./moon";
import { ROOM_SVG } from "./room";
import { PANES, PANE_FRAME, STARS } from "./setting";

const css = readFileSync(new URL("./scene.css", import.meta.url), "utf8");

/** The glass: the bounding box of the four panes, in compact window units. */
const GLASS = {
  x0: Math.min(...PANES.map((p) => p.x)),
  y0: Math.min(...PANES.map((p) => p.y)),
  x1: Math.max(...PANES.map((p) => p.x + p.w)),
  y1: Math.max(...PANES.map((p) => p.y + p.h)),
};
/** The landscape remap of a compact point: translate(-75, 44) scale(243 / 145, 275 / 210) translate(-228, -50). */
const SX = LANDSCAPE_WINDOW.width / WINDOW.width;
const SY = LANDSCAPE_WINDOW.height / WINDOW.height;
const toLandscape = (x: number, y: number) => ({ x: LANDSCAPE_WINDOW.x + (x - WINDOW.x) * SX, y: LANDSCAPE_WINDOW.y + (y - WINDOW.y) * SY });
/** Progress values 0, 0.01 ... 1 as the wax fraction left (the moon's progress is 1 - wax). */
const WAX = Array.from({ length: 101 }, (_, i) => i / 100);

describe("the window frame (room-furniture R2.1)", () => {
  it("is {228, 50, 145, 210} compact and {-75, 44, 243, 275} landscape, with the same remap in the stylesheet", () => {
    expect([WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height]).toEqual([228, 50, 145, 210]);
    expect(PANE_FRAME).toMatchObject({ x: 228, y: 50, w: 145, h: 210 });
    expect([LANDSCAPE_WINDOW.x, LANDSCAPE_WINDOW.y, LANDSCAPE_WINDOW.width, LANDSCAPE_WINDOW.height]).toEqual([-75, 44, 243, 275]);
    expect(css).toContain("transform: translate(-75px, 44px) scale(calc(243 / 145), calc(275 / 210)) translate(-228px, -50px);");
    expect(css).toContain("scale(calc(145 / 243), calc(210 / 275))");
    // The compact frame's corners map onto the landscape rectangle.
    expect(toLandscape(WINDOW.x, WINDOW.y)).toEqual({ x: -75, y: 44 });
    expect(toLandscape(WINDOW.x + WINDOW.width, WINDOW.y + WINDOW.height)).toEqual({ x: 168, y: 319 });
  });
  it("keeps the panes and the stars inside the frame, with the glass 8 units in from the frame's sides and top", () => {
    expect(GLASS).toEqual({ x0: 236, y0: 58, x1: 365, y1: 250 });
    expect(GLASS.x0 - WINDOW.x).toBe(PANE_FRAME.frame);
    expect(WINDOW.x + WINDOW.width - GLASS.x1).toBe(PANE_FRAME.frame);
    for (const [x, y, r] of STARS) {
      expect(PANES.some((p) => x - r >= p.x && x + r <= p.x + p.w && y - r >= p.y && y + r <= p.y + p.h)).toBe(true);
    }
  });
  it("opens the pane mask over the whole frame, so the soft edge is not cut", () => {
    expect(ROOM_SVG).toContain(`<mask id="cw-panes" maskUnits="userSpaceOnUse" x="${WINDOW.x - 4}" y="${WINDOW.y - 4}" width="${WINDOW.width + 8}" height="${WINDOW.height + 8}">`);
  });
});

describe("the moon and its glow stay inside the glass at every progress value (R2.4)", () => {
  const glowRadius = MOON.radius * 2;
  it("compact: the disc lies inside the glass and the glow inside the pane mask, which is the four panes", () => {
    for (const w of WAX) {
      const { x, y } = windowMoonPosition("lit", w);
      const label = `wax ${w}`;
      expect(x - MOON.radius, label).toBeGreaterThanOrEqual(GLASS.x0);
      expect(x + MOON.radius, label).toBeLessThanOrEqual(GLASS.x1);
      expect(y - MOON.radius, label).toBeGreaterThanOrEqual(GLASS.y0);
      expect(y + MOON.radius, label).toBeLessThanOrEqual(GLASS.y1);
      // The glow is wider than the disc; the mask rectangle holds it, and the mask shows only the panes.
      expect(x - glowRadius, label).toBeGreaterThanOrEqual(WINDOW.x - 4);
      expect(x + glowRadius, label).toBeLessThanOrEqual(WINDOW.x + WINDOW.width + 4);
      expect(y - glowRadius, label).toBeGreaterThanOrEqual(WINDOW.y - 4);
      expect(y + glowRadius, label).toBeLessThanOrEqual(WINDOW.y + WINDOW.height + 4);
    }
    expect(ROOM_SVG).toMatch(/<g class="moon-glass" mask="url\(#cw-panes\)">/);
  });
  it("landscape: the remapped disc keeps its radius and lies inside the remapped glass", () => {
    const g0 = toLandscape(GLASS.x0, GLASS.y0), g1 = toLandscape(GLASS.x1, GLASS.y1);
    for (const w of WAX) {
      const m = windowMoonPosition("lit", w);
      const c = toLandscape(m.x, m.y);
      const label = `wax ${w}`;
      expect(c.x - MOON.radius, label).toBeGreaterThanOrEqual(g0.x);
      expect(c.x + MOON.radius, label).toBeLessThanOrEqual(g1.x);
      expect(c.y - MOON.radius, label).toBeGreaterThanOrEqual(g0.y);
      expect(c.y + MOON.radius, label).toBeLessThanOrEqual(g1.y);
    }
  });
  it("landscape: the moon's counter-scale undoes the remap's scale, so the disc stays round", () => {
    expect(SX * (WINDOW.width / LANDSCAPE_WINDOW.width)).toBeCloseTo(1, 12);
    expect(SY * (WINDOW.height / LANDSCAPE_WINDOW.height)).toBeCloseTo(1, 12);
  });
  it("sets below the sill once burned out, in both compositions", () => {
    const set = windowMoonPosition("burned-out", 0);
    expect(set.y - MOON.radius).toBeGreaterThan(PANE_FRAME.sillY);
    expect(toLandscape(set.x, set.y).y - MOON.radius).toBeGreaterThan(toLandscape(0, PANE_FRAME.sillY).y);
  });
});

describe("the disc against the pane (R2.5)", () => {
  const hex = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))?.[1] ?? "";
  const lum = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const s = parseInt(h.slice(i, i + 2), 16) / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
  };
  const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  it("keeps at least 3:1 against both stops of the pane's gradient, which is the same gradient at every position of the disc", () => {
    const disc = hex("moon-disc");
    expect(disc).not.toBe("");
    for (const stop of ["window-moon", "window-night"]) expect(ratio(disc, hex(stop)), stop).toBeGreaterThanOrEqual(3);
    // The pane's gradient is the only fill under the disc: one linear gradient from the top stop to the bottom stop.
    expect(ROOM_SVG).toMatch(/<linearGradient id="cw-window-grad" x1="0" y1="0" x2="0" y2="1"><stop class="st-window-moon" offset="0"\/><stop class="st-window-night" offset="1"\/><\/linearGradient>/);
  });
});
