// Static Place geometry and seeded dart throwing. Items retain geometry.ts rectangles.
import type { Rect, StoneFace } from "./geometry";

export type Point = readonly [number, number];
export const HORIZON_Y = 224;
export const HAZE = 60;
export const DOORWAY = { cx: 60, cy: 847.5, r: 760, sx: 1.7 };
export const PLACE_CLIP_Y = 900;
/**
 * The eased end of the haze (night-and-graveyard R2.21, task 25): the fade under the hills keeps its old straight slope (1 / HAZE per
 * unit) down to two thirds of HAZE, then slows to a stop over this many units, so it ends at HORIZON_Y + HAZE + HAZE_TAIL with no corner.
 */
export const HAZE_TAIL = 20;
/**
 * The haze ramp as [room y, value] stops, 0 at the horizon and 1 at its end: the night overlay's mask and the ground's opacity both follow it.
 * Linear to y 264 (2/3), then the quadratic ease-out that continues that slope and reaches zero slope at y 304, sampled every 10 units.
 */
export const HAZE_RAMP: readonly Point[] = (() => {
  const start = HORIZON_Y + (2 / 3) * HAZE, end = HORIZON_Y + HAZE + HAZE_TAIL, slope = 1 / HAZE;
  const ease = (y: number) => { const u = y - start; return 2 / 3 + slope * u - (slope * u * u) / (2 * (end - start)); };
  const stops: Point[] = [[HORIZON_Y, 0], [start, 2 / 3]];
  for (let y = start + 10; y < end; y += 10) stops.push([y, Math.round(ease(y) * 10000) / 10000]);
  stops.push([end, 1]);
  return stops;
})();
export const GROUND_RECT: Rect = { x: -2200, y: HORIZON_Y, w: 5000, h: PLACE_CLIP_Y - HORIZON_Y };
/** The sky is drawn down to the end of the eased haze, so the ground never fades over an empty band (task 25; it ended at y 284). */
export const SKY_RECT: Rect = { x: -2200, y: -600, w: 5000, h: HORIZON_Y + HAZE + HAZE_TAIL + 600 };

export function shelfBoard(rowY: number, count: number): Rect {
  return { x: 109, y: rowY + 69, w: count * 84 + 8, h: 12 };
}
/** The same contour drives the drawn face and its shaded side. Every fixed number is times the face's k (night-and-graveyard R2.2). */
export function stoneOutline({ rect: { w, h }, crown, lean, shoulder, k = 1, chip: chipped = true }: StoneFace): Point[] {
  const points: Point[] = [[3 * k + Math.max(0, -lean * 2), h], [0, shoulder]];
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const rise = crown === 0 ? Math.sin(t * Math.PI) ** .72
      : crown === 1 ? Math.min(.36, Math.min(t, 1 - t) * 3) + Math.max(0, (Math.min(t, 1 - t) - .12) / .38) * .64
        : Math.min(1, Math.sqrt(Math.min(t, 1 - t) * 8));
    const x = t * w + lean * rise;
    const chip = chipped && i === (lean < 0 ? 4 : 12) ? 2.4 * k : 0;
    points.push([Math.max(0, Math.min(w, x)), shoulder * (1 - rise) + chip]);
  }
  const rightFoot = w - 2 * k - Math.max(0, lean * 2);
  points.push([w, shoulder + 2 * k], [rightFoot, h - 2 * k], [w * .67, h - 1 * k], [w * .35, h - 4 * k]);
  return points;
}
/** Quadratic outline: start, left control, peak, right control, end; then close. */
export function stoneMound(r: Rect, k = 1): readonly Point[] {
  const f = r.y + r.h;
  return [[r.x - 16 * k, f + 8 * k], [r.x + 7 * k, f - 5 * k], [r.x + r.w * .43, f - 2 * k], [r.x + r.w - 6 * k, f - 1 * k], [r.x + r.w + 16 * k, f + 9 * k]];
}
// --- the stone seated in its mound (owner correction B, Batch 1 round 5) ---------------------------------------------------
// The face rectangle ends on the ground line g (its bottom), which the mound is drawn around; the body goes on below it, buried, to a
// foot at least SEAT units below the mound's top edge at every point across the stone, and the part of the mound in front of the stone
// is drawn after it (`moundCap`), so no bottom edge shows.

/** How far the buried foot ends below the mound's top edge, at least, in units. */
export const SEAT = 6;
const quad = (a: number, b: number, c: number, t: number): number => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c;
/** The t at which a quadratic whose x rises from x0 through x1 to x2 reaches x, in [0, 1]. */
function tAt(x0: number, x1: number, x2: number, x: number): number {
  const a = x0 - 2 * x1 + x2, b = 2 * (x1 - x0), c = x0 - x;
  const t = Math.abs(a) < 1e-12 ? -c / b : (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
  return Math.min(1, Math.max(0, t));
}
/** The mound's top edge as its two quadratic curves (start, control, end). */
const moundCurves = (r: Rect, k: number): readonly (readonly [Point, Point, Point])[] => {
  const [p0, c1, p2, c3, p4] = stoneMound(r, k) as readonly [Point, Point, Point, Point, Point];
  return [[p0, c1, p2], [p2, c3, p4]];
};
/** The y of the mound's top edge at x (between the mound's ends). */
export function moundTopAt(r: Rect, k: number, x: number): number {
  for (const [a, b, c] of moundCurves(r, k)) if (x <= c[0] + 1e-9) return quad(a[1], b[1], c[1], tAt(a[0], b[0], c[0], x));
  return r.y + r.h + 9 * k;
}
/** The buried depth below the ground line: the foot ends SEAT below the mound's lowest top point across the face (sampled densely). */
export function stoneBury(face: StoneFace): number {
  const { rect: r, k = 1 } = face;
  let low = -Infinity;
  for (let i = 0; i <= 64; i++) low = Math.max(low, moundTopAt(r, k, r.x + (r.w * i) / 64));
  return low - (r.y + r.h) + SEAT;
}
/** The buried stone's outline in face units: the sides go straight down to the foot, which is flat (no shaped edge, nothing shows). */
export function buriedOutline(face: StoneFace, bury = stoneBury(face)): Point[] {
  const { w, h } = face.rect;
  return [[0, h + bury], ...stoneOutline(face).slice(1, -3), [w, h + bury]];
}
/** The visible outline, open: up the left side from the mound line, over the crown, down to the mound line on the right (the ring's path). */
export function visibleOutline(face: StoneFace): Point[] {
  const { rect: r, k = 1 } = face;
  return [[0, moundTopAt(r, k, r.x) - r.y], ...stoneOutline(face).slice(1, -3), [r.w, moundTopAt(r, k, r.x + r.w) - r.y]];
}
/** The part of the mound drawn in front of the stone: its top edge from 1 unit left of the face to 1 unit right, down past the foot. */
export function moundCap(face: StoneFace, bury = stoneBury(face)): string {
  const { rect: r, k = 1 } = face;
  const [[a0, a1, a2], [b0, b1, b2]] = moundCurves(r, k) as readonly [readonly [Point, Point, Point], readonly [Point, Point, Point]];
  // Exactly the stone's width (round 7): its darkening never lands on the ground beside the stone's edges.
  const t0 = tAt(a0[0], a1[0], a2[0], r.x), t1 = tAt(b0[0], b1[0], b2[0], r.x + r.w), foot = r.y + r.h + bury + 1;
  const at = (p: readonly [Point, Point, Point], t: number): string => `${q(quad(p[0][0], p[1][0], p[2][0], t))} ${q(quad(p[0][1], p[1][1], p[2][1], t))}`;
  // The sub-curves' control points: [t0, 1] of the first, [0, t1] of the second (de Casteljau).
  const c1 = `${q(a1[0] * (1 - t0) + a2[0] * t0)} ${q(a1[1] * (1 - t0) + a2[1] * t0)}`, c2 = `${q(b0[0] * (1 - t1) + b1[0] * t1)} ${q(b0[1] * (1 - t1) + b1[1] * t1)}`;
  return `M${at([a0, a1, a2], t0)}Q${c1} ${q(a2[0])} ${q(a2[1])}Q${c2} ${at([b0, b1, b2], t1)}L${q(r.x + r.w)} ${q(foot)}L${q(r.x)} ${q(foot)}Z`;
}
const q = (v: number): string => String(Math.round(v * 100) / 100);
/**
 * The stone's cast shadow (owner correction, Batch 1 round 6): a soft patch lying on the mound to the right of the foot, away from the
 * doorway's light, every point 1k or more below the mound's top edge, so it never reaches the bare ground and reads as no separate
 * shape. The part under the stone is hidden by the mound drawn in front of it.
 */
export function stoneShadow(r: Rect, k = 1): readonly Point[] {
  // Round 7: it starts right of the stone's edge and stays 1k or more below the mound's top edge, so it never lies between the
  // stone and the mound.
  const x = r.x + r.w, on = (dx: number, dy: number): Point => [x + dx * k, moundTopAt(r, k, x + dx * k) + dy * k];
  return [on(1, 1), on(10, 1), on(8, 2.5), on(1, 3.5)];
}
/**
 * The contact shadow behind and beside the stone (owner correction, 2026-11-28, night-and-graveyard R2.19): a soft strip lying on
 * the mound from 4k left of the stone to its right edge, every point 1k or more below the mound's top edge. The face is drawn above
 * it, so it shows only beside the stone (on the left) and never on the face; the mound's front cap hides the rest.
 */
export function stoneShadowBehind(r: Rect, k = 1): readonly Point[] {
  const on = (x: number, dy: number): Point => [x, moundTopAt(r, k, x) + dy * k];
  const x0 = r.x - 4 * k, x1 = r.x + r.w;
  return [on(x0, 1), on(r.x - 1.5 * k, 1), on(x1, 1), on(x1, 3.5), on(r.x - 1.5 * k, 4), on(x0 + 1 * k, 3)];
}

/** The mound's opaque share of its height: below it the fill fades into the ground (graveyard.css #cw-mound-fade, round 7). */
export const MOUND_OPAQUE = 0.6;
/**
 * The mound's lower edge (round 7): a curve from its right end back to its left, deep enough under the stone that the mound is still
 * opaque at the buried foot and fades out below it. Returns the control point and the deepest y.
 */
export function moundBelow(face: StoneFace, bury = stoneBury(face)): { readonly control: Point; readonly bottom: number } {
  const { rect: r, k = 1 } = face, f = r.y + r.h, top = f - 2.6 * k, ends = f + 8.5 * k;
  const bottom = top + (f + bury + 1 - top) / MOUND_OPAQUE;
  return { control: [r.x + r.w / 2, 2 * bottom - ends], bottom };
}export function textRects(rowYs: readonly number[]): Rect[] {
  return [{ x:14,y:213,w:572,h:32 },{ x:14,y:461,w:572,h:32 },{ x:14,y:427,w:572,h:32 },{ x:14,y:759,w:572,h:32 },
    ...rowYs.flatMap(y => [{x:14,y,w:90,h:76},{x:450,y,w:110,h:76}])];
}
function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function scatter(seed: number, box: { x0: number; x1: number; y0: number; y1: number }, count: number, gap: number, avoid: readonly Rect[]): Point[] {
  const rnd = mulberry32(seed), pts: Point[] = [];
  let tries = 0;
  while (pts.length < count && tries++ < count * 60) {
    const x = box.x0 + rnd() * (box.x1 - box.x0), y = box.y0 + rnd() * (box.y1 - box.y0);
    if (avoid.some(r => x > r.x - 5 && x < r.x + r.w + 5 && y > r.y - 5 && y < r.y + r.h + 5)) continue;
    if (pts.every(([px,py]) => Math.hypot(px - x, py - y) >= gap)) pts.push([x,y]);
  }
  return pts;
}
// --- night-and-graveyard Batch 2: the sky (D3) ------------------------------------------------------------------------------

/** The three hill bands behind the stones: base y, height and seed (the profile is sampled every 70 units and drawn as lines). */
export const HILLS = { far: [HORIZON_Y - 30, 46, 2.2], mid: [HORIZON_Y - 16, 34, 1.3], near: [HORIZON_Y - 4, 26, 4.1] } as const;
const hillAt = (x: number, base: number, amp: number, seed: number): number =>
  base - amp * (.5 + .5 * Math.sin(x * .0113 + seed) * Math.cos(x * .0041 + seed * 2) + .25 * Math.sin(x * .027 + seed * 3));
/** The y of a hill band's top edge at x, exactly as drawn (straight lines between the samples every 70 units from x −2200). */
export function hillY(x: number, [base, amp, seed]: readonly [number, number, number]): number {
  const x0 = -2200 + Math.floor((x + 2200) / 70) * 70, t = (x - x0) / 70;
  return hillAt(x0, base, amp, seed) * (1 - t) + hillAt(x0 + 70, base, amp, seed) * t;
}
/** A hill band as one closed path, for the Place. */
export function hillPath(band: readonly [number, number, number]): string {
  let d = `M-2200 ${HORIZON_Y + 6}`;
  for (let x = -2200; x <= 2800; x += 70) d += ` L${x} ${q(hillAt(x, band[0], band[1], band[2]))}`;
  return `${d} L2800 ${HORIZON_Y + 6} Z`;
}

/** The lighthouse (R3.1): centre x 540, body x 521 to 559, base on the horizon; the lamp room's glass and the beam's apex. */
export const TOWER = { cx: 540, x0: 521, x1: 559, top: HORIZON_Y - 176, glass: { x: 531, y: HORIZON_Y - 154, w: 18, h: 24 }, apex: [540, HORIZON_Y - 142] } as const;
/** What a card and a text line keep clear of: the tower and its lamp, with a margin. */
export const TOWER_RECT: Rect = { x: TOWER.x0 - 12, y: TOWER.top - 8, w: TOWER.x1 - TOWER.x0 + 24, h: HORIZON_Y - TOWER.top + 8 };
/** The beam: a wedge of half-angle `half` degrees and `length` units from the apex, swept from −sweep to +sweep in `period` s. */
export const BEAM = { half: 12, sweep: 35, length: 420, period: 10, still: 28 } as const;
/** The graveyard moon (R4.10 to R4.12), in room units. */
// R4.10, C3: r 30, not D3's 22: at 22 the neighbouring phases could not be told apart at 1× on the phone (Batch 2 review).
// Owner item C before Batch 3: cx 430, not 456, so the disc's edge keeps 63 units from the lamp room (x 523) and 64 from the lamp's glow.
export const MOON = { cx: 430, cy: 72, r: 30 } as const;
/** The low sun of the Dawn glow (R5.1, R5.4): partly behind the far hills; the glow band is 60 units high on the horizon. */
// Owner item D: raised from cy 190 so more of the disc clears the far hills; glow is the radius of the soft glow around the disc.
export const SUN = { cx: 300, cy: 174, r: 26, glow: 72 } as const;
/**
 * The 12 state-star positions (R4.2, R4.3): `scatter(4423, { x0: 24, x1: 576, y0: 14, y1: 150 }, 12, 40, …)` clear of the tower, the
 * moon and every background star by 13 units, frozen here, in farthest-point order so every prefix reads as an even scatter.
 */
export const STATE_STAR_POSITIONS: readonly Point[] = [[288, 114], [33, 48], [188, 30], [386, 47], [47, 142], [162, 117], [114, 28], [247, 48], [326, 48], [238, 120], [73, 14], [46, 99]];
/** Where the falling star starts (D4): the upper left of the sky, clear of the moon, the tower and the state stars. */
export const FALL_START: Point = [-60, -20];
export const GLOW_TOP = HORIZON_Y - 60;
/**
 * The 30 background stars (R4.1), one path, frozen (owner item 3, after Batch 3): a hand-run best-candidate scatter, seed 5309
 * (mulberry32). For each zone in turn (x 12 to 588: 15 stars; the rest spread over x −580 to 1180 so every reference viewport is
 * starry), 400 candidates were drawn at y 14 to 154; those that failed the clearances below were dropped, and the candidate farthest
 * from every state star and every earlier star was kept (rounded to 0.1). Clearances held by every star: at least 16 from the
 * moon's edge, 16 from the tower's sides (x 521 to 559) and from the lamp's glow, 14 from the beam's rest wedge, 16 from every
 * state star, 17 from every falling-star path (its 5-unit head included), 12 above the highest hill, and above GLOW_TOP − 8 so
 * the P3c contrast scope holds. The visible sky at 360 x 640 spans x 0 to 600, at 1280 x 800 x −500 to 1100, and at 1920 x 1080
 * and 3840 x 2160 x −589 to 1189 (sky.prop.test.ts and e2e/night-sky.spec.ts count them).
 */
export const BACKGROUND_STARS: readonly Point[] = [
  [586.2, 123.6], [465.7, 133.1], [502.6, 26.1], [375.9, 150.6], [587.6, 20.7], [108.4, 152.9], [440.4, 15.7], [495.4, 84.2],
  [356.4, 96.9], [577.1, 72.8], [419.8, 118.1], [285.5, 14], [90.1, 111], [326.3, 136.6], [198.1, 143.9], [-214.4, 148.8],
  [-118.1, 25.9], [-78.9, 150.4], [-487.1, 16.4], [-320, 16.9], [-405, 138.2], [815.1, 86.9], [708.3, 150.3], [713.1, 14.6],
  [660.2, 84.4], [1085.4, 146], [980.1, 16.4], [945, 148.2], [-575.9, 149.3], [1177.4, 15.3],
];
/**
 * The lantern's and the tower's drawn parts (R3, owner correction after deployment, 2026-11-26), each as one path: the glazing bars
 * (two uprights and a transom across the glass), the gallery rail (posts and a top rail either side of the glass), the cap over the
 * lamp room, and the tower's two small windows and two bands. Stills: they carry no state, the glass's colour does.
 */
export function lanternPaths(): { bars: string; rail: string; cap: string; windows: string } {
  const { cx, glass: g } = TOWER, gy = g.y + g.h, l = g.x, r = g.x + g.w;
  return {
    bars: `M${cx - 3} ${g.y}V${gy}M${cx + 3} ${g.y}V${gy}M${l} ${g.y + 15}H${r}`,
    rail: `M${l - 8} ${gy}V${gy - 6}H${l}M${r} ${gy - 6}H${r + 8}V${gy}M${l - 4} ${gy}V${gy - 6}M${r + 4} ${gy}V${gy - 6}`,
    cap: `M${l - 3} ${g.y}Q${l - 2} ${g.y - 8} ${cx} ${g.y - 13}Q${r + 2} ${g.y - 8} ${r + 3} ${g.y}Z`,
    windows: `M${cx - 1.5} ${HORIZON_Y - 111}h3v6h-3ZM${cx - 1.5} ${HORIZON_Y - 74}h3v7h-3ZM${cx - 13} ${HORIZON_Y - 90}h26v3h-26ZM${cx - 15} ${HORIZON_Y - 54}h30v3h-30Z`,
  };
}
/** The radius of the lit lamp's glow (R3.2): the stars, the moon and the sun keep their clearances from it. */
export const LAMP_GLOW_R = 20;
/** A blade of a clump: its x offset from the clump's centre, its height and its lean at the tip, in room units. */
export type Blade = readonly [dx: number, h: number, lean: number];
/**
 * The 4 grass clumps (R6.1, owner correction after deployment, 2026-11-26): uneven, of different widths (9 to 27 units), with blades of
 * different heights (5 to 12) and leans, standing about the tower's foot on the near hill's crest, under the beam's sweep (the apex
 * at x 540, the wedge reaches ±44° from straight down). Each blade starts on the crest at its own x, so a clump follows the hill's line.
 */
export const GRASS: readonly { readonly x: number; readonly blades: readonly Blade[]; readonly sway?: number; readonly lag?: number }[] = [
  { x: 470, blades: [[-9, 6, -2], [-5, 9, -1], [-1, 12, 1], [3, 8, 2], [8, 5, 3]] },
  { x: 500, blades: [[-4, 7, -1], [0, 10, 0], [5, 6, 2]] },
  // Owner correction, 2026-11-28 (R6.7): the seven-blade clump is two clumps of four and three-four blades, each swaying from its own
  // root (its own base as the transform origin) with a slightly different tip angle (`sway`, degrees) and delay (`lag`, seconds).
  { x: 558, blades: [[-5, 5, -3], [-1, 8, -2], [3, 6, 0], [6, 11, 2]], sway: 9, lag: 0.12 },
  { x: 576, blades: [[-4, 7, 1], [0, 9, 3], [5, 5, 2]], sway: 11, lag: -0.1 },
  { x: 588, blades: [[-5, 6, -1], [0, 9, 1], [4, 6, 3]] },
];
/** The y at which a clump's blades start (its centre on the near hill's crest, 1 unit down so no gap shows). */
export const grassBaseY = (x: number): number => hillY(x, HILLS.near) + 1;
/** One clump as one path: a quadratic stroke per blade, from the crest at the blade's own x. */
export function grassPath(clump: { readonly x: number; readonly blades: readonly Blade[] }): string {
  return clump.blades.map(([dx, h, lean]) => `M${q(clump.x + dx)} ${q(grassBaseY(clump.x + dx))}q${q(lean * .2)} ${q(-h * .6)} ${lean} ${-h}`).join("");
}

export function groundMarks(seed = 7741, avoid: readonly Rect[] = []): { pebbles: Point[]; blades: Point[] } {
  const box = { x0:-1100, x1:1700, y0:HORIZON_Y + 30, y1:890 };
  return { pebbles:scatter(seed,box,150,26,avoid), blades:scatter(seed + (9173 - 7741),box,90,40,avoid) };
}
