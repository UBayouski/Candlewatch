// Property 1 of room-furniture: the spider's level is a pure function of the pause allowance.
// Feature: room-furniture, Property 1: The spider's level is a pure function of the pause allowance
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PAUSE_LIMIT_MS, pauseLeftMs } from "../engine";
import type { PausedState, State } from "../engine";
import { PROP_PARAMS, arbScript, arbT0, runScript } from "../engine/test-kit";
import { SPIDER } from "./constants";
import { sceneModel } from "./model";

const arbPaused: fc.Arbitrary<PausedState> = fc
  .record({
    pausedAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
    // From an untouched allowance (0) to a spent one (the limit), the ends weighted in.
    used: fc.oneof(
      { weight: 1, arbitrary: fc.constant(0) },
      { weight: 1, arbitrary: fc.constant(PAUSE_LIMIT_MS) },
      { weight: 6, arbitrary: fc.integer({ min: 0, max: PAUSE_LIMIT_MS }) },
    ),
    lengthMin: fc.integer({ min: 5, max: 90 }),
  })
  .map(({ pausedAt, used, lengthMin }) => ({
    phase: "paused",
    history: [],
    pausedAt,
    session: {
      startedAt: pausedAt - 60_000,
      lengthMin,
      intent: null,
      pausedTotalMs: used,
      distractions: 0,
      timeAwayMs: 0,
      awaySpansMs: [],
    },
  }));

/** A moment from before the pause began to well past the end of the allowance. */
const arbOffset = fc.oneof(
  { weight: 1, arbitrary: fc.integer({ min: -60_000, max: 0 }) },
  { weight: 5, arbitrary: fc.integer({ min: 0, max: PAUSE_LIMIT_MS }) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 2 * PAUSE_LIMIT_MS }) },
);

const expected = (state: PausedState, now: number, reduced: boolean): number => {
  const steps = reduced ? SPIDER.reducedSteps : SPIDER.steps;
  const used = Math.min(1, Math.max(0, 1 - pauseLeftMs(state, now) / PAUSE_LIMIT_MS));
  return Math.round(used * steps) / steps;
};

describe("Property 1: The spider's level is a pure function of the pause allowance", () => {
  it("is the quantised share of the allowance used, in [0, 1], while paused", () => {
    fc.assert(
      fc.property(arbPaused, arbOffset, fc.boolean(), (state, offset, reduced) => {
        const now = state.pausedAt + offset;
        const level = sceneModel(state, now, { reducedMotion: reduced }).spiderLevel;
        expect(level).toBe(expected(state, now, reduced));
        expect(level).toBeGreaterThanOrEqual(0);
        expect(level).toBeLessThanOrEqual(1);
        if (reduced) expect(Number.isInteger(level * SPIDER.reducedSteps)).toBe(true);
      }),
      PROP_PARAMS,
    );
  });

  it("is 0 in every phase but paused, for any event sequence and any later moment", () => {
    fc.assert(
      fc.property(arbT0, arbScript, fc.integer({ min: 0, max: 4 * PAUSE_LIMIT_MS }), fc.boolean(), (t0, script, later, reduced) => {
        for (const { after, now } of runScript(script, t0)) {
          const probe = (state: State, at: number): void => {
            const level = sceneModel(state, at, { reducedMotion: reduced }).spiderLevel;
            if (state.phase !== "paused") expect(level).toBe(0);
            else expect(level).toBe(expected(state, at, reduced));
          };
          probe(after, now);
          probe(after, now + later);
        }
      }),
      PROP_PARAMS,
    );
  });

  it("never decreases as now increases during one pause", () => {
    fc.assert(
      fc.property(
        arbPaused,
        fc.array(fc.integer({ min: -60_000, max: 2 * PAUSE_LIMIT_MS }), { minLength: 2, maxLength: 12 }),
        fc.boolean(),
        (state, offsets, reduced) => {
          const levels = [...offsets]
            .sort((a, b) => a - b)
            .map((o) => sceneModel(state, state.pausedAt + o, { reducedMotion: reduced }).spiderLevel);
          for (let i = 1; i < levels.length; i += 1) expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1] ?? 0);
        },
      ),
      PROP_PARAMS,
    );
  });
});
