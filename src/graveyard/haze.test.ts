// night-and-graveyard R2.21, task 25 (owner correction, 2026-11-29): the haze below the hills ends with no seam and no corner.
// The Place is built into a small recording document, so the mask and the gradient definitions are read as shipped.
import { describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, visibleHistory } from "./visible";
import { planView } from "./plan";
import { HAZE, HAZE_RAMP, HAZE_TAIL, HORIZON_Y, PLACE_CLIP_Y, SKY_RECT } from "./place";
import { fixedOffsetDay } from "./test-kit";
import { placeSvg } from "./view-dom";

interface Node { tag: string; attrs: Map<string, string>; children: Node[] }
function build(): Node {
  const make = (tag: string): Node & Record<string, unknown> => {
    const node: Node & Record<string, unknown> = {
      tag, attrs: new Map(), children: [],
      setAttribute(k: string, v: string) { node.attrs.set(k, v); },
      getAttribute(k: string) { return node.attrs.get(k) ?? null; },
      hasAttribute(k: string) { return node.attrs.has(k); },
      removeAttribute(k: string) { node.attrs.delete(k); },
      append(...kids: Node[]) { node.children.push(...kids); },
      insertBefore(kid: Node) { node.children.unshift(kid); },
    };
    return node;
  };
  const doc = { createElementNS: (_ns: string, tag: string) => make(tag) } as unknown as Document;
  return placeSvg(planView(visibleHistory([], { ...DEFAULT_LIMITS, dayKeyOf: fixedOffsetDay(0) })), doc) as unknown as Node;
}
const all = (n: Node): Node[] => [n, ...n.children.flatMap(all)];
const byId = (root: Node, id: string): Node => {
  const found = all(root).find((n) => n.attrs.get("id") === id);
  if (!found) throw new Error(`no #${id}`);
  return found;
};
const num = (n: Node, k: string): number => Number(n.attrs.get(k));
const END = HORIZON_Y + HAZE + HAZE_TAIL;
/** The value of a list of [y, value] stops at y, interpolated linearly as a gradient does. */
function valueAt(stops: readonly (readonly [number, number])[], y: number): number {
  if (y <= (stops[0]?.[0] ?? 0)) return stops[0]?.[1] ?? 0;
  for (let i = 1; i < stops.length; i++) {
    const [y0, v0] = stops[i - 1] ?? [0, 0], [y1, v1] = stops[i] ?? [0, 0];
    if (y <= y1) return v0 + ((v1 - v0) * (y - y0)) / (y1 - y0);
  }
  return stops[stops.length - 1]?.[1] ?? 1;
}

describe("the eased haze ramp (R2.21)", () => {
  it("rises from 0 at the horizon to 1 at HORIZON_Y + HAZE + HAZE_TAIL, never falling", () => {
    expect(HAZE_RAMP[0]).toEqual([HORIZON_Y, 0]);
    expect(HAZE_RAMP[HAZE_RAMP.length - 1]).toEqual([END, 1]);
    for (let i = 1; i < HAZE_RAMP.length; i++) {
      expect(HAZE_RAMP[i]?.[0] ?? 0).toBeGreaterThan(HAZE_RAMP[i - 1]?.[0] ?? 0);
      expect(HAZE_RAMP[i]?.[1] ?? 0).toBeGreaterThan(HAZE_RAMP[i - 1]?.[1] ?? 0);
    }
  });

  it("is the old straight ramp down to two thirds of HAZE, then slows smoothly to a stop", () => {
    for (let y = HORIZON_Y; y <= HORIZON_Y + (2 / 3) * HAZE; y += 2) expect(valueAt(HAZE_RAMP, y)).toBeCloseTo((y - HORIZON_Y) / HAZE, 3);
    const slopes = HAZE_RAMP.slice(1).map(([y, v], i) => (v - (HAZE_RAMP[i]?.[1] ?? 0)) / (y - (HAZE_RAMP[i]?.[0] ?? 0)) * HAZE);
    // Relative to the old slope 1 / HAZE: 1 at the top, then falling, and the last segment at most 1/8 before the slope becomes 0.
    expect(slopes[0]).toBeCloseTo(1, 3);
    for (let i = 1; i < slopes.length; i++) expect(slopes[i] ?? 0).toBeLessThan(slopes[i - 1] ?? 0);
    expect(slopes[slopes.length - 1] ?? 1).toBeLessThanOrEqual(0.13);
    // No corner: neighbouring segments differ by at most a quarter of the old slope, and so does the last segment from the flat ground.
    const withFlat = [...slopes, 0];
    for (let i = 1; i < withFlat.length; i++) expect(Math.abs((withFlat[i] ?? 0) - (withFlat[i - 1] ?? 0))).toBeLessThanOrEqual(0.26);
  });
});

describe("the Place's mask and gradients (R2.21)", () => {
  const svg = build();

  it("masks the night overlay with one rectangle over the whole ground, so no two shapes share an edge", () => {
    const mask = byId(svg, "cw-place-mask");
    const rects = mask.children.filter((n) => n.tag === "rect");
    expect(rects).toHaveLength(1);
    const [r] = rects;
    expect([num(r as Node, "y"), num(r as Node, "height")]).toEqual([HORIZON_Y, PLACE_CLIP_Y - HORIZON_Y]);
    expect(r?.attrs.get("fill")).toBe("url(#cw-haze-ramp)");
    // The Doorway hole is unchanged and still drawn over the ramp.
    expect(mask.children.filter((n) => n.tag === "circle").map((n) => n.attrs.get("r"))).toEqual(["760"]);
  });

  it("fills that rectangle with the eased ramp as sRGB greys, from the horizon to its end", () => {
    const ramp = byId(svg, "cw-haze-ramp");
    expect([num(ramp, "y1"), num(ramp, "y2")]).toEqual([HORIZON_Y, END]);
    const stops = ramp.children.map((s) => [HORIZON_Y + num(s, "offset") * (END - HORIZON_Y), parseInt((s.attrs.get("stop-color") ?? "#").slice(1, 3), 16) / 255] as const);
    expect(stops).toHaveLength(HAZE_RAMP.length);
    stops.forEach(([y, v], i) => { expect(y).toBeCloseTo(HAZE_RAMP[i]?.[0] ?? 0, 1); expect(v).toBeCloseTo(HAZE_RAMP[i]?.[1] ?? 0, 2); });
    for (const s of ramp.children) expect(s.attrs.get("stop-color")).toMatch(/^#([0-9a-f]{2})\1\1$/);
  });

  it("fades the ground in along the same ramp, then keeps the earth gradient to the clip", () => {
    const ground = byId(svg, "cw-place-ground");
    expect([num(ground, "y1"), num(ground, "y2")]).toEqual([HORIZON_Y, PLACE_CLIP_Y]);
    const stops = ground.children;
    expect(stops.map((s) => s.attrs.get("class"))).toEqual([...HAZE_RAMP.slice(0, -1).map(() => "pg-h"), "pg-0", "pg-1"]);
    const span = PLACE_CLIP_Y - HORIZON_Y;
    HAZE_RAMP.forEach(([y, v], i) => {
      const s = stops[i] as Node;
      expect(HORIZON_Y + num(s, "offset") * span).toBeCloseTo(y, 0);
      expect(s.attrs.has("stop-opacity") ? num(s, "stop-opacity") : 1).toBeCloseTo(v, 3);
    });
    expect(num(stops[stops.length - 1] as Node, "offset")).toBe(1);
  });

  it("draws the sky down to the end of the ramp, so the fading ground never shows an empty band", () => {
    const sky = all(svg).find((n) => n.attrs.get("class") === "p-sky");
    expect(sky).toBeDefined();
    expect(num(sky as Node, "y") + num(sky as Node, "height")).toBe(END);
    expect(SKY_RECT.y + SKY_RECT.h).toBe(END);
    // The sky's own colours still end at HORIZON_Y + HAZE, so the sky above the old line is unchanged.
    expect(num(byId(svg, "cw-place-sky"), "y2")).toBe(HORIZON_Y + HAZE);
  });
});
