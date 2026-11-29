import { describe, expect, it } from "vitest";
import { BODY_X, CANDLE_H, DRIP_INSET, DRIPS, EMBER, RIM, FLOOR_Y, STUB_H, WINDOW } from "./constants";
import { DRIP_EDGE, DRIP_NECK, DRIP_SHADOW, ROOM_SVG, dripPath, dripTop, rimNearAt } from "./room";

/** Attributes of the first element whose class attribute is exactly `className` (or contains it as a token). */
function element(svg: string, tag: string, className: string): { attrs: Record<string, string>; raw: string } {
  const re = new RegExp(`<${tag}\\b[^>]*\\bclass="([^"]*)"[^>]*>`, "g");
  for (const m of svg.matchAll(re)) {
    if ((m[1] ?? "").split(/\s+/).includes(className)) {
      const attrs: Record<string, string> = {};
      for (const a of m[0].matchAll(/([a-zA-Z-:]+)="([^"]*)"/g)) attrs[a[1] ?? ""] = a[2] ?? "";
      return { attrs, raw: m[0] };
    }
  }
  throw new Error(`no <${tag}> with class ${className}`);
}

const num = (e: { attrs: Record<string, string> }, name: string): number => Number(e.attrs[name]);

/** The inner markup of the first `<g class="...">` with this class token, found by counting nested groups. */
function groupInner(svg: string, className: string): string {
  const start = element(svg, "g", className).raw;
  const from = svg.indexOf(start) + start.length;
  let depth = 1;
  const token = /<g\b|<\/g>/g;
  token.lastIndex = from;
  for (let m = token.exec(svg); m !== null; m = token.exec(svg)) {
    depth += m[0] === "</g>" ? -1 : 1;
    if (depth === 0) return svg.slice(from, m.index);
  }
  throw new Error(`unclosed group ${className}`);
}

describe("ROOM_SVG: the stage", () => {
  it("is one SVG with the 600 x 1000 viewBox, and nothing but markup", () => {
    expect(typeof ROOM_SVG).toBe("string");
    expect(ROOM_SVG.startsWith("<svg")).toBe(true);
    expect(ROOM_SVG.trimEnd().endsWith("</svg>")).toBe(true);
    expect(ROOM_SVG).toContain('viewBox="0 0 600 1000"');
    expect(ROOM_SVG.match(/<svg\b/g)).toHaveLength(1);
  });

  it("shows no text of its own (R11.4, R10.2)", () => {
    // No text element at all: the room shelf's overflow text was removed (night-and-graveyard owner correction 2).
    expect(ROOM_SVG).not.toMatch(/<text\b|<tspan\b|<title\b|<desc\b/);
    expect(ROOM_SVG.replace(/<[^>]*>/g, "").trim()).toBe("");
  });

  it("uses no raster, image, canvas or external reference (R11.1)", () => {
    expect(ROOM_SVG).not.toMatch(/<img\b|<canvas\b|<image\b|<foreignObject\b|<video\b|<use\b/);
    const urls = [...ROOM_SVG.matchAll(/url\(([^)]*)\)/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u).toMatch(/^#cw-[a-z-]+$/);
    expect(ROOM_SVG).not.toMatch(/href=|\.png|\.jpg|\.svg|data:/);
  });

  it("prefixes every id with cw- and defines every id it references", () => {
    const ids = [...ROOM_SVG.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1] ?? "");
    for (const id of ids) expect(id).toMatch(/^cw-/);
    for (const u of ROOM_SVG.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(u[1]);
  });
});

describe("ROOM_SVG: layers (design 5.2)", () => {
  const order = ["wall", "setting", "warm-tint", "dawn-tint", "night", "window", "stars", "candle", "lit", "holder-foreground", "zone"];

  it("draws the front of the dish over the candle and below the zone", () => {
    const at = order.map((name) => ROOM_SVG.indexOf(`class="${name}"`));
    for (const i of at) expect(i).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    // Nothing is painted after the zone's group closes.
    const zoneEnd = ROOM_SVG.indexOf("</g>", ROOM_SVG.indexOf('class="zone"'));
    expect(ROOM_SVG.slice(zoneEnd).replace(/<\/g>|<\/svg>|\s/g, "")).toBe("");
  });

  it("allows lit texture only inside the setting, with no expensive filter or grain id", () => {
    // R3.1 allows lit texture inside the setting; costly filters and grain ids remain forbidden.
    expect(ROOM_SVG).not.toMatch(/feTurbulence|id="[^"]*grain/i);
    expect(groupInner(ROOM_SVG,"setting")).toMatch(/<pattern\b/);
    expect(ROOM_SVG.replace(groupInner(ROOM_SVG,"setting"),"")).not.toMatch(/<pattern\b/);
  });

  it("draws the window pane above the directional tint and night mask", () => {
    expect(ROOM_SVG.indexOf('class="window"')).toBeGreaterThan(ROOM_SVG.indexOf('class="dawn-tint"'));
    expect(ROOM_SVG.indexOf('class="window"')).toBeGreaterThan(ROOM_SVG.indexOf('class="night"'));
  });

  it("lights the base through the setting and the same light mask at its front", () => {
    const outside = ROOM_SVG.replace(groupInner(ROOM_SVG, "setting"), "").replace('class="holder-foreground"', "").replace('class="holder-foreground-compact"', "");
    expect(outside).not.toMatch(/class="[^"]*\b(table|holder|dish|floor)\b/);
    expect(groupInner(ROOM_SVG,"setting")).toContain('class="holder"');
    // R7.6: the compact dish's near rim has its own group, with the same mask pair.
    const compact = groupInner(ROOM_SVG, "holder-foreground-compact");
    expect(element(compact, "path", "h-front-compact-night").attrs["mask"]).toBe("url(#cw-pool-mask)");
    const foreground = groupInner(ROOM_SVG, "holder-foreground");
    const material = element(foreground, "path", "h-front").attrs;
    const night = element(foreground, "path", "h-front-night").attrs;
    expect(night["d"]).toBe(material["d"]);
    expect(night["mask"]).toBe("url(#cw-pool-mask)");
    expect(ROOM_SVG).not.toContain("rim-dawn-overlay");
  });

  it(".wall and .night end at the floor line, y = 900", () => {
    for (const name of ["wall", "night"]) {
      const e = element(ROOM_SVG, "rect", name);
      expect(num(e, "y") + num(e, "height")).toBe(FLOOR_Y);
    }
    expect(FLOOR_Y).toBe(900);
  });

  it(".night uses the pool mask, and the mask also ends at the floor line", () => {
    expect(element(ROOM_SVG, "rect", "night").attrs["mask"]).toBe("url(#cw-pool-mask)");
    const mask = ROOM_SVG.match(/<mask id="cw-pool-mask"([^>]*)>/);
    expect(mask).not.toBeNull();
    const attrs = Object.fromEntries([...(mask?.[1] ?? "").matchAll(/(\w+)="([^"]*)"/g)].map((a) => [a[1], a[2]]));
    expect(Number(attrs["y"]) + Number(attrs["height"])).toBe(FLOOR_Y);
    const all = element(ROOM_SVG, "rect", "mask-all");
    expect(num(all, "y") + num(all, "height")).toBe(FLOOR_Y);
  });
});

describe("ROOM_SVG: the lit group and the clip (F5)", () => {
  it(".lit carries the clip, and the clip covers the stage only above y = 900", () => {
    expect(element(ROOM_SVG, "g", "lit").attrs["clip-path"]).toBe("url(#cw-above-floor)");
    const clip = ROOM_SVG.match(/<clipPath id="cw-above-floor"><rect ([^>]*)\/><\/clipPath>/);
    expect(clip).not.toBeNull();
    const attrs = Object.fromEntries([...(clip?.[1] ?? "").matchAll(/(\w+)="([^"]*)"/g)].map((a) => [a[1], Number(a[2])]));
    expect((attrs["y"] ?? 0) + (attrs["height"] ?? 0)).toBe(FLOOR_Y);
    expect(attrs["x"]).toBeLessThanOrEqual(-600);
    expect((attrs["x"] ?? 0) + (attrs["width"] ?? 0)).toBeGreaterThanOrEqual(1200);
  });

  it("the halo, the flame, the drips, the ember and the smoke are inside .lit", () => {
    const inner = groupInner(ROOM_SVG, "lit");
    for (const part of ["halo", "flame", "drip-1", "drip-2", "drip-3", "ember", "smoke-wisp", "wick", "rim"]) {
      expect(inner, part).toContain(part);
    }
  });

  it(".head, which moves down the candle, is inside .lit and not the other way round", () => {
    expect(groupInner(ROOM_SVG, "lit")).toContain('class="head"');
    expect(groupInner(ROOM_SVG, "head")).toContain('class="halo"');
    expect(element(ROOM_SVG, "g", "head").attrs["clip-path"]).toBeUndefined();
  });

  it("nothing but the zone is painted below the floor line", () => {
    const outside = ROOM_SVG.replace(groupInner(ROOM_SVG, "zone"), "");
    for (const m of outside.matchAll(/<rect\b[^>]*>/g)) {
      const y = /\by="([^"]+)"/.exec(m[0]);
      const h = /\bheight="([^"]+)"/.exec(m[0]);
      if (y && h) expect(Number(y[1]) + Number(h[1]), m[0]).toBeLessThanOrEqual(FLOOR_Y);
    }
  });
});

describe("ROOM_SVG: the Door's arch and bar (night-and-graveyard owner correction 1)", () => {
  it("draws the mortar, the bar and the brackets once each, inside the door wood in the setting group", () => {
    const wood = groupInner(groupInner(ROOM_SVG, "setting"), "door-wood");
    for (const cls of ["w-surround", "w-mortar", "w-bar", "w-brackets"]) expect(wood.match(new RegExp(`class="${cls}"`, "g")), cls).toHaveLength(1);
  });
  it("keeps the bar and the brackets inside the plank area (x 24 to 136)", () => {
    for (const cls of ["w-bar", "w-brackets"]) {
      const d = new RegExp(`class="${cls}" d="([^"]+)"`).exec(ROOM_SVG)?.[1] ?? "";
      expect(d, cls).not.toBe("");
      expect(d.startsWith("M26 "), cls).toBe(true);
    }
  });
});

describe("ROOM_SVG: the window (F3)", () => {
  it("keeps two pane rects under the pane mask, with frame and sill only in the setting", () => {
    // R4: glass still consists of two unchanged rects; its frame belongs to the setting.
    expect(element(ROOM_SVG,"g","window").attrs["mask"]).toBe("url(#cw-panes)");
    expect(groupInner(ROOM_SVG,"setting")).toContain('class="frame"');
    expect(groupInner(ROOM_SVG,"frame")).toContain('class="f-sill"');
    const inner = groupInner(ROOM_SVG, "window");
    expect(inner.match(/<rect\b/g)).toHaveLength(2);
    expect(inner.replace(/<rect\b[^>]*\/>/g, "").trim()).toBe("");
    expect(inner).toContain("window-rest");
    expect(inner).toContain("window-dawn");
  });

  it("the two panes cover the same area: portrait, x 228..373, y 50..260", () => {
    for (const name of ["window-rest", "window-dawn"]) {
      const e = element(ROOM_SVG, "rect", name);
      expect([num(e, "x"), num(e, "y"), num(e, "width"), num(e, "height")]).toEqual([228, 50, 145, 210]);
    }
    expect(WINDOW.height).toBeGreaterThan(WINDOW.width); // taller than wide
  });

  it("the window has soft edges (a blur filter on the group) and a constant vertical moonlight gradient", () => {
    expect(element(ROOM_SVG, "g", "window").attrs["filter"]).toBe("url(#cw-soft-edge)");
    expect(ROOM_SVG).toMatch(/<filter id="cw-soft-edge"[^>]*><feGaussianBlur stdDeviation="5"\/><\/filter>/);
    const grad = ROOM_SVG.match(/<linearGradient id="cw-window-grad" x1="0" y1="0" x2="0" y2="1">([\s\S]*?)<\/linearGradient>/);
    expect(grad?.[1]).toContain("st-window-moon");
    expect(grad?.[1]).toContain("st-window-night");
    expect(element(ROOM_SVG, "rect", "window-rest").attrs["fill"]).toBeUndefined(); // the colour comes from the stylesheet
  });

  it("the window stays well above the flame at a whole candle (flame tip y = 340)", () => {
    expect(WINDOW.y + WINDOW.height).toBeLessThan(340);
  });
});

describe("ROOM_SVG: the candle (F6)", () => {
  it(".body is the full candle height, standing on the floor line", () => {
    const body = element(ROOM_SVG, "rect", "body");
    expect(num(body, "height")).toBe(CANDLE_H);
    expect(num(body, "y") + num(body, "height")).toBe(FLOOR_Y);
    expect([num(body, "x"), num(body, "width")]).toEqual([268, 64]);
  });

  it(".stub is the fixed stub on the floor line", () => {
    const stub = element(ROOM_SVG, "rect", "stub");
    expect(num(stub, "height")).toBe(STUB_H);
    expect(num(stub, "y") + num(stub, "height")).toBe(FLOOR_Y);
    expect([num(stub, "x"), num(stub, "width")]).toEqual([268, 64]);
  });

  it("has three drips, hanging from the rim inside .head", () => {
    const head = groupInner(ROOM_SVG, "head");
    for (const n of [1, 2, 3]) expect(head).toContain(`drip-${n}`);
    expect(ROOM_SVG.match(/class="drip drip-\d"/g)).toHaveLength(3);
    // Owner correction, 2026-11-28 (night-and-graveyard R7.12): in order, the shadow (full, run), the outline in the shaded edge tone
    // (`drip-full`, `drip-run`), the core drawn DRIP_EDGE smaller (full, run) and one bead highlight.
    for (const n of [1, 2, 3]) {
      const inner = groupInner(ROOM_SVG, `drip-${n}`);
      expect(inner.match(/<path\b/g)).toHaveLength(6);
      expect([...inner.matchAll(/class="([^"]+)"/g)].map((m) => m[1])).toEqual(["ds ds-full", "ds ds-run", "drip-full", "drip-run", "dc dc-full", "dc dc-run", "dh"]);
    }
  });

  it("R7.12: each drip's shadow, core and highlight keep its marks and positions", () => {
    for (const [i, d] of DRIPS.entries()) {
      const inner = groupInner(ROOM_SVG, `drip-${i + 1}`);
      const ds = [...inner.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
      // The shadow is the outline itself, moved; the outline is unchanged; the core is the same drip DRIP_EDGE smaller.
      expect(ds).toEqual([dripPath(d.x, d.length, d.width), dripPath(d.x, d.length, d.width, true), dripPath(d.x, d.length, d.width),
        dripPath(d.x, d.length, d.width, true), dripPath(d.x, d.length, d.width, false, DRIP_EDGE), dripPath(d.x, d.length, d.width, true, DRIP_EDGE)]);
      const shift = inner.match(/transform="translate\(([-\d.]+) ([-\d.]+)\)"/);
      expect(Math.abs(Number(shift?.[1]))).toBe(DRIP_SHADOW);
      expect(Number(shift?.[2])).toBe(DRIP_SHADOW);
      // Away from the flame's x (300): drip 2 casts right and drip 3 left; drip 1, on the centre line since task 22, casts right.
      expect(Math.sign(Number(shift?.[1]))).toBe(d.x >= RIM.cx ? 1 : -1);
      // The core lies inside the outline: every core point is inside the outline's x range, the bead is as wide less 2 x DRIP_EDGE.
      // Points only: the closing arc's radii and flags (`A32 6 0 0 1`) are dropped first.
      const xs = (p: string) => [...p.replace(/A[\d.]+ [\d.]+ \d \d \d /g, "A").matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
      const outer = xs(dripPath(d.x, d.length, d.width)), core = xs(dripPath(d.x, d.length, d.width, false, DRIP_EDGE));
      expect(Math.min(...core) - Math.min(...outer)).toBeCloseTo(DRIP_EDGE, 1);
      expect(Math.max(...outer) - Math.max(...core)).toBeCloseTo(DRIP_EDGE, 1);
      // The highlight sits on the bead, inside the core.
      const dh = inner.match(/<ellipse class="dh" cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"/);
      const [cx, rx] = [Number(dh?.[1]), Number(dh?.[3])];
      expect(cx - rx).toBeGreaterThan(Math.min(...core));
      expect(cx + rx).toBeLessThan(Math.max(...core));
    }
    expect(DRIP_NECK).toBe(0.45);
  });

  it("the drips have different lengths, so each one reads on its own", () => {
    const lengths = DRIPS.map((d) => d.length);
    expect(new Set(lengths).size).toBe(3);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(50); // long enough to read at 360 x 640 (scale 0.6)
    expect(Math.max(...lengths)).toBeLessThanOrEqual(120);
    // The longest drip (the first, at the centre, since task 23) stays above the floor line even on a whole candle.
    expect(RIM.cy + RIM.ry + Math.max(...lengths)).toBeLessThan(FLOOR_Y);
  });

  it("every drip runs down the front face, about 8% of the width (5 units) in from both sides, evenly spaced about x 300 (R7.11, task 22)", () => {
    // Owner correction, 2026-11-28: the drips were at x 276, 324 and 298 (flush with the side edges), then 301.5, 314.2 and 285 with a
    // 9.6-unit inset (crowded and lopsided). Task 22: inset 5 units (7.8% of 64) and centres 17.5 apart, symmetric about the centre line.
    expect(DRIP_INSET).toBe(5);
    expect(DRIP_INSET / (BODY_X.x1 - BODY_X.x0)).toBeCloseTo(0.08, 2);
    expect(DRIPS.map((d) => d.x)).toEqual([300, 317.5, 282.5]);
    expect(DRIPS[0].x).toBe(RIM.cx);
    expect(DRIPS[1].x - DRIPS[0].x).toBe(DRIPS[0].x - DRIPS[2].x);
    expect(DRIPS[1].x - DRIPS[0].x).toBeGreaterThanOrEqual(17);
    expect(DRIPS[1].x - DRIPS[0].x).toBeLessThanOrEqual(18);
    // Task 23: the oldest drip is the longest (78, 62, 50; 82 did not fit at full length on the phone).
    expect(DRIPS.map((d) => [d.length, d.width])).toEqual([[78, 16], [62, 16], [50, 14]]);
    for (const d of DRIPS) {
      expect(d.x - d.width / 2).toBeGreaterThanOrEqual(BODY_X.x0 + DRIP_INSET);
      expect(d.x + d.width / 2).toBeLessThanOrEqual(BODY_X.x1 - DRIP_INSET);
    }
  });

  // Task 22: at every height, at least 2 units of wax between any two drips, for each drip's full and run outline, and also counting the
  // shadow drawn beside each drip (R7.12). The outlines are flattened (cubics sampled, the rim arc as its chord) and cut row by row.
  it("keeps at least 2 units of wax between any two drips at every height (task 22)", () => {
    type Pt = readonly [number, number];
    const flatten = (d: string, dx = 0, dy = 0): Pt[] => {
      const tokens = d.match(/[MLCAZ]|-?\d+(?:\.\d+)?/g) ?? [];
      const out: Pt[] = [];
      let i = 0, cmd = "", cur: Pt = [0, 0];
      const n = () => Number(tokens[i++]);
      while (i < tokens.length) {
        const t = tokens[i] ?? "";
        if (/[MLCAZ]/.test(t)) { cmd = t; i++; if (cmd === "Z") continue; }
        if (cmd === "M" || cmd === "L") { cur = [n(), n()]; out.push(cur); }
        else if (cmd === "C") {
          const [x1, y1, x2, y2, x3, y3] = [n(), n(), n(), n(), n(), n()], [x0, y0] = cur;
          for (let k = 1; k <= 24; k++) {
            const s = k / 24, u = 1 - s;
            out.push([u ** 3 * x0 + 3 * u * u * s * x1 + 3 * u * s * s * x2 + s ** 3 * x3, u ** 3 * y0 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s ** 3 * y3]);
          }
          cur = [x3, y3];
        } else if (cmd === "A") { i += 5; cur = [n(), n()]; out.push(cur); }
      }
      return out.map(([x, y]) => [x + dx, y + dy] as const);
    };
    const extentAt = (poly: Pt[], y: number): [number, number] | null => {
      const xs: number[] = [];
      for (let k = 0; k < poly.length; k++) {
        const [ax, ay] = poly[k] ?? [0, 0], [bx, by] = poly[(k + 1) % poly.length] ?? [0, 0];
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      return xs.length ? [Math.min(...xs), Math.max(...xs)] : null;
    };
    const shapes = DRIPS.map((d) => {
      const sx = (d.x >= RIM.cx ? 1 : -1) * DRIP_SHADOW;
      return [false, true].map((clipped) => {
        const path = dripPath(d.x, d.length, d.width, clipped);
        return { outline: flatten(path), shadow: flatten(path, sx, DRIP_SHADOW) };
      });
    });
    const gapOf = (a: Pt[][], b: Pt[][]) => {
      let low = Infinity;
      for (let y = 470; y <= 900; y += 0.1) {
        for (const pa of a) for (const pb of b) {
          const ea = extentAt(pa, y), eb = extentAt(pb, y);
          if (ea && eb) low = Math.min(low, Math.max(ea[0] - eb[1], eb[0] - ea[1]));
        }
      }
      return low;
    };
    const gaps: Record<string, number> = {};
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) {
      for (const [fi, fj] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
        const a = shapes[i]?.[fi], b = shapes[j]?.[fj];
        if (!a || !b) throw new Error("missing drip shape");
        const key = `${i + 1}-${j + 1}`;
        gaps[key] = Math.min(gaps[key] ?? Infinity, gapOf([a.outline], [b.outline]));
        gaps[`${key} with shadows`] = Math.min(gaps[`${key} with shadows`] ?? Infinity, gapOf([a.outline, a.shadow], [b.outline, b.shadow]));
      }
    }
    console.log("task 22 drip gaps (units)", Object.fromEntries(Object.entries(gaps).map(([k, v]) => [k, +v.toFixed(2)])));
    for (const v of Object.values(gaps)) expect(v).toBeGreaterThanOrEqual(2);
  });
  it("the window filter works in sRGB, so the dark gradient does not band", () => {
    expect(ROOM_SVG).toContain('color-interpolation-filters="sRGB"');
  });

  it("the rim and the wick sit at the top of a whole candle, y = 480", () => {
    expect(num(element(ROOM_SVG, "ellipse", "rim"), "cy")).toBe(480);
    const wick = element(ROOM_SVG, "rect", "wick");
    expect(num(wick, "y") + num(wick, "height")).toBe(480);
  });
});

describe("ROOM_SVG: the zone (F2, F5)", () => {
  it("is an opaque band from the floor line down, with one rest rect and no dawn rect (R11A.1)", () => {
    const rest = element(ROOM_SVG, "rect", "zone-rest");
    expect(ROOM_SVG).not.toContain("zone-dawn");
    for (const e of [rest]) {
      expect(num(e, "y")).toBe(FLOOR_Y);
      expect(num(e, "x")).toBeLessThanOrEqual(-600);
      expect(num(e, "x") + num(e, "width")).toBeGreaterThanOrEqual(1200);
      expect(num(e, "y") + num(e, "height")).toBeGreaterThanOrEqual(1000);
    }
  });

  it("has the invisible text-area marker at x 110..490, y 900..1000", () => {
    const area = element(ROOM_SVG, "rect", "zone-text-area");
    expect([num(area, "x"), num(area, "y"), num(area, "width"), num(area, "height")]).toEqual([110, 900, 380, 100]);
    expect(area.attrs["fill"]).toBe("none");
  });
});

describe("ROOM_SVG: the pool", () => {
  it("is a circle of radius 700 at the origin, moved and scaled by CSS only", () => {
    const pool = element(ROOM_SVG, "circle", "pool");
    expect([num(pool, "cx"), num(pool, "cy"), num(pool, "r")]).toEqual([0, 0, 700]);
    expect(pool.attrs["transform"]).toBeUndefined();
    expect(pool.attrs["opacity"]).toBeUndefined();
  });
});

describe("dripPath", () => {
  /** All coordinates of the path as (x, y) pairs, control points included. */
  function points(d: string): [number, number][] {
    const n = (d.split(" A")[0]?.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i] ?? 0, n[i + 1] ?? 0]);
    return out;
  }

  it("hangs from the near rim and ends in a bead at the drip's length", () => {
    for (const d of DRIPS) {
      const pts = points(dripPath(d.x, d.length, d.width));
      const ys = pts.map((p) => p[1]);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(RIM.cy); // on the near half of the rim (R7.11), below its centre line y 480
      expect(Math.min(...ys)).toBeCloseTo(dripTop(d.x, d.width), 2);
      expect(Math.abs((pts[0]?.[1] ?? 0) - rimNearAt(pts[0]?.[0] ?? 0))).toBeLessThan(0.01);
      expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(d.length, 2);
      // The top edge goes back along the near half of the ellipse (sweep 1).
      expect(dripPath(d.x, d.length, d.width)).toMatch(new RegExp(`A${RIM.rx} ${RIM.ry} 0 0 1 [\\d.]+ [\\d.]+ Z$`));
    }
  });

  it("is a closed, symmetric shape around its centre, as wide as its bead", () => {
    for (const d of DRIPS) {
      const pts = points(dripPath(d.x, d.length, d.width));
      const xs = pts.map((p) => p[0]);
      expect(Math.min(...xs)).toBeCloseTo(d.x - d.width / 2, 5);
      expect(Math.max(...xs)).toBeCloseTo(d.x + d.width / 2, 5);
      expect(dripPath(d.x, d.length, d.width).trim().endsWith("Z")).toBe(true);
    }
  });

  it("is narrower at the neck than at the bead", () => {
    const d = DRIPS[1];
    const pts = points(dripPath(d.x, d.length, d.width));
    const neck = pts[0]?.[0] ?? 0;
    expect(Math.abs(d.x - neck)).toBeLessThan(d.width / 2);
  });
});
describe("ROOM_SVG: the ember (R11A.3)", () => {
  it(".ember is at most three wick widths across, on the wick tip, inside .head", () => {
    const ember = element(ROOM_SVG, "circle", "ember");
    expect(num(ember, "r")).toBe(EMBER.r);
    expect(EMBER).toEqual({ cx: 300, cy: 458, r: 6 });
    expect(EMBER.r).toBeLessThanOrEqual((3 * 4) / 2);
    expect(num(ember, "cx")).toBe(300);
    // On the wick tip: within a few units of the top of the wick (y 460).
    expect(Math.abs(num(ember, "cy") - 460)).toBeLessThanOrEqual(6);
    expect(groupInner(ROOM_SVG, "head")).toContain('class="ember"');
  });

  it("the ember gradient is strong: opaque at the centre, a solid mid stop, clear at the edge", () => {
    const grad = ROOM_SVG.match(/<radialGradient id="cw-ember-grad">([\s\S]*?)<\/radialGradient>/)?.[1] ?? "";
    expect(grad).toContain("st-ember-in");
    expect(grad).toContain("st-ember-mid");
    expect(grad).toContain("st-ember-out");
    expect(grad.indexOf("st-ember-in")).toBeLessThan(grad.indexOf("st-ember-mid"));
    expect(grad.indexOf("st-ember-mid")).toBeLessThan(grad.indexOf("st-ember-out"));
  });
});

it("room-art: wall veil and pool mask have their documented order",()=>{
 const setting=groupInner(ROOM_SVG,"setting");
 expect(setting.indexOf('class="wall-veil"')).toBeGreaterThan(setting.indexOf('class="wall-stone"'));
 expect(setting.indexOf('class="wall-veil"')).toBeLessThan(setting.indexOf('class="table"'));
 const mask=ROOM_SVG.match(/<mask id="cw-pool-mask"[^>]*>([\s\S]*?)<\/mask>/)?.[1] ?? "";
 const at=["mask-all","win-light","win-edge","dawn-field dawn-light","pool"].map(c=>mask.indexOf(`class="${c}"`));
 expect(at.every(i=>i>=0)).toBe(true);expect([...at].sort((a,b)=>a-b)).toEqual(at);
});

// Owner correction, 2026-11-29 (night-and-graveyard task 24): the guttering flame's outline is drawn with curves only.
describe("the guttering flame's outline (task 24)", () => {
  const raggedDs = [...ROOM_SVG.matchAll(/<path\b[^>]*\bclass="ragged"[^>]*>/g)].map((m) => /\bd="([^"]*)"/.exec(m[0])?.[1] ?? "");
  const d = raggedDs[0] ?? "";
  /** The outline as points: M, C, S, Q and Z only (anything else throws), each curve sampled 40 times. */
  function outline(path: string): [number, number][] {
    const tokens = path.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
    const pts: [number, number][] = [];
    let i = 0, cmd = "", x = 0, y = 0, start: [number, number] = [0, 0], lastCtrl: [number, number] | null = null;
    const next = () => Number(tokens[i++]);
    const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
      for (let k = 1; k <= 40; k++) {
        const t = k / 40, u = 1 - t;
        pts.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
      }
      lastCtrl = [x2, y2]; x = x3; y = y3;
    };
    while (i < tokens.length) {
      if (/[A-Za-z]/.test(tokens[i] ?? "")) cmd = tokens[i++] ?? "";
      if (cmd === "M") { x = next(); y = next(); start = [x, y]; pts.push([x, y]); cmd = "C"; lastCtrl = null; }
      else if (cmd === "C") cubic(next(), next(), next(), next(), next(), next());
      else if (cmd === "S") { const [cx, cy]: [number, number] = lastCtrl ?? [x, y]; cubic(2 * x - cx, 2 * y - cy, next(), next(), next(), next()); }
      else if (cmd === "Q") { const qx = next(), qy = next(), ex = next(), ey = next(); cubic(x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey); }
      else if (cmd === "Z") { pts.push(start); x = start[0]; y = start[1]; cmd = ""; }
      else throw new Error(`unexpected path command ${cmd} in ${path}`);
    }
    return pts;
  }
  /** The filled spans of the outline along the horizontal line at `level`, by crossings. */
  function spans(pts: [number, number][], level: number): [number, number][] {
    const xs: number[] = [];
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1] ?? [0, 0], [bx, by] = pts[k] ?? [0, 0];
      if ((ay - level) * (by - level) < 0) xs.push(ax + ((level - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    const out: [number, number][] = [];
    for (let k = 0; k + 1 < xs.length; k += 2) out.push([xs[k] ?? 0, xs[k + 1] ?? 0]);
    return out;
  }

  it("has the same d on the amber and the blue copy", () => {
    expect(raggedDs).toHaveLength(2);
    expect(raggedDs[1]).toBe(raggedDs[0]);
  });

  it("has no straight segment: only M, C, S, Q and a closing Z", () => {
    expect(d).not.toBe("");
    const commands = d.match(/[A-Za-z]/g) ?? [];
    expect(commands[0]).toBe("M");
    expect(commands.filter((c) => !/^[MCSQZ]$/.test(c))).toEqual([]);
    expect(commands.filter((c) => c === "M")).toHaveLength(1);
    expect(commands.slice(1, -1).every((c) => /^[CSQ]$/.test(c))).toBe(true);
  });

  it("keeps its tip, base and width, leans right, and has two tongues at least 5 units wide at half height", () => {
    const pts = outline(d);
    const top = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(top[1]).toBeCloseTo(346, 6);
    expect(top[0]).toBeCloseTo(309, 0);
    expect(pts.some(([x, y]) => x === 300 && y === 460)).toBe(true);
    expect(Math.max(...pts.map((p) => p[1]))).toBeCloseTo(460, 6);
    expect(Math.min(...pts.map((p) => p[0]))).toBeGreaterThanOrEqual(272);
    expect(Math.max(...pts.map((p) => p[0]))).toBeLessThanOrEqual(328);
    // The tall tongue alone at y 360 (half its height above the valley), the lower one beside it at y 368, then one body below.
    const tall = spans(pts, 360);
    expect(tall).toHaveLength(1);
    expect((tall[0]?.[1] ?? 0) - (tall[0]?.[0] ?? 0)).toBeGreaterThanOrEqual(5);
    expect(tall[0]?.[0] ?? 0).toBeGreaterThan(300); // the tall tongue is the one on the right
    const both = spans(pts, 368);
    expect(both).toHaveLength(2);
    for (const [a, b] of both) expect(b - a).toBeGreaterThanOrEqual(5);
    expect(spans(pts, 380)).toHaveLength(1);
    // The lower tongue's tip is clearly below the tall one's.
    const lowTip = Math.min(...pts.filter(([x]) => x < 298).map((p) => p[1]));
    expect(lowTip - top[1]).toBeGreaterThanOrEqual(10);
  });
});
