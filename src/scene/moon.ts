// The window moon (night-and-graveyard D6, R8). Pure: a phase and the wax height in, a position in compact window units out.
// Condition A: nothing but the wax fraction drives it. The phase only picks the rule; no engine state is read or added.
import type { SceneModel } from "./types";

/** Compact window coordinates (the window is drawn at x 228..373, y 50..260; landscape remaps it in CSS). */
export const MOON = {
  /** The disc radius in room units: 9 fits the left pane at the arc's start (x 236..270) and reads at 1x on a phone (about 11 CSS px across). */
  radius: 9,
  start: { x: 250, y: 210 },
  end: { x: 351.5, y: 70 },
  /** Below the sill (the glass ends at y 250 and the disc's top edge is then at 256, past the glass). */
  setY: 265,
  /** The renderer writes positions in half room units. */
  step: 0.5,
} as const;

export interface MoonPosition {
  readonly x: number;
  readonly y: number;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const quantise = (v: number): number => Math.round(v / MOON.step) * MOON.step;

/** Progress along the arc: `1 - waxFraction` while lit or paused, 0 in idle and snuffed (the state does not expose the progress at the snuff), 1 once burned out. */
export function moonProgress(phase: SceneModel["phase"], waxHeight: number): number {
  switch (phase) {
    case "lit":
    case "paused":
      return clamp01(1 - waxHeight);
    case "burned-out":
      return 1;
    case "idle":
    case "snuffed":
      return 0;
  }
}

/** The moon's centre, quantised to 0.5 room unit. Burned out, it has set: it sits below the sill (the CSS fades it with the dawn). */
export function windowMoonPosition(phase: SceneModel["phase"], waxHeight: number): MoonPosition {
  const t = moonProgress(phase, waxHeight);
  const x = MOON.start.x + (MOON.end.x - MOON.start.x) * t;
  const y = phase === "burned-out" ? MOON.setY : MOON.start.y + (MOON.end.y - MOON.start.y) * t;
  return { x: quantise(x), y: quantise(y) };
}
