// Property 8 of room-furniture: the hidden sentence matches the status line's own text.
// Feature: room-furniture, Property 8: The hidden sentence matches the status line's own text
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PAUSE_LIMIT_MS, pauseLeftMs } from "../engine";
import type { PausedState, State } from "../engine";
import { PROP_PARAMS, arbScript, arbT0, runScript } from "../engine/test-kit";
import { DEFAULT_SETTINGS } from "../storage/settings";
import { STRINGS } from "../strings";
import { fill, formatTime } from "./format";
import { placeControls } from "./layout";
import { initialUi } from "./ui-state";
import { viewOf } from "./view";

const placement = placeControls(360, 640);
const view = (state: State, now: number) => viewOf(state, initialUi(DEFAULT_SETTINGS), DEFAULT_SETTINGS, now, placement, { finePointer: true });

const arbPaused: fc.Arbitrary<PausedState> = fc
  .record({
    pausedAt: fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }),
    used: fc.oneof(fc.constant(0), fc.constant(PAUSE_LIMIT_MS), fc.integer({ min: 0, max: PAUSE_LIMIT_MS })),
    lengthMin: fc.integer({ min: 5, max: 90 }),
  })
  .map(({ pausedAt, used, lengthMin }) => ({
    phase: "paused",
    history: [],
    pausedAt,
    session: { startedAt: pausedAt - 60_000, lengthMin, intent: null, pausedTotalMs: used, distractions: 0, timeAwayMs: 0, awaySpansMs: [] },
  }));

describe("Property 8: The hidden sentence matches the status line's own text", () => {
  it("equals the lowers sentence filled with the status line's time for every paused state and now", () => {
    fc.assert(
      fc.property(arbPaused, fc.integer({ min: -60_000, max: 2 * PAUSE_LIMIT_MS }), (state, offset) => {
        const now = state.pausedAt + offset;
        const v = view(state, now);
        const time = formatTime(pauseLeftMs(state, now));
        expect(v.spider).toBe(fill(STRINGS.spider.lowers, { time }));
        expect(v.status.text).toBe(fill(STRINGS.status.pauseLeft, { time }));
      }),
      PROP_PARAMS,
    );
  });

  it("says the spider waits in every state that is not paused, and matches the status line in every paused one, over any event sequence", () => {
    fc.assert(
      fc.property(arbT0, arbScript, fc.integer({ min: 0, max: 2 * PAUSE_LIMIT_MS }), (t0, script, later) => {
        for (const { after, now } of runScript(script, t0)) {
          for (const at of [now, now + later]) {
            const v = view(after, at);
            if (after.phase === "paused") {
              const time = formatTime(pauseLeftMs(after, at));
              expect(v.spider).toBe(fill(STRINGS.spider.lowers, { time }));
              expect(v.status.text).toBe(fill(STRINGS.status.pauseLeft, { time }));
            } else {
              expect(v.spider).toBe(STRINGS.spider.waits);
            }
          }
        }
      }),
      PROP_PARAMS,
    );
  });
});
