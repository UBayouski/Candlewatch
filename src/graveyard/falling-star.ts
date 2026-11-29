// The falling star's Played key (night-and-graveyard R4.5 to R4.7; design D4). Pure: main.ts holds the key as UI state, never
// stored, and asks these functions when the view opens.
import type { HistoryEntry, State } from "../engine";
import type { DayKeyFn } from "./days";
import { starDay } from "./sky";

/** A finished session, named without a stored field. */
export type SessionKey = readonly [startedAt: number, endedAt: number];

export const sessionKeyOf = (entry: HistoryEntry): SessionKey => [entry.startedAt, entry.endedAt];

const same = (a: SessionKey | null, b: SessionKey): boolean => a !== null && a[0] === b[0] && a[1] === b[1];

/** At page load (R4.7): unset when the restored phase is `burned-out` or there is no history, else the last entry's key. */
export function initialPlayedKey(state: State): SessionKey | null {
  const last = state.history.at(-1);
  return state.phase === "burned-out" || last === undefined ? null : sessionKeyOf(last);
}

/**
 * The key to play for (R4.6), or null: the last entry burned to the end, ended on the star day (the local day of `now`, or while
 * the phase is `burned-out` the day the just-ended session ended, `burnedOutAt`; owner correction after deployment, 2026-11-26),
 * and is not the Played key. The star day always holds the star's target: it counts that entry.
 */
export function eligibleSessionKey(history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn, played: SessionKey | null, burnedOutAt: number | null = null): SessionKey | null {
  const last = history.at(-1);
  if (last === undefined || last.outcome !== "burned-out" || dayKeyOf(last.endedAt) !== starDay(now, dayKeyOf, burnedOutAt)) return null;
  const key = sessionKeyOf(last);
  return same(played, key) ? null : key;
}

/** One opening of the view: the new Played key, and whether this opening plays the star. */
export function playedKeyStep(history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn, played: SessionKey | null, burnedOutAt: number | null = null): { readonly played: SessionKey | null; readonly play: boolean } {
  const key = eligibleSessionKey(history, now, dayKeyOf, played, burnedOutAt);
  return key === null ? { played, play: false } : { played: key, play: true };
}
