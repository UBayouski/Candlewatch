// Property 6 (ghosts-and-graveyard design 8.4): the graveyard's UI-only inputs never reach the engine.
import * as fc from "fast-check";
import { describe, expect, expectTypeOf, it } from "vitest";
import { distractionCount, ghostSpansMs, serializeHistory, serializeSession } from "../engine";
import type { State } from "../engine";
import { arbScript, arbT0, arbVisibilityScript, runScript } from "../engine/test-kit";
import { arbDistractedState } from "../ghosts/test-kit";
import { visibleGhosts } from "../ghosts/visible";
import { cardStep } from "./card";
import type { CardInput, CardState } from "./card";
import { navigate, remember, tabStops } from "./focus";
import type { FocusMemory, GroupId, NavLayout } from "./focus";
import { graveKeyAction } from "./keys";
import type { GraveKeyAction, GraveKeyContext } from "./keys";
import { PROP_PARAMS, arbCardInputs, arbGraveKey, arbNavLayout, arbViewScript, fixedOffsetDay } from "./test-kit";
import { NO_CARD } from "./card";
import { NO_MEMORY } from "./focus";
import { viewStep } from "./view";
import type { View, ViewFocus, ViewInput } from "./view";
import { visibleHistory } from "./visible";
import { initialPlayedKey, playedKeyStep } from "./falling-star";
import { lampLit } from "./lamp";
import { moonPhase, stateStarCount, stubsOnStarDay } from "./sky";
import { windowMoonPosition } from "../scene/moon";
import { placeControls } from "../ui/layout";
import { initialUi } from "../ui/ui-state";
import { viewOf } from "../ui/view";
import { bookShelfShown, planGhosts } from "../ghosts/place";
import { sceneModel } from "../scene/model";
import { createScene } from "../scene/render";
import type { SceneRoot } from "../scene/render";
import { DEFAULT_SETTINGS, serializeSettings } from "../storage/settings";
import type { Settings } from "../storage/settings";

/** Freezes a value and everything inside it, so any write to it throws (the test files are strict-mode modules). */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

/** What a stored session and history look like: the strings the storage adapter would write. */
const stored = (state: State): { session: string | null; history: string } => ({ session: serializeSession(state), history: serializeHistory(state.history) });

/** A scene root that records nothing: the renderer's writes go nowhere. */
const quietRoot = (): SceneRoot => ({ innerHTML: "", style: { setProperty: () => undefined }, classList: { add: () => undefined }, setAttribute: () => undefined });

/** One placement per viewport, so that the ghost plan (cached per placement object) is solved once per viewport, not once per run. */
const LAYOUTS = new Map<string, ReturnType<typeof placeControls>>();
const layoutAt = (w: number, h: number): ReturnType<typeof placeControls> => {
  const key = `${w}x${h}`;
  const known = LAYOUTS.get(key);
  if (known !== undefined) return known;
  const made = placeControls(w, h);
  LAYOUTS.set(key, made);
  return made;
};

/** Engine scripts of every kind of event, and scripts heavy in hides and shows, so that sessions have distractions and ghost spans. */
const arbAnyScript = fc.oneof(arbScript, arbVisibilityScript);
const arbGroup = fc.constantFrom<GroupId>("graveyard", "shelf");
const arbOverlay = fc.constantFrom<GraveKeyContext["overlay"]>("none", "none", "none", "snuff", "settings");
const arbFocus = fc.constantFrom<GraveKeyContext["focus"]>("body", "button", "text", "other");

describe("Feature: ghosts-and-graveyard, Property 6: UI-only inputs never change the engine state; Feature: room-furniture, Property 9: The new art leaves stored data unchanged; Feature: night-and-graveyard, Property 9: The new art leaves engine state, stored history and settings unchanged", () => {
  it("leaves the engine state, its stored session and its stored history exactly as they were, after any mix of UI-only inputs", () => {
    fc.assert(
      fc.property(
        arbT0,
        arbAnyScript,
        arbDistractedState,
        arbViewScript,
        arbCardInputs,
        arbNavLayout,
        fc.array(fc.tuple(arbGroup, fc.nat(30), fc.constantFrom("ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End" as const)), { maxLength: 12 }),
        fc.array(fc.tuple(arbGraveKey, arbOverlay, arbFocus, fc.boolean(), fc.option(arbGroup, { nil: null })), { maxLength: 12 }),
        fc.array(fc.boolean(), { maxLength: 6 }),
        fc.array(fc.tuple(fc.integer({ min: 320, max: 3840 }), fc.integer({ min: 480, max: 2160 })), { minLength: 1, maxLength: 3 }),
        (t0, script, distracted, views, cards, layout, navs, keys, ghostToggles, viewports) => {
          // The settings stay as they were too (Property 9): frozen, and read back in their stored form after every state.
          const settings: Settings = deepFreeze({ ...DEFAULT_SETTINGS, ghosts: ghostToggles[0] ?? true });
          const settingsBefore = serializeSettings(settings);
          // The engine script alone, and the same script again whose states are deep-frozen and then hammered by the UI inputs.
          const alone = runScript(script, t0);
          const hammered = runScript(script, t0);
          expect(hammered).toHaveLength(alone.length);

          // The states of the script, and one session that has been distracted on purpose (ghost spans, a count past the slots).
          [...hammered.map((entry) => entry.after), distracted].forEach((after, at) => {
            const state = deepFreeze(after);
            const before = structuredClone(state);
            const storedBefore = stored(state);
            const counts = { spans: [...ghostSpansMs(state)], count: distractionCount(state) };

            // The view switch, with the phase the page would send.
            let view: View = "room";
            for (const input of views) view = viewStep(view, input).view;
            view = viewStep(view, { type: "phase", phase: state.phase }).view;

            // The card state machine and the roving focus.
            let card: CardState = NO_CARD;
            for (const input of cards) card = cardStep(card, input).state;
            let memory: FocusMemory = NO_MEMORY;
            for (const [group, pick, key] of navs) {
              const ids = group === "graveyard" ? layout.graveyard : layout.shelf.flat();
              const current = ids[pick % Math.max(1, ids.length)] ?? "unknown";
              memory = remember(memory, group, navigate(layout, group, current, key));
            }
            tabStops(layout, memory);

            // The graveyard's key map, in the state's own phase.
            for (const [key, overlay, focus, cardShown, onItem] of keys) {
              const context: GraveKeyContext = { view, phase: state.phase, overlay, focus, cardShown, onItem };
              graveKeyAction(context, key);
            }

            // Ghosts on and off, and what is drawn from the state's spans and history: all reads.
            for (const on of ghostToggles) visibleGhosts(ghostSpansMs(state), on ? 12 : 0);
            visibleHistory(state.history, { S: 10, D: 3, K: 4, dayKeyOf: fixedOffsetDay(0) });
            // night-and-graveyard Property 9 (Batch 2): the sky and the Played key read the frozen state and write nothing.
            const day = fixedOffsetDay(0), skyNow = t0 + 60 * 60_000;
            lampLit(state.history); stateStarCount(state.history, skyNow, day); moonPhase(state.history, skyNow, day);
            playedKeyStep(state.history, skyNow, day, initialPlayedKey(state));
            // night-and-graveyard Property 9 (Batch 3): the window moon, the Door lift and the room shelf read the frozen state and write nothing.
            const wax = state.phase === "idle" ? 1 : (at % 11) / 10;
            expect(Number.isFinite(windowMoonPosition(state.phase, wax).x)).toBe(true);
            for (const [w, h] of viewports) expect(placeControls(w, h).doorLift).toBeGreaterThanOrEqual(0);
            stubsOnStarDay(state.history, skyNow, day, state.phase === "burned-out" ? state.endedAt : null);
            stubsOnStarDay(state.history, state.phase === "idle" ? skyNow : state.session.startedAt, fixedOffsetDay(-7.5));
            // room-furniture Property 9: the pause-allowance figure's level and sentence, the book shelf's rule and the ghost plan read the frozen state
            // and the viewport and write nothing.
            for (const reduced of [false, true]) {
              const level = sceneModel(state, skyNow, { reducedMotion: reduced }).spiderLevel;
              expect(level).toBeGreaterThanOrEqual(0);
              expect(level).toBeLessThanOrEqual(1);
            }
            for (const [w, h] of viewports) {
              // Snapped to a 40 px grid (360 and up), so the plan is solved for a bounded set of viewports.
              const layout = layoutAt(Math.max(360, Math.round(w / 40) * 40), Math.max(540, Math.round(h / 40) * 40));
              viewOf(state, initialUi(settings), settings, skyNow, layout, { finePointer: true });
              createScene(quietRoot()).apply(sceneModel(state, skyNow), { labelSuffix: "0 distractions", bookShelf: bookShelfShown(layout), todaysStubCount: 3 });
              expect(planGhosts(layout).anchors.length).toBeGreaterThan(0);
            }
            expect(serializeSettings(settings)).toBe(settingsBefore);

            // Nothing moved: the same state, the same stored forms, the same ghost data.
            expect(state, `state ${at}`).toEqual(before);
            expect(stored(state)).toEqual(storedBefore);
            expect([...ghostSpansMs(state)]).toEqual(counts.spans);
            expect(distractionCount(state)).toBe(counts.count);
          });

          // The final state after the hammered run is the final state of the run alone, and so are the stored forms.
          const last = (trace: typeof alone): State | undefined => trace[trace.length - 1]?.after;
          const [a, b] = [last(alone), last(hammered)];
          expect(b).toEqual(a);
          if (a !== undefined && b !== undefined) expect(stored(b)).toEqual(stored(a));
        },
      ),
      PROP_PARAMS,
    );
  });

  it("is a matter of types too: none of the UI-only functions takes or returns an engine value", () => {
    // Inputs and outputs are the UI's own types. The one engine-derived value they read is a phase name (a string), never a State.
    expectTypeOf(viewStep).parameters.toEqualTypeOf<[View, ViewInput]>();
    expectTypeOf(viewStep).returns.toEqualTypeOf<{ view: View; focus: ViewFocus }>();
    expectTypeOf(cardStep).parameters.toEqualTypeOf<[CardState, CardInput]>();
    expectTypeOf(cardStep).returns.toEqualTypeOf<{ state: CardState; handled: boolean }>();
    expectTypeOf(navigate).parameters.toEqualTypeOf<[NavLayout, GroupId, string, "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Home" | "End"]>();
    expectTypeOf(navigate).returns.toEqualTypeOf<string>();
    expectTypeOf(remember).returns.toEqualTypeOf<FocusMemory>();
    expectTypeOf(tabStops).returns.toEqualTypeOf<FocusMemory>();
    expectTypeOf(graveKeyAction).returns.toEqualTypeOf<GraveKeyAction | null>();
    expectTypeOf<GraveKeyContext["phase"]>().toEqualTypeOf<State["phase"]>();
    expectTypeOf<State>().not.toMatchTypeOf<CardState>();
    expectTypeOf<ReturnType<typeof cardStep>["state"]>().not.toMatchTypeOf<State>();
    expect(true).toBe(true);
  });

  it("really does see states with history and distractions, so the freezing and the stored forms are not empty", () => {
    let withHistory = 0;
    let withSpans = 0;
    fc.assert(
      fc.property(arbT0, arbAnyScript, arbDistractedState, (t0, script, distracted) => {
        for (const { after } of runScript(script, t0)) if (after.history.length > 0) withHistory++;
        if (ghostSpansMs(distracted).length > 0) withSpans++;
      }),
      PROP_PARAMS,
    );
    expect(withHistory).toBeGreaterThan(50);
    expect(withSpans).toBeGreaterThan(150);
  });
});
