// The graveyard sky's state (night-and-graveyard R4.2, R4.10, R4.13; design D3). Pure: the history, `now` and `dayKeyOf` in,
// numbers out. It reads no clock: today's key is `dayKeyOf(now)`, and the days before it are found by calendar arithmetic.
import type { HistoryEntry } from "../engine";
import type { DayKey, DayKeyFn } from "./days";

/** The cap on state stars: the stubs the shelf can show, 3 days of 4 (R4.2). */
export const STATE_STAR_CAP = 12;

/**
 * The local day the state stars count (R4.2, owner correction after deployment, 2026-11-26): while the phase is `burned-out`, the
 * day the just-ended session ended (`burnedOutAt`, the state's `endedAt`; null in every other phase), so a dawn restored after
 * midnight still shows its own session's star; otherwise the day of `now`.
 */
export const starDay = (now: number, dayKeyOf: DayKeyFn, burnedOutAt: number | null = null): DayKey => dayKeyOf(burnedOutAt ?? now);

/**
 * The stubs of the star day: the sessions burned to the end that ended on that local day (today, or the dawn's day). Not capped.
 * The one function behind the state stars (`stateStarCount`, capped at 12) and the room shelf's stubs (R10.3 to R10.5, owner
 * correction after deployment, 2026-11-27: the shelf follows the same day rule as the stars).
 */
export function stubsOnStarDay(history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn, burnedOutAt: number | null = null): number {
  const day = starDay(now, dayKeyOf, burnedOutAt);
  let count = 0;
  for (const e of history) if (e.outcome === "burned-out" && dayKeyOf(e.endedAt) === day) count++;
  return count;
}

/** One state star per one of the star day's stubs, at most 12 (R4.2). */
export const stateStarCount = (history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn, burnedOutAt: number | null = null): number =>
  Math.min(STATE_STAR_CAP, stubsOnStarDay(history, now, dayKeyOf, burnedOutAt));

const pad = (v: number, width: number): string => String(v).padStart(width, "0");
const isLeap = (y: number): boolean => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
const daysIn = (y: number, m: number): number => (m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31);

/** "YYYY-MM-DD" to the calendar day before it (proleptic Gregorian, integer arithmetic). A key that is not a date is returned as it is. */
export function previousDayKey(key: DayKey): DayKey {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (m === null) return key;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // Not a calendar day (the unknown day "0000-00-00", a month 0 or 13): returned as it is.
  if (mo < 1 || mo > 12 || d < 1 || y < 1) return key;
  if (d > 1) return `${pad(y, 4)}-${pad(mo, 2)}-${pad(d - 1, 2)}`;
  if (mo > 1) return `${pad(y, 4)}-${pad(mo - 1, 2)}-${pad(daysIn(y, mo - 1), 2)}`;
  return `${pad(y - 1, 4)}-12-31`;
}

/** The last 7 local days, today first, one calendar day apart (a 23 or 25-hour day at a DST change neither repeats nor skips). */
export function lastSevenDays(now: number, dayKeyOf: DayKeyFn): DayKey[] {
  const days = [dayKeyOf(now)];
  while (days.length < 7) days.push(previousDayKey(days[days.length - 1] ?? ""));
  return days;
}

/** The moon's phase (R4.10): how many of the last 7 local days hold at least one session burned to the end, 0 to 7. */
export function moonPhase(history: readonly HistoryEntry[], now: number, dayKeyOf: DayKeyFn): number {
  const days = new Set(lastSevenDays(now, dayKeyOf));
  const kept = new Set<DayKey>();
  for (const e of history) if (e.outcome === "burned-out") { const k = dayKeyOf(e.endedAt); if (days.has(k)) kept.add(k); }
  return kept.size;
}

/**
 * How far the moon's shadow disc stands from the lit disc, in units of the radius: 0.35 at phase 0 (a thin crescent) to 2 at
 * phase 7 (no overlap, the full disc), in 7 equal steps; the lit area grows with every step.
 */
export const moonShadow = (phase: number): number => 0.35 + (moonStep(phase) * 1.75) / 4;

/**
 * The drawn phase (R4.10 fallback, Batch 2 review): five steps, 0 days, 1 to 2, 3 to 4, 5 to 6 and 7, because eight could not be told
 * apart at 1× on the phone even with the disc enlarged. The hidden sentence still gives the exact count.
 */
export const moonStep = (phase: number): number => { const p = Math.min(7, Math.max(0, Math.round(phase))); return p === 0 ? 0 : p === 7 ? 4 : Math.ceil(p / 2); };
