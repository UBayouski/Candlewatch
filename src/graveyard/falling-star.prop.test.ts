// night-and-graveyard Property 6: the falling star plays at most once per Session key (R4.5, R4.6, R4.7).
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { HistoryEntry, State } from "../engine";
import { eligibleSessionKey, initialPlayedKey, playedKeyStep, sessionKeyOf } from "./falling-star";
import type { SessionKey } from "./falling-star";
import { stateStarCount } from "./sky";
import { PROP_PARAMS, arbDayKeyFn } from "./test-kit";

const DAY0 = Date.UTC(2026, 9, 1);
/** Openings, completions of either outcome and reloads, in time order. */
type Ev = { readonly type: "open" } | { readonly type: "complete"; readonly outcome: HistoryEntry["outcome"] } | { readonly type: "reload" } | { readonly type: "wait"; readonly hours: number };
const arbEvents: fc.Arbitrary<Ev[]> = fc.array(
  fc.oneof(
    { weight: 4, arbitrary: fc.constant<Ev>({ type: "open" }) },
    { weight: 3, arbitrary: fc.constantFrom<HistoryEntry["outcome"]>("burned-out", "snuffed").map((outcome): Ev => ({ type: "complete", outcome })) },
    { weight: 1, arbitrary: fc.constant<Ev>({ type: "reload" }) },
    { weight: 2, arbitrary: fc.integer({ min: 1, max: 30 }).map((hours): Ev => ({ type: "wait", hours })) },
  ),
  { maxLength: 40 },
);

describe("Feature: night-and-graveyard, Property 6: The falling star plays at most once per Session key", () => {
  it("plays at most once per key, on the first opening after a completion that ended today, never for a snuffed one", () => {
    fc.assert(
      fc.property(arbEvents, arbDayKeyFn, (events, dayKeyOf) => {
        let now = DAY0, history: HistoryEntry[] = [], phase: State["phase"] = "idle", played: SessionKey | null = null;
        const playedFor = new Map<string, number>();
        let pending: SessionKey | null = null; // a burned-out completion not yet seen
        for (const ev of events) {
          if (ev.type === "wait") { now += ev.hours * 3_600_000; continue; }
          if (ev.type === "complete") {
            now += 25 * 60_000;
            const entry: HistoryEntry = { startedAt: now - 25 * 60_000, endedAt: now, lengthMin: 25, intent: null, outcome: ev.outcome, distractions: 0, timeAwayMs: 0 };
            history = [...history, entry];
            phase = ev.outcome === "burned-out" ? "burned-out" : "snuffed";
            pending = ev.outcome === "burned-out" ? sessionKeyOf(entry) : null;
            continue;
          }
          if (ev.type === "reload") {
            played = initialPlayedKey({ phase, history } as State);
            // R4.7: unset when the phase is burned-out, so that completion may play once more.
            if (phase === "burned-out" && history.at(-1)?.outcome === "burned-out") pending = sessionKeyOf(history.at(-1) as HistoryEntry);
            continue;
          }
          const last = history.at(-1);
          // Owner correction after deployment, 2026-11-26: while the phase is burned-out the star day is the day that session ended.
          const burnedAt = phase === "burned-out" && last !== undefined ? last.endedAt : null;
          const step = playedKeyStep(history, now, dayKeyOf, played, burnedAt);
          const starDayKey = dayKeyOf(burnedAt ?? now);
          const expected = pending !== null && last !== undefined && last.outcome === "burned-out" && dayKeyOf(last.endedAt) === starDayKey;
          expect(step.play, JSON.stringify({ pending, last, now })).toBe(expected);
          if (step.play) {
            expect(last?.outcome).toBe("burned-out");
            const id = `${step.played?.[0]}:${step.played?.[1]}`;
            playedFor.set(id, (playedFor.get(id) ?? 0) + 1);
          }
          // R4.6: the key is set by an eligible opening whether or not the star plays to its end.
          played = step.played;
          pending = null;
          // A second opening right after never plays.
          expect(playedKeyStep(history, now, dayKeyOf, played, burnedAt).play).toBe(false);
          // The star always has a target: the star day then counts the played entry, so at least one state star stands.
          if (step.play) expect(stateStarCount(history, now, dayKeyOf, burnedAt)).toBeGreaterThanOrEqual(1);
        }
        // At most once per key within one page life; a reload in burned-out may add one replay (Q2), never more.
        for (const n of playedFor.values()) expect(n).toBeLessThanOrEqual(1 + events.filter((e) => e.type === "reload").length);
      }),
      PROP_PARAMS,
    );
  });

  it("starts unset exactly when the restored phase is burned-out or the history is empty, else at the last entry's key", () => {
    const entry: HistoryEntry = { startedAt: DAY0, endedAt: DAY0 + 60_000, lengthMin: 1, intent: null, outcome: "snuffed", distractions: 0, timeAwayMs: 0 };
    expect(initialPlayedKey({ phase: "idle", history: [] } as unknown as State)).toBeNull();
    expect(initialPlayedKey({ phase: "burned-out", history: [{ ...entry, outcome: "burned-out" }] } as unknown as State)).toBeNull();
    expect(initialPlayedKey({ phase: "idle", history: [entry] } as unknown as State)).toEqual([DAY0, DAY0 + 60_000]);
    expect(eligibleSessionKey([entry], DAY0 + 120_000, () => "d", null)).toBeNull();
    // A dawn restored the next day: the entry ended on another day than `now`, but the star day is the entry's own.
    const dawn = { ...entry, outcome: "burned-out" as const };
    const dayOf = (t: number): string => String(Math.floor(t / 86_400_000));
    expect(eligibleSessionKey([dawn], DAY0 + 86_400_000, dayOf, null)).toBeNull();
    expect(eligibleSessionKey([dawn], DAY0 + 86_400_000, dayOf, null, dawn.endedAt)).toEqual([DAY0, DAY0 + 60_000]);
  });
});
