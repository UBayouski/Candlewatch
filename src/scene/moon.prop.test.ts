// night-and-graveyard Property 8 (window-moon half): the moon's progress follows the burn, stays on its arc and is quantised (R8.4, R8.7).
// The stub-count half is in src/graveyard/shelf.prop.test.ts.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PROP_PARAMS } from "../engine/test-kit";
import { MOON, moonProgress, windowMoonPosition } from "./moon";

const real = (min: number, max: number) => fc.double({ min, max, noNaN: true });
const arbWax = fc.oneof(real(0, 1), real(-5, 5), fc.constantFrom(0, 1, 0.5, Number.NaN, Infinity, -Infinity));
const arbPhase = fc.constantFrom("idle", "lit", "paused", "snuffed", "burned-out");
/** How far the point is from the straight arc along x (the arc is a straight segment from start to end). */
const offArc = (x: number, y: number): number => Math.abs(x - (MOON.start.x + (MOON.end.x - MOON.start.x) * ((y - MOON.start.y) / (MOON.end.y - MOON.start.y))));

describe("Feature: night-and-graveyard, Property 8: Room shelf stub count and window-moon progress", () => {
  it("P8d: the progress is monotone in 1 - wax fraction while lit or paused, and clamped to [0, 1]", () => {
    fc.assert(
      fc.property(arbWax, arbWax, fc.constantFrom("lit", "paused"), (a, b, phase) => {
        for (const w of [a, b]) {
          const p = moonProgress(phase, w);
          expect(p).toBeGreaterThanOrEqual(0);
          expect(p).toBeLessThanOrEqual(1);
        }
        // Non-finite input is not a wax height; it falls back to the start of the arc (moon.test.ts).
        if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        // Less wax (1 - w larger) never moves the moon back along the arc.
        const [more, less] = a >= b ? [a, b] : [b, a];
        expect(moonProgress(phase, more)).toBeLessThanOrEqual(moonProgress(phase, less));
        expect(windowMoonPosition(phase, more).x).toBeLessThanOrEqual(windowMoonPosition(phase, less).x);
        expect(windowMoonPosition(phase, more).y).toBeGreaterThanOrEqual(windowMoonPosition(phase, less).y);
      }),
      PROP_PARAMS,
    );
    // Clamp: past either end the moon is at the end of the arc.
    expect(windowMoonPosition("lit", 5)).toEqual({ x: MOON.start.x, y: MOON.start.y });
    expect(windowMoonPosition("lit", -5)).toEqual({ x: MOON.end.x, y: MOON.end.y });
  });
  it("P8e: the moon stays on its arc (inside the window, start to end, or below the sill once burned out) in steps of 0.5", () => {
    fc.assert(
      fc.property(arbPhase, arbWax, (phase, wax) => {
        const { x, y } = windowMoonPosition(phase, wax);
        expect(x * 2).toBe(Math.round(x * 2));
        expect(y * 2).toBe(Math.round(y * 2));
        expect(x).toBeGreaterThanOrEqual(MOON.start.x);
        expect(x).toBeLessThanOrEqual(MOON.end.x);
        if (phase === "burned-out") {
          expect(y).toBe(MOON.setY);
          expect(x).toBe(MOON.end.x);
        } else {
          expect(y).toBeLessThanOrEqual(MOON.start.y);
          expect(y).toBeGreaterThanOrEqual(MOON.end.y);
          // On the straight arc, to the quantisation step.
          expect(offArc(x, y)).toBeLessThanOrEqual(MOON.step + 1e-9);
        }
        if (phase === "idle" || phase === "snuffed") expect({ x, y }).toEqual({ x: MOON.start.x, y: MOON.start.y });
      }),
      PROP_PARAMS,
    );
  });

  it("P8f: the position reads nothing but the phase and the wax fraction (the same pair gives the same point)", () => {
    fc.assert(
      fc.property(arbPhase, arbWax, (phase, wax) => {
        expect(windowMoonPosition(phase, wax)).toEqual(windowMoonPosition(phase, wax));
      }),
      PROP_PARAMS,
    );
  });
});
