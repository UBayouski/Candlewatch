// room-furniture D1 (R1): the redrawn Door at 120 by 240 room units.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOM_SVG } from "./room";
import { DOOR_WOOD, SETTING_TOKENS, TABLE } from "./setting";

const CSS = readFileSync(join(import.meta.dirname, "scene.css"), "utf8");
const rule = (selector: string): string => {
  const at = CSS.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return CSS.slice(at, CSS.indexOf("}", at));
};
const woodMarkup = (): string => {
  const start = ROOM_SVG.indexOf('<g class="door-wood">');
  expect(start).toBeGreaterThanOrEqual(0);
  return ROOM_SVG.slice(start, ROOM_SVG.indexOf('<g class="table">', start));
};
const pathOf = (cls: string): string => new RegExp(`class="${cls}" d="([^"]+)"`).exec(woodMarkup())?.[1] ?? "";

describe("the Door (room-furniture R1.1, R1.2)", () => {
  it("is 120 by 240 at x 20, y 644, ratio 2:1, with its foot on the top of the floor strip", () => {
    expect(DOOR_WOOD.arch).toEqual({ x: 20, y: 644, w: 120, h: 240, r: 60 });
    expect(DOOR_WOOD.arch.h / DOOR_WOOD.arch.w).toBe(2);
    expect(DOOR_WOOD.arch.y + DOOR_WOOD.arch.h).toBe(TABLE.y);
  });
  it("has an arch of radius 60 whose tangent points are at y 704", () => {
    const { y, w, r } = DOOR_WOOD.arch;
    expect(r).toBe(w / 2);
    expect(y + r).toBe(704);
    // The surround path leaves its jambs at y 704 and closes the arch with a radius-60 arc.
    expect(pathOf("w-surround")).toBe("M20 884 V704 A60 60 0 0 1 140 704 V884 Z");
  });
  it("has the threshold {16, 878, 128, 6} with its bottom edge at 884, drawn before the floor strip", () => {
    expect(DOOR_WOOD.threshold).toEqual({ x: 16, y: 878, w: 128, h: 6, highlightY: 878.8 });
    expect(DOOR_WOOD.threshold.y + DOOR_WOOD.threshold.h).toBe(TABLE.y);
    expect(woodMarkup()).toContain('<rect class="w-threshold" x="16" y="878" width="128" height="6"/>');
    expect(ROOM_SVG.indexOf('<g class="door-wood">')).toBeLessThan(ROOM_SVG.indexOf('<g class="table">'));
  });
});

describe("the Door's parts (room-furniture R1.7)", () => {
  it("has four 28-unit planks from x 24, each with a lit left edge, and joints at least 2.4 units wide", () => {
    expect(DOOR_WOOD.planks.map((p) => [p.x, p.w])).toEqual([[24, 28], [52, 28], [80, 28], [108, 28]]);
    expect(pathOf("w-plank-hi").match(/M/g)).toHaveLength(4);
    expect(pathOf("w-joint").match(/M/g)).toHaveLength(3);
    const width = Number(/stroke-width:\s*([\d.]+)/.exec(rule(".w-joint"))?.[1]);
    expect(width).toBeGreaterThanOrEqual(2.4);
    expect(rule(".w-plank-hi")).toContain("var(--set-table-edge)");
  });
  it("has two hinge straps 38 by 9 at y 694.4 and 766.4", () => {
    expect(DOOR_WOOD.hinges).toEqual([694.4, 766.4]);
    expect(DOOR_WOOD.hinge).toMatchObject({ w: 38, h: 9 });
    const straps = [...woodMarkup().matchAll(/<path class="w-iron" d="M24 ([\d.]+) h32 l6 4\.5 l-6 4\.5 h-32 z"\/>/g)];
    expect(straps.map((m) => Number(m[1]))).toEqual([694.4, 766.4]);
  });
  it("has a latch plate {90.6, 786.4, 28.8, 27.2, rx 3.2}, centred on the handle's centre (105, 800) (owner correction, 2026-11-28, R1.11)", () => {
    expect(DOOR_WOOD.latch).toEqual({ x: 90.6, y: 786.4, w: 28.8, h: 27.2, rx: 3.2 });
    expect(woodMarkup()).toContain('<rect class="w-iron" x="90.6" y="786.4" width="28.8" height="27.2" rx="3.2"/>');
    // The handle: 18 units, right edge 26 units in from the Door's right side and top 147 below its top (graveyard.css), so its centre is
    // (140 - 26 - 9, 644 + 147 + 9) = (105, 800).
    const { latch } = DOOR_WOOD;
    expect(latch.x + latch.w / 2).toBeCloseTo(140 - 26 - 9, 9);
    expect(latch.y + latch.h / 2).toBeCloseTo(644 + 147 + 9, 9);
    // clear of the brackets and inside the planks
    expect(latch.x + latch.w).toBeLessThan(120);
    expect(latch.x).toBeGreaterThan(24);
  });
  it("has a bar {26, 782, 108, 18} with a 2-unit lit top edge in --set-iron-hi", () => {
    expect(DOOR_WOOD.bar).toEqual({ x: 26, y: 782, w: 108, h: 18, edge: 2 });
    expect(pathOf("w-bar")).toBe("M26 782 H134 V800 H26 Z");
    expect(pathOf("w-bar-hi")).toBe("M26 783 H134");
    expect(rule(".w-bar-hi")).toContain("stroke: var(--set-iron-hi)");
    expect(rule(".w-bar-hi")).toContain("stroke-width: 2");
  });
  it("has two brackets 14 by 30 at x 26 and 120, from y 774 to 804", () => {
    expect(DOOR_WOOD.brackets).toEqual([{ x: 26, y: 774, w: 14, h: 30 }, { x: 120, y: 774, w: 14, h: 30 }]);
    expect(pathOf("w-brackets")).toBe("M26 774 h14 v30 h-14 z M120 774 h14 v30 h-14 z");
  });
  it("covers at most 18% of the area below the tangent line with the bar, brackets and hinge straps (16.06%)", () => {
    const { arch, bar, brackets, hinge, hinges } = DOOR_WOOD;
    const below = arch.w * (arch.y + arch.h - (arch.y + arch.r));
    const iron = bar.w * bar.h + brackets.reduce((a, b) => a + b.w * b.h, 0) + hinges.length * hinge.w * hinge.h;
    expect(below).toBe(21600);
    expect(iron).toBeCloseTo(3468, 6);
    expect(iron / below).toBeCloseTo(0.1606, 4);
    expect(iron / below).toBeLessThanOrEqual(0.18);
  });
});

describe("the Door's look (room-furniture R1.8, R1.9)", () => {
  it("uses setting tokens only: every Door rule names var(--set-*) colours and no literal colour", () => {
    const rules = [".w-surround", ".w-joint", ".w-plank-hi", ".w-iron", ".w-mortar", ".w-bar", ".w-bar-hi", ".w-brackets", ".w-recess", ".w-threshold"].map(rule).join("\n");
    expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/);
    const used = new Set([...rules.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(0);
    for (const name of used) expect(SETTING_TOKENS as readonly string[], name).toContain(name);
    // The drawn markup carries no inline colour either.
    expect(woodMarkup()).not.toMatch(/\b(fill|stroke|style)="/);
  });
  it("has no transition or animation on the Door wood or its parts", () => {
    const doorRules = CSS.split("\n").filter((line) => /\.(door-wood|w-[a-z-]+)\b/.test(line)).join("\n");
    expect(doorRules).not.toMatch(/transition|animation/);
  });
});
