// Property tests for the graveyard's words (ghosts-and-graveyard design 8.4). Properties 3, 11 and 18.
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "../engine";
import { STRINGS } from "../strings";
import { spokenTime } from "../ui/format";
import { formatCarvedDate, indexHistory } from "./days";
import { PROP_PARAMS, arbDayKeyFn, arbEntry } from "./test-kit";
import { cardLines, daysCountLine, itemName, moreText, stoneIntent, stonesCountLine } from "./text";
import { ADVANCE, COMPACT, CRACK_CLEAR, CRACK_SHIFT, STONE_TEXT, clampIntent, compositionFor, crackBand, stoneCrack, crownTopBetween, DATE_EM, fitsOneLine, fitsText, stoneFace, stoneScale, stoneText, textWidth, wrapLines, writable } from "./geometry";
import { stoneOutline } from "./place";

describe("Feature: ghosts-and-graveyard, Property 3: The carved date comes from the end day", () => {
  it("is formatCarvedDate(dayKeyOf(endedAt)) in the Item name and on the card, with no time of day", () => {
    fc.assert(
      fc.property(arbEntry, arbDayKeyFn, (entry, dayKeyOf) => {
        const [item] = indexHistory([entry], dayKeyOf);
        if (!item) throw new Error("no item");
        const date = formatCarvedDate(dayKeyOf(entry.endedAt));

        // The Item name is the intent (or its placeholder), the separator of the template and the date: nothing else follows the intent.
        const intent = stoneIntent(entry);
        const name = itemName(item);
        expect(name.startsWith(intent)).toBe(true);
        expect(name.slice(intent.length)).toBe(`, ${date}`);

        // The card's second line is the date, and the date is not built from the start.
        expect(cardLines(item)[1]).toBe(date);
        const [moved] = indexHistory([{ ...entry, startedAt: entry.startedAt - 86_400_000 * 40 }], dayKeyOf);
        expect(moved && cardLines(moved)[1]).toBe(date);
        expect(moved && itemName(moved)).toBe(name);

        // The date is the day of the key and the short month of the key, written out here from the key's own characters.
        const key = dayKeyOf(entry.endedAt);
        expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(date).toBe(`${Number(key.slice(8, 10))} ${STRINGS.graveyard.months[Number(key.slice(5, 7)) - 1]}`);

        // No time of day: no colon, no am or pm, no digits beyond the day of the month.
        expect(date).not.toContain(":");
        expect(date).not.toMatch(/\b[ap]\.?m\.?\b/i);
        expect(date).toMatch(/^\d{1,2} [A-Z][a-z]{2}$/);
      }),
      PROP_PARAMS,
    );
  });

  it("gives the unknown date, and still no time of day, for an instant no calendar can name", () => {
    fc.assert(
      fc.property(arbEntry, fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY), arbDayKeyFn, (entry, bad, dayKeyOf) => {
        const [item] = indexHistory([{ ...entry, endedAt: bad }], dayKeyOf);
        if (!item) throw new Error("no item");
        expect(cardLines(item)[1]).toBe(STRINGS.graveyard.unknownDate);
        expect(itemName(item).endsWith(`, ${STRINGS.graveyard.unknownDate}`)).toBe(true);
      }),
      PROP_PARAMS,
    );
  });
});

describe("Feature: ghosts-and-graveyard, Property 11: Count lines state the exact hidden number", () => {
  /** A hidden count: a few small numbers, ordinary ones and large ones, always including 1 and 2. */
  const arbHidden = fc.oneof(
    { weight: 2, arbitrary: fc.constantFrom(1, 2, 3, 10, 11, 38, 100, 1000) },
    { weight: 4, arbitrary: fc.integer({ min: 1, max: 60 }) },
    { weight: 2, arbitrary: fc.integer({ min: 1, max: 5_000_000 }) },
  );
  /** The text of a template with the count written in by hand. */
  const written = (template: string, n: number): string => template.replace("{n}", String(n));
  const digitsOnly = (text: string, n: number): boolean => new RegExp(`(?:^|\\D)${n}(?:\\D|$)`).test(text);

  it("writes the exact number in decimal digits, in the one-form only for 1", () => {
    fc.assert(
      fc.property(arbHidden, (n) => {
        const stones = stonesCountLine(n);
        const days = daysCountLine(n);
        const more = moreText(n);
        for (const line of [stones, days, more]) {
          expect(line).not.toBeNull();
          expect(digitsOnly(line ?? "", n), `${line} holds ${n}`).toBe(true);
        }
        expect(stones).toBe(written(n === 1 ? STRINGS.graveyard.olderStone : STRINGS.graveyard.olderStones, n));
        expect(days).toBe(written(n === 1 ? STRINGS.graveyard.olderDay : STRINGS.graveyard.olderDays, n));
        expect(more).toBe(written(STRINGS.graveyard.more, n));
        // Plain digits: no grouping separator, no exponent, no sign.
        for (const line of [stones, days, more]) expect(line ?? "").not.toMatch(/\d[,.\s_']\d|e\+|\d-/);
      }),
      PROP_PARAMS,
    );
  });

  it("uses a different wording for 1 than for every other count", () => {
    expect(STRINGS.graveyard.olderStone).not.toBe(STRINGS.graveyard.olderStones);
    expect(STRINGS.graveyard.olderDay).not.toBe(STRINGS.graveyard.olderDays);
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 5_000_000 }), (n) => {
        expect(stonesCountLine(n)).not.toBe(written(STRINGS.graveyard.olderStone, n));
        expect(daysCountLine(n)).not.toBe(written(STRINGS.graveyard.olderDay, n));
      }),
      PROP_PARAMS,
    );
    expect(stonesCountLine(1)).toBe(written(STRINGS.graveyard.olderStone, 1));
    expect(daysCountLine(1)).toBe(written(STRINGS.graveyard.olderDay, 1));
  });

  it("is null for 0, and for what is not a positive count", () => {
    expect(stonesCountLine(0)).toBeNull();
    expect(daysCountLine(0)).toBeNull();
    expect(moreText(0)).toBeNull();
    fc.assert(
      fc.property(fc.oneof(fc.integer({ min: -5_000_000, max: 0 }), fc.double({ min: -100, max: 0.999, noNaN: true }), fc.constantFrom(Number.NaN, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)), (n) => {
        expect(stonesCountLine(n)).toBeNull();
        expect(daysCountLine(n)).toBeNull();
        expect(moreText(n)).toBeNull();
      }),
      PROP_PARAMS,
    );
  });
});

describe("Feature: ghosts-and-graveyard, Property 18: The card text and the Item name equal the entry", () => {
  /** Entries as stored, and the odd ones: no intent, an empty intent, a one-minute session, a long time away. */
  const arbCardEntry: fc.Arbitrary<HistoryEntry> = fc.oneof(
    { weight: 4, arbitrary: arbEntry },
    { weight: 1, arbitrary: arbEntry.map((e) => ({ ...e, intent: null })) },
    { weight: 1, arbitrary: arbEntry.map((e) => ({ ...e, intent: "" })) },
    { weight: 1, arbitrary: arbEntry.map((e) => ({ ...e, lengthMin: 1 })) },
    { weight: 1, arbitrary: arbEntry.map((e) => ({ ...e, timeAwayMs: e.timeAwayMs * 1000 + 3_599_000 })) },
  );
  const fillTemplate = (template: string, values: Record<string, string>): string => template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);

  it("has five lines: the first holds the exact intent (or the unnamed text), then the date, the length, the distractions and the time away", () => {
    fc.assert(
      fc.property(arbCardEntry, arbDayKeyFn, (entry, dayKeyOf) => {
        const [item] = indexHistory([entry], dayKeyOf);
        if (!item) throw new Error("no item");
        const lines = cardLines(item);
        const intent = entry.intent;
        const named = typeof intent === "string" && intent !== "";
        const date = formatCarvedDate(dayKeyOf(entry.endedAt));

        expect(lines).toHaveLength(5);
        // The first line holds the exact intent as a substring when there is one, and the unnamed text when there is not.
        expect(lines[0]).toContain(named ? intent : STRINGS.graveyard.card.unnamed);
        // It opens with the phrase of the kind: a stone (snuffed) or a stub (burned to the end).
        const template = entry.outcome === "snuffed" ? STRINGS.graveyard.card.stoneLine : STRINGS.graveyard.card.stubLine;
        expect(lines[0]?.startsWith(template.split("{intent}")[0] ?? "")).toBe(true);
        // The unnamed form carries no quotes.
        if (!named) expect(lines[0]).not.toContain('"');
        expect(lines[1]).toBe(date);
        // The length in whole minutes, singular for 1 only; the distractions as plain digits; the time away in words.
        const minutes = fillTemplate(entry.lengthMin === 1 ? STRINGS.time.minute : STRINGS.time.minutes, { n: String(entry.lengthMin) });
        expect(lines[2]).toBe(fillTemplate(STRINGS.graveyard.card.planned, { time: minutes }));
        expect(lines[3]).toBe(fillTemplate(STRINGS.graveyard.card.distractions, { n: String(entry.distractions) }));
        expect(lines[4]).toBe(fillTemplate(STRINGS.graveyard.card.away, { time: spokenTime(entry.timeAwayMs) }));
        expect(lines[3]).toMatch(new RegExp(`(?:^|\\D)${entry.distractions}$`));
      }),
      PROP_PARAMS,
    );
  });

  it("names an Item with the intent or its placeholder and the date, joined by the template", () => {
    fc.assert(
      fc.property(arbCardEntry, arbDayKeyFn, (entry, dayKeyOf) => {
        const [item] = indexHistory([entry], dayKeyOf);
        if (!item) throw new Error("no item");
        const intent = typeof entry.intent === "string" && entry.intent !== "" ? entry.intent : STRINGS.graveyard.noIntent;
        const date = formatCarvedDate(dayKeyOf(entry.endedAt));
        expect(itemName(item)).toBe(fillTemplate(STRINGS.graveyard.itemName, { intent, date }));
      }),
      PROP_PARAMS,
    );
  });

  it("gives the same lines and the same name for equal entries", () => {
    fc.assert(
      fc.property(arbCardEntry, arbDayKeyFn, (entry, dayKeyOf) => {
        const [a] = indexHistory([entry], dayKeyOf);
        const [b] = indexHistory([{ ...entry }], dayKeyOf);
        if (!a || !b) throw new Error("no item");
        expect(cardLines(a)).toEqual(cardLines(b));
        expect(itemName(a)).toBe(itemName(b));
      }),
      PROP_PARAMS,
    );
  });
});

// --- night-and-graveyard, Property 5 ---------------------------------------------------------------------------------


/** Every k the layout uses (R2.1 as amended), the back and the front row, and an id of any characters. */
const arbFace = fc.record({
  id: fc.string({ minLength: 1, maxLength: 40 }),
  k: fc.constantFrom(...new Set([1, 2, 3, 4, 5, 7].flatMap((n) => [stoneScale(n, compositionFor(1280, 800)), stoneScale(n, COMPACT)]))),
  back: fc.boolean(),
});
const arbIntent = fc.oneof(fc.constant(STRINGS.graveyard.noIntent), fc.string({ maxLength: 100 }), fc.constantFrom("Read", "Task 12", "Finish the quarterly lighthouse inspection report"));

describe("the compact glyph-width table decodes to the measured advances (owner correction 6, round 4)", () => {
  it("gives every advance of Alegreya Sans 400 and 700 measured in Chromium, space to tilde", () => {
    const measured = {
      400: "165,256,280,516,428,824,694,166,288,306,374,480,229,307,229,287,528,344,455,412,481,418,470,417,474,470,229,229,480,480,480,331,825,578,537,520,646,482,434,600,684,268,310,547,416,789,683,635,520,639,555,472,490,626,564,893,594,528,528,288,287,288,424,450,389,462,514,385,518,461,303,487,520,242,265,456,247,800,516,491,509,510,323,370,319,510,423,674,435,427,412,288,314,288,480",
      700: "151,264,354,549,450,854,711,205,295,300,383,480,229,304,229,284,521,360,471,431,503,432,483,432,493,483,229,229,480,480,480,340,844,600,579,517,655,509,456,598,696,295,335,584,433,797,695,643,553,649,590,498,503,638,587,903,623,558,547,295,284,295,441,444,389,481,523,385,526,472,329,500,533,261,285,495,263,807,529,494,518,519,348,384,338,522,445,698,461,447,424,295,307,295,480",
    };
    expect(ADVANCE[400]).toEqual(measured[400].split(",").map(Number));
    expect(ADVANCE[700]).toEqual(measured[700].split(",").map(Number));
  });
});

describe("the wrapped intent never lays out a third line (owner review, round 4)", () => {
  it("shows the whole intent when two lines hold it, else its start ending in an ellipsis, on at most two lines", () => {
    fc.assert(
      fc.property(arbIntent, fc.double({ min: 60, max: 360, noNaN: true }), fc.double({ min: 15.75, max: 34.65, noNaN: true }), (intent, width, size) => {
        const shown = clampIntent(intent, width, size);
        const squash = (s: string): string => s.split(/\s+/).filter((w) => w !== "").join("");
        if (shown === intent) return;
        expect(shown.endsWith("…")).toBe(true);
        expect(squash(intent).startsWith(squash(shown.slice(0, -1)))).toBe(true);
        expect(wrapLines(shown, width, size)).toBeLessThanOrEqual(2);
      }),
      PROP_PARAMS,
    );
    expect(clampIntent("Finish the quarterly lighthouse inspection report", 110, 23.6)).toMatch(/^Finish the quarterly.*…$/);
  });
});

describe("Feature: night-and-graveyard, Property 5: Stone text is centred and truncates only after the lines the face has room for", () => {
  it("sizes the text so the longest word fits, breaks no word that fits, centres the block and keeps it inside the face", () => {
    fc.assert(
      fc.property(arbFace, arbIntent, ({ id, k, back }, intent) => {
        const hit = { x: 0, y: 257, w: 100 * k, h: 74 * k };
        const face = stoneFace(id, hit, back, k, intent);
        const text = stoneText(face, intent);
        const area = writable(face, text.f);
        const eps = 1e-6;
        const words = intent.split(/\s+/).filter((w) => w !== "");
        const longest = Math.max(0, ...words.map((w) => textWidth(w, STONE_TEXT.intentSize)));
        // Owner correction 1: f between 1 and k, the largest at which the longest word fits one line (or 1 when none does).
        expect(text.f).toBeGreaterThanOrEqual(1 - eps);
        expect(text.f).toBeLessThanOrEqual(k + eps);
        if (text.f > 1 + eps) expect(longest * text.f).toBeLessThanOrEqual(area.w + 1e-3);
        // R1.1 as amended: the block fits the writable area, centred top to bottom and left to right.
        expect(fitsText(face, intent)).toBe(true);
        const top = text.y - area.y, bottom = area.y + area.h - (text.y + text.h);
        expect(Math.abs(top - bottom)).toBeLessThanOrEqual(2);
        expect(top).toBeGreaterThanOrEqual(-eps);
        expect(text.x).toBeCloseTo(face.rect.w - (text.x + text.w), 6);
        expect(text.dateX).toBeCloseTo(face.rect.w - (text.dateX + text.dateW), 6);
        expect(DATE_EM * STONE_TEXT.dateSize * text.f).toBeLessThanOrEqual(text.dateW + eps);
        // R1.2: the date starts at least 6 units (times k) below the crown's outline at the date's ends.
        const half = Math.min(face.rect.w / 2 - STONE_TEXT.dateSide * k, (DATE_EM * STONE_TEXT.dateSize * text.f) / 2);
        const crown = crownTopBetween(stoneOutline(face), face.rect.w / 2 - half, face.rect.w / 2 + half);
        expect(text.y - crown).toBeGreaterThanOrEqual(STONE_TEXT.top * k - eps);
        // R1.3: an intent that fits one line at its size takes one line.
        if (fitsOneLine(intent, area.w, STONE_TEXT.intentSize * text.f)) expect(text.lines).toBe(1);
        // Never break inside a word unless that word alone is wider than the line at the smallest wrapped size.
        const wide = words.some((w) => textWidth(w, STONE_TEXT.wrapSize) > area.w + eps);
        expect(text.breakWord).toBe(text.lines === 2 && wide);
        // R1.6: the placeholder shows in full: one line, or two lines that hold it at its size, and never broken inside a word.
        if (intent === STRINGS.graveyard.noIntent) {
          expect(text.breakWord).toBe(false);
          expect(wrapLines(intent, area.w, text.size)).toBeLessThanOrEqual(text.lines);
        }
        expect(text.y + text.h).toBeLessThanOrEqual(face.rect.h - STONE_TEXT.bottom * k + eps);
        // The fitted face stays inside its hit rectangle.
        expect(face.rect.y).toBeGreaterThanOrEqual(hit.y - eps);
        expect(face.rect.y + face.rect.h).toBeLessThanOrEqual(hit.y + hit.h + eps);
        // Owner correction, Batch 1 round 6: no crack crosses or touches the date or the name. With the face texture's shift, its box
        // ends at least 2 units above the date's glyphs (20f text on an 18f line stands 1f above the line box), and the intent lies
        // below the date; it stays inside the face, below the crown's edge across its width.
        const crack = stoneCrack(face, text);
        if (face.crown === 2) expect(crack).toBeNull();
        if (crack !== null) {
          // Above the glyphs or below them, 2 units clear, whatever the texture's shift (0 to CRACK_SHIFT units down).
          const [glyphTop, glyphBottom] = crackBand(text);
          for (const shift of [0, CRACK_SHIFT]) {
            const y0 = crack.y + shift, y1 = crack.y + crack.h + shift;
            expect(Math.max(glyphTop - y1, y0 - glyphBottom), `crack ${JSON.stringify(crack)} shift ${shift}`).toBeGreaterThanOrEqual(CRACK_CLEAR - eps);
          }
          expect(crack.y + crack.h + CRACK_SHIFT).toBeLessThanOrEqual(face.rect.h + eps);
          expect(crack.y).toBeGreaterThanOrEqual(crownTopBetween(stoneOutline(face), crack.x, crack.x + crack.w) - eps);
          expect(crack.x).toBeGreaterThanOrEqual(-eps);
          expect(crack.x + crack.w).toBeLessThanOrEqual(face.rect.w + eps);
          expect(crack.h).toBeGreaterThan(0);
        }
      }),
      PROP_PARAMS,
    );
  });
});