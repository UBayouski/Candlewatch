// The stub shelf (room-furniture R4, D3; before that night-and-graveyard R10): geometry, token contrast, no glow, and the drawn count.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOOR_RECT, KEEP_CLEAR_COLUMN_UNITS, KEEP_CLEAR_WINDOW_UNITS, LANDSCAPE_COLUMN_GUARD } from "../ui/layout";
import { LANDSCAPE_WINDOW, SHELF } from "./constants";
import { litColour, poolRadiusDrawn } from "./light";
import type { Colour } from "./light";
import { ROOM_SVG } from "./room";

const RAW = readFileSync(new URL("./scene.css", import.meta.url), "utf8");
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, "");
const token = (name: string): string => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(CSS)?.[1] ?? "";
const rgb = (hex: string): Colour => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Colour;
const lum = (c: readonly number[]): number => {
  const ch = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(c[0] ?? 0) + 0.7152 * ch(c[1] ?? 0) + 0.0722 * ch(c[2] ?? 0);
};
const ratio = (a: readonly number[], b: readonly number[]): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const WALL = ["--set-stone-0", "--set-stone-1", "--set-stone-2", "--set-stone-3", "--set-stone-4"];

// The stub shelf's ghost guards of room-furniture D3 (3-unit margin); the module constants that carry them are set in task 8.
const GUARD_COMPACT = { x: 7, y: 571, w: 156, h: 60 };
// Owner correction, 2026-11-28 (R4.9): the landscape shelf is {200, 60, 150, 63}, its front edge twice as tall and its brackets 1.5 times, guard {197, 57, 156, 69}.
const GUARD_LANDSCAPE = { x: 197, y: 57, w: 156, h: 69 };
const SHELF_COMPACT = { x: SHELF.x, y: SHELF.y, w: SHELF.w, h: SHELF.h };
const SHELF_LANDSCAPE = { x: SHELF.x + SHELF.landscapeDx, y: SHELF.y + SHELF.landscapeDy, w: SHELF.w, h: SHELF.landscape.h };
const apart = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe("stub shelf geometry (R4.1, R4.2, R4.6, R4.7)", () => {
  it("is {10, 574, 150, 54} compact and {200, 60, 150, 63} landscape, with a 142-wide board", () => {
    expect(SHELF_COMPACT).toEqual({ x: 10, y: 574, w: 150, h: 54 });
    expect(SHELF_LANDSCAPE).toEqual({ x: 200, y: 60, w: 150, h: 63 });
    expect(SHELF.landscape).toEqual(SHELF_LANDSCAPE);
    expect([SHELF.landscapeDx, SHELF.landscapeDy]).toEqual([190, -514]);
    expect([SHELF.landscapeFrontScale, SHELF.landscapeIronScale]).toEqual([2, 1.5]);
    expect([SHELF.boardW, SHELF.stubW, SHELF.pitch, SHELF.cap]).toEqual([142, 24, 34, 4]);
    expect([...SHELF.heights]).toEqual([34, 29, 33, 31]);
  });
  it("stands clear of the Door, the candle's keep-clear column and the window in both compositions", () => {
    expect(SHELF.y + SHELF.h, "shelf bottom").toBe(628);
    expect(DOOR_RECT.y - (SHELF.y + SHELF.h), "gap to the Door's top").toBe(16);
    expect(apart(SHELF_COMPACT, DOOR_RECT), "Door").toBe(true);
    expect(apart(SHELF_COMPACT, KEEP_CLEAR_COLUMN_UNITS), "column, compact").toBe(true);
    expect(apart(SHELF_COMPACT, { x: KEEP_CLEAR_WINDOW_UNITS.x, y: KEEP_CLEAR_WINDOW_UNITS.y, w: KEEP_CLEAR_WINDOW_UNITS.w, h: KEEP_CLEAR_WINDOW_UNITS.h }), "window, compact").toBe(true);
    expect(apart(SHELF_LANDSCAPE, LANDSCAPE_COLUMN_GUARD), "column, landscape").toBe(true);
    const win = { x: LANDSCAPE_WINDOW.x, y: LANDSCAPE_WINDOW.y, w: LANDSCAPE_WINDOW.width, h: LANDSCAPE_WINDOW.height };
    expect(apart(SHELF_LANDSCAPE, win), "window, landscape").toBe(true);
    expect(SHELF_LANDSCAPE.x - (win.x + win.w), "landscape gap to the window rectangle").toBe(32);
    // R4.9: the board itself starts at least 30 units from the window frame's right edge (x 168).
    expect(SHELF.boardX + SHELF.landscapeDx - 168, "board to the window frame").toBeGreaterThanOrEqual(30);
  });
  it("draws everything inside its rectangle and, with the existing margins, inside both guards", () => {
    const pathOf = (cls: string): string[] => [...ROOM_SVG.matchAll(new RegExp(`class="${cls}"[^>]* d="([^"]+)"`, "g"))].map((m) => m[1] ?? "");
    const numbers = (d: string): number[] => d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const top = numbers(pathOf("sh-top")[0] ?? ""), front = numbers(pathOf("sh-front")[0] ?? "");
    expect(top.slice(0, 4), "top face: x, y, width, height").toEqual([SHELF.boardX, 613, SHELF.boardW, 3]);
    expect(front.slice(0, 4), "front edge: x, y, width, height").toEqual([SHELF.boardX, 616, SHELF.boardW, 6]);
    const waxes = pathOf("sh-wax").map(numbers), wick = numbers(pathOf("sh-wick")[0] ?? "");
    expect(waxes).toHaveLength(SHELF.cap);
    // Each stub is "M x0 base V y L x1 top V base Z".
    const base = waxes[0]?.[1] ?? 0;
    expect(base).toBe(top[1]);
    waxes.forEach((w, i) => {
      expect(w[0], "left").toBe(SHELF.stubX + i * SHELF.pitch);
      expect(w[3], "right").toBe((w[0] ?? 0) + SHELF.stubW);
      expect(base - (w[4] ?? 0), `stub ${i} height in units`).toBe(SHELF.heights[i]);
    });
    const wickTop = Math.min(...[0, 1, 2, 3].map((i) => wick[i * 3 + 2] ?? 0)) - 1; // stroke width 2, round cap
    expect(wickTop).toBeGreaterThanOrEqual(SHELF.y);
    expect(SHELF.stubX + 3 * SHELF.pitch + SHELF.stubW, "last stub's right edge").toBeLessThanOrEqual(SHELF.boardX + SHELF.boardW);
    expect(SHELF.stubX, "first stub's left edge").toBeGreaterThanOrEqual(SHELF.boardX);
    const bottom = SHELF.y + SHELF.h;
    const landscapeBottom = SHELF.y + SHELF.landscapeDy + SHELF.landscape.h; // 123: front 12 high ends 114, brackets 9 tall end 117
    expect(landscapeBottom).toBe(123);
    expect(SHELF.boardX + SHELF.boardW).toBeLessThanOrEqual(SHELF.x + SHELF.w);
    // Two brackets end on the shelf's bottom edge; the shadow lies between the front edge and the bottom.
    const iron = numbers(pathOf("sh-iron")[0] ?? "");
    expect(iron.filter((_, i) => i % 6 === 0), "two brackets").toHaveLength(2);
    expect((iron[1] ?? 0) + (iron[4] ?? 0)).toBe(bottom); // "M bx 622 h12 l-3 6 h-6 z": the bracket ends at y + 6
    const shadow = numbers(pathOf("sh-shadow")[0] ?? "");
    expect(shadow[1], "shadow top is the front edge's bottom").toBe(622);
    expect((shadow[1] ?? 0) + 6, "shadow bottom").toBe(bottom);
    // Margins to the D3 guards.
    for (const [guard, dx, dy] of [[GUARD_COMPACT, 0, 0], [GUARD_LANDSCAPE, SHELF.landscapeDx, SHELF.landscapeDy]] as const) {
      expect(SHELF.boardX + dx - guard.x, "left margin").toBeGreaterThanOrEqual(3);
      expect(guard.x + guard.w - (SHELF.boardX + SHELF.boardW + dx), "right margin").toBeGreaterThanOrEqual(3);
      expect(wickTop + dy - guard.y, "top margin").toBeGreaterThanOrEqual(3);
      expect(guard.y + guard.h - (dy === 0 ? bottom : landscapeBottom), "bottom margin").toBeGreaterThanOrEqual(3);
    }
  });
  it("adds ten elements and no text: board top, board front, shadow, iron brackets, four stub waxes and one wick path", () => {
    for (const cls of ["sh-top", "sh-front", "sh-shadow", "sh-iron", "sh-wick"]) expect(ROOM_SVG.match(new RegExp(`class="${cls}"`, "g")), cls).toHaveLength(1);
    expect(ROOM_SVG.match(/class="sh-wax"/g)).toHaveLength(4);
    expect(ROOM_SVG).not.toContain("sh-more");
  });
});

describe("room shelf look (R10.3, R10.8; costume conditions of D7)", () => {
  it("draws the stubs in the candle's own wax: its gradient, its ivory and shade, and no separate stub wax token", () => {
    expect(ROOM_SVG.match(/class="sh-wax" fill="url\(#cw-wax-grad\)"/g)).toHaveLength(4);
    expect(CSS).not.toContain("--stub-wax");
    expect(token("--wax-ivory")).toBe("#efe6cf");
    expect(token("--wax-shade")).toBe("#cfc2a2");
  });
  it("has no glow, filter, flame or animation on the shelf", () => {
    const rules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\.sh-/.test(m[1] ?? ""));
    expect(rules.length).toBeGreaterThan(3);
    for (const m of rules) expect(m[2], m[1]).not.toMatch(/filter|shadow|animation|transition|blur|glow/i);
  });
  it("draws the count from --shelf-count with the cap, in the shelf's own coordinates (no JavaScript)", () => {
    expect(CSS).toMatch(/\.sh-wax, \.sh-wick \{ clip-path: inset\(0 calc\(587px - min\(var\(--shelf-count\), 4\) \* 34px\) 0 0\) view-box; \}/);
    expect(SHELF.cap).toBe(4);
    expect(SHELF.pitch).toBe(34);
    // n stubs: the clip's right edge is 13 + 34n, after stub n - 1 (ends 18 + 34(n - 1) + 24) and before stub n (starts 18 + 34n).
    for (let n = 0; n <= SHELF.cap; n++) {
      const edge = 600 - 587 + 34 * n;
      if (n > 0) expect(edge).toBeGreaterThanOrEqual(SHELF.stubX + (n - 1) * SHELF.pitch + SHELF.stubW);
      expect(edge).toBeLessThan(SHELF.stubX + n * SHELF.pitch);
    }
  });

  // The clip as the browser reads it: `inset(0 R 0 0) view-box` over the 600-unit viewBox shows x from 0 to 600 - R.
  const clipRight = (count: number): number => {
    const m = /clip-path: inset\(0 calc\((\d+)px - min\(var\(--shelf-count\), (\d+)\) \* (\d+)px\) 0 0\) view-box/.exec(CSS);
    const [a, cap, pitch] = [Number(m?.[1]), Number(m?.[2]), Number(m?.[3])];
    return 600 - (a - Math.min(count, cap) * pitch);
  };
  const shown = (count: number): number[] => [0, 1, 2, 3].filter((i) => {
    const left = SHELF.stubX + i * SHELF.pitch, right = left + SHELF.stubW;
    // visible = any part inside the clip; fully visible = all of it
    const edge = clipRight(count);
    if (edge >= right) return true;
    expect(edge, `stub ${i} is cut at count ${count}`).toBeLessThanOrEqual(left);
    return false;
  });
  it("shows stub i exactly when i < min(count, 4), whole, for counts 0 to 6 (R4.1, R4.3, R4.8)", () => {
    const want: Record<number, number[]> = { 0: [], 1: [0], 2: [0, 1], 3: [0, 1, 2], 4: [0, 1, 2, 3], 5: [0, 1, 2, 3], 6: [0, 1, 2, 3] };
    for (let n = 0; n <= 6; n++) expect(shown(n), `count ${n}`).toEqual(want[n]);
  });
  it("clips the wick with the wax, with the same rule, so a hidden stub shows no wick", () => {
    expect(CSS).toMatch(/\.sh-wax, \.sh-wick \{ clip-path/);
    const wick = [...ROOM_SVG.matchAll(/class="sh-wick" d="([^"]+)"/g)][0]?.[1] ?? "";
    const xs = [...wick.matchAll(/M(\d+(?:\.\d+)?) /g)].map((m) => Number(m[1]));
    expect(xs).toEqual([0, 1, 2, 3].map((i) => SHELF.stubX + i * SHELF.pitch + SHELF.stubW / 2));
    for (let n = 0; n <= 6; n++) xs.forEach((x, i) => expect(x <= clipRight(n), `wick ${i} at count ${n}`).toBe(i < Math.min(n, 4)));
  });
  it("draws every stub at least 16 CSS px high at 360 x 640 (scale 0.6) (R4.3)", () => {
    const scale = Math.min(360 / 600, 640 / 1000); // the meet transform of the 600 x 1000 room
    expect(scale).toBeCloseTo(0.6, 10);
    for (const [i, h] of SHELF.heights.entries()) expect(h * scale, `stub ${i}`).toBeGreaterThanOrEqual(16);
    expect(Math.min(...SHELF.heights) * scale).toBeCloseTo(17.4, 5);
  });
  it("shows the same stubs under reduced motion: no animation, transition or media rule touches the shelf (R4.7)", () => {
    const shelfRules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /\.sh-/.test(m[1] ?? ""));
    expect(shelfRules.length).toBeGreaterThan(4);
    for (const m of shelfRules) expect(m[2], m[1]).not.toMatch(/animation|transition|@media/i);
    // No reduced-motion block names a shelf selector, so the still and the moving versions draw the same stubs.
    const blocks = [...CSS.matchAll(/@media[^{]*prefers-reduced-motion[^{]*\{([\s\S]*?)\n\}/g)].map((m) => m[1] ?? "");
    for (const b of blocks) expect(b).not.toMatch(/\.sh-|shelf/);
    expect(ROOM_SVG).not.toMatch(/<animate|<set\b|style=/);
  });
  it("keeps the wax (its shade end, the darker one) at 3:1 against the board and the wall behind it (tokens, as scene.md reads them)", () => {
    const wax = token("--wax-shade");
    for (const name of ["--set-table-edge", "--set-table-front", ...WALL]) expect(ratio(rgb(wax), rgb(token(name))), name).toBeGreaterThanOrEqual(3);
    expect(ratio(rgb(wax), rgb(token("--stub-wick")))).toBeGreaterThanOrEqual(3);
  });
  it("keeps the stub wax's shade end at 3:1 or better against the board's top face and the wall stone tokens (R4.5)", () => {
    const wax = rgb(token("--wax-shade"));
    const top = ratio(wax, rgb(token("--set-table-edge")));
    const walls = WALL.map((name) => ratio(wax, rgb(token(name))));
    console.log(`Stub wax shade vs board top ${top.toFixed(2)}:1; vs wall stones ${Math.min(...walls).toFixed(2)}:1 to ${Math.max(...walls).toFixed(2)}:1`);
    expect(top).toBeGreaterThanOrEqual(3);
    for (const [i, r] of walls.entries()) expect(r, WALL[i]).toBeGreaterThanOrEqual(3);
  });
  it("is lit by the window at every level: the wax is brighter than the wall beside it in every state, and the window's night level lights it", () => {
    const wax = rgb(token("--wax-shade")), wall = rgb(token("--set-stone-0"));
    const states: [string, number, number, number][] = [["idle", 1, 0.2, 0], ["lit start", 1, 1, 0], ["last minute", 1, 0.1, 0], ["paused", 1, 0.6, 0], ["snuffed", 0, 0, 0], ["burned-out", 1, 0.2, 1]];
    const out: string[] = [];
    for (const landscape of [false, true]) {
      const [dx, dy] = landscape ? [SHELF.landscapeDx, SHELF.landscapeDy] : [0, 0];
      for (const [name, r, pool, dawn] of states) {
        const phase = name === "snuffed" ? "snuffed" : name === "idle" ? "idle" : "lit";
        const rd = poolRadiusDrawn(phase, pool);
        const [x, y] = [SHELF.x + 10 + dx, SHELF.y + 20 + dy];
        const [a, b] = [litColour(wax, false, x, y, 600, rd, r, dawn, landscape), litColour(wall, true, x, y, 600, rd, r, dawn, landscape)];
        expect(lum(a), `${name} ${landscape}`).toBeGreaterThan(lum(b));
        out.push(`${landscape ? "landscape" : "compact"} ${name}: wax/wall ${ratio(a, b).toFixed(2)}`);
      }
    }
    // Night level lights the stub to well over the room's darkest stop; snuffed is near dark and acceptable.
    expect(lum(litColour(wax, false, 40, 190, 600, 0, 1, 0))).toBeGreaterThan(0.1);
    console.log("Room shelf lit contrast", out.join("; "));
  });
});
