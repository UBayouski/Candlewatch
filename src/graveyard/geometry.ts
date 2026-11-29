// Where the graveyard view puts things, in room units (600 x 1000 viewBox). Design 3.4, Section 1 (L1, L6 to L10, D14, D17).
// Pure: numbers in, rectangles out. The view is laid out in stage units, so one set of numbers holds on every viewport (L6).
import type { Rect } from "../ui/layout";
import { placeControls, stageBox } from "../ui/layout";
import { moundBelow, stoneOutline } from "./place";
import type { Point } from "./place";

export type { Rect };

/** The Door and the back-door control share one rectangle, so focus returns to the same place (L1, R3.9, R3.14). Same as ui/layout. */
export const DOOR_RECT: Rect = { x: 20, y: 644, w: 120, h: 240 };
/**
 * The opaque core of the view's backdrop: the stage width, from the top of the ghost area down to the floor line (D18). All text of
 * the view lies inside it. The backdrop also has a margin of PANEL_FADE units above and to each side that fades into the room.
 */
export const PANEL_RECT: Rect = { x: 0, y: 205, w: 600, h: 695 };
/** The width of the backdrop's fading margin above and to each side of the core (D18). */
export const PANEL_FADE = 60;
/** Stones per row (L8: 110n - 10 <= 560 gives 5). */
export const STONES_PER_ROW = 5;

/**
 * The focus ring of every item: 3 px offset plus 3 px wide (R6.19), and the 2 px it must keep from any text (D14). In CSS px, so
 * in units it depends on the scale; the smallest scale (0.6, at 360 x 640) is the worst case.
 */
export const RING_PX = 6;
export const RING_CLEAR_PX = 2;
/** The smallest stage scale of the four viewports (360 x 640). */
export const MIN_SCALE = 0.6;
/** The gap between an item and any text line, in units: (6 + 2) / 0.6 = 13.33, rounded up to 14 (D14). */
export const TEXT_GAP = 14;

/** The height of every text line of the view: text of 23.4 units (14 px at 360 x 640) on a 28-unit line (D21). */
export const TEXT_LINE_H = 28;
/** The two group labels (L7 as amended by D14, D19, D21: the visible view header is gone, the heading is read only). */
export const LABEL_Y = { stones: 215, shelf: 463 } as const;

/** Stagger the two rows while retaining the 100 by 74 targets and their order. */
export function stoneRect(i: number): Rect {
  const row = Math.floor(i / STONES_PER_ROW);
  return { x: (row === 0 ? 40 : 25) + 110 * (i % STONES_PER_ROW), y: 257 + 84 * row, w: 100, h: 74 };
}

export interface StoneFace {
  readonly rect: Rect;
  readonly crown: number;
  readonly lean: number;
  readonly shoulder: number;
  /** The stone's scale factor (night-and-graveyard R2.1): every number of the face is k times its k = 1 value. */
  readonly k: number;
  /** False when the crown was flattened to make room for the text (D2): the outline then has no chip. */
  readonly chip: boolean;
  /** The text's scale factor f, 1 to k, that `stoneFace` fitted the face for (owner correction 1); absent: chosen by `stoneText`. */
  readonly f?: number;
}

/**
 * The stone text's line boxes at f = 1, in room units (R1.7, D2): the date's line, the gap, one intent line, a wrapped line. The
 * text scales by f, between 1 and k (owner correction 1, 2026-11-25). `side` insets both lines, so the widest date (56.6 units) and
 * "Unnamed" wrapped (60.8 units) fit the narrowest face (70).
 */
export const STONE_TEXT = { dateSize: 20, dateLine: 18, gap: 4, intentSize: 18, intentLine: 18, wrapSize: 15.75, wrapLine: 14, side: 4, dateSide: 4, top: 6, bottom: 8 } as const;
/** The widest Carved_Date in em of the bold text face ("28 May", measured in Chromium with the shipped font). */
export const DATE_EM = 2.83;

/**
 * The advance of each printable ASCII character (space to tilde) of the shipped text face, Alegreya Sans, in thousandths of an em,
 * measured in Chromium with the self-hosted files, regular and bold. Kerning is left out, so a width is at most about 1% high.
 */
// Stored compactly (owner correction 6, round 4): the regular advances as two base-36 digits each, and the bold ones as one character
// each, the bold advance less the regular plus 49 as a character code. text.prop.test.ts pins every value.
const REGULAR = "4l747secbwmwja4m808iaedc6d8j6d7zeo9kcnbgddbmd2bld6d26d6ddcdcdc97mxg2exeghydec2goj07g8mf7bklxizhneghrffd4dmhefootgieoeo807z80bsciatcueaapeect8fdjeg6q7dco6vm8ecdne5e68zaa8ve6briqc3bvbg808q80dc";
const BOLD = "#9{RGOBX8+:11.1.*AADG?>@D>11111:DG[.:LG/=LJVB9=9R;TK>=H;NOD8.8B+1D:19<K>>DEXA8>4::J?D=GIKE=8*81";
const regular = Array.from({ length: 95 }, (_, i) => parseInt(REGULAR.slice(2 * i, 2 * i + 2), 36));
export const ADVANCE: Readonly<Record<400 | 700, readonly number[]>> = { 400: regular, 700: regular.map((v, i) => v + BOLD.charCodeAt(i) - 49) };
/** A character outside printable ASCII counts as the widest lower-case letter's advance and a little more. */
const OTHER_ADVANCE = 820;

/** The width of a text in room units at a size in room units, from the measured advances (pure; no DOM). */
export function textWidth(text: string, size: number, bold = false): number {
  const table = ADVANCE[bold ? 700 : 400];
  let sum = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    sum += code >= 32 && code <= 126 ? (table[code - 32] ?? OTHER_ADVANCE) : OTHER_ADVANCE;
  }
  return (sum / 1000) * size;
}

/** Whether a text fits on one line of the given width at the given size (real advances). */
export function fitsOneLine(text: string, width: number, size: number): boolean {
  return textWidth(text, size) <= width + 1e-9;
}

/** The words of an intent, split at white space; an intent without any is one word. */
const wordsOf = (intent: string): string[] => {
  const words = intent.split(/\s+/).filter((w) => w !== "");
  return words.length > 0 ? words : [intent];
};

/** How many lines a greedy word wrap of the words takes at the width and size (a word wider than the line takes its own lines). */
export function wrapLines(intent: string, width: number, size: number): number {
  const space = textWidth(" ", size);
  let lines = 0, used = Infinity;
  for (const word of wordsOf(intent)) {
    const w = textWidth(word, size);
    if (used !== Infinity && used + space + w <= width + 1e-9) { used += space + w; continue; }
    lines += Math.max(1, Math.ceil(w / Math.max(width, 1e-9) - 1e-9));
    used = w > width ? Infinity : w;
  }
  return Math.max(1, lines);
}

/**
 * The intent as two wrapped lines show it (R1.5): whole when it fits them, else the words of the first line and as much of the second
 * as fits before an ellipsis. Measured with the advances above, which run about 1% wide, so the browser never needs a third line
 * (round 4: a third line's ascenders showed under the clamp, because the wrapped line box is smaller than the text).
 */
export function clampIntent(intent: string, width: number, size: number): string {
  const fits = (s: string): boolean => textWidth(s, size) <= width + 1e-9;
  const lines: string[] = [];
  let cur = "";
  for (let word of wordsOf(intent)) {
    if (cur !== "" && fits(`${cur} ${word}`)) { cur = `${cur} ${word}`; continue; }
    if (cur !== "") lines.push(cur);
    // A word wider than the line breaks inside (data-break-word): as many characters as fit a line.
    for (let cut = word.length; !fits(word) && word.length > 1; cut = word.length) {
      while (cut > 1 && !fits(word.slice(0, cut))) cut--;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    cur = word;
  }
  lines.push(cur);
  if (lines.length <= 2) return intent;
  let second = lines[1] ?? "";
  while (second !== "" && !fits(`${second}…`)) second = second.slice(0, -1);
  return `${lines[0] ?? ""} ${second.trimEnd()}…`;
}

const blockHeight = (f: number, lines: 1 | 2): number =>
  (STONE_TEXT.dateLine + STONE_TEXT.gap + (lines === 2 ? 2 * STONE_TEXT.wrapLine : STONE_TEXT.intentLine)) * f;

/** The lowest point of the crown's outline between x0 and x1 (face units; y grows down). */
export function crownTopBetween(outline: readonly Point[], x0: number, x1: number): number {
  const top = outline.slice(1, outline.length - 3); // from the left shoulder over the crown to the right shoulder
  let low = -Infinity;
  for (let i = 0; i + 1 < top.length; i++) {
    const [ax, ay] = top[i] ?? [0, 0];
    const [bx, by] = top[i + 1] ?? [0, 0];
    const lo = Math.min(ax, bx), hi = Math.max(ax, bx);
    if (hi < x0 || lo > x1) continue;
    const at = (x: number): number => (bx === ax ? Math.max(ay, by) : ay + ((x - ax) / (bx - ax)) * (by - ay));
    low = Math.max(low, at(Math.max(lo, x0)), at(Math.min(hi, x1)));
  }
  return low === -Infinity ? 0 : low;
}

/**
 * The writable area of a face (R1.1, R1.2, D2): below the crown's outline at the ends of the widest date at the text factor f plus
 * 6k, above the foot less 8k, inset 4k at each side.
 */
export function writable(face: StoneFace, f = face.f ?? 1): Rect {
  const { k, rect } = face;
  const half = Math.min(rect.w / 2 - STONE_TEXT.dateSide * k, (DATE_EM * STONE_TEXT.dateSize * f) / 2);
  const top = crownTopBetween(stoneOutline(face), rect.w / 2 - half, rect.w / 2 + half) + STONE_TEXT.top * k;
  const bottom = rect.h - STONE_TEXT.bottom * k;
  return { x: STONE_TEXT.side * k, y: top, w: rect.w - 2 * STONE_TEXT.side * k, h: bottom - top };
}

/** Where the text goes on a face, at which size and on how many intent lines (R1 as corrected 2026-11-25). Face units. */
export interface StoneTextLayout {
  /** The intent lines' box. */
  readonly x: number;
  readonly w: number;
  /** The date line's box, centred on the same axis. */
  readonly dateX: number;
  readonly dateW: number;
  /** Top of the date line. */
  readonly y: number;
  /** 1: the whole intent on one line; 2: wrapped at word boundaries onto two lines, the second ending in an ellipsis when needed. */
  readonly lines: 1 | 2;
  /** The block's height: the date, the gap and the intent lines. */
  readonly h: number;
  /** The text factor f (1 to k): the date is 20f, the intent 18f (one line) or 15.75f (wrapped). */
  readonly f: number;
  /** The intent's size in room units. */
  readonly size: number;
  /** True only when one word is wider than the line at the smallest size: then, and only then, the word may break inside. */
  readonly breakWord: boolean;
  /** The text the face shows: the intent, or on two lines the part that fits them ending in an ellipsis (`clampIntent`). */
  readonly shown: string;
}

/** The largest f (1 to k) at which the intent's longest word fits one line, and the lines the intent then takes. */
function textPlan(intent: string, width: number, k: number, cap = k): { f: number; lines: 1 | 2; breakWord: boolean } {
  const longest = Math.max(...wordsOf(intent).map((w) => textWidth(w, STONE_TEXT.intentSize)));
  const f = Math.max(1, Math.min(cap, longest > 0 ? width / longest : cap));
  if (fitsOneLine(intent, width, STONE_TEXT.intentSize * f)) return { f, lines: 1, breakWord: false };
  const breakWord = Math.max(...wordsOf(intent).map((w) => textWidth(w, STONE_TEXT.wrapSize))) > width + 1e-9;
  return { f, lines: 2, breakWord };
}

export function stoneText(face: StoneFace, intent: string): StoneTextLayout {
  const k = face.k, width = face.rect.w - 2 * STONE_TEXT.side * k;
  const { f, lines, breakWord } = textPlan(intent, width, k, face.f ?? k);
  const area = writable(face, f);
  const h = blockHeight(f, lines);
  const dateX = STONE_TEXT.dateSide * k;
  return {
    x: area.x, w: area.w, dateX, dateW: face.rect.w - 2 * dateX, y: area.y + (area.h - h) / 2, lines, h, f,
    size: (lines === 2 ? STONE_TEXT.wrapSize : STONE_TEXT.intentSize) * f, breakWord,
    shown: lines === 2 ? clampIntent(intent, area.w, STONE_TEXT.wrapSize * f) : intent,
  };
}

/** How far a crack keeps from the stone text's glyphs, and how far the face texture is shifted down (its 2 to 3 unit edge line). */
export const CRACK_CLEAR = 2;
export const CRACK_SHIFT = 3;
/**
 * The crack drawn on a face (owner correction, Batch 1 round 6), in face units: under the crown's edge across its width, ending
 * CRACK_CLEAR above the date's glyphs (whose 20f text stands 1f above its 18f line box) after the texture's shift; null for the
 * crown without a crack, or where less than 4k of room is left.
 */
export function stoneCrack(face: StoneFace, text: StoneTextLayout): Rect | null {
  if (face.crown === 2) return null;
  const { rect: { w, h }, k } = face;
  const [fx, fw, fh] = face.crown === 0 ? [0.78, 0.17, 0.17] : [0.1, 0.12, 0.3];
  const x = fx * w, cw = fw * w, top = crownTopBetween(stoneOutline(face), x, x + cw) + 0.5 * k;
  const [glyphTop, glyphBottom] = crackBand(text);
  // Under the crown where there is room, else below the text, above the ground line; shortened to fit, and dropped under 4k.
  const above = glyphTop - CRACK_CLEAR - CRACK_SHIFT - top;
  if (above >= 4 * k) return { x, y: top, w: cw, h: Math.min(fh * h, above) };
  const from = glyphBottom + CRACK_CLEAR, below = h - 2 * k - CRACK_SHIFT - from;
  return below >= 4 * k ? { x, y: from, w: cw, h: Math.min(fh * h, below) } : null;
}
/** The band the stone text's glyphs take, in face units: the date's 20f text stands 1f above its line, the intent's descenders 0.5f below. */
export const crackBand = (text: StoneTextLayout): readonly [number, number] => [text.y - text.f, text.y + text.h + 0.5 * text.f];

/** The face before it is fitted (the hash pattern of ghosts-and-graveyard, every number times k). */
function rawFace(id: string, hit: Rect, back: boolean, k: number): StoneFace {
  let hash = 2166136261;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x21f0aaad);
  hash = (hash ^ (hash >>> 15)) >>> 0;
  const w = ((back ? 70 : 76) + (hash % (back ? 19 : 21))) * k;
  const h = (back ? 54 + ((hash >>> 8) % 17) : 60 + ((hash >>> 8) % 15)) * k;
  const dx = (((hash >>> 16) & 1) === 0 ? -8 : 8) * k;
  const dy = (((hash >>> 25) % 11) - 5) * k;
  const x = hit.x + clamp((hit.w - w) / 2 + dx, 0, hit.w - w - 2 * k);
  const y = hit.y + hit.h - h - clamp(5 * k - dy, 0, Math.min(10 * k, hit.h - h));
  const crown = (hash >>> 5) % 3;
  const lean = ([-4, -3, 0, 3, 4][(hash >>> 20) % 5] ?? 0) * k;
  const shoulder = ((crown === 2 ? 5 : crown === 1 ? 19 : 13) + ((hash >>> 12) % 4)) * k;
  return { rect: { x, y, w, h }, crown, lean, shoulder, k, chip: true };
}

/** Whether the text of an intent fits the face's writable area at its factor (R1.1 as amended). */
export const fitsText = (face: StoneFace, intent = ""): boolean => {
  const t = stoneText(face, intent);
  return writable(face, t.f).h >= t.h - 1e-9;
};

/**
 * A stone's face (night-and-graveyard D2 and owner correction 1): the ghosts-and-graveyard hash pattern scaled by k, fitted to its
 * intent's text. For the largest text factor f the intent allows, then smaller ones in steps of 0.05: the crown is lowered in steps of
 * half a unit (times k) as far as the date and one line need (then the chip goes); for two lines the face then grows upward in steps of
 * half a unit, up to its range's tallest (70k in the back row, 74k in the front) within the hit rectangle, and only then is the crown
 * lowered further. At f = 1 every face fits the date and two wrapped lines.
 */
export function stoneFace(id: string, hit: Rect, back: boolean, k = 1, intent = ""): StoneFace {
  const raw = rawFace(id, hit, back, k);
  const top = Math.min(hit.h, (back ? 70 : 74) * k);
  const start = textPlan(intent, raw.rect.w - 2 * STONE_TEXT.side * k, k).f;
  for (let f = start; ; f = Math.max(1, f - 0.05)) {
    let face: StoneFace = { ...raw, f };
    // Decision 3b: the crown comes down only as far as the date and one intent line need.
    const oneLine = (fc: StoneFace): boolean => writable(fc, f).h >= blockHeight(f, 1) - 1e-9;
    while (!oneLine(face) && face.shoulder > 0) face = { ...face, shoulder: Math.max(0, face.shoulder - 0.5 * k) };
    if (!oneLine(face)) face = { ...face, chip: false };
    // Correction 1: more lines first grow the face, keeping its crown (so the stones stay unlike one another), then lower the crown.
    while (!fitsText(face, intent) && face.rect.h < top - 1e-9) {
      const h = Math.min(top, face.rect.h + 0.5 * k), bottom = face.rect.y + face.rect.h;
      face = { ...face, rect: { ...face.rect, y: Math.max(hit.y, bottom - h), h } };
    }
    while (!fitsText(face, intent) && face.shoulder > 0) face = { ...face, shoulder: Math.max(0, face.shoulder - 0.5 * k) };
    if (!fitsText(face, intent)) face = { ...face, chip: false };
    if (fitsText(face, intent) || f <= 1) return face;
  }
}

/** Whether `stoneFace` changed the face's shape to fit the text (reported by the tests). */
export const faceFitted = (id: string, hit: Rect, back: boolean, k = 1, intent = ""): boolean => {
  const raw = rawFace(id, hit, back, k), fitted = stoneFace(id, hit, back, k, intent);
  return raw.shoulder !== fitted.shoulder || raw.chip !== fitted.chip || raw.rect.h !== fitted.rect.h;
};
/** Top of Day_Shelf row r: rows are 74 high with a 10 gap (L7, D14). */
export function shelfRowY(r: number): number {
  return 505 + 84 * r;
}

/** The real-text date label at the start of shelf row r (L7). */
export function dateLabelRect(r: number): Rect {
  return { x: 20, y: shelfRowY(r), w: 80, h: 74 };
}

/** Stub j of shelf row r: 74 by 74, pitch 84, 14 units right of the date label (L7, R4.13, D14). */
export function stubRect(r: number, j: number): Rect {
  return { x: 114 + 84 * j, y: shelfRowY(r), w: 74, h: 74 };
}

/** The least gap between the stand's right edge and the "+n more" text, in units (owner correction after deployment, 2026-11-26). */
export const MORE_GAP = 12;

/** The "+n more" text at the end of shelf row r, MORE_GAP units right of the stand's edge (L7, L8: 100 units reserved, D14). */
export function moreRect(r: number): Rect {
  // One unit more than the least, so the browser's sub-pixel snapping of the text's start never takes it under MORE_GAP.
  return { x: STAND.x + STAND.w + MORE_GAP + 1, y: shelfRowY(r), w: 100, h: 74 };
}

/** Top of each Count_Line, one text line high, 14 units below the last row (L7, D14, D21). */
export const COUNT_LINE_Y = { stones: 429, shelf: 761 } as const;
/** Top of each empty-state line, one text line high, where the first row would be (L7). */
export const EMPTY_LINE_Y = { stones: 257, shelf: 505 } as const;

/** The largest Details_Card: 520 wide; 240 high holds the padding (24) and eight card lines of 27 (L9, D16, D21). */
export const CARD_MAX = { w: 520, h: 240 } as const;
/** The card stays inside the core, below its top edge and 10 units above the return control (L10, D16). */
export const CARD_BOUNDS = { top: 215, bottom: 795, left: 20, right: 580 } as const;
/** The card's rim in the backdrop's colour, which hides what its rounded corners would leave showing of a covered line (D16). */
export const CARD_RIM_PX = 4;
/**
 * The gap between the card and its item, in units (owner correction after deployment, 2026-11-26: it was 17, the ring and rim
 * clearance; the card now stands 8 units from its item's mound or stub, and may cover what lies under it).
 */
export const CARD_GAP = 8;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

/**
 * Where the card goes for an item, given the card's measured size in units (R2.16 as corrected 2026-11-26; `bounds` follow the
 * composition, R2.11). The size is clamped to CARD_MAX and never changed. The card is centred on its item and stands directly below
 * it, CARD_GAP units under `lowest` (a stone's mound bottom, a stub's bottom edge; default: the item's own bottom). Where that does
 * not fit within the bounds, it stands directly above, CARD_GAP units over the item's top. Only the sideways position is shifted,
 * as far as `bounds` need. It avoids nothing: it may cover labels, other stones, stubs and the stand.
 */
export function placeCard(
  item: Rect,
  size: { readonly w: number; readonly h: number },
  bounds: { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number } = CARD_BOUNDS,
  lowest: number = item.y + item.h,
): Rect {
  const w = clamp(size.w, 0, CARD_MAX.w);
  const h = clamp(size.h, 0, CARD_MAX.h);
  const x = clamp(item.x + item.w / 2 - w / 2, bounds.left, bounds.right - w);
  const below: Rect = { x, y: lowest + CARD_GAP, w, h };
  if (below.y >= bounds.top - 1e-9 && below.y + h <= bounds.bottom + 1e-9) return below;
  // No room below: directly above, kept inside the vertical bounds only when even that does not fit.
  const y = item.y - CARD_GAP - h;
  return { x, y: clamp(y, bounds.top, Math.max(bounds.top, bounds.bottom - h)), w, h };
}

/** The lowest point of a stone's mound (its deepest drawn y), where a card below the stone starts its gap (R2.16). */
export const moundLowest = (face: StoneFace): number => moundBelow(face).bottom;

// --- night-and-graveyard D1: sizing and layout (R2) -------------------------------------------------------------------

/** Which room framing the viewport uses, and the room-unit columns it shows (the visible field, D1). */
export interface Composition {
  readonly landscape: boolean;
  readonly x0: number;
  readonly x1: number;
  /** CSS px per room unit (the stage box's scale). */
  readonly scale: number;
}
/** The compact composition at 360 x 640: the stage is the field. */
export const COMPACT: Composition = { landscape: false, x0: 0, x1: 600, scale: 0.6 };

/** The composition of a viewport, from the interface's own layout rule and the stage box (pure numbers in). */
export function compositionFor(vw: number, vh: number): Composition {
  const stage = stageBox(vw, vh);
  const field = stage.ox / stage.scale;
  return { landscape: placeControls(vw, vh).landscapeScene, x0: -field, x1: 600 + field, scale: stage.scale };
}

/**
 * Every stone, its mound and its focus ring keep this far inside the visible field, in CSS px: 24 on landscape (owner correction 2,
 * round 4) and 6 on compact (owner decision A1, round 5).
 */
export const EDGE_PX = { landscape: 24, compact: 6 } as const;
export const edgePx = (comp: Composition): number => (comp.landscape ? EDGE_PX.landscape : EDGE_PX.compact);
/** How far the focus ring and its glow reach past an item's outline, in CSS px. */
export const RING_REACH_PX = 8;
/** How far a stone's drawing reaches past the side of its hit rectangle, in units: its mound (16k past the face) or its ring. */
export const stoneReach = (k: number, scale: number): number => Math.max(16 * k, RING_REACH_PX / scale);
/** The visible field less the edge, in units. */
const fieldInside = (comp: Composition): { lo: number; hi: number } => ({ lo: comp.x0 + edgePx(comp) / comp.scale, hi: comp.x1 - edgePx(comp) / comp.scale });

/**
 * The landscape rows from five stones (owner correction 2, round 4): the gap between neighbours in a row before the offsets, at most a
 * stone's width less both offsets (so the gap stays at most one stone width with them), and the front row half a pitch along. Null
 * when even the smallest gap would not keep every stone's drawing inside the field.
 */
function landscapeGap(n: number, k: number, comp: Composition): number | null {
  const w = 100 * k, back = Math.ceil(n / 2), even = back === n - back, { lo, hi } = fieldInside(comp);
  const room = hi - lo - 2 * stoneReach(k, comp.scale);
  // The span: back*w + (back - 1)g, and with even rows half a pitch more, (w + g) / 2.
  const g = even ? (room - back * w - w / 2) / (back - 0.5) : (room - back * w) / (back - 1);
  return g >= MIN_STONE_GAP ? Math.min(w - 2 * OFFSET_MAX.dx, g) : null;
}

/**
 * k(n) of R2.1 (D1 as amended): compact 2.2, 1.7, 1.6, 1.45, 1.35, 1.35, then 1.0 (owner decision 4). Landscape (owner correction 2,
 * round 4): 2.2, then 1.7 for two to six stones and 1.5 from seven, lowered in steps of 0.05 only where the visible field is too narrow
 * for the rows. Two to four take 1.7 so that k stays non-increasing in n.
 */
export function stoneScale(n: number, comp: Composition): number {
  if (n <= 1) return 2.2;
  if (!comp.landscape) return n === 2 ? 1.7 : n === 3 ? 1.6 : n === 4 ? 1.45 : n <= 6 ? 1.35 : 1;
  if (n <= 4) return 1.7;
  for (let k = n <= 6 ? 1.7 : 1.5; k > 1; k = Math.round((k - 0.05) * 100) / 100) if (landscapeGap(n, k, comp) !== null) return k;
  return 1;
}

/**
 * The top of the first row of stones: 14 units below the Graveyard label line (215 + 28), today's y. D1's 251 left the 6 px focus
 * ring within 2 px of the label's text at scale 0.6 (ghosts-and-graveyard D14), so the first row stays at 257.
 */
export const FIRST_ROW_Y = 257;
/** The vertical gap between the two rows from five stones (D1), and between the two rows of four on compact. */
export const ROW_GAP = { many: 20, four: 30 } as const;
/** The largest per-stone offset (R2.5): dy in [0, 8] for the back row and [-8, 8] for the front row. */
export const OFFSET_MAX = { dx: 12, dy: 8 } as const;
/** The smallest gap between two neighbouring stones in a row, offsets applied (R2.5, D1). */
export const MIN_STONE_GAP = 4;
/** The compact stage columns (R2.15). */
export const COLUMNS = { left: 20, right: 580 } as const;

const rowAt = (count: number, w: number, h: number, y: number, centre: number, gap: number): Rect[] => {
  const span = count * w + (count - 1) * gap;
  return Array.from({ length: count }, (_, i) => ({ x: centre - span / 2 + i * (w + gap), y, w, h }));
};

/** Stone hit rectangles before the per-stone offsets, in reading order (back row first, left to right). */
export function stoneRows(n: number, comp: Composition): Rect[][] {
  if (n <= 0) return [];
  const k = stoneScale(n, comp);
  const w = 100 * k, h = 74 * k, y = FIRST_ROW_Y;
  const centre = (comp.x0 + comp.x1) / 2;
  if (n === 1) return [[{ x: 300 - w / 2, y, w, h }]];
  if (n <= 4) {
    if (comp.landscape) {
      const free = comp.x1 - comp.x0 - 2 * 60 * k - n * w;
      return [rowAt(n, w, h, y, centre, Math.min(w, free / (n - 1)))];
    }
    if (n === 4) return [rowAt(2, w, h, y, 285, 60), rowAt(2, w, h, y + h + ROW_GAP.four, 315, 60)];
    if (n === 2) return [rowAt(2, w, h, y, 300, 60)];
    // n = 3 (owner decision A1, round 5): 40-unit gaps, narrowed (k kept) only as far as the 6 px edge needs for the outer mounds.
    const { lo, hi } = fieldInside(comp), reach = stoneReach(k, comp.scale);
    const room = Math.min(COLUMNS.right, hi - reach) - Math.max(COLUMNS.left, lo + reach);
    return [rowAt(3, w, h, y, 300, Math.max(MIN_STONE_GAP, Math.min(40, (room - 3 * w) / 2)))];
  }
  const back = Math.ceil(n / 2), front = n - back, yFront = y + h + ROW_GAP.many;
  if (comp.landscape) {
    // Owner correction 2, round 4: a gap of at most one stone width, the two rows centred as one group, the front row half a pitch on.
    const g = landscapeGap(n, k, comp) ?? MIN_STONE_GAP, p = w + g;
    const x = (comp.x0 + comp.x1) / 2 - (back * w + (back - 1) * g + (back === front ? p / 2 : 0)) / 2;
    const row = (count: number, x0: number, yy: number): Rect[] => Array.from({ length: count }, (_, i) => ({ x: x0 + i * p, y: yy, w, h }));
    return [row(back, x, y), row(front, x + p / 2, yFront)];
  }
  // Compact: the columns, narrowed so that each stone's drawing keeps EDGE_PX inside the field where the gaps allow.
  const { lo, hi } = fieldInside(comp), reach = stoneReach(k, comp.scale);
  const span = Math.min(COLUMNS.right, hi - reach) - Math.max(COLUMNS.left, lo + reach);
  const gapFor = (m: number): number => (k === 1 ? 10 : Math.min(w, Math.max(MIN_STONE_GAP, (span - m * w) / (m - 1))));
  return [rowAt(back, w, h, y, 300, gapFor(back)), rowAt(front, w, h, yFront, 300, gapFor(front))];
}

function idHash(id: string): number {
  let hash = 2246822519;
  for (const c of id) hash = Math.imul(hash ^ c.charCodeAt(0), 3266489917);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 668265263);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/**
 * The stones' hit rectangles (R2.3 to R2.5, R2.15): the rows of `stoneRows`, and from five stones a deterministic offset per id,
 * clamped so that no gap in a row falls below 4 units, no stone leaves the columns (compact) or the field (landscape), the back row
 * never rises into the label clearance, and the front row keeps 8 units above the stones' Count_Line when it is drawn.
 */
export function stoneLayout(ids: readonly string[], comp: Composition, countLine: boolean): { readonly k: number; readonly rects: Rect[] } {
  const n = ids.length;
  const rows = stoneRows(n, comp);
  const k = stoneScale(n, comp);
  if (n < 5) return { k, rects: rows.flat() };
  // The offsets keep each stone's drawing EDGE_PX inside the field (owner correction 2, round 4), and compact stones in the columns.
  const { lo, hi } = fieldInside(comp), reach = stoneReach(k, comp.scale);
  const left = comp.landscape ? lo + reach : Math.max(COLUMNS.left, lo + reach), right = comp.landscape ? hi - reach : Math.min(COLUMNS.right, hi - reach);
  const rects: Rect[] = [];
  let index = 0;
  rows.forEach((row, r) => {
    row.forEach((rect, i) => {
      const hash = idHash(ids[index++] ?? "");
      const prev = row[i - 1], next = row[i + 1];
      const roomL = prev === undefined ? rect.x - left : (rect.x - (prev.x + prev.w) - MIN_STONE_GAP) / 2;
      const roomR = next === undefined ? right - (rect.x + rect.w) : (next.x - (rect.x + rect.w) - MIN_STONE_GAP) / 2;
      const rawDx = (hash % (2 * OFFSET_MAX.dx + 1)) - OFFSET_MAX.dx;
      const rawDy = ((hash >>> 8) % (2 * OFFSET_MAX.dy + 1)) - OFFSET_MAX.dy;
      const dx = clamp(rawDx, -Math.max(0, roomL), Math.max(0, roomR));
      // Where the stones' Count_Line is drawn, the front row keeps its mound (9k below the face) 5 units above it (room-art Q50).
      const lowCap = countLine ? stonesCountY(n, comp) - 5 - 9 * k - (rect.y + rect.h) : OFFSET_MAX.dy;
      const dy = r === 0 ? clamp(Math.abs(rawDy), 0, OFFSET_MAX.dy) : clamp(rawDy, -OFFSET_MAX.dy, Math.max(-OFFSET_MAX.dy, Math.min(OFFSET_MAX.dy, lowCap)));
      rects.push({ x: rect.x + dx, y: rect.y + dy, w: rect.w, h: rect.h });
    });
  });
  return { k, rects };
}

/** The lowest a stone of n can reach, offsets included (the shelf block's shift is fixed per n, not per id). */
export function stonesBottom(n: number, comp: Composition): number {
  const rows = stoneRows(n, comp);
  const last = rows.at(-1)?.[0];
  if (last === undefined) return EMPTY_LINE_Y.stones + TEXT_LINE_H;
  return last.y + last.h + (n >= 5 ? OFFSET_MAX.dy : 0);
}

/** Where the stones' Count_Line goes when it is drawn: today's y, or lower so the front row's mound keeps 5 units above it (Q50). */
export function stonesCountY(n: number, comp: Composition): number {
  const last = stoneRows(n, comp).at(-1)?.[0];
  if (last === undefined) return COUNT_LINE_Y.stones;
  return Math.max(COUNT_LINE_Y.stones, last.y + last.h + 9 * stoneScale(n, comp) + 5);
}

/** The gap between the stones' Count_Line and the Shelf label (owner correction 3, round 4; it was 6). */
export const COUNT_TO_SHELF = 16;

/**
 * How far the shelf block (its label, three rows, Count_Line and empty line) moves down from today's place so that its label keeps
 * TEXT_GAP below the lowest stone and clear of that stone's mound, 9k below it, or, with the stones' Count_Line drawn, today's 6 units
 * below that line (owner decision 4: moved down only as far as the scaled stones need).
 */
export function shelfShift(n: number, comp: Composition, countLine = false): number {
  const k = stoneScale(n, comp);
  const top = countLine ? stonesCountY(n, comp) + TEXT_LINE_H + COUNT_TO_SHELF : stonesBottom(n, comp) + Math.max(TEXT_GAP, 9 * k + 1);
  return Math.max(0, top - LABEL_Y.shelf);
}

/** The floor line: the view and its controls end above it. */
export const FLOOR_Y = 900;

/** The stand and what stands around it, in units (R2.7, R2.8, R2.14 and owner corrections 3 and 4, round 4). */
export interface ShelfFrame {
  readonly shift: number;
  /** Boards drawn: one per day shown, and one for an empty shelf. */
  readonly tiers: number;
  /** The back panel's top, the lowest board's front edge, and the legs' end where the shadow lies. */
  readonly top: number;
  readonly low: number;
  readonly foot: number;
  /** The shelf Count_Line, and with no day the empty-state line, in the same place. */
  readonly count: Rect;
  /** The return control (R2.12). */
  readonly back: Rect;
}

/**
 * Where the stand ends and where the shelf's Count_Line and the return control go. The line stands 8 units below the shadow, with the
 * return control below it (at y 827.5 at the highest); where that passes the floor line, the return control stands at the line's left;
 * where that does too (landscape only), the line stands right of the stand on the lowest board's baseline and the return control
 * under the last date label.
 */
export function shelfFrame(n: number, comp: Composition, stonesCount: boolean, days: number): ShelfFrame {
  const shift = shelfShift(n, comp, stonesCount), tiers = Math.max(1, Math.min(3, days));
  const lastY = shelfRowY(tiers - 1) + shift, low = lastY + 81, foot = low + STAND.legDrop, y = foot + STAND.shadowRy + 8;
  const frame = { shift, tiers, top: shelfRowY(0) + shift - 6, low, foot };
  const back = (yy: number, x: number = DOOR_RECT.x): Rect => ({ x, y: yy, w: 80, h: 40 });
  // Owner decision A3, round 5: the return control ends BACK_CLEAR above the bottom band.
  const lowest = FLOOR_Y - BACK_CLEAR - 40;
  if (Math.max(827.5, y + TEXT_LINE_H + TEXT_GAP) <= lowest) return { ...frame, count: { x: 20, y, w: 560, h: TEXT_LINE_H }, back: back(Math.max(827.5, y + TEXT_LINE_H + TEXT_GAP)) };
  if (y <= lowest || !comp.landscape) return { ...frame, count: { x: 114, y: y + 6, w: 466, h: TEXT_LINE_H }, back: back(y) };
  // Landscape, too short below the stand: the line right of the stand on the lowest board's baseline, the return control left of
  // the date labels, BACK_CLEAR from them, its foot level with the last row's.
  const x = moreRect(0).x + moreRect(0).w + TEXT_GAP;
  return { ...frame, count: { x, y: lastY + 74 - TEXT_LINE_H, w: Math.min(560, comp.x1 - 20 - x), h: TEXT_LINE_H }, back: back(lastY + 34, dateLabelRect(0).x - BACK_CLEAR - 80) };
}

/** The return control's clearance from the stand's legs, shadow and date labels, and from the bottom band (owner decision A3). */
export const BACK_CLEAR = 12;

/** The card's bounds (R2.11): the stage columns on compact, the visible field less 20 on landscape. */
export function cardBounds(comp: Composition): { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number } {
  return comp.landscape ? { ...CARD_BOUNDS, left: comp.x0 + 20, right: comp.x1 - 20 } : CARD_BOUNDS;
}

/**
 * The stand's frame around the stub grid (R2.7, owner decision 4 and correction 3): the back, the boards' span and the legs' x, in
 * room units. The legs end `legDrop` below the lowest board in use (its front edge, row y + 81), where the shadow lies.
 */
export const STAND = { x: 106, w: 348, legW: 10, legInset: 6, legDrop: 24, shadowRx: 168, shadowRy: 6, boardX: 109, boardW: 344 } as const;
