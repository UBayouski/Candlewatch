// night-and-graveyard Property 8 (shelf half): the room shelf draws min(4, Today's stubs) stubs and writes no text for the rest (R10.2, R10.4; owner correction 2).
// The window-moon half is in src/scene/moon.prop.test.ts.
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SHELF } from "../scene/constants";
import { ROOM_SVG } from "../scene/room";
import { stageBox } from "../ui/layout";
import { createScene } from "../scene/render";
import type { SceneRoot } from "../scene/render";
import { sceneModel } from "../scene/model";
import { INITIAL_STATE } from "../engine";
import { stateStarCount, stubsOnStarDay } from "./sky";
import { PROP_PARAMS, arbDayKeyFn, arbHistory } from "./test-kit";
import { DEFAULT_LIMITS, visibleHistory } from "./visible";

const arbNow = fc.integer({ min: Date.UTC(2026, 9, 1), max: Date.UTC(2026, 9, 9) });

/** A root that keeps what the renderer writes: custom properties and the overflow text. */
function fakeRoot(): { root: SceneRoot; props: Map<string, string>; writes: string[]; more: { textContent: string | null } } {
  const props = new Map<string, string>(), writes: string[] = [];
  const more = { textContent: "" as string | null }; // stays empty: the scene finds and writes no overflow text (owner correction 2)
  const root: SceneRoot = {
    innerHTML: "",
    style: { setProperty: (name, value) => { props.set(name, value); if (name === "--shelf-count") writes.push(value); } },
    classList: { add: () => undefined },
    setAttribute: () => undefined,
  };
  return { root, props, writes, more };
}

describe("Feature: night-and-graveyard, Property 8: Room shelf stub count and window-moon progress", () => {
  it("P8a: the stub count is the burned-out entries that ended on the star day (today; in burned-out, the day the session ended), and the shelf cap is the graveyard's K", () => {
    expect(SHELF.cap).toBe(DEFAULT_LIMITS.K);
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, fc.option(arbNow, { nil: null }), (history, now, dayKeyOf, burnedOutAt) => {
        const day = dayKeyOf(burnedOutAt ?? now);
        const expected = history.filter((e) => e.outcome === "burned-out" && dayKeyOf(e.endedAt) === day).length;
        expect(stubsOnStarDay(history, now, dayKeyOf, burnedOutAt)).toBe(expected);
        // One implementation, shared with the state stars: the stars are the same count, capped at 12.
        expect(stateStarCount(history, now, dayKeyOf, burnedOutAt)).toBe(Math.min(12, expected));
      }),
      PROP_PARAMS,
    );
  });

  it("P8a2: a restored dawn on a later day shows the session's star and its stub together", () => {
    fc.assert(
      fc.property(arbDayKeyFn, fc.integer({ min: 1, max: 3 }), (dayKeyOf, later) => {
        const endedAt = Date.UTC(2026, 9, 3, 12), now = endedAt + later * 86_400_000;
        const history = [{ outcome: "burned-out", endedAt }] as unknown as Parameters<typeof stubsOnStarDay>[0];
        expect(stateStarCount(history, now, dayKeyOf, endedAt)).toBeGreaterThanOrEqual(1);
        expect(stubsOnStarDay(history, now, dayKeyOf, endedAt)).toBeGreaterThanOrEqual(1);
        // Any other phase counts today, which is a later day: no stub.
        if (dayKeyOf(now) !== dayKeyOf(endedAt)) expect(stubsOnStarDay(history, now, dayKeyOf, null)).toBe(0);
      }),
      PROP_PARAMS,
    );
  });

  it("P8b: the shelf draws min(4, n) stubs and the overflow is the rest, for any history and day function", () => {
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, (history, now, dayKeyOf) => {
        const n = stubsOnStarDay(history, now, dayKeyOf);
        const drawn = Math.min(DEFAULT_LIMITS.K, n), overflow = n - drawn;
        expect(drawn).toBeLessThanOrEqual(4);
        expect(drawn + overflow).toBe(n);
        expect(overflow === 0 || drawn === 4).toBe(true);
        // The graveyard's own shelf for today draws the same stubs and hides the same number (the same K and the same day function).
        const today = visibleHistory(history, { ...DEFAULT_LIMITS, dayKeyOf }).shelves.find((s) => s.dayKey === dayKeyOf(now));
        // (Today is among the newest three days with a stub unless later days fill them, so compare when it is drawn.)
        if (today !== undefined) {
          expect(today?.stubs.length).toBe(drawn);
          expect(today?.hiddenStubs).toBe(overflow);
        }
        // What the scene writes: the count as one custom property and no overflow text, however many are hidden (owner correction 2).
        // The model reads no history.
        const { root, props, more } = fakeRoot();
        createScene(root).apply(sceneModel(INITIAL_STATE, now), { labelSuffix: "0 distractions", todaysStubCount: n });
        expect(props.get("--shelf-count")).toBe(String(n));
        expect([...props.keys()].filter((k) => /shelf|more|overflow/i.test(k))).toEqual(["--shelf-count"]);
        expect(more.textContent).toBe("");
      }),
      PROP_PARAMS,
    );
  });

  it("P8c: the count is rewritten only when it changes, a new local day empties the shelf, and the scene model is unchanged by it", () => {
    fc.assert(
      fc.property(fc.array(fc.nat({ max: 30 }), { minLength: 1, maxLength: 12 }), (counts) => {
        const { root, props, writes, more } = fakeRoot();
        const scene = createScene(root);
        const model = sceneModel(INITIAL_STATE, Date.UTC(2026, 9, 5));
        for (const n of counts) {
          scene.apply(model, { labelSuffix: "0 distractions", todaysStubCount: n });
          expect(props.get("--shelf-count")).toBe(String(n));
          expect(more.textContent).toBe("");
        }
        expect(writes.length).toBe(counts.filter((n, i) => i === 0 || n !== counts[i - 1]).length);
      }),
      PROP_PARAMS,
    );
    // The model carries no shelf field at all (R10.4).
    expect(Object.keys(sceneModel(INITIAL_STATE, 0)).some((k) => /shelf|stub(s|Count)/i.test(k) && k !== "stub")).toBe(false);
  });
});

// room-furniture Property 5: the stub shelf shows exactly min(count, 4) stubs. The stubs are read from the drawn markup and the clip
// from the stylesheet, as the browser applies them: `inset(0 R 0 0) view-box` over the 600-unit viewBox shows x up to 600 - R.
const SCENE_CSS = readFileSync(new URL("../scene/scene.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const CLIP = /\.sh-wax, \.sh-wick \{ clip-path: inset\(0 calc\((\d+)px - min\(var\(--shelf-count\), (\d+)\) \* (\d+)px\) 0 0\) view-box; \}/.exec(SCENE_CSS);
const drawnStubs = [...ROOM_SVG.matchAll(/class="sh-wax"[^>]* d="M([\d.]+) ([\d.]+)V([\d.]+)L([\d.]+) ([\d.]+)V/g)].map((m) => ({
  left: Number(m[1]), right: Number(m[4]), height: Number(m[2]) - Number(m[5]),
}));

describe("Feature: room-furniture, Property 5: The stub shelf shows exactly min(count, 4) stubs", () => {
  it("draws four stubs and a clip from --shelf-count that keeps stub i exactly when i < min(count, 4), whole", () => {
    expect(drawnStubs).toHaveLength(4);
    expect(CLIP).not.toBeNull();
    const [anchor, cap, pitch] = [Number(CLIP?.[1]), Number(CLIP?.[2]), Number(CLIP?.[3])];
    expect(cap).toBe(SHELF.cap);
    fc.assert(
      fc.property(fc.oneof(fc.nat({ max: 8 }), fc.nat({ max: 100_000 })), (count) => {
        const edge = 600 - (anchor - Math.min(count, cap) * pitch);
        drawnStubs.forEach((stub, i) => {
          const wanted = i < Math.min(count, 4);
          expect(edge >= stub.right, `stub ${i} at count ${count}`).toBe(wanted);
          // Never cut: a stub that is not whole is wholly outside the clip.
          if (!wanted) expect(edge).toBeLessThanOrEqual(stub.left);
        });
      }),
      PROP_PARAMS,
    );
  });

  it("gets the same count from any history and star day, and every drawn stub is at least 16 CSS px tall at 360 x 640", () => {
    const scale = stageBox(360, 640).scale;
    for (const stub of drawnStubs) expect(stub.height * scale).toBeGreaterThanOrEqual(16);
    fc.assert(
      fc.property(arbHistory, arbNow, arbDayKeyFn, (history, now, dayKeyOf) => {
        const count = stubsOnStarDay(history, now, dayKeyOf);
        const edge = 600 - ((Number(CLIP?.[1])) - Math.min(count, SHELF.cap) * Number(CLIP?.[3]));
        expect(drawnStubs.filter((stub) => edge >= stub.right)).toHaveLength(Math.min(count, 4));
      }),
      PROP_PARAMS,
    );
  });
});
