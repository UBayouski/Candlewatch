import * as fc from "fast-check";
import { expect, it } from "vitest";
import { PROP_PARAMS } from "../engine/test-kit";
import {
  BOOK_SHELF_COMPACT_GUARD, BOOK_SHELF_LANDSCAPE_GUARD, DOOR_RECT, STUB_SHELF_COMPACT_GUARD, STUB_SHELF_LANDSCAPE_GUARD, placeControls,
} from "../ui/layout";
import type { Rect } from "../ui/layout";
import { bookShelfShown, ghostArea, ghostGuards, placeGhost, planGhosts, separation } from "./place";
import { DRIFT_UNITS, GHOST_BOX, GHOST_LIMIT, OVERFLOW_MARK } from "./slots";
import { visibleGhosts } from "./visible";

const references = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const;
const reference = fc.constantFrom(...references);
// The compact range 360-600 x 540-900 holds the band where 12 do not fit with the book shelf (room-furniture R3.8).
const viewport = fc.oneof(
  reference,
  fc.tuple(fc.integer({ min: 360, max: 3840 }), fc.integer({ min: 540, max: 2160 })),
  fc.tuple(fc.integer({ min: 360, max: 600 }), fc.integer({ min: 540, max: 900 })),
);
const durations = fc.array(fc.nat({ max: 300_000 }), { maxLength: 36 });
/**
 * A rounding tolerance in room units (room-furniture task 16), not a lower minimum: the placement is solved so that some areas sit
 * exactly at a recorded minimum (area to guard 1, area to area 1, book shelf 1, stub shelf 1, Door 13), and floating-point arithmetic on
 * the viewport's scale can land a hair below it. Used only by those five checks; checks with room to spare keep their exact bound.
 */
const ROUNDING_TOLERANCE = 1e-3;

it("Feature: visual-polish, Property 1: placement is deterministic and retained identities stay stable on append", () => {
  fc.assert(fc.property(reference, durations, fc.nat(), ([w, h], spans, next) => {
    const layout = placeControls(w, h);
    const plan = planGhosts(layout);
    expect(planGhosts(layout)).toEqual(plan);
    const draw = (history: readonly number[]) => {
      const { drawn, hidden } = visibleGhosts(history, GHOST_LIMIT);
      expect(hidden).toBe(Math.max(0, history.length - GHOST_LIMIT));
      return new Map(drawn.map(({ slot, index, size }) => [index, placeGhost(plan, slot, index, size)]));
    };
    const before = draw(spans);
    const after = draw([...spans, next]);
    for (const [index, placement] of after) if (before.has(index)) expect(placement).toEqual(before.get(index));
  }), PROP_PARAMS);
});

it("Feature: visual-polish, Property 2: swept ghost areas stay clear throughout the supported layout", () => {
  fc.assert(fc.property(viewport, fc.nat({ max: 1_000_000 }), fc.double({ min: 0.25, max: 1, noNaN: true }), ([w, h], index, size) => {
    const layout = placeControls(w, h);
    const plan = planGhosts(layout);
    // room-furniture R3.8 (owner decision 2026-11-27): all 12 with the book shelf at the five reference viewports; elsewhere the
    // book shelf gives way first, then the largest pack that fits (never zero while one fits), with every minimum kept by each placed area.
    if (references.some(([rw, rh]) => rw === w && rh === h)) {
      expect(plan.anchors).toHaveLength(GHOST_LIMIT);
      expect(plan.bookShelf).toBe(true);
      expect(bookShelfShown(layout)).toBe(true);
    }
    expect(plan.anchors.length).toBeGreaterThanOrEqual(1);
    expect(plan.anchors.length).toBeLessThanOrEqual(GHOST_LIMIT);
    expect(bookShelfShown(layout)).toBe(plan.bookShelf);
    if (plan.anchors.length < GHOST_LIMIT) {
      expect(layout.landscapeScene).toBe(false);
      expect(plan.bookShelf).toBe(false);
    }
    const { visible, guards } = ghostGuards(layout, plan.bookShelf);
    const areas = plan.anchors.map(anchor => ghostArea(anchor, plan.halfWidth, plan.halfHeight));
    for (const [slot, area] of areas.entries()) {
      expect(area.x).toBeGreaterThanOrEqual(visible.x);
      expect(area.y).toBeGreaterThanOrEqual(visible.y);
      expect(area.x + area.w).toBeLessThanOrEqual(visible.x + visible.w);
      expect(area.y + area.h).toBeLessThanOrEqual(visible.y + visible.h);
      for (const guard of guards) expect(separation(area, guard)).toBeGreaterThanOrEqual(1 - ROUNDING_TOLERANCE);
      for (const other of areas.slice(slot + 1)) expect(separation(area, other)).toBeGreaterThanOrEqual(1 - ROUNDING_TOLERANCE);
      for (const s of [size, 1]) {
        const at = placeGhost(plan, slot, index + slot, s);
        if (!at) throw new Error("Missing ghost placement");
        const t = at.tilt * Math.PI / 180;
        const cornersX = [-1, 1].map(sign => sign * (GHOST_BOX.w / 2 + 0.75) * at.scale);
        const cornersY = [-1, 1].map(sign => sign * (GHOST_BOX.h / 2 + 0.75) * at.scale);
        for (const x of cornersX) for (const y of cornersY) {
          const xx = at.x + x * Math.cos(t) - y * Math.sin(t);
          const yy = at.y + x * Math.sin(t) + y * Math.cos(t);
          expect(xx - DRIFT_UNITS).toBeGreaterThanOrEqual(area.x);
          expect(yy - DRIFT_UNITS).toBeGreaterThanOrEqual(area.y);
          expect(xx + DRIFT_UNITS).toBeLessThanOrEqual(area.x + area.w);
          expect(yy + DRIFT_UNITS).toBeLessThanOrEqual(area.y + area.h);
        }
      }
    }
  }), PROP_PARAMS);
});

// night-and-graveyard R13.5, as amended by room-furniture R3: the recorded minima at the five reference viewports, measured on the
// edited guards (window, Door, stub shelf, book shelf, web, pause-allowance strip) with the full drift of the largest ghost swept against every guard.
it("room-furniture task 8: the R13.5 minima hold at the five reference viewports", () => {
  const half = (5 * 0.6 * OVERFLOW_MARK.fontSize) / 2;
  const mark: Rect = { x: OVERFLOW_MARK.x - half, y: OVERFLOW_MARK.y - 22, w: 2 * half, h: 26 };
  for (const [w, h] of [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const) {
    const layout = placeControls(w, h);
    const plan = planGhosts(layout);
    expect(plan.anchors).toHaveLength(GHOST_LIMIT);
    const { visible, guards } = ghostGuards(layout);
    const areas = plan.anchors.map(anchor => ghostArea(anchor, plan.halfWidth, plan.halfHeight));
    let pair = Infinity, guard = Infinity, inset = Infinity, sweptGuard = Infinity, markGap = Infinity;
    for (const [slot, area] of areas.entries()) {
      for (const other of areas.slice(slot + 1)) pair = Math.min(pair, separation(area, other));
      for (const g of guards) guard = Math.min(guard, separation(area, g));
      inset = Math.min(inset, area.x - visible.x, area.y - visible.y, visible.x + visible.w - area.x - area.w, visible.y + visible.h - area.y - area.h);
      markGap = Math.min(markGap, separation(area, mark));
      const at = placeGhost(plan, slot, slot, 1);
      if (!at) throw new Error("Missing ghost placement");
      const hw = (GHOST_BOX.w / 2 + 0.75) * at.scale + DRIFT_UNITS, hh = (GHOST_BOX.h / 2 + 0.75) * at.scale + DRIFT_UNITS;
      const swept: Rect = { x: at.x - hw, y: at.y - hh, w: 2 * hw, h: 2 * hh };
      for (const g of guards) sweptGuard = Math.min(sweptGuard, separation(swept, g));
    }
    const span = (axis: 0 | 1) => {
      const sorted = plan.anchors.map(anchor => anchor[axis]).sort((a, b) => a - b);
      return Math.min(...sorted.slice(2).map((value, i) => value - (sorted[i] ?? 0)));
    };
    // Owner correction, 2026-11-28 (R3.9): the landscape minima are pair gap 12, swept 7.491, mark clearance 93, Door gap 15.
    expect(pair, `${w}x${h} area gap`).toBeGreaterThanOrEqual(layout.landscapeScene ? 12 : 4);
    if (layout.landscapeScene) expect(sweptGuard, `${w}x${h} swept ghost to guard`).toBeGreaterThanOrEqual(7.491);
    expect(guard, `${w}x${h} guard clearance`).toBeGreaterThanOrEqual(layout.landscapeScene ? 1 : 3);
    expect(inset, `${w}x${h} viewport inset`).toBeGreaterThanOrEqual(1);
    expect(sweptGuard, `${w}x${h} swept ghost to guard`).toBeGreaterThan(0);
    expect(markGap, `${w}x${h} overflow mark`).toBeGreaterThanOrEqual(layout.landscapeScene ? 93 : 46);
    if (layout.landscapeScene) {
      expect(span(0)).toBeGreaterThan(64);
      expect(span(1)).toBeGreaterThan(64);
    }
    // room-furniture R3.2: every ghost area is at least 13 units from the Door.
    for (const area of areas) expect(separation(area, DOOR_RECT), `${w}x${h} Door gap`).toBeGreaterThanOrEqual(layout.landscapeScene ? 15 : 13);
  }
});

// room-furniture Property 4 (owner decision 2026-11-27, R3.8): the same minima hold with the new furniture, over generated histories and viewports.
it("Feature: room-furniture, Property 4: placement keeps every recorded minimum with the new furniture", () => {
  const half = (5 * 0.6 * OVERFLOW_MARK.fontSize) / 2;
  const mark: Rect = { x: OVERFLOW_MARK.x - half, y: OVERFLOW_MARK.y - 22, w: 2 * half, h: 26 };
  fc.assert(fc.property(viewport, durations, fc.nat({ max: 300_000 }), ([w, h], spans, next) => {
    const layout = placeControls(w, h);
    const plan = planGhosts(layout);
    const isReference = references.some(([rw, rh]) => rw === w && rh === h);
    if (isReference) expect(plan.anchors).toHaveLength(GHOST_LIMIT);
    expect(plan.anchors.length).toBeGreaterThanOrEqual(1);
    // The book shelf gives way only on a compact viewport; where it is shown its guard is cleared by every placed area.
    expect(bookShelfShown(layout)).toBe(plan.bookShelf);
    if (layout.landscapeScene) expect(plan.bookShelf).toBe(true);
    if (isReference) expect(plan.bookShelf).toBe(true);
    const shelfGuard = layout.landscapeScene ? BOOK_SHELF_LANDSCAPE_GUARD : BOOK_SHELF_COMPACT_GUARD;
    const { guards } = ghostGuards(layout, plan.bookShelf);
    expect(guards.includes(shelfGuard)).toBe(plan.bookShelf);
    const areas = plan.anchors.map(anchor => ghostArea(anchor, plan.halfWidth, plan.halfHeight));
    for (const [slot, area] of areas.entries()) {
      if (plan.bookShelf) expect(separation(area, shelfGuard), `${w}x${h} book shelf`).toBeGreaterThanOrEqual(1 - ROUNDING_TOLERANCE);
      for (const g of [STUB_SHELF_COMPACT_GUARD, STUB_SHELF_LANDSCAPE_GUARD].filter(g => guards.includes(g))) {
        expect(separation(area, g), `${w}x${h} stub shelf`).toBeGreaterThanOrEqual(1 - ROUNDING_TOLERANCE);
      }
      expect(separation(area, DOOR_RECT), `${w}x${h} Door gap`).toBeGreaterThanOrEqual(13 - ROUNDING_TOLERANCE);
      expect(separation(area, mark), `${w}x${h} overflow mark`).toBeGreaterThan(0);
      const at = placeGhost(plan, slot, slot, 1);
      if (!at) throw new Error("Missing ghost placement");
      const hw = (GHOST_BOX.w / 2 + 0.75) * at.scale + DRIFT_UNITS, hh = (GHOST_BOX.h / 2 + 0.75) * at.scale + DRIFT_UNITS;
      for (const g of guards) expect(separation({ x: at.x - hw, y: at.y - hh, w: 2 * hw, h: 2 * hh }, g)).toBeGreaterThan(0);
    }
    // Appending a distraction keeps each retained ghost's placement, variant, tilt and size, also across the cap.
    const draw = (history: readonly number[]) => new Map(visibleGhosts(history, GHOST_LIMIT).drawn
      .map(({ slot, index, size }) => [index, placeGhost(plan, slot, index, size)]));
    const before = draw(spans);
    for (const [index, placement] of draw([...spans, next])) if (before.has(index)) expect(placement).toEqual(before.get(index));
  }), PROP_PARAMS);
});
