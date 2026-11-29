// The lighthouse lamp (night-and-graveyard R3.2, R3.3, R3.9; design D3). Pure: the history in, a boolean out.
import type { HistoryEntry } from "../engine";

/** Lit unless the last session was let go dark: lit for an empty history and when the last entry burned to the end. */
export function lampLit(history: readonly HistoryEntry[]): boolean {
  const last = history.at(-1);
  return last === undefined || last.outcome === "burned-out";
}
