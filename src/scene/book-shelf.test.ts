// The book shelf and the cobweb (room-furniture R5, D3): sizes, lean, stance on the board, tokens, still setting, forced colours, both compositions.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOOK_SHELF_LANDSCAPE_GUARD, DOOR_RECT, KEEP_CLEAR_COLUMN_UNITS, KEEP_CLEAR_WINDOW_UNITS, LANDSCAPE_COLUMN_GUARD } from "../ui/layout";
import { BOOK_SHELF, BOOK_SHELF_WIDE, BOOK_SHELF_WIDE_DRAWN, BOOK_SHELF_WIDE_SCALE, COBWEB, LANDSCAPE_WINDOW, SHELF, SPIDER, SPINES } from "./constants";
import { bookCorners, cobwebPaths, ROOM_SVG, wideBookCorners } from "./room";

type Pt = readonly [number, number];
type R = { x: number; y: number; w: number; h: number };
const CSS = readFileSync(new URL("./scene.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const RECT: R = { x: BOOK_SHELF.x, y: BOOK_SHELF.y, w: BOOK_SHELF.w, h: BOOK_SHELF.h };
// Task 15 (owner correction, 2026-11-28): the landscape shelf is drawn 1.3 times larger about its bottom-left corner (444, 577).
const K = BOOK_SHELF_WIDE_SCALE;
const LAND: R = { x: BOOK_SHELF_WIDE_DRAWN.x, y: BOOK_SHELF_WIDE_DRAWN.y, w: BOOK_SHELF_WIDE_DRAWN.w, h: BOOK_SHELF_WIDE_DRAWN.h };
const CORNER: Pt = [BOOK_SHELF_WIDE.x, BOOK_SHELF_WIDE.y + BOOK_SHELF_WIDE.h];
const grow = (p: Pt): Pt => [CORNER[0] + (p[0] - CORNER[0]) * K, CORNER[1] + (p[1] - CORNER[1]) * K];
const get = <T>(list: readonly T[], i: number): T => {
  const v = list[i];
  if (v === undefined) throw new RangeError(`no item ${i}`);
  return v;
};
const apart = (a: R, b: R): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const box = (pts: readonly Pt[]): R => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const within = (inner: R, outer: R): boolean => inner.x >= outer.x - 1e-6 && inner.y >= outer.y - 1e-6 && inner.x + inner.w <= outer.x + outer.w + 1e-6 && inner.y + inner.h <= outer.y + outer.h + 1e-6;
const nums = (d: string): number[] => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const attr = (cls: string): string => new RegExp(`class="${cls}" d="([^"]+)"`).exec(ROOM_SVG)?.[1] ?? "";
const group = (cls: string): string => {
  const start = ROOM_SVG.search(new RegExp(`<g class="${cls}"[ >]`)), end = ROOM_SVG.indexOf("</g>", start);
  return start < 0 ? "" : ROOM_SVG.slice(start, end + 4);
};
const rules = (sel: string): string => CSS.split("}").filter((r) => (r.split("{")[0] ?? "").includes(sel)).join("}");
const SHELF_CLASSES = ["bs-top", "bs-front", "bs-iron", "bk-1", "bk-2", "bk-3", "bk-4", "bk-5", "bk-band", "bkw-band", "bkw-band-dark", "web-spokes", "web-rings"];
const isFlat = (b: object): boolean => "flat" in b;
const UPRIGHT = BOOK_SHELF.books.map((b, i) => [b, i] as const).filter(([b]) => !isFlat(b)).map(([, i]) => i);
const FLAT = BOOK_SHELF.books.map((b, i) => [b, i] as const).filter(([b]) => isFlat(b)).map(([, i]) => i);

// Every drawn point of the book shelf, in compact room units.
const PIECES: Record<string, readonly Pt[]> = (() => {
  const { base, boardX, boardW, bracketX, bracketW } = BOOK_SHELF;
  const out: Record<string, readonly Pt[]> = {
    "bs-top": [[boardX, base], [boardX + boardW, base + 3]],
    "bs-front": [[boardX, base + 3], [boardX + boardW, base + 9]],
    "bs-iron": bracketX.flatMap((bx): Pt[] => [[bx, base + 9], [bx + bracketW, base + 15]]),
  };
  BOOK_SHELF.books.forEach((_, i) => { out[`book-${i}`] = bookCorners(i).body; if (bookCorners(i).band.length > 0) out[`band-${i}`] = bookCorners(i).band; });
  return out;
})();
const piece = (name: string): R => box(PIECES[name] ?? []);

// Owner correction, 2026-11-28 (task 14.3, R5.13): the tallest book is at most a quarter of the Door's height; four or five upright books of
// clearly different heights and widths plus one lying flat. The compact shelf has four upright books (no spare width for a fifth); the
// landscape shelf has five.
const MAX_BOOK = DOOR_RECT.h / 4;
describe("book sizes and spine bands (R5.3, R5.13)", () => {
  it("has four upright books and one lying flat in the compact shelf, none taller than a quarter of the Door (60)", () => {
    expect(MAX_BOOK).toBe(60);
    expect(UPRIGHT).toHaveLength(4);
    expect(FLAT).toHaveLength(1);
    expect(Math.max(...BOOK_SHELF.books.map((b) => b.h))).toBeLessThanOrEqual(MAX_BOOK);
    const up = UPRIGHT.map((i) => get(BOOK_SHELF.books, i));
    expect(new Set(up.map((b) => b.h)).size, "different heights").toBe(up.length);
    expect(new Set(up.map((b) => b.w)).size, "different widths").toBe(up.length);
    expect(Math.max(...up.map((b) => b.h)) - Math.min(...up.map((b) => b.h)), "clearly different heights").toBeGreaterThanOrEqual(12);
    for (const i of FLAT) {
      const f = get(BOOK_SHELF.books, i);
      expect(f.w, "the flat book is wider than tall").toBeGreaterThan(f.h * 1.5);
    }
    expect(new Set(BOOK_SHELF.books.map((b) => b.colour)).size, "five different colours").toBe(5);
  });
  it("has five upright books and one lying flat in the landscape shelf, none taller than 60 before the 1.3 scale, 78 drawn", () => {
    const books = BOOK_SHELF_WIDE.books, up = books.filter((b) => !isFlat(b)), flat = books.filter(isFlat);
    expect(up).toHaveLength(5);
    expect(flat).toHaveLength(1);
    expect(Math.max(...books.map((b) => b.h))).toBeLessThanOrEqual(MAX_BOOK);
    expect(K, "the scale factor (task 15)").toBe(1.3);
    expect(Math.max(...books.map((b) => b.h)) * K, "the tallest drawn book").toBeCloseTo(78, 6);
    const drawnTop = Math.min(...BOOK_SHELF_WIDE.books.flatMap((_, i) => wideBookCorners(i).map(grow)).map((p) => p[1]));
    expect(drawnTop, "the tallest book's top is the shelf's top").toBeCloseTo(LAND.y, 6);
    expect(new Set(up.map((b) => b.h)).size, "different heights").toBe(5);
    expect(new Set(up.map((b) => b.w)).size, "different widths").toBe(5);
    expect(Math.max(...up.map((b) => b.h)) - Math.min(...up.map((b) => b.h))).toBeGreaterThanOrEqual(18);
    for (const f of flat) expect(f.w).toBeGreaterThan(f.h * 2);
    expect(new Set(books.map((b) => b.colour)).size, "colours of five tokens at least").toBeGreaterThanOrEqual(5);
  });
  it("scales the board and brackets with the books: unscaled the board is 104 wide, the brackets 10 high, the front 8; drawn 1.3 times that", () => {
    expect(BOOK_SHELF_WIDE.boardW).toBeLessThanOrEqual(104);
    expect(BOOK_SHELF_WIDE.bracketH).toBeLessThanOrEqual(10);
    expect(BOOK_SHELF_WIDE.frontH).toBeLessThanOrEqual(8);
    expect(LAND.h, "the whole shelf is 81 times 1.3 high").toBeCloseTo(105.3, 6);
    expect(LAND.w, "and 108 times 1.3 wide").toBeCloseTo(140.4, 6);
    expect(group("bookshelf-wide")).toContain("scale(1.3)");
  });
  it("gives every upright compact book a spine band, 4 high, inside its own body, and the flat book none", () => {
    expect(BOOK_SHELF.bandH).toBe(4);
    for (const i of UPRIGHT) {
      expect(within(piece(`band-${i}`), piece(`book-${i}`)), `band ${i}`).toBe(true);
      expect(piece(`band-${i}`).h).toBeGreaterThanOrEqual(BOOK_SHELF.bandH);
    }
    for (const i of FLAT) expect(bookCorners(i).band).toHaveLength(0);
    expect(attr("bk-band").match(/M/g)).toHaveLength(4);
  });
  it("draws no jar, cork or cup any more (the jar and cork gave way to the books, task 14.3)", () => {
    expect("jar" in BOOK_SHELF).toBe(false);
    expect("cup" in BOOK_SHELF).toBe(false);
    expect(ROOM_SVG).not.toContain("bs-jar");
    expect(ROOM_SVG).not.toContain("bs-cork");
    expect(ROOM_SVG).not.toContain("bs-cup");
  });
});

describe("stance on the board and the shelf rectangle (R5.1, R5.2)", () => {
  it("is {103, 284, 57, 64} compact and {444, 471.7, 140.4, 105.3} landscape (owner corrections, 2026-11-28, R5.13, R5.14, task 15)", () => {
    expect(RECT).toEqual({ x: 103, y: 284, w: 57, h: 64 });
    expect(LAND.x).toBe(444);
    expect(LAND.y).toBeCloseTo(471.7, 6);
    expect(LAND.w).toBeCloseTo(140.4, 6);
    expect(LAND.h).toBeCloseTo(105.3, 6);
    expect(LAND.y + LAND.h, "the bottom-left corner stays at (444, 577)").toBeCloseTo(577, 6);
  });
  it("ends at or before the candle keep-clear box's left edge (owner decision 2026-11-27)", () => {
    expect(RECT.x + RECT.w).toBeLessThanOrEqual(KEEP_CLEAR_COLUMN_UNITS.x);
    expect(box(Object.values(PIECES).flat()).x + box(Object.values(PIECES).flat()).w).toBeLessThanOrEqual(KEEP_CLEAR_COLUMN_UNITS.x);
  });
  it("keeps every piece inside the rectangle, with the brackets ending at its bottom", () => {
    for (const name of Object.keys(PIECES)) expect(within(piece(name), RECT), name).toBe(true);
    expect(piece("bs-iron").y + piece("bs-iron").h).toBe(RECT.y + RECT.h);
  });
  it("stands the books on the board's top", () => {
    const base = BOOK_SHELF.base;
    BOOK_SHELF.books.forEach((_, i) => {
      const b = piece(`book-${i}`);
      expect(b.y + b.h, `book ${i}`).toBeCloseTo(base, 6);
      expect(b.x, `book ${i}`).toBeGreaterThanOrEqual(BOOK_SHELF.boardX);
      expect(b.x + b.w, `book ${i}`).toBeLessThanOrEqual(BOOK_SHELF.boardX + BOOK_SHELF.boardW);
    });
    expect(piece("bs-top").y).toBe(base);
  });
  it("keeps the books from overlapping each other", () => {
    const n = BOOK_SHELF.books.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) expect(apart(piece(`book-${i}`), piece(`book-${j}`)), `book ${i} and ${j}`).toBe(true);
    }
  });
  it("draws ten elements for the shelf and three for the web", () => {
    expect(group("bookshelf").match(/<(g|path)\b/g)).toHaveLength(10);
    expect(group("cobweb").match(/<(g|path)\b/g)).toHaveLength(3);
  });
});

describe("cobweb (R5.5)", () => {
  const { spokes, rings } = cobwebPaths();
  it("is two paths: five spokes of radius 70 into the room, and three rings", () => {
    expect(COBWEB.hub).toEqual({ x: 600, y: 266 });
    expect(COBWEB.landscapeHub).toEqual({ x: 620, y: 16 });
    expect(COBWEB.radius).toBe(70);
    expect(COBWEB.angles).toEqual([100, 120, 140, 160, 180]);
    expect(COBWEB.rings).toHaveLength(3);
    const v = nums(spokes);
    expect(v).toHaveLength(20);
    for (let k = 0; k < 5; k++) {
      const dx = get(v, 4 * k + 2) - 600, dy = get(v, 4 * k + 3) - 266;
      expect(v.slice(4 * k, 4 * k + 2)).toEqual([600, 266]);
      expect(Math.hypot(dx, dy)).toBeCloseTo(70, 1);
      expect(dx, `spoke ${k} leans into the room (left)`).toBeLessThanOrEqual(0);
      expect(dy, `spoke ${k} hangs down`).toBeGreaterThanOrEqual(0);
    }
  });
  it("draws three rings of four curved segments each", () => {
    expect(rings.match(/Q/g)).toHaveLength(12);
    expect(rings.match(/M/g)).toHaveLength(3);
    expect(nums(rings)).toHaveLength(3 * (2 + 4 * 4));
  });
  it("lies in x 530 to 600 and y 266 to 340 compact, inside the visible field and the web guard", () => {
    const all = nums(spokes + rings), pts: Pt[] = [];
    for (let i = 0; i < all.length; i += 2) pts.push([get(all, i), get(all, i + 1)]);
    const b = box(pts);
    expect(b.x).toBeGreaterThanOrEqual(530 - 1e-6);
    expect(b.x + b.w).toBeLessThanOrEqual(600);
    expect(b.y).toBeGreaterThanOrEqual(266);
    expect(b.y + b.h).toBeLessThanOrEqual(340);
  });
});

describe("clear of the other furniture in both compositions (R5.2, R5.6)", () => {
  const wideDrawn = box([
    ...BOOK_SHELF_WIDE.books.flatMap((_, i) => wideBookCorners(i)),
    [BOOK_SHELF_WIDE.boardX, BOOK_SHELF_WIDE.base], [BOOK_SHELF_WIDE.boardX + BOOK_SHELF_WIDE.boardW, BOOK_SHELF_WIDE.base + BOOK_SHELF_WIDE.topH + BOOK_SHELF_WIDE.frontH + BOOK_SHELF_WIDE.bracketH],
  ].map((p) => grow([p[0] as number, p[1] as number])));
  const drawn = box(Object.values(PIECES).flat());
  const stubShelf: R = { x: SHELF.x, y: SHELF.y, w: SHELF.w, h: SHELF.h };
  const stubLand: R = SHELF.landscape;
  const web: R = { x: 530, y: 266, w: 70, h: 74 };
  // The landscape web is the compact one scaled 1.5 about its hub (620, 16): x 515 to 620, y 16 to 127.
  const webLand: R = { x: 515, y: 16, w: 105, h: 111 };
  const win: R = KEEP_CLEAR_WINDOW_UNITS;
  const winLand: R = { x: LANDSCAPE_WINDOW.x, y: LANDSCAPE_WINDOW.y, w: LANDSCAPE_WINDOW.width, h: LANDSCAPE_WINDOW.height };
  const webLandInside = (): boolean => {
    const all = nums(cobwebPaths().spokes + cobwebPaths().rings), k = COBWEB.landscapeScale;
    for (let i = 0; i < all.length; i += 2) {
      const x = COBWEB.landscapeHub.x + k * (get(all, i) - COBWEB.hub.x), y = COBWEB.landscapeHub.y + k * (get(all, i + 1) - COBWEB.hub.y);
      if (y < 0 || x < 515 - 1e-6 || x > COBWEB.landscapeHub.x + 1e-6 || y > 127 + 1e-6) return false;
    }
    return true;
  };
  it("draws the landscape shelf as its own drawing inside {444, 471.7, 140.4, 105.3}, right of the candle's column guard (R5.13, R5.14)", () => {
    expect(within(wideDrawn, LAND)).toBe(true);
    expect(LAND.y + LAND.h, "bottom of the brackets").toBeCloseTo(BOOK_SHELF_WIDE.base + BOOK_SHELF_WIDE.topH + BOOK_SHELF_WIDE.frontH + BOOK_SHELF_WIDE.bracketH, 6);
    expect(BOOK_SHELF_LANDSCAPE_GUARD, "the guard keeps margins of at least 3 times 1.3 round the drawn shelf").toEqual({ x: 440, y: 467, w: 149, h: 114 });
    expect(LAND.x - BOOK_SHELF_LANDSCAPE_GUARD.x).toBeGreaterThanOrEqual(3 * K);
    expect(LAND.y - BOOK_SHELF_LANDSCAPE_GUARD.y).toBeGreaterThanOrEqual(3 * K - 1e-6);
    expect(BOOK_SHELF_LANDSCAPE_GUARD.x + BOOK_SHELF_LANDSCAPE_GUARD.w - (LAND.x + LAND.w)).toBeGreaterThanOrEqual(3 * K);
    expect(BOOK_SHELF_LANDSCAPE_GUARD.y + BOOK_SHELF_LANDSCAPE_GUARD.h - (LAND.y + LAND.h)).toBeGreaterThanOrEqual(3 * K);
    expect(DOOR_RECT.y - (LAND.y + LAND.h), "gap to the Door's arch").toBeGreaterThanOrEqual(60);
    expect(LAND.x, "right of the column guard").toBeGreaterThanOrEqual(LANDSCAPE_COLUMN_GUARD.x + LANDSCAPE_COLUMN_GUARD.w);
    expect(LAND.y, "about its former height (y 414 to 582)").toBeGreaterThanOrEqual(414);
    expect(LAND.y + LAND.h).toBeLessThanOrEqual(582);
  });
  it("draws five upright books and one flat book, each on the board and not overlapping", () => {
    const books = BOOK_SHELF_WIDE.books;
    expect(ROOM_SVG.match(/class="bkw bkw-\d"/g)).toHaveLength(books.length);
    books.forEach((_, i) => {
      const b = box(wideBookCorners(i));
      expect(b.y + b.h, `book ${i} stands on the board`).toBeLessThanOrEqual(BOOK_SHELF_WIDE.base + 1e-6);
      expect(b.x, `book ${i} on the board`).toBeGreaterThanOrEqual(BOOK_SHELF_WIDE.boardX);
      expect(b.x + b.w, `book ${i} on the board`).toBeLessThanOrEqual(BOOK_SHELF_WIDE.boardX + BOOK_SHELF_WIDE.boardW);
      expect(b.h, `book ${i} readable height`).toBeGreaterThanOrEqual(8);
    });
    for (let i = 0; i < books.length; i++) {
      for (let j = i + 1; j < books.length; j++) expect(apart(box(wideBookCorners(i)), box(wideBookCorners(j))), `books ${i} and ${j}`).toBe(true);
    }
  });
  it("has a board with a front edge and two visible brackets", () => {
    expect(BOOK_SHELF_WIDE.frontH).toBeGreaterThanOrEqual(6);
    expect(BOOK_SHELF_WIDE.bracketH).toBeGreaterThanOrEqual(8);
    expect(BOOK_SHELF_WIDE.bracketX).toHaveLength(2);
    expect(group("bookshelf-wide").match(/<(g|path)\b/g)).toHaveLength(12);
  });
  it("keeps the landscape web hub at (620, 16): moved up 250 and right 20, scaled 1.5 about the hub", () => {
    expect([COBWEB.hub.x + COBWEB.landscapeDx, COBWEB.hub.y + COBWEB.landscapeDy]).toEqual([COBWEB.landscapeHub.x, COBWEB.landscapeHub.y]);
    expect(rules(".candle-scene[data-landscape] .cobweb")).toContain("translate(620px, 16px) scale(1.5) translate(-600px, -266px)");
    expect(COBWEB.landscapeScale * COBWEB.radius).toBeCloseTo(105, 6);
    expect(webLandInside()).toBe(true);
    expect(SPIDER.travel).toBe(170);
  });
  it("is clear of the window, the stub shelf, the Door and the web, compact and landscape", () => {
    for (const [name, r] of [["window", win], ["stub shelf", stubShelf], ["Door", DOOR_RECT], ["web", web]] as const) expect(apart(RECT, r), `compact ${name}`).toBe(true);
    for (const [name, r] of [["window", winLand], ["stub shelf", stubLand], ["Door", DOOR_RECT], ["web", webLand]] as const) expect(apart(LAND, r), `landscape ${name}`).toBe(true);
    expect(apart(web, win)).toBe(true);
    expect(apart(web, stubShelf)).toBe(true);
    expect(apart(webLand, winLand)).toBe(true);
    expect(apart(webLand, stubLand)).toBe(true);
    expect(apart(web, DOOR_RECT) && apart(webLand, DOOR_RECT)).toBe(true);
  });
  it("is clear of the candle, its halo and the landscape column", () => {
    // The shelf ends at x 160, at the keep-clear box's left edge (x 160); the halo (r 120 about (300, 410)) has not reached it, and the
    // candle body starts at x 268.
    for (const p of Object.values(PIECES).flat()) expect(Math.hypot(p[0] - 300, p[1] - 410), "outside the halo").toBeGreaterThan(120);
    expect(drawn.x + drawn.w).toBeLessThan(268);
    expect(web.x).toBeGreaterThanOrEqual(KEEP_CLEAR_COLUMN_UNITS.x + KEEP_CLEAR_COLUMN_UNITS.w);
    expect(apart(LAND, LANDSCAPE_COLUMN_GUARD)).toBe(true);
    expect(apart(webLand, LANDSCAPE_COLUMN_GUARD)).toBe(true);
  });
  it("lies inside the visible field at 360 by 640 (x 0 to 600)", () => {
    expect(drawn.x).toBeGreaterThanOrEqual(0);
    expect(drawn.x + drawn.w).toBeLessThanOrEqual(600);
  });
});

describe("tokens, still setting and forced colours (R5.4, R5.6 to R5.9)", () => {
  it("fills and strokes only with setting tokens: no literal colour, wax, flame, ghost or state colour", () => {
    for (const cls of SHELF_CLASSES) {
      const r = rules(`.${cls}`);
      expect(r, cls).not.toBe("");
      expect(r, cls).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb|hsl/);
      expect(r, cls).not.toMatch(/--wax|--g-|--flame|--ember|--stub|--halo|--ghost|--amber|--blue/);
      for (const m of r.matchAll(/var\((--[a-z0-9-]+)\)/g)) expect(m[1], cls).toMatch(/^--set-/);
    }
    // Owner corrections, 2026-11-28 (R5.11, R5.13): the spines use the five spine tokens (SPINES), compact and landscape.
    SPINES.forEach((s, i) => { expect(rules(`.bk-${i + 1}`), s).toContain(`var(${s})`); expect(rules(`.bkw-${i + 1}`), s).toContain(`var(${s})`); });
    expect(SPINES).toHaveLength(5);
    expect(rules(".bk-band")).toContain(`var(${SPINES[3]})`);
    expect(rules(".web-spokes")).toContain("var(--set-joint)");
    expect(rules(".web-rings")).toMatch(/fill:\s*none/);
    expect(group("bookshelf") + group("cobweb")).not.toMatch(/\b(?:fill|stroke)=/);
  });
  it("never reads a phase and never animates", () => {
    for (const cls of [...SHELF_CLASSES, "bookshelf", "cobweb"]) {
      for (const rule of CSS.split("}").filter((r) => new RegExp(`\\.${cls}\\b`).test(r.split("{")[0] ?? ""))) {
        expect(rule.split("{")[0], cls).not.toMatch(/data-phase|data-reduced|:hover|:focus/);
        expect(rule, cls).not.toMatch(/animation|transition|filter|var\(--(?:dawn|k|wl|pool)/);
      }
    }
    expect(group("bookshelf") + group("cobweb")).not.toMatch(/style=|<animate|<set\b|data-phase|filter=/);
  });
  it("sits in the setting group, below the night layer, so it is hidden with the setting in forced colours", () => {
    const setting = ROOM_SVG.indexOf('<g class="setting">'), night = ROOM_SVG.indexOf('<rect class="night"');
    for (const cls of ["bookshelf", "bookshelf-wide", "cobweb"]) {
      const at = ROOM_SVG.search(new RegExp(`<g class="${cls}"[ >]`));
      expect(at, cls).toBeGreaterThan(setting);
      expect(at, cls).toBeLessThan(night);
    }
    expect(ROOM_SVG.indexOf('<g class="cobweb">')).toBeLessThan(ROOM_SVG.indexOf('<rect class="warm-tint"'));
    expect(CSS.slice(CSS.indexOf("@media (forced-colors: active)"))).toMatch(/\.setting,[^{]*\{\s*display:\s*none/);
  });
});
