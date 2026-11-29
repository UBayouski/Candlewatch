// The static markup of the room (candle-scene design section 5). No logic and no text: every number the
// scene changes with state is a CSS custom property read by scene.css. IDs are prefixed `cw-`.
//
// Room units: the stage is 600 x 1000 (viewBox); the backdrop is drawn far beyond it, x -2200..2800.
// The floor line is y = 900: the candle's base, the clip line for everything lit, and the top of the zone.
// Layers: wall, setting, tints, night mask, glass, stars, candle, lit and the topmost zone.

import { BODY_X, BOOK_SHELF, BOOK_SHELF_WIDE, BOOK_SHELF_WIDE_SCALE, COBWEB, DRIP_CLEARANCE, DRIP_INSET, DRIPS, EMBER, RIM, SHELF, SPIDER, WINDOW, FLOOR_Y, LIGHT_FULL_UNITS } from "./constants";

import { BACKDROP } from "./backdrop";
import { MOON } from "./moon";
import { DAWN_FIELD, DOOR_WOOD, EDGE, HOLDER, PANES, PANE_FRAME, STARS, TABLE, WALL, WINDOW_LIGHT, wallTile } from "./setting";

const num = (n: number): string => String(Math.round(n * 100) / 100);

/** The y of the rim ellipse's back edge at x (R7.1). */
export function rimTopAt(x: number): number {
  const k = Math.min(1, Math.abs(x - RIM.cx) / RIM.rx);
  return RIM.cy - RIM.ry * Math.sqrt(1 - k * k);
}
/** The y of the rim ellipse's near (front) edge at x: where a drip starts (night-and-graveyard R7.11, owner correction 2026-11-28). */
export function rimNearAt(x: number): number {
  const k = Math.min(1, Math.abs(x - RIM.cx) / RIM.rx);
  return RIM.cy + RIM.ry * Math.sqrt(1 - k * k);
}

/**
 * The trail's half-width as a share of the bead radius. Owner correction, 2026-11-28 (night-and-graveyard R7.12): 0.45, was 0.36, so the
 * trail is 1.25 times as wide and still clear of the next drip's bead (since task 22, at least 5.9 units of wax between any two drips).
 */
export const DRIP_NECK = 0.45;
/** The shaded edge's width inside each drip's outline, in room units (R7.12): the core is the outline drawn this much smaller. */
export const DRIP_EDGE = 1.3;
/** The soft shadow on the wax beside each drip (R7.12): the outline moved this far down and away from the flame's x. */
export const DRIP_SHADOW = 1.4;
/** A drip's centre, bead radius, neck and top, with the centre and the bead kept DRIP_INSET in from either side of the body (R7.11). */
function dripGeometry(x: number, width: number) {
  const lo = BODY_X.x0 + DRIP_INSET, hi = BODY_X.x1 - DRIP_INSET;
  const cx = Math.min(hi, Math.max(lo, x));
  const r = Math.max(0, Math.min(width / 2, cx - lo, hi - cx));
  const neck = r * DRIP_NECK;
  const left = cx - neck, right = cx + neck;
  return { cx, r, left, right, top: Math.min(rimNearAt(left), rimNearAt(right)) };
}
/** The top of a drip's outline (its highest point, on the near rim), in room units. */
export const dripTop = (x: number, width: number): number => dripGeometry(x, width).top;

/**
 * The outline of one drip: a narrow runnel from the near rim that flares into a rounded bead down the front face (design 5.5, D5, R7.11).
 * The top follows the near half of the rim ellipse. The bead is clamped DRIP_INSET inside the body, with a narrow run above it.
 * Pure geometry, computed once; every point is an `x y` pair, so a test can read the extent.
 * `inset` (R7.12) draws the same drip that much smaller on every side but the rim, about the same bead centre: the core over the shaded edge.
 */
export function dripPath(x: number, length: number, width: number, clipped = false, inset = 0): string {
  const g = dripGeometry(x, width), { cx } = g;
  const r = Math.max(0, g.r - inset), left = Math.min(cx, g.left + inset), right = Math.max(cx, g.right - inset);
  const top = g.top, bottom = top + length - inset;
  const bead = bottom - r;
  const flare = bead - r * 1.8;
  const round = r * 0.552;
  const leftTop = `${num(left)} ${num(rimNearAt(left))}`;
  const start = `M${leftTop}`;
  // Back along the near half of the rim: from the right neck to the left one through the front (sweep 1, y grows downwards).
  const end = `L${num(right)} ${num(rimNearAt(right))} A${RIM.rx} ${RIM.ry} 0 0 1 ${leftTop} Z`;
  if (clipped) {
    // Extend the run into the shared dish clip, including when the wax is just short of the clearance.
    const runEnd = bottom + DRIP_CLEARANCE + 1;
    return `${start} L${num(left)} ${num(runEnd)} L${num(right)} ${num(runEnd)} ${end}`;
  }
  const p = [
    start,
    `L${num(left)} ${num(flare)}`,
    `C${num(left)} ${num(bead - r)} ${num(cx - r)} ${num(bead - round)} ${num(cx - r)} ${num(bead)}`,
    `C${num(cx - r)} ${num(bead + round)} ${num(cx - round)} ${num(bottom)} ${num(cx)} ${num(bottom)}`,
    `C${num(cx + round)} ${num(bottom)} ${num(cx + r)} ${num(bead + round)} ${num(cx + r)} ${num(bead)}`,
    `C${num(cx + r)} ${num(bead - round)} ${num(right)} ${num(bead - r)} ${num(right)} ${num(flare)}`,
    end,
  ];
  return p.join(" ");
}
// One contour for the front of the landscape dish and its lighting mask.
// The near rim (R7.5 as amended): a front wall over the wax foot, 19 units high at the centre (arc to y 868, bottom y 887; 15.2 CSS px
// at 1280 x 800). The recess (h-in) shows behind the candle above it, and the contact shadow (h-shadow) on the table below it (R7.9).
const DISH_NEAR_EDGE = "M229 862 A71 6 0 0 0 371 862";
const DISH_FRONT = `${DISH_NEAR_EDGE} C367 878 358 887 340 887 H260 C242 887 233 878 229 862 Z`;
// The compact dish (124 x 14): the same front wall, 9 units high (891 to the floor line; 12.5 CSS px at 1470 x 1390). The wax ends on the
// floor line here, so the wall reaches it, and what lies directly below is the time band's top edge (the darkest stop), not a table.
const DISH_NEAR_EDGE_COMPACT = "M238 888.5 A62 2.5 0 0 0 362 888.5";
const DISH_FRONT_COMPACT = `${DISH_NEAR_EDGE_COMPACT} C360 897.5 356 900 348 900 H252 C244 900 240 897.5 238 888.5 Z`;

/**
 * The shallowest point of the near rim underneath a drip sets its full-length clearance: the head offset, in units, up to which the
 * drip shows its full length, for each composition. render.ts writes them as `--drip-N-compact` and `--drip-N-landscape`.
 */
export const DRIP_LIMITS: readonly { readonly compact: number; readonly landscape: number }[] = DRIPS.map(({ x, length, width }) => {
  const dx = Math.abs(x - RIM.cx) + width / 2;
  // The drip hangs from the near rim (R7.11), so its own top, not the rim's back edge, is where its length starts.
  const limit = (rim: number) => Number(num(rim - dripTop(x, width) - length - DRIP_CLEARANCE));
  return { compact: limit(888.5 + 2.5 * Math.sqrt(1 - (dx / 62) ** 2)), landscape: limit(862 + 6 * Math.sqrt(1 - (dx / 71) ** 2)) };
});
/**
 * Each drip (owner correction, 2026-11-28, night-and-graveyard R7.12): a soft shadow on the wax beside it (the outline moved down and away
 * from the flame's x), the outline in the shaded edge tone, the core drawn DRIP_EDGE smaller in the wax gradient, and a small highlight on
 * the bead's side toward the flame. Full and run versions as before; the highlight follows the full one.
 */
const DRIPS_SVG = DRIPS.map(({ x, length, width }, i) => {
  const { cx, r } = dripGeometry(x, width), toFlame = Math.sign(RIM.cx - cx) || -1;
  const bead = dripTop(x, width) + length - r;
  const shadow = `transform="translate(${num(-toFlame * DRIP_SHADOW)} ${DRIP_SHADOW})"`;
  const full = dripPath(x, length, width), run = dripPath(x, length, width, true);
  return `<g class="drip drip-${i + 1}"><path class="ds ds-full" ${shadow} d="${full}"/><path class="ds ds-run" ${shadow} d="${run}"/>` +
    `<path class="drip-full" d="${full}"/><path class="drip-run" d="${run}"/>` +
    `<path class="dc dc-full" d="${dripPath(x, length, width, false, DRIP_EDGE)}"/><path class="dc dc-run" d="${dripPath(x, length, width, true, DRIP_EDGE)}"/>` +
    `<ellipse class="dh" cx="${num(cx + toFlame * r * 0.32)}" cy="${num(bead - r * 0.38)}" rx="${num(r * 0.3)}" ry="${num(r * 0.22)}"/></g>`;
}).join("\n");

const WINDOW_RECT = `x="${WINDOW.x}" y="${WINDOW.y}" width="${WINDOW.width}" height="${WINDOW.height}"`;
const ABOVE_FLOOR = `x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}"`;
const DRIP_WAX_STOPS = '<stop class="st-wax-ivory" offset="0.45"/><stop class="st-drip-edge" offset="1"/>';

const edgeStops = (cls: string) => [[-1500,1],[-EDGE.far,1],[-EDGE.near,0],[EDGE.near,0],[EDGE.far,1],[1500,1]].map(([d,k]) => `<stop offset="${(WINDOW_LIGHT.cx+(d ?? 0)-BACKDROP.x0)/(BACKDROP.x1-BACKDROP.x0)}" class="${cls}" data-k="${k}"/>`).join("");
const veilDefs = `<linearGradient id="cw-veil-grad" gradientUnits="userSpaceOnUse" x1="${BACKDROP.x0}" y1="0" x2="${BACKDROP.x1}" y2="0">${edgeStops("st-veil")}</linearGradient>`;
const lightDefs = `<radialGradient id="cw-win-hole">${WINDOW_LIGHT.profile.map(([o,k])=>`<stop offset="${o}" stop-color="#000" class="st-wl" data-k="${k}"/>`).join("")}</radialGradient><linearGradient id="cw-win-edge-grad" gradientUnits="userSpaceOnUse" x1="${BACKDROP.x0}" y1="0" x2="${BACKDROP.x1}" y2="0">${edgeStops("st-wedge")}</linearGradient><mask id="cw-panes" maskUnits="userSpaceOnUse" x="${WINDOW.x - 4}" y="${WINDOW.y - 4}" width="${WINDOW.width + 8}" height="${WINDOW.height + 8}">${PANES.map(p=>`<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="1.5" fill="#fff"/>`).join("")}</mask>`;
const tintDefs = `<radialGradient id="cw-tint-hole"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.6" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="cw-tint-mask" maskUnits="userSpaceOnUse" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}"><rect x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}" fill="#000"/><circle class="pool-tint" cx="0" cy="0" r="${LIGHT_FULL_UNITS}" fill="url(#cw-tint-hole)"/></mask>`;
const dawnGradient = (kind: "light" | "tint") =>
  `<radialGradient id="cw-dawn-${kind}" fy="${DAWN_FIELD.focusY}">${DAWN_FIELD.profile.map(([offset, strength]) =>
    `<stop offset="${offset}" stop-opacity="${strength}"${kind === "tint" ? ' class="st-dawn-tint"' : ""}/>`).join("")}</radialGradient>`;
const tableSeams = (yEnd: number) => {
  const d = [];
  for (let x = -1900; x <= 2500; x += 150) d.push(`M${x} ${TABLE.y} L${num(x + (x - 300) * 0.035 * ((yEnd - TABLE.y) / (892.6 - TABLE.y)))} ${yEnd}`);
  return d.join(" ");
};

// The door wood stays inside its arched rectangle: tangent points at y top + r (704), straight jambs down to the floor line.
const archPath = (i: number, bottom = DOOR_WOOD.arch.y + DOOR_WOOD.arch.h) => {
  const { x, y, w, r } = DOOR_WOOD.arch, t = y + r;
  return `M${x + i} ${bottom} V${t} A${r - i} ${r - i} 0 0 1 ${x + w - i} ${t} V${bottom} Z`;
};
const doorWood = () => {
  const { arch, latch, threshold } = DOOR_WOOD, foot = threshold.y;
  const planks = DOOR_WOOD.planks.map((p, k) => `<rect class="${k % 2 ? "w-plank-b" : "w-plank-a"}" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"/>`).join("");
  const joints = [1, 2, 3].map((k) => `M${24 + k * 28} ${arch.y + 1} V${foot}`).join(" ");
  // Each plank's lit left edge: one path, a line 1.2 units inside the plank's left side (the candle's and the window's light reach it).
  const edges = DOOR_WOOD.planks.map((p) => `M${num(p.x + 1.2)} ${arch.y + 1} V${foot}`).join(" ");
  const fibre = "M30 714 V776 M36 800 V870 M58 696 V762 M64 820 V874 M86 720 V790 M92 806 V868 M114 700 V772 M120 826 V874";
  const { x: hx, w: hw, h: hh } = DOOR_WOOD.hinge, hb = hh / 2, tip = 6;
  const hinge = (y: number) => `<path class="w-iron" d="M${hx} ${y} h${hw - tip} l${tip} ${hb} l${-tip} ${hb} h${tip - hw} z"/><circle class="w-pin" cx="${hx + 6}" cy="${num(y + hb)}" r="3.6"/><circle class="w-rivet" cx="${hx + 20}" cy="${num(y + hb)}" r="1.8"/><circle class="w-rivet" cx="${hx + 28}" cy="${num(y + hb)}" r="1.8"/>`;
  const rivet = (dx: number, dy: number) => `<circle class="w-rivet" cx="${num(latch.x + dx)}" cy="${num(latch.y + dy)}" r="1.8"/>`;
  // The stone arch surround (night-and-graveyard owner correction 1): the surround path is filled in the wall's stone tone; one mortar path
  // draws its outer edge, the four-and-one voussoir joints across the ring and the courses of the jambs, in the wall's own joint colour.
  const cx = arch.x + arch.w / 2, cy = arch.y + arch.r, ro = arch.r - 0.7, ri = arch.r - 4;
  const voussoir = [36, 72, 108, 144].map((deg) => {
    const a = (deg * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
    return `M${num(cx + ri * cos)} ${num(cy - ri * sin)} L${num(cx + ro * cos)} ${num(cy - ro * sin)}`;
  }).join(" ");
  const courses = [741, 778, 815, 852].map((y) => `M${arch.x + 0.7} ${y} H24 M136 ${y} H${arch.x + arch.w - 0.7}`).join(" ");
  const mortar = `M${arch.x + 0.7} ${arch.y + arch.h} V${cy} A${ro} ${ro} 0 0 1 ${arch.x + arch.w - 0.7} ${cy} V${arch.y + arch.h} ${voussoir} ${courses}`;
  // The bar and its two brackets (shown while a session runs): dark iron in the same group as the planks, so the night layer lights them alike.
  const { bar: b, brackets } = DOOR_WOOD;
  const bar = `<path class="w-bar" d="M${b.x} ${b.y} H${b.x + b.w} V${b.y + b.h} H${b.x} Z"/><path class="w-brackets" d="${brackets.map((k) => `M${k.x} ${k.y} h${k.w} v${k.h} h${-k.w} z`).join(" ")}"/><path class="w-bar-hi" d="M${b.x} ${b.y + b.edge / 2} H${b.x + b.w}"/>`;
  return (
    `<g class="door-wood">` +
    `<path class="w-surround" d="${archPath(0)}"/><path class="w-mortar" d="${mortar}"/>` +
    `<g clip-path="url(#cw-door-clip)">${planks}<path class="w-joint" d="${joints}"/><path class="w-plank-hi" d="${edges}"/><path class="w-fibre" d="${fibre}"/>` +
    DOOR_WOOD.hinges.map(hinge).join("") +
    `<rect class="w-iron" x="${latch.x}" y="${latch.y}" width="${latch.w}" height="${latch.h}" rx="${latch.rx}"/>${rivet(4.8, 4.8)}${rivet(24, 4.8)}${rivet(4.8, 22.4)}${rivet(24, 22.4)}${bar}` +
    `</g>` +
    `<path class="w-recess" d="M24 ${foot} V${arch.y + arch.r} A${arch.r - 4} ${arch.r - 4} 0 0 1 ${arch.x + arch.w / 2} ${arch.y + 4}"/>` +
    `<rect class="w-threshold" x="${threshold.x}" y="${threshold.y}" width="${threshold.w}" height="${threshold.h}"/><path class="w-threshold-hi" d="M${threshold.x} ${threshold.highlightY} H${threshold.x + threshold.w}"/>` +
    `</g>`
  );
};

// The stub shelf (room-furniture D3, R4), in compact room units; CSS moves it in the landscape composition. Ten elements at any content:
// the board's top face (3 high) and front edge (6 high), a soft cast shadow on the wall under the board, two tapered iron brackets under
// it in one path, four stub waxes (the candle's own wax gradient; the stylesheet clips them and the wick path to the count in
// `--shelf-count`) and one wick path. No text: the count beyond 4 is not written in the room. A stub is 29 to 34 high; none has a flame
// or a glow. Everything lies inside the shelf rectangle (bottom 628: front edge 616 to 622, brackets and shadow 622 to 628).
const shelfGroup = () => {
  const { y, h, stubX, stubW, pitch, boardX, boardW, heights } = SHELF, bottom = y + h, front = bottom - 12, base = front - 3;
  const tops = heights.map((sh) => base - sh);
  const wax = tops.map((t, i) => {
    const x0 = stubX + i * pitch;
    return `<path class="sh-wax" fill="url(#cw-wax-grad)" d="M${x0} ${base}V${t + 1}L${x0 + stubW} ${t}V${base}Z"/>`;
  }).join("");
  const wick = tops.map((t, i) => `M${stubX + i * pitch + stubW / 2} ${t + 3}V${t - 3}`).join("");
  const bracket = (bx: number) => `M${bx} ${front + 6}h12l-3 6h-6z`;
  return [
    `<path class="sh-top" d="M${boardX} ${base}h${boardW}v3h-${boardW}z"/>`,
    `<path class="sh-front" d="M${boardX} ${front}h${boardW}v6h-${boardW}z"/>`,
    `<path class="sh-shadow" d="M${boardX} ${front + 6}h${boardW}l-4 6h-${boardW - 8}z"/>`,
    `<path class="sh-iron" d="${bracket(boardX + 8)}${bracket(boardX + boardW - 20)}"/>`,
    wax,
    `<path class="sh-wick" d="${wick}"/>`,
  ].join("");
};

/**
 * The corners of book `i` and its spine band, as [x, y] pairs in compact room units (room-furniture D3). Books 0 to 3 stand upright; book 4 lies
 * flat on the board and has no band (an empty list). Pure geometry, read by tests.
 */
export function bookCorners(i: number): { readonly body: readonly (readonly [number, number])[]; readonly band: readonly (readonly [number, number])[] } {
  const { books, base, bandOffset, bandH } = BOOK_SHELF;
  const b = books[i];
  if (!b) throw new RangeError(`no book ${i}`);
  const top = base - b.h, left = b.x, right = b.x + b.w;
  const band = "flat" in b ? [] : [[left, top + bandOffset], [right, top + bandOffset], [right, top + bandOffset + bandH], [left, top + bandOffset + bandH]] as const;
  return { body: [[left, base], [left, top], [right, top], [right, base]], band };
}
const poly = (pts: readonly (readonly [number, number])[]) => `M${pts.map(([x, y]) => `${x} ${y}`).join("L")}Z`;

/**
 * A rectangle on landscape book `i`, from `from` units below its top edge and `height` high, as [x, y] corners in landscape room units
 * (owner correction, 2026-11-28, R5.10). `from` 0 and `height` equal to the book's own height give its whole body. Pure geometry, read by tests.
 */
export function wideBookCorners(i: number, from = 0, height?: number): readonly (readonly [number, number])[] {
  const { books, base } = BOOK_SHELF_WIDE;
  const b = books[i];
  if (!b) throw new RangeError(`no wide book ${i}`);
  const y0 = base - b.h + from, y1 = y0 + (height ?? b.h);
  return [[b.x, y1], [b.x, y0], [b.x + b.w, y0], [b.x + b.w, y1]];
}

// The landscape book shelf (owner correction, 2026-11-28, R5.10), a still setting in landscape room units; hidden in the compact composition.
// Eleven elements in a group: the board's top face and front edge, one bracket path, six books (five upright, the last lying flat), the light
// spine bands in one path (two on each book but the ochre one) and the dark bands of the ochre book in another. A book's body is its spine,
// drawn in one of the five spine tokens. The flat book has no bands.
const bookShelfWideGroup = () => {
  const { base, boardX, boardW, topH, frontH, bracketH, bracketW, bracketX, books, bands } = BOOK_SHELF_WIDE, front = base + topH, brk = front + frontH;
  const bracket = (bx: number) => `M${bx} ${brk}h${bracketW}l-6 ${bracketH}h${12 - bracketW}z`;
  const body = books.map((_, i) => `<path class="bkw bkw-${(books[i]?.colour ?? 0) + 1}" d="${poly(wideBookCorners(i))}"/>`).join("");
  const bandPath = (ochre: boolean) => books.flatMap((b, i) => !("flat" in b) && (b.colour === 3) === ochre ? bands.map((s) => poly(wideBookCorners(i, s.offset, s.h))) : []).join("");
  return (
    `<g class="bookshelf-wide" transform="translate(${BOOK_SHELF_WIDE.x} ${BOOK_SHELF_WIDE.y + BOOK_SHELF_WIDE.h}) scale(${BOOK_SHELF_WIDE_SCALE}) translate(${-BOOK_SHELF_WIDE.x} ${-(BOOK_SHELF_WIDE.y + BOOK_SHELF_WIDE.h)})">` +
    `<path class="bs-top" d="M${boardX} ${base}h${boardW}v${topH}h-${boardW}z"/><path class="bs-front" d="M${boardX} ${front}h${boardW}v${frontH}h-${boardW}z"/>` +
    `<path class="bs-iron" d="${bracketX.map(bracket).join("")}"/>` +
    body + `<path class="bkw-band" d="${bandPath(false)}"/><path class="bkw-band-dark" d="${bandPath(true)}"/>` +
    `</g>`
  );
};

// The book shelf (room-furniture D3, R5), a still setting in compact room units. Nine elements in a group: board top face and front edge, one
// bracket path, four upright books and one lying flat, and one path of the spine bands of the four upright books. The jar and cork were dropped
// by owner correction 2026-11-28 (task 14.3) to make room for the books; the shelf ends at x 160, outside the candle keep-clear box.
const bookShelfGroup = () => {
  const { base, boardX, boardW, bracketW, bracketX, books: list } = BOOK_SHELF, front = base + 3;
  const bracket = (bx: number) => `M${bx} ${front + 6}h${bracketW}l-3 6h-${bracketW - 6}z`;
  const books = list.map((b, i) => `<path class="bk bk-${b.colour + 1}" d="${poly(bookCorners(i).body)}"/>`).join("");
  const bands = list.map((_, i) => bookCorners(i).band).filter((c) => c.length > 0).map(poly).join("");
  return (
    `<g class="bookshelf">` +
    `<path class="bs-top" d="M${boardX} ${base}h${boardW}v3h-${boardW}z"/><path class="bs-front" d="M${boardX} ${front}h${boardW}v6h-${boardW}z"/>` +
    `<path class="bs-iron" d="${bracketX.map(bracket).join("")}"/>` +
    books + `<path class="bk-band" d="${bands}"/>` +
    `</g>`
  );
};

/** The cobweb's two path strings: five spokes from the hub and three sagging rings across them (R5.5). Pure; read by tests. */
export function cobwebPaths(): { readonly spokes: string; readonly rings: string } {
  const { hub, radius, angles, rings, sag, pull } = COBWEB;
  const pt = (r: number, deg: number): readonly [number, number] => [hub.x + r * Math.cos((deg * Math.PI) / 180), hub.y + r * Math.sin((deg * Math.PI) / 180)];
  const spokes = angles.map((deg) => { const [x, y] = pt(radius, deg); return `M${hub.x} ${hub.y}L${num(x)} ${num(y)}`; }).join("");
  const ring = (r: number) => angles.map((deg, k) => {
    const [x, y] = pt(r, deg);
    if (k === 0) return `M${num(x)} ${num(y)}`;
    const [px, py] = pt(r, angles[k - 1] ?? deg);
    const cx = hub.x + ((x + px) / 2 - hub.x) * pull, cy = hub.y + ((y + py) / 2 - hub.y) * pull + sag;
    return `Q${num(cx)} ${num(cy)} ${num(x)} ${num(y)}`;
  }).join("");
  return { spokes, rings: rings.map(ring).join("") };
}
const cobwebGroup = () => { const p = cobwebPaths(); return `<g class="cobweb"><path class="web-spokes" d="${p.spokes}"/><path class="web-rings" d="${p.rings}"/></g>`; };

/**
 * The spider's legs as one path, four legs a side, mirrored about the body's centre line (room-furniture D4). Each leg is [x, y] points of
 * the left side; the right side is the same points reflected about x = `SPIDER.x`. Pure; read by tests.
 */
export const SPIDER_LEGS: readonly (readonly (readonly [number, number])[])[] = [
  [[570.5, 334], [565, 331.5], [562.5, 335.5]],
  [[569.5, 337], [563, 337], [561.5, 342]],
  [[570, 340], [564.5, 343], [563, 349]],
  [[571, 343], [567.5, 347], [567, 351]],
];
const spiderLegsPath = () => {
  const side = (mirror: boolean) => SPIDER_LEGS.map((leg) => leg.map(([x, y], i) => `${i === 0 ? "M" : "L"}${num(mirror ? 2 * SPIDER.x - x : x)} ${y}`).join("")).join("");
  return side(false) + side(true);
};

// The spider and its thread (room-furniture D4, R6). The thread is a vertical line from the web's spoke (SPIDER.x, SPIDER.anchorY) down to the
// spider's rest top; CSS scales it about its top end (so the top stays at the web) and moves the spider by the same distance. The thread stays in
// the setting group after the cobweb, lit like the web. The spider is state, so it is drawn above the night layer (owner decision 2026-11-27,
// spider visibility): under it the paused room dimmed every colour about by half and no rim reached 3:1. Each outer group only carries the
// landscape move up (the inner parts carry the level).
const threadRig = () => {
  const { x, anchorY, rest } = SPIDER;
  return `<g class="thread-rig"><path class="thread" d="M${x} ${anchorY}V${anchorY + rest}"/></g>`;
};
const spiderRig = () => {
  const { x, body } = SPIDER;
  // Owner correction, 2026-11-28 (R6.8, task 14.1): no ring round the body. A pale edge about 1 unit wide follows the whole silhouette: the
  // legs' wider pale copy (`spider-edge`) lies under the black legs, and the body's own stroke is painted under its black fill.
  const legs = spiderLegsPath();
  return `<g class="spider-rig"><g class="spider"><path class="spider-edge" d="${legs}"/><ellipse class="spider-body" cx="${x}" cy="${body.cy}" rx="${body.rx}" ry="${body.ry}"/><path class="spider-legs" d="${legs}"/></g></g>`;
};

const settingGroup = () => [
  `<g class="setting"><defs>${wallTile(WALL.seed)}${veilDefs}<clipPath id="cw-door-clip"><path d="${archPath(4)}"/></clipPath><linearGradient id="cw-table-grad" x1="0" y1="0" x2="0" y2="1"><stop class="st-table-back" offset="0"/><stop class="st-table-front" offset="1"/></linearGradient></defs>`,
  `<rect class="wall-stone" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${TABLE.y + 600}" fill="url(#cw-stone)"/>`,
  `<rect class="wall-veil" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${TABLE.y + 600}" fill="url(#cw-veil-grad)"/>`,
  // The Door stands on the top of the floor strip (y 884): drawn before the table, so the strip is in front of it.
  doorWood(),
  `<g class="table">`,
  // the lit front edge is high on the table, above the zone's (short) shadow: top 884..889, lit lip 889..891.4, a dark under-line, front face 892.4..900.
  // The table is 16 high and its front face ends on the floor line.
  `<rect class="t-top" x="${BACKDROP.x0}" y="${TABLE.y}" width="${BACKDROP.x1-BACKDROP.x0}" height="5" fill="url(#cw-table-grad)"/>`,
  `<path class="t-seam" d="${tableSeams(TABLE.topEnd)}"/>`,
  `<path class="t-back" d="M-2200 ${TABLE.y + 0.5} H2800"/>`,
  `<rect class="t-lip" x="${BACKDROP.x0}" y="${TABLE.topEnd}" width="${BACKDROP.x1-BACKDROP.x0}" height="${num(TABLE.lipEnd-TABLE.topEnd)}"/>`,
  `<path class="t-under" d="M${BACKDROP.x0} ${TABLE.underY} H${BACKDROP.x1}"/>`,
  `<rect class="t-face" x="${BACKDROP.x0}" y="${TABLE.faceY}" width="${BACKDROP.x1-BACKDROP.x0}" height="${num(FLOOR_Y-TABLE.faceY)}"/>`,
  `</g>`,
  // the holder: a pewter dish at the candle's base, behind the candle (x 238..362, y 886..900: 124 by 14), its rim at full depth
  `<g class="holder"><ellipse class="h-shadow" cx="300" cy="888.4" rx="70" ry="1.4"/><path class="h-body" d="M238 891.5 Q240 899.8 252 899.8 L348 899.8 Q360 899.8 362 891.5 Z"/><ellipse class="h-rim" cx="${HOLDER.x+HOLDER.w/2}" cy="${HOLDER.rim.cy}" rx="${HOLDER.rim.rx}" ry="${HOLDER.rim.ry}"/><ellipse class="h-in" cx="${HOLDER.x+HOLDER.w/2}" cy="${HOLDER.inside.cy}" rx="${HOLDER.inside.rx}" ry="${HOLDER.inside.ry}"/><path class="h-lip" d="M241.5 888.5 A58.5 2.2 0 0 1 358.5 888.5"/></g>`,
  `<g class="frame"><rect class="f-wood" x="${WINDOW.x}" y="${WINDOW.y}" width="${WINDOW.width}" height="${WINDOW.height}"/>` +
    `<path class="f-hi" d="M${WINDOW.x} ${WINDOW.y + 0.8} H${WINDOW.x + WINDOW.width} M${WINDOW.x + 0.8} ${WINDOW.y} V${WINDOW.y + WINDOW.height}"/>` +
    `<rect class="f-sill" x="${WINDOW.x}" y="${PANE_FRAME.sillY}" width="${WINDOW.width}" height="${PANE_FRAME.sillH}"/><path class="f-sill-hi" d="M${WINDOW.x} 250.8 H${WINDOW.x + WINDOW.width}"/></g>`,
  shelfGroup(),
  bookShelfGroup(),
  bookShelfWideGroup(),
  cobwebGroup(),
  threadRig(),
  `</g>`,
].join("\n");

/**
 * The guttering flame's outline (last minute, `flameRagged` 1), used by both the amber and the blue copy. Owner correction, 2026-11-29
 * (night-and-graveyard task 24): curves only, no straight segments. A leaning flame with two soft tongues: the tall one leans right to
 * (309, 346), a lower one rises to about (291, 362), with rounded ends and a smooth valley at (300, 374) between them. The base stays at
 * (300, 460) and the body within x 276.4 to 322.4. It replaced a top of straight segments that read as three sharp spikes.
 */
export const RAGGED_FLAME_D =
  "M309 346 C311 346 313 351 314 357 C317 366 319 374 320 384 C323 410 328 440 300 460 C272 440 272 406 284 384 " +
  "C288 375 288 364 290 362 C293 359 296 374 300 374 C302 374 303 362 305 354 C306.5 349 307.5 346 309 346 Z";

export const ROOM_SVG = `<svg class="room" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 1000" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
<defs>
${lightDefs}${tintDefs}${dawnGradient("light")}${dawnGradient("tint")}
<linearGradient id="cw-wall-grad" gradientUnits="userSpaceOnUse" x1="0" y1="-600" x2="0" y2="900"><stop class="st-wall-top" offset="0"/><stop class="st-wall-low" offset="1"/></linearGradient>
<linearGradient id="cw-window-grad" x1="0" y1="0" x2="0" y2="1"><stop class="st-window-moon" offset="0"/><stop class="st-window-night" offset="1"/></linearGradient>
<linearGradient id="cw-dawn-pane" x1="0" y1="0" x2="0" y2="1"><stop class="st-dawn-pane-top" offset="0"/><stop class="st-dawn-pane-sill" offset="0.65"/></linearGradient>
<radialGradient id="cw-moon-glow"><stop class="st-moon-in" offset="0"/><stop class="st-moon-out" offset="1"/></radialGradient>
<filter id="cw-soft-edge" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${WINDOW.blur}"/></filter>
<linearGradient id="cw-wax-grad" x1="0" y1="0" x2="1" y2="0"><stop class="st-wax-shade" offset="0"/><stop class="st-wax-ivory" offset="0.4"/><stop class="st-wax-ivory" offset="0.7"/><stop class="st-wax-shade" offset="1"/></linearGradient>
<linearGradient id="cw-drip-wax">${DRIP_WAX_STOPS}</linearGradient>
<linearGradient id="cw-drip-wax-right" x1="1" x2="0">${DRIP_WAX_STOPS}</linearGradient>
<radialGradient id="cw-flame-amber" cx="0.5" cy="0.78" r="0.62"><stop class="st-flame-core" offset="0"/><stop class="st-amber-mid" offset="0.45"/><stop class="st-amber-outer" offset="1"/></radialGradient>
<radialGradient id="cw-flame-blue" cx="0.5" cy="0.78" r="0.62"><stop class="st-blue-core" offset="0"/><stop class="st-blue-outer" offset="1"/></radialGradient>
<radialGradient id="cw-halo-grad"><stop class="st-halo-in" offset="0"/><stop class="st-halo-out" offset="1"/></radialGradient>
<radialGradient id="cw-ember-grad"><stop class="st-ember-in" offset="0"/><stop class="st-ember-mid" offset="0.55"/><stop class="st-ember-out" offset="1"/></radialGradient>
<radialGradient id="cw-pool-hole"><stop offset="0" stop-color="#000" stop-opacity="1"/><stop offset="0.6" stop-color="#000" stop-opacity="0.75"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<mask id="cw-pool-mask" maskUnits="userSpaceOnUse" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}">
<rect class="mask-all" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}" fill="#fff"/>
<circle class="win-light" cx="${WINDOW_LIGHT.cx}" cy="${WINDOW_LIGHT.cy}" r="${WINDOW_LIGHT.r}" fill="url(#cw-win-hole)"/>
<rect class="win-edge" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}" fill="url(#cw-win-edge-grad)"/>
<circle class="dawn-field dawn-light" r="1" fill="url(#cw-dawn-light)"/>
<circle class="pool" cx="0" cy="0" r="700" fill="url(#cw-pool-hole)"/>
</mask>
<clipPath id="cw-dawn-floor"><rect ${ABOVE_FLOOR}/></clipPath>
<clipPath id="cw-above-floor"><rect ${ABOVE_FLOOR}/></clipPath>
<clipPath id="cw-drip-clip"><path d="${DISH_NEAR_EDGE_COMPACT} V0 H238 Z"/></clipPath>
<clipPath id="cw-drip-clip-landscape"><path d="${DISH_NEAR_EDGE} V0 H229 Z"/></clipPath>
</defs>
<rect class="wall" ${ABOVE_FLOOR} fill="url(#cw-wall-grad)"/>
${settingGroup()}
<rect class="warm-tint" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}" mask="url(#cw-tint-mask)"/>
<g class="dawn-tint" clip-path="url(#cw-dawn-floor)"><circle class="dawn-field" r="1" fill="url(#cw-dawn-tint)"/></g>
<rect class="night" x="${BACKDROP.x0}" y="${BACKDROP.y0}" width="${BACKDROP.x1-BACKDROP.x0}" height="${FLOOR_Y-BACKDROP.y0}" mask="url(#cw-pool-mask)"/>
${spiderRig()}
<g class="window" mask="url(#cw-panes)" filter="url(#cw-soft-edge)"><rect class="window-rest" ${WINDOW_RECT}/><rect class="window-dawn" ${WINDOW_RECT}/></g>
<g class="stars">${STARS.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>
<g class="moon-glass" mask="url(#cw-panes)"><g class="moon"><circle class="moon-glow" r="${MOON.radius * 2}" fill="url(#cw-moon-glow)"/><circle class="moon-disc" r="${MOON.radius}"/></g></g>
<g class="candle">
<rect class="body" x="268" y="480" width="64" height="420" fill="url(#cw-wax-grad)"/>
<rect class="stub" x="268" y="872" width="64" height="28" rx="3" fill="url(#cw-wax-grad)"/>
</g>
<g class="lit" clip-path="url(#cw-above-floor)">
<g class="head">
<circle class="halo" cx="300" cy="410" r="120" fill="url(#cw-halo-grad)"/>
<ellipse class="rim" cx="300" cy="480" rx="32" ry="6"/>
<ellipse class="melt" cx="300" cy="480" rx="22" ry="3.5"/>
<g class="drips">${DRIPS_SVG}</g>
<rect class="wick" x="298" y="460" width="4" height="20"/>
<circle class="ember" cx="${EMBER.cx}" cy="${EMBER.cy}" r="${EMBER.r}" fill="url(#cw-ember-grad)"/>
<g class="flame"><g class="flame-flicker"><g class="flame-shape">
<g class="flame-amber">
<path class="teardrop" d="M300 340 C322 380 330 432 300 460 C270 432 278 380 300 340 Z" fill="url(#cw-flame-amber)"/>
<path class="teardrop core" d="M300 386 C309 406 311 436 300 456 C289 436 291 406 300 386 Z"/>
<path class="ragged" d="${RAGGED_FLAME_D}" fill="url(#cw-flame-amber)"/>
</g>
<g class="flame-blue">
<path class="teardrop" d="M300 340 C322 380 330 432 300 460 C270 432 278 380 300 340 Z" fill="url(#cw-flame-blue)"/>
<path class="teardrop core" d="M300 386 C309 406 311 436 300 456 C289 436 291 406 300 386 Z"/>
<path class="ragged" d="${RAGGED_FLAME_D}" fill="url(#cw-flame-blue)"/>
</g>
</g></g></g>
<path class="smoke-wisp" d="M300 456 C288 438 314 426 301 408 C290 392 312 380 303 360"/>
</g>
</g>
<g class="holder-foreground">
<path class="h-front" d="${DISH_FRONT}"/>
<path class="h-front-night" d="${DISH_FRONT}" mask="url(#cw-pool-mask)"/>
</g>
<g class="holder-foreground-compact">
<path class="h-front-compact" d="${DISH_FRONT_COMPACT}"/>
<path class="h-front-compact-night" d="${DISH_FRONT_COMPACT}" mask="url(#cw-pool-mask)"/>
</g>
<g class="zone">
<rect class="zone-rest" x="${BACKDROP.x0}" y="900" width="${BACKDROP.x1-BACKDROP.x0}" height="${BACKDROP.y1-FLOOR_Y}"/>
<rect class="zone-text-area" x="110" y="900" width="380" height="100" fill="none"/>
</g>
</svg>`;
