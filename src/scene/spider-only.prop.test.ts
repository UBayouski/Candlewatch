// Property 2 of room-furniture: the spider's level depends on nothing else.
// Feature: room-furniture, Property 2: The spider's level depends on nothing else
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PAUSE_LIMIT_MS, pauseLeftMs } from "../engine";
import type { HistoryEntry, PausedState, State } from "../engine";
import { PROP_PARAMS, arbHistory, arbIntent } from "../engine/test-kit";
import { sceneModel } from "./model";
import { arbSeed } from "./scene-kit";

/** Everything about a state that is not the pause allowance. */
interface Other {
  readonly lengthMin: number;
  readonly startedBefore: number;
  readonly intent: string | undefined;
  readonly spans: readonly number[];
  readonly history: readonly HistoryEntry[];
  readonly pausedAt: number;
}

const arbOther: fc.Arbitrary<Other> = fc.record({
  lengthMin: fc.integer({ min: 5, max: 90 }),
  startedBefore: fc.integer({ min: 1_000, max: 3_000_000 }),
  intent: arbIntent,
  spans: fc.array(fc.integer({ min: 0, max: 600_000 }), { maxLength: 20 }),
  history: arbHistory,
  pausedAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
});

const paused = (o: Other, pausedTotalMs: number): PausedState => ({
  phase: "paused",
  history: o.history,
  pausedAt: o.pausedAt,
  session: {
    startedAt: o.pausedAt - o.startedBefore,
    lengthMin: o.lengthMin,
    intent: o.intent ?? null,
    pausedTotalMs,
    distractions: o.spans.length,
    timeAwayMs: o.spans.reduce((a, b) => a + b, 0),
    awaySpansMs: o.spans,
  },
});

describe("Property 2: The spider's level depends on nothing else", () => {
  it("is equal for two paused states with the same allowance left, whatever else differs", () => {
    fc.assert(
      fc.property(
        arbOther,
        arbOther,
        fc.integer({ min: 0, max: PAUSE_LIMIT_MS }),
        fc.integer({ min: 0, max: PAUSE_LIMIT_MS }),
        fc.boolean(),
        arbSeed,
        arbSeed,
        (a, b, totalA, usedNow, reduced, seedA, seedB) => {
          // Allowance left = limit - total - elapsed; give B a different total and the elapsed time that keeps the same left.
          const elapsedA = Math.min(usedNow, PAUSE_LIMIT_MS - totalA);
          const consumed = totalA + elapsedA;
          const totalB = Math.floor(consumed / 2);
          const elapsedB = consumed - totalB;
          const stateA = paused(a, totalA);
          const stateB = paused(b, totalB);
          const nowA = stateA.pausedAt + elapsedA;
          const nowB = stateB.pausedAt + elapsedB;
          expect(pauseLeftMs(stateA, nowA)).toBe(pauseLeftMs(stateB, nowB));
          const levelA = sceneModel(stateA, nowA, { reducedMotion: reduced, seed: seedA }).spiderLevel;
          const levelB = sceneModel(stateB, nowB, { reducedMotion: reduced, seed: seedB }).spiderLevel;
          expect(levelA).toBe(levelB);
        },
      ),
      PROP_PARAMS,
    );
  });

  it("is unchanged when only the time left, the distractions, the history and the intent change", () => {
    fc.assert(
      fc.property(arbOther, arbOther, fc.integer({ min: 0, max: PAUSE_LIMIT_MS }), (a, b, total) => {
        const stateA = paused(a, total);
        const stateB: PausedState = { ...paused(b, total), pausedAt: a.pausedAt };
        const now = a.pausedAt + 1_234;
        expect(sceneModel(stateB, now).spiderLevel).toBe(sceneModel(stateA, now).spiderLevel);
      }),
      PROP_PARAMS,
    );
  });

  it("is 0 for any two states of the same non-paused phase", () => {
    fc.assert(
      fc.property(arbOther, arbOther, fc.integer({ min: 0, max: 5_000_000 }), (a, b, later) => {
        const lit = (o: Other): State => ({
          phase: "lit",
          history: o.history,
          litSince: o.pausedAt,
          awaySince: null,
          session: paused(o, 0).session,
        });
        const burned = (o: Other): State => ({
          phase: "burned-out",
          history: o.history,
          session: paused(o, 0).session,
          endedAt: o.pausedAt,
          breakEndsAt: o.pausedAt + 300_000,
        });
        const idle = (o: Other): State => ({ phase: "idle", history: o.history });
        for (const make of [lit, burned, idle]) {
          expect(sceneModel(make(a), a.pausedAt + later).spiderLevel).toBe(0);
          expect(sceneModel(make(b), b.pausedAt + later).spiderLevel).toBe(0);
        }
      }),
      PROP_PARAMS,
    );
  });
});
