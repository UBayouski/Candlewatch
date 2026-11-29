// What the graveyard view puts where (ghosts-and-graveyard design 4.3, L7, R4, R7, R8). Pure: the output of `visibleHistory` in,
// a plan of rectangles, texts and navigation ids out. The DOM layer (view-dom.ts) only turns the plan into elements.
import type { Indexed } from "./days";
import { formatCarvedDate } from "./days";
import type { NavLayout } from "./focus";
import { COMPACT, COUNT_LINE_Y, EMPTY_LINE_Y, LABEL_Y, cardBounds, dateLabelRect, moreRect, shelfFrame, stoneFace, stoneLayout, stonesCountY, stoneText, stubRect } from "./geometry";
import type { Composition, Rect, ShelfFrame, StoneFace, StoneTextLayout } from "./geometry";
import { cardLines, daysCountLine, itemName, moreText, stoneIntent, stonesCountLine } from "./text";
import type { VisibleHistory } from "./visible";

/** One Stone or Stub: the element id, its rectangle in room units, its accessible name and its five description lines (R7.1 to R7.4). */
export interface PlacedItem {
  readonly item: Indexed;
  readonly id: string;
  readonly rect: Rect;
  readonly name: string;
  readonly lines: readonly string[];
}

export interface PlacedStone extends PlacedItem {
  /** The Carved_Date and the intent shown on the face (R4.2, R4.3). */
  readonly date: string;
  readonly intent: string;
  readonly face: StoneFace;
  /** Where the date and the intent go on the face, and how many intent lines (R1, D2). */
  readonly text: StoneTextLayout;
}

export interface ShelfRowPlan {
  readonly dayKey: string;
  /** The real-text date label at the start of the row (R4.5). */
  readonly label: string;
  readonly labelRect: Rect;
  readonly stubs: readonly PlacedItem[];
  /** "+n more" and where it goes, or null when no stub of the day is hidden (R8.5). */
  readonly more: { readonly text: string; readonly rect: Rect } | null;
}

export interface ViewPlan {
  readonly stones: readonly PlacedStone[];
  readonly rows: readonly ShelfRowPlan[];
  /** Count_Lines: null when nothing is hidden (R8.8 to R8.10). */
  readonly stonesCount: string | null;
  readonly daysCount: string | null;
  /** The ids in Group order, for `tabStops` and `navigate` (R6). */
  readonly layout: NavLayout;
  /** The stones' scale factor k (R2.1) and the shelf block's downward shift in room units (D1). */
  readonly k: number;
  readonly shift: number;
  /** The y of each text line of the view, after the shift (L7, D1). */
  readonly lines: { readonly stonesLabel: number; readonly shelfLabel: number; readonly stonesCount: number; readonly shelfCount: number; readonly stonesEmpty: number; readonly shelfEmpty: number };
  /** The stand, the shelf's Count_Line (or empty-state line) and the return control (R2.7, R2.12, owner corrections 3 and 4). */
  readonly frame: ShelfFrame;
  /** The return control (R2.12) and the card's bounds (R2.11). */
  readonly back: Rect;
  readonly cardBounds: { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number };
}

const placed = (item: Indexed, rect: Rect): PlacedItem => ({ item, id: item.id, rect, name: itemName(item), lines: cardLines(item) });

/** One shelf rectangle moved down by the block's shift. */
const down = (r: Rect, d: number): Rect => ({ ...r, y: r.y + d });

/**
 * The stones by `stoneLayout` for the composition (R2.1 to R2.5, R2.15), each with its scaled face and text layout (R1, D2); the
 * shelf block (label, rows, Count_Line, empty line) moved down by `shelfShift` (D1 as amended); the return control below it.
 */
export function planView(visible: VisibleHistory, comp: Composition = COMPACT): ViewPlan {
  const stonesCount = stonesCountLine(visible.hiddenStones);
  const { k, rects } = stoneLayout(visible.stones.map((s) => s.id), comp, stonesCount !== null);
  const backRow = Math.ceil(visible.stones.length / 2);
  const stones = visible.stones.map((item, i): PlacedStone => {
    const rect = rects[i] ?? { x: 0, y: 0, w: 0, h: 0 };
    const intent = stoneIntent(item.entry);
    // From five stones the back row is the smaller, higher one (R2.5); fewer stones stand in one front-sized row.
    const face = stoneFace(item.id, rect, visible.stones.length >= 5 && i < backRow, k, intent);
    return { ...placed(item, rect), date: formatCarvedDate(item.dayKey), intent, face, text: stoneText(face, intent) };
  });
  const frame = shelfFrame(visible.stones.length, comp, stonesCount !== null, visible.shelves.length), d = frame.shift;
  const rows = visible.shelves.map((shelf, r): ShelfRowPlan => {
    const text = moreText(shelf.hiddenStubs);
    return {
      dayKey: shelf.dayKey,
      label: formatCarvedDate(shelf.dayKey),
      labelRect: down(dateLabelRect(r), d),
      stubs: shelf.stubs.map((item, j) => placed(item, down(stubRect(r, j), d))),
      more: text === null ? null : { text, rect: down(moreRect(r), d) },
    };
  });
  return {
    stones,
    rows,
    stonesCount,
    daysCount: daysCountLine(visible.hiddenDays),
    layout: { graveyard: stones.map((s) => s.id), shelf: rows.map((row) => row.stubs.map((s) => s.id)) },
    k,
    shift: d,
    lines: {
      stonesLabel: LABEL_Y.stones,
      shelfLabel: LABEL_Y.shelf + d,
      stonesCount: stonesCount === null ? COUNT_LINE_Y.stones : stonesCountY(visible.stones.length, comp),
      shelfCount: frame.count.y,
      stonesEmpty: EMPTY_LINE_Y.stones,
      shelfEmpty: frame.count.y,
    },
    frame,
    back: frame.back,
    cardBounds: cardBounds(comp),
  };
}