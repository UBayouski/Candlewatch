// The spider's hidden sentence (room-furniture R6.7, R8.10, R8.11): both cases, the same {time} as the status line, not live, not focusable.
import { describe, expect, it } from "vitest";
import { INITIAL_STATE, PAUSE_LIMIT_MS, step } from "../engine";
import type { State } from "../engine";
import { DEFAULT_SETTINGS } from "../storage/settings";
import { STRINGS } from "../strings";
import { placeControls } from "./layout";
import { initialUi } from "./ui-state";
import { viewOf } from "./view";

const MIN = 60_000;
const T0 = 1_800_000_000_000;
const FINE = { finePointer: true } as const;
const placement = placeControls(360, 640);
const view = (state: State, now: number) => viewOf(state, initialUi(DEFAULT_SETTINGS), DEFAULT_SETTINGS, now, placement, FINE);
const lit = (): State => step(INITIAL_STATE, { type: "light", length: 25 }, T0);
const paused = (): State => step(lit(), { type: "pause" }, T0 + MIN);

describe("the spider's sentence (R6.7)", () => {
  it("says the spider waits in its web whenever no pause runs", () => {
    const burned = step(lit(), { type: "tick" }, T0 + 25 * MIN);
    const snuffed = step(lit(), { type: "snuff" }, T0 + MIN);
    const resumed = step(paused(), { type: "resume" }, T0 + 4 * MIN);
    for (const [state, now] of [[INITIAL_STATE, T0], [lit(), T0 + 2 * MIN], [resumed, T0 + 5 * MIN], [burned, T0 + 26 * MIN], [snuffed, T0 + 2 * MIN]] as const) {
      expect(view(state, now).spider).toBe("The spider waits in its web.");
    }
    expect(STRINGS.spider.waits).toBe("The spider waits in its web.");
  });
  it("says the spider is lowering, with the pause left, while paused", () => {
    expect(view(paused(), T0 + MIN).spider).toBe("The spider is lowering on its thread. Pause left 10:00.");
    expect(view(paused(), T0 + 6 * MIN).spider).toBe("The spider is lowering on its thread. Pause left 05:00.");
    expect(STRINGS.spider.lowers).toBe("The spider is lowering on its thread. Pause left {time}.");
  });
  it("uses the same time text as the status line at every moment of the pause", () => {
    for (let ms = 0; ms <= PAUSE_LIMIT_MS; ms += 7919) {
      const v = view(paused(), T0 + MIN + ms);
      const time = /^Pause left (.+)$/.exec(v.status.text)?.[1];
      expect(time, `${ms} ms`).toBeDefined();
      expect(v.spider, `${ms} ms`).toBe(`The spider is lowering on its thread. Pause left ${time}.`);
    }
  });
});
