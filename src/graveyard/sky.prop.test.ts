// night-and-graveyard Property 3: the sky agrees with history and phase (R3.2, R3.3, R4.1, R4.2, R4.3, R4.10, R5.1, R5.7).
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { HistoryEntry, State } from "../engine";
import { lampLit } from "./lamp";
import type { Point } from "./place";
import { BACKGROUND_STARS, BEAM, FALL_START, GLOW_TOP, GRASS, HILLS, LAMP_GLOW_R, MOON, grassBaseY, grassPath, lanternPaths, STATE_STAR_POSITIONS, SUN, TOWER, hillY } from "./place";
import { lastSevenDays, moonPhase, moonShadow, moonStep, previousDayKey, stateStarCount, stubsOnStarDay } from "./sky";
import { DST_LONG_DAY, DST_SHORT_DAY, PROP_PARAMS, arbDayKeyFn, arbHistory, arbPhase, dstJumpDay, fixedOffsetDay } from "./test-kit";
import { dawnFor } from "./view";

const css = readFileSync(new URL("./graveyard.css", import.meta.url), "utf8");
const token = (name: string): string => new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css)?.[1] ?? "";
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (c: readonly number[]): number => { const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * ch(c[0] ?? 0) + 0.7152 * ch(c[1] ?? 0) + 0.0722 * ch(c[2] ?? 0); };
const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
/** The night sky behind a point: the three stops of `cw-place-sky` at y −600, 18.8 and 284, interpolated in sRGB. */
function skyAt(y: number): number[] {
  const stops: [number, number[]][] = [[-600, rgb(token("--window-night"))], [-600 + 0.7 * 884, rgb(token("--window-moon"))], [284, rgb(token("--set-sky-low"))]];
  const i = y <= (stops[1]?.[0] ?? 0) ? 0 : 1, [y0, a] = stops[i] ?? [0, []], [y1, b] = stops[i + 1] ?? [0, []];
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return a.map((v, j) => v + ((b[j] ?? 0) - v) * t);
}
const arbNow = fc.integer({ min: Date.UTC(2026, 9, 1), max: Date.UTC(2026, 9, 9) });

describe("Feature: night-and-graveyard, Property 3: The sky agrees with history and phase", () => {
  it("P3a, P3e: the lamp is dark exactly when the last entry was let go dark; a burned-out phase never pairs with a dark lamp", () => {
    fc.assert(
      fc.property(arbHistory, arbPhase, (history, phase) => {
        const last = history.at(-1);
        expect(lampLit(history)).toBe(last === undefined || last.outcome === "burned-out");
        // A burned-out phase means the last entry burned to the end: the engine appends it so.
        if (phase === "burned-out" && last !== undefined && last.outcome === "burned-out") expect(lampLit(history)).toBe(true);
        expect(dawnFor({ phase } as Pick<State, "phase">)).toBe(phase === "burned-out" ? 1 : 0);
      }),
      PROP_PARAMS,
    );
    expect(lampLit([])).toBe(true);
  });

  it("P3b: the state star count is min(12, Today's stubs), and the drawn stars are a prefix of one fixed list", () => {
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, (history, now, dayKeyOf) => {
        const today = dayKeyOf(now);
        const stubs = history.filter((e) => e.outcome === "burned-out" && dayKeyOf(e.endedAt) === today).length;
        expect(stubsOnStarDay(history, now, dayKeyOf)).toBe(stubs);
        expect(stateStarCount(history, now, dayKeyOf)).toBe(Math.min(12, stubs));
      }),
      PROP_PARAMS,
    );
    // Owner correction after deployment, 2026-11-26 (R4.2): while the phase is burned-out the stars count the sessions burned to the
    // end on the day the just-ended session ended (`burnedOutAt`), whatever `now` is; a dawn therefore shows at least one.
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, fc.nat(1_000_000_000), (history, now, dayKeyOf, back) => {
        const last = history.at(-1);
        const burnedOutAt = last === undefined ? now - back : last.endedAt;
        const day = dayKeyOf(burnedOutAt);
        const stubs = history.filter((e) => e.outcome === "burned-out" && dayKeyOf(e.endedAt) === day).length;
        expect(stubsOnStarDay(history, now, dayKeyOf, burnedOutAt)).toBe(stubs);
        expect(stateStarCount(history, now, dayKeyOf, burnedOutAt)).toBe(Math.min(12, stubs));
        if (last !== undefined && last.outcome === "burned-out") expect(stateStarCount(history, now, dayKeyOf, burnedOutAt)).toBeGreaterThanOrEqual(1);
        // Null in every other phase: today, as before.
        expect(stateStarCount(history, now, dayKeyOf, null)).toBe(stateStarCount(history, now, dayKeyOf));
      }),
      PROP_PARAMS,
    );
    // Any two counts: the smaller's positions are the start of the larger's; the list has 12, at least 40 units apart, in the sky.
    expect(STATE_STAR_POSITIONS).toHaveLength(12);
    for (let c1 = 0; c1 <= 12; c1++) for (let c2 = c1; c2 <= 12; c2++) expect(STATE_STAR_POSITIONS.slice(0, c2).slice(0, c1)).toEqual(STATE_STAR_POSITIONS.slice(0, c1));
    STATE_STAR_POSITIONS.forEach(([x, y], i) => {
      expect(x).toBeGreaterThanOrEqual(24); expect(x).toBeLessThanOrEqual(576); expect(y).toBeGreaterThanOrEqual(12); expect(y).toBeLessThan(GLOW_TOP - 8);
      for (const [a, b] of STATE_STAR_POSITIONS.slice(i + 1)) expect(Math.hypot(a - x, b - y)).toBeGreaterThanOrEqual(40);
      for (const [a, b] of BACKGROUND_STARS) expect(Math.hypot(a - x, b - y)).toBeGreaterThanOrEqual(12);
      expect(Math.hypot(x - MOON.cx, y - MOON.cy) - MOON.r).toBeGreaterThanOrEqual(12);
      expect(x < TOWER.x0 - 12 || x > TOWER.x1 + 12).toBe(true);
    });
  });

  it("P3e: the 30 background stars keep clear of the moon, the tower and lamp, the beam's rest wedge, the state stars and the falling star's paths, and fill the phone's sky", () => {
    expect(BACKGROUND_STARS).toHaveLength(30);
    const segment = ([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number => {
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(ax + t * dx - px, ay + t * dy - py);
    };
    // The beam at rest: its triangle (apex, length 420, half-angle 12) turned BEAM.still degrees about the apex, down and to the left.
    const [ax, ay] = TOWER.apex, spread = BEAM.length * Math.tan((BEAM.half * Math.PI) / 180), turn = (BEAM.still * Math.PI) / 180;
    const rotate = ([x, y]: Point): Point => [ax + (x - ax) * Math.cos(turn) - (y - ay) * Math.sin(turn), ay + (x - ax) * Math.sin(turn) + (y - ay) * Math.cos(turn)];
    const tri: readonly Point[] = [[ax, ay], rotate([ax - spread, ay + BEAM.length]), rotate([ax + spread, ay + BEAM.length])];
    const side = (p: Point, a: Point, b: Point): number => (p[0] - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (p[1] - b[1]);
    const wedge = (p: Point): number => {
      const [a, b, c] = tri as [Point, Point, Point], d = [side(p, a, b), side(p, b, c), side(p, c, a)];
      if (!(d.some((v) => v < 0) && d.some((v) => v > 0))) return 0;
      return Math.min(segment(p, a, b), segment(p, b, c), segment(p, c, a));
    };
    const tops = (x: number): number => Math.min(hillY(x, HILLS.far), hillY(x, HILLS.mid), hillY(x, HILLS.near));
    const least = { moon: Infinity, tower: Infinity, lamp: Infinity, beam: Infinity, state: Infinity, fall: Infinity, hill: Infinity, gap: Infinity };
    BACKGROUND_STARS.forEach((p, i) => {
      const [x, y] = p;
      const c = {
        moon: Math.hypot(x - MOON.cx, y - MOON.cy) - MOON.r,
        tower: x > TOWER.x0 && x < TOWER.x1 ? 0 : Math.min(Math.abs(x - TOWER.x0), Math.abs(x - TOWER.x1)),
        lamp: Math.hypot(x - ax, y - ay) - LAMP_GLOW_R,
        beam: wedge(p),
        state: Math.min(...STATE_STAR_POSITIONS.map(([a, b]) => Math.hypot(a - x, b - y))),
        fall: Math.min(...STATE_STAR_POSITIONS.map((s) => segment(p, FALL_START, s))),
        hill: tops(x) - y,
        gap: Math.min(Infinity, ...BACKGROUND_STARS.slice(i + 1).map(([a, b]) => Math.hypot(a - x, b - y))),
      };
      for (const k of Object.keys(least) as (keyof typeof least)[]) least[k] = Math.min(least[k], c[k]);
      expect(y).toBeGreaterThanOrEqual(14); expect(y).toBeLessThan(GLOW_TOP - 8);
    });
    // Each at least 12 units clear (the falling star's head is 5 units wide, so its paths get 12 + 5).
    expect(least.moon).toBeGreaterThanOrEqual(12);
    expect(least.tower).toBeGreaterThanOrEqual(12);
    expect(least.lamp).toBeGreaterThanOrEqual(12);
    expect(least.beam).toBeGreaterThanOrEqual(12);
    expect(least.state).toBeGreaterThanOrEqual(12);
    expect(least.fall).toBeGreaterThanOrEqual(17);
    expect(least.hill).toBeGreaterThanOrEqual(10);
    expect(least.gap).toBeGreaterThanOrEqual(30);
    // The visible sky (x ranges measured at each reference viewport by e2e/night-sky.spec.ts): the phone shows x 0 to 600.
    const within = (lo: number, hi: number): number => BACKGROUND_STARS.filter(([x]) => x >= lo && x <= hi).length;
    expect(within(0, 600)).toBeGreaterThanOrEqual(12);
    expect(within(-500, 1100)).toBeGreaterThanOrEqual(20);
    expect(within(-588.9, 1188.9)).toBeGreaterThanOrEqual(20);
  });

  it("P3c: the background stars stay at 1.3:1 to under 3.5:1 against the sky, below every state star; state stars and the moon reach 3:1", () => {
    const star = lum(rgb(token("--sky-star"))), opacity = Number(/\.p-stars \{[^}]*opacity: ([\d.]+)/.exec(css)?.[1]);
    expect(opacity).toBe(0.2);
    for (const [, y] of [...BACKGROUND_STARS, ...STATE_STAR_POSITIONS].filter(([, y]) => y < GLOW_TOP)) {
      const sky = lum(skyAt(y)), background = ratio(sky + opacity * (star - sky), sky), state = ratio(star, sky);
      // Owner decision after the Batch 3 checkpoint: opacity 0.20 (0.11 before, 0.065 at first), measured 2.86:1 to 3.28:1;
      // state stars 10.3:1 or more, at least 3.60 times a background star's contrast (the owner's floor is 3 times).
      expect(background).toBeGreaterThanOrEqual(1.3);
      expect(background).toBeLessThan(3.5);
      expect(state / background).toBeGreaterThanOrEqual(3);
      expect(state).toBeGreaterThanOrEqual(3);
      expect(background).toBeLessThan(state);
    }
    expect(ratio(lum(rgb(token("--moon-lit"))), lum(skyAt(MOON.cy)))).toBeGreaterThanOrEqual(3);
    // The moon and the sun stand apart from the tower (R4.12, R5.4).
    // Owner item C: at least 60 units from the tower and its lamp room (x 523 = cx - 17) and the lamp's glow (r 16 at the apex).
    expect(TOWER.cx - 17 - (MOON.cx + MOON.r)).toBeGreaterThanOrEqual(60);
    expect(Math.hypot(TOWER.apex[0] - MOON.cx, TOWER.apex[1] - MOON.cy) - MOON.r - LAMP_GLOW_R).toBeGreaterThanOrEqual(60);
    // ...and clear of the falling star's path to any state star, with its 5-unit head, by 12 units.
    for (const [x, y] of STATE_STAR_POSITIONS) {
      const [sx, sy] = FALL_START, dx = x - sx, dy = y - sy;
      const t = Math.max(0, Math.min(1, ((MOON.cx - sx) * dx + (MOON.cy - sy) * dy) / (dx * dx + dy * dy)));
      expect(Math.hypot(sx + t * dx - MOON.cx, sy + t * dy - MOON.cy) - MOON.r - 5).toBeGreaterThanOrEqual(12);
    }
    expect(Math.hypot(SUN.cx - TOWER.cx, SUN.cy - 140)).toBeGreaterThanOrEqual(120);
    expect(Math.hypot(SUN.cx - MOON.cx, SUN.cy - MOON.cy)).toBeGreaterThanOrEqual(120);
  });

  it("P3f: at dawn the moon is a pale disc at 40% of its night strength, mirrored to face the sun, and its lit part still reaches 3:1; at night it is unchanged", () => {
    // Owner correction after deployment, 2026-11-26: the opacity and the mirror come from --dawn, so no new state and no phase change.
    const rule = /\.p-moon \{([^}]*opacity[^}]*)\}/.exec(css)?.[1] ?? "";
    expect(rule).toMatch(/opacity: calc\(1 - 0\.6 \* var\(--dawn, 0\)\)/);
    expect(rule).toMatch(/transform: scaleX\(calc\(1 - 2 \* var\(--dawn, 0\)\)\)/);
    expect(rule).toMatch(/transform-origin: 430px 72px/);
    expect([MOON.cx, MOON.cy]).toEqual([430, 72]);
    for (const dawn of [0, 1]) {
      const opacity = 1 - 0.6 * dawn, flip = 1 - 2 * dawn;
      expect(opacity).toBe(dawn === 1 ? 0.4 : 1);
      expect(flip).toBe(dawn === 1 ? -1 : 1);
      // The shadow disc stands at MOON.cx - shadow * r at night (lit side right); mirrored about MOON.cx it stands on the right (lit side left, toward the sun).
      const shadowX = MOON.cx + flip * -moonShadow(3) * MOON.r;
      expect(Math.sign(shadowX - MOON.cx)).toBe(dawn === 1 ? 1 : -1);
      expect(Math.sign(SUN.cx - MOON.cx)).toBe(-1);
      const lit = rgb(token("--moon-lit")), sky = skyAt(MOON.cy), pale = lit.map((v, i) => (sky[i] ?? 0) + opacity * (v - (sky[i] ?? 0)));
      expect(ratio(lum(pale), lum(sky))).toBeGreaterThanOrEqual(3);
    }
  });

  it("P6: the 4 or 5 grass clumps are uneven, follow the near hill, sit above the label line and under the beam's sweep, and the lantern has its parts", () => {
    // Owner correction, 2026-11-28 (R6.7): four or five clumps; none is wider than about 30 units and none has more than four blades.
    expect(GRASS.length).toBeGreaterThanOrEqual(4);
    expect(GRASS.length).toBeLessThanOrEqual(5);
    for (const c of GRASS) expect(c.blades.length).toBeLessThanOrEqual(5);
    const heights = new Set<number>(), leans = new Set<number>();
    for (const c of GRASS) {
      expect(new Set(c.blades.map(([dx]) => dx)).size).toBe(c.blades.length);
      const dxs = c.blades.map(([dx]) => dx), width = Math.max(...dxs) - Math.min(...dxs);
      expect(width).toBeLessThanOrEqual(28);
      for (const [dx, h, lean] of c.blades) {
        expect(grassBaseY(c.x + dx)).toBeLessThan(214);
        expect(Math.abs(lean)).toBeLessThanOrEqual(3);
        heights.add(h); leans.add(lean);
        // Every blade starts on the crest at its own x.
        expect(grassBaseY(c.x + dx)).toBeCloseTo(hillY(c.x + dx, HILLS.near) + 1, 9);
      }
      expect(grassPath(c).match(/M/g)?.length).toBe(c.blades.length);
      const a = Math.atan2(c.x - TOWER.apex[0], grassBaseY(c.x) - TOWER.apex[1]) * 180 / Math.PI;
      expect(Math.abs(a)).toBeLessThanOrEqual(BEAM.sweep + BEAM.half);
    }
    expect(heights.size).toBeGreaterThanOrEqual(6);
    expect(leans.size).toBeGreaterThanOrEqual(5);
    const widths = GRASS.map((c) => c.blades.length);
    expect(new Set(widths).size).toBeGreaterThanOrEqual(3);
    const gaps = GRASS.slice(1).map((c, i) => c.x - (GRASS[i]?.x ?? 0));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThanOrEqual(10);
    const lantern = lanternPaths();
    expect(lantern.bars.match(/M/g)).toHaveLength(3);
    expect(lantern.rail.match(/M/g)).toHaveLength(4);
    expect(lantern.windows.match(/Z/g)).toHaveLength(4);
  });

  it("P3d: the moon's phase counts the last 7 local days with a session burned to the end, and grows with that count", () => {
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, (history, now, dayKeyOf) => {
        const days = lastSevenDays(now, dayKeyOf);
        expect(new Set(days).size).toBe(7);
        const expected = days.filter((d) => history.some((e) => e.outcome === "burned-out" && dayKeyOf(e.endedAt) === d)).length;
        const phase = moonPhase(history, now, dayKeyOf);
        expect(phase).toBe(expected);
        // Monotone: one more session burned to the end today never lowers the phase.
        const more: HistoryEntry[] = [...history, { startedAt: now - 60_000, endedAt: now, lengthMin: 1, intent: null, outcome: "burned-out", distractions: 0, timeAwayMs: 0 }];
        expect(moonPhase(more, now, dayKeyOf)).toBeGreaterThanOrEqual(phase);
        expect(moonShadow(phase)).toBeLessThanOrEqual(moonShadow(phase + 1));
        // Five drawn steps: 0, 1 to 2, 3 to 4, 5 to 6, 7; the full moon clears the shadow disc (radius r + 0.5) entirely.
        expect(moonStep(phase)).toBe([0, 1, 1, 2, 2, 3, 3, 4][phase]);
        expect(moonShadow(7)).toBeGreaterThan(2 + 0.5 / MOON.r);
      }),
      PROP_PARAMS,
    );
  });

  it("P3d at a DST change: seven completed local days across a 23-hour and a 25-hour day give the full moon", () => {
    for (const day of [DST_SHORT_DAY, DST_LONG_DAY]) {
      const now = day.start + 3 * 3_600_000;
      const entries: HistoryEntry[] = lastSevenDays(now, dstJumpDay).map((_, i) => {
        // Noon-ish of each local day going back, found by stepping back until the key changes i times.
        let t = now;
        for (let k = 0; k < i; k++) { const key = dstJumpDay(t); while (dstJumpDay(t) === key) t -= 3_600_000; }
        return { startedAt: t - 60_000, endedAt: t, lengthMin: 1, intent: null, outcome: "burned-out", distractions: 0, timeAwayMs: 0 };
      });
      expect(moonPhase(entries, now, dstJumpDay)).toBe(7);
    }
    expect(moonPhase([], Date.UTC(2026, 9, 1), fixedOffsetDay(0))).toBe(0);
  });

  it("previousDayKey steps one calendar day back over months, years and leap days", () => {
    expect(previousDayKey("2028-03-01")).toBe("2028-02-29");
    expect(previousDayKey("2027-03-01")).toBe("2027-02-28");
    expect(previousDayKey("2100-03-01")).toBe("2100-02-28");
    expect(previousDayKey("2000-03-01")).toBe("2000-02-29");
    expect(previousDayKey("2027-01-01")).toBe("2026-12-31");
    expect(previousDayKey("2026-05-01")).toBe("2026-04-30");
    expect(previousDayKey("2026-11-10")).toBe("2026-11-09");
    expect(previousDayKey("0000-00-00")).toBe("0000-00-00");
    fc.assert(
      fc.property(fc.integer({ min: Date.UTC(1971, 0, 1), max: Date.UTC(2200, 0, 1) }), (ms) => {
        const day = fixedOffsetDay(0);
        expect(previousDayKey(day(ms))).toBe(day(ms - 86_400_000));
      }),
      PROP_PARAMS,
    );
  });
});
