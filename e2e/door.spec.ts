// night-and-graveyard R9.2, R9.6, R13.5 (tasks 11.5 and 13.1): the Door's lift on short compact viewports and its 44 px hit area.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { DOOR_WOOD } from "../src/scene/setting";
import { DOOR_GUARD, DOOR_RECT, placeControls, stageBox } from "../src/ui/layout";
import { graveyardFixture, openGraveyardApp, settle } from "./graveyard-fixtures";

/** A resize reaches the interface through a ResizeObserver, which runs in real time (the page clock is frozen): a screenshot forces the rendering step, then redraw. */
async function resize(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.screenshot({ type: "jpeg", quality: 1 }); // forces a real rendering step, which delivers the ResizeObserver callback
  await settle(page);
}
import type { Rect } from "./graveyard-fixtures";

const boxOf = (page: Page, selector: string): Promise<Rect> =>
  page.evaluate((s) => {
    const r = (document.querySelector(s) as Element).getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, selector);

const sep = (a: Rect, b: Rect): number =>
  Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));

/** Widths 320 to 450 and heights 540 to 600, every 10 px plus the edges, plus the two named viewports. */
const grid: [number, number][] = [];
for (let w = 320; w <= 450; w += 10) for (let h = 540; h <= 600; h += 10) grid.push([w, h]);
for (const [w, h] of [[450, 540], [320, 600], [450, 600], [360, 540], [360, 594], [324, 540], [321, 599]] as const) grid.push([w, h]);

const REFERENCES = [[360, 640], [1470, 1390], [1280, 800], [1920, 1080], [3840, 2160]] as const;

test("lit: the shut Door and the drawn Door lift together and stay 8 px from Pause (R9.6)", async ({ browser }) => {
  test.setTimeout(120_000);
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-lit", "lit"), viewport: { width: 360, height: 640 } });
  try {
    const { page } = app;
    for (const [w, h] of grid) {
      await resize(page, w, h);
      const shut = await boxOf(page, "#graveyard .door-shut");
      const drawn = await boxOf(page, ".w-surround");
      const pause = await boxOf(page, "#pause");
      const label = `${w}x${h}`;
      expect(Math.abs(shut.y - drawn.y), `${label} top`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(shut.y + shut.h - (drawn.y + drawn.h)), `${label} foot`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(shut.x - drawn.x), `${label} left`).toBeLessThanOrEqual(0.5);
      expect(sep(shut, pause), `${label} gap to Pause`).toBeGreaterThanOrEqual(8 - 0.05);
      expect(sep(drawn, pause), `${label} drawn gap to Pause`).toBeGreaterThanOrEqual(8 - 0.05);
      const p = placeControls(w, h);
      const stage = stageBox(w, h);
      // The foot stands on the top of the floor strip, 16 units above the floor line, less the lift (owner correction after deployment, 2026-11-27).
      expect(drawn.y + drawn.h, `${label} foot is the floor strip's top less the lift`).toBeCloseTo(p.floorY - (16 + p.doorLift) * stage.scale, 1);
    }
    expect(app.errors).toEqual([]);
  } finally {
    await app.close();
  }
});

test("idle: the Door button and the drawn Door lift together and stay 8 px from the Pause place (R9.6)", async ({ browser }) => {
  test.setTimeout(120_000);
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-idle", "idle"), viewport: { width: 360, height: 640 } });
  try {
    const { page } = app;
    for (const [w, h] of grid) {
      await resize(page, w, h);
      const button = await boxOf(page, "#door");
      const drawn = await boxOf(page, ".w-surround");
      const p = placeControls(w, h);
      const label = `${w}x${h}`;
      expect(Math.abs(button.y - drawn.y), `${label} top`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(button.y + button.h - (drawn.y + drawn.h)), `${label} foot`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(button.x - drawn.x), `${label} left`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(button.w - drawn.w), `${label} width`).toBeLessThanOrEqual(0.5);
      expect(sep(button, p.zoneControls.pause), `${label} gap to the Pause place`).toBeGreaterThanOrEqual(8 - 0.05);
    }
    expect(app.errors).toEqual([]);
  } finally {
    await app.close();
  }
});

test("the lift is 0 at the five reference viewports: the foot stands on the floor strip's top and the Door is 120 by 240", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-ref", "idle"), viewport: { width: 360, height: 640 } });
  try {
    const { page } = app;
    for (const [w, h] of REFERENCES) {
      await resize(page, w, h);
      const lift = await page.evaluate(() => getComputedStyle(document.getElementById("app") as Element).getPropertyValue("--door-lift").trim());
      expect(parseFloat(lift), `${w}x${h} lift`).toBe(0);
      const button = await boxOf(page, "#door");
      const drawn = await boxOf(page, ".w-surround");
      const scale = stageBox(w, h).scale;
      const strip = placeControls(w, h).floorY - 16 * scale; // the top of the floor strip, y 884
      expect(button.y + button.h, `${w}x${h} button foot`).toBeCloseTo(strip, 1);
      expect(drawn.y + drawn.h, `${w}x${h} drawn foot`).toBeCloseTo(strip, 1);
      // The drawn Door and the Door button match within 0.5 px.
      expect(Math.abs(button.y - drawn.y), `${w}x${h} top match`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(button.y + button.h - (drawn.y + drawn.h)), `${w}x${h} foot match`).toBeLessThanOrEqual(0.5);
      // room-furniture R1.1: the drawn Door is 120 by 240 room units, so twice as tall as it is wide, at the stage's scale.
      console.log("R9 door", `${w}x${h}`, { w: drawn.w, h: drawn.h, ratio: Math.round((drawn.h / drawn.w) * 1000) / 1000 });
      expect(drawn.h / drawn.w, `${w}x${h} ratio`).toBeCloseTo(2, 2);
      expect(drawn.w / scale, `${w}x${h} width in units`).toBeCloseTo(DOOR_WOOD.arch.w, 1);
      expect(drawn.h / scale, `${w}x${h} height in units`).toBeCloseTo(DOOR_WOOD.arch.h, 1);
    }
  } finally {
    await app.close();
  }
});

test("no Door pixel is drawn over the floor strip, and the threshold's bottom is at y 884 (owner correction, 2026-11-27)", async ({ browser }) => {
  test.setTimeout(120_000);
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-strip", "idle"), viewport: { width: 360, height: 640 } });
  try {
    const { page } = app;
    for (const [w, h] of [[1280, 800], [360, 640], [1920, 1080]] as const) {
      await resize(page, w, h);
      const { scale, ox, oy } = stageBox(w, h);
      const threshold = await boxOf(page, ".w-threshold");
      expect(Math.abs(threshold.y + threshold.h - (oy + 884 * scale)), `${w}x${h} threshold bottom`).toBeLessThanOrEqual(0.5);
      // The strip under the Door (y 884 to the floor line, a little wider than the Door), with the Door wood shown and hidden: identical.
      const clip = { x: Math.floor(ox + 14 * scale), y: Math.ceil(oy + 884 * scale), width: Math.ceil(132 * scale), height: Math.max(1, Math.floor(16 * scale) - 1) };
      const shown = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { (document.querySelector(".door-wood") as SVGElement).style.visibility = "hidden"; });
      const hidden = await page.screenshot({ clip, animations: "disabled" });
      await page.evaluate(() => { (document.querySelector(".door-wood") as SVGElement).style.visibility = ""; });
      expect(shown.equals(hidden), `${w}x${h} no Door pixel over the floor strip`).toBe(true);
      // And the Door itself does show above the strip (the check is not vacuous).
      const above = { x: clip.x, y: Math.floor(oy + 850 * scale), width: clip.width, height: Math.floor(30 * scale) };
      const a = await page.screenshot({ clip: above, animations: "disabled" });
      await page.evaluate(() => { (document.querySelector(".door-wood") as SVGElement).style.visibility = "hidden"; });
      const b = await page.screenshot({ clip: above, animations: "disabled" });
      await page.evaluate(() => { (document.querySelector(".door-wood") as SVGElement).style.visibility = ""; });
      expect(a.equals(b), `${w}x${h} the Door shows above the strip`).toBe(false);
    }
    expect(app.errors).toEqual([]);
  } finally {
    await app.close();
  }
});

test("the Door's hit area is at least 44 x 44 CSS px, centred on the Door, and clear of the other targets (R13.5)", async ({ browser }) => {
  for (const [w, h] of [[360, 540], [320, 540], [360, 640]] as const) {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-hit", "idle"), viewport: { width: w, height: h } });
    try {
      const { page } = app;
      const door = await boxOf(page, "#door");
      const cx = door.x + door.w / 2;
      const cy = door.y + door.h / 2;
      // Walk outward from the centre until the point no longer belongs to the Door.
      const reach = (dx: number, dy: number): Promise<number> =>
        page.evaluate(([x0, y0, ux, uy]) => {
          let d = 0;
          while (d < 80 && (document.elementFromPoint(x0 + ux * (d + 0.25), y0 + uy * (d + 0.25)) as Element | null)?.id === "door") d += 0.25;
          return d;
        }, [cx, cy, dx, dy] as const);
      const [left, right, up, down] = [await reach(-1, 0), await reach(1, 0), await reach(0, -1), await reach(0, 1)];
      const label = `${w}x${h}`;
      const pseudo = await page.evaluate(() => {
        const s = getComputedStyle(document.getElementById("door") as Element, "::before");
        return { w: parseFloat(s.width), h: parseFloat(s.height), l: s.left, r: s.right };
      });
      console.log(`door pseudo ${label}: ${JSON.stringify(pseudo)} cx ${cx} door ${JSON.stringify(door)}`);
      console.log(`door hit ${label}: drawn ${door.w.toFixed(2)} x ${door.h.toFixed(2)}, hit ${(left + right).toFixed(2)} x ${(up + down).toFixed(2)}`);
      expect(left + right, `${label} width`).toBeGreaterThanOrEqual(44 - 0.5);
      expect(up + down, `${label} height`).toBeGreaterThanOrEqual(44);
      expect(Math.abs(left - right), `${label} centred`).toBeLessThanOrEqual(1);
      // The drawing and the border stay on the Door; only the hit area grows.
      expect(door.w).toBeCloseTo(DOOR_RECT.w * stageBox(w, h).scale, 1); // 120 units (room-furniture D1; was 75)
      // It stays inside the Door's ghost guard and off the zone controls.
      const { scale, ox, oy } = stageBox(w, h);
      const guard = { x: ox + DOOR_GUARD.x * scale, y: oy + DOOR_GUARD.y * scale, w: DOOR_GUARD.w * scale, h: DOOR_GUARD.h * scale };
      expect(cx - left, `${label} guard left`).toBeGreaterThanOrEqual(guard.x);
      expect(cx + right, `${label} guard right`).toBeLessThanOrEqual(guard.x + guard.w);
      // The top edge is held to the Door's own box (plus its 1 px border); the guard's top (634) is 10 units above the Door's top (644).
      expect(cy - up, `${label} hit top`).toBeGreaterThanOrEqual(oy + DOOR_RECT.y * scale - 2);
      expect(cy + down, `${label} guard bottom`).toBeLessThanOrEqual(guard.y + guard.h);
      const hit: Rect = { x: cx - left, y: cy - up, w: left + right, h: up + down };
      const p = placeControls(w, h);
      for (const name of ["pause", "snuff", "settings"] as const) expect(sep(hit, p.zoneControls[name]), `${label} ${name}`).toBeGreaterThan(0);
      // The outline follows the drawn Door, not the hit area.
      await page.locator("#door").focus();
      const outline = await page.evaluate(() => {
        const el = document.getElementById("door") as Element, s = getComputedStyle(el);
        return { focus: el.matches(":focus-visible"), colour: s.borderTopColor, width: parseFloat(s.borderTopWidth), radius: parseFloat(s.borderTopLeftRadius) };
      });
      // Owner correction, 2026-11-28 (R1.12): the focus line is the Door's own border (an outline would also run along the foot).
      if (outline.focus) expect(outline.colour).not.toBe("rgba(0, 0, 0, 0)");
      expect(outline.width).toBeGreaterThanOrEqual(2);
      expect(outline.radius).toBeCloseTo(60 * scale, 1); // the arch radius is half the Door's 120 units (room-furniture D1; was 37.5)
      expect(app.errors).toEqual([]);
    } finally {
      await app.close();
    }
  }
});

// Owner corrections, 2026-11-28 (room-furniture R1.11, R1.12; task 13.7): the amber handle centred on its latch plate, and the Door's focus and
// hover line on the drawn Door's own edge (arch and jambs), ending at the floor line, at least 2 px and 3:1, with the 44 px hit area invisible.
const luminance = ([r, g, b]: readonly number[]): number => {
  const c = [r, g, b].map((v) => (v ?? 0) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
};
const contrast = (a: readonly number[] = [], b: readonly number[] = []): number => {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const rgb = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
/** Pixel colour at page (x, y) from a PNG buffer, decoded in the page (a canvas), so no decoder is needed in Node. */
async function pixels(page: Page, png: Buffer, points: readonly (readonly [number, number])[]): Promise<number[][]> {
  return page.evaluate(async ({ data, pts }: { data: string; pts: number[][] }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width; canvas.height = img.height;
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    ctx.drawImage(img, 0, 0);
    return pts.map(([x = 0, y = 0]) => [...ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3));
  }, { data: png.toString("base64"), pts: points.map((p) => [p[0], p[1]]) });
}

for (const [width, height] of REFERENCES) {
  test(`${width} x ${height}: the handle sits centred on its plate, and the focus and hover line follows the drawn Door to the floor line`, async ({ browser }) => {
    const viewport = { width, height };
    const { scale, ox, oy } = stageBox(width, height);
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-line", "idle"), viewport, reducedMotion: true });
    try {
      const { page } = app;
      // R1.11: the handle (the button's ::after) and the latch plate drawn in the room share a centre (within 0.5 CSS px).
      const centres = await page.evaluate(() => {
        const door = document.querySelector("#graveyard button.door") as HTMLElement;
        const s = getComputedStyle(door, "::after"), b = door.getBoundingClientRect(), cs = getComputedStyle(door);
        const right = b.right - parseFloat(cs.borderRightWidth) - parseFloat(s.right), top = b.top + parseFloat(cs.borderTopWidth) + parseFloat(s.top);
        const handle = { x: right - parseFloat(s.width) / 2, y: top + parseFloat(s.height) / 2, d: parseFloat(s.width), fill: s.backgroundColor };
        const plate = (document.querySelector('.door-wood rect.w-iron[width="28.8"]') as Element).getBoundingClientRect();
        return { handle, plate: { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2 } };
      });
      const offset = Math.hypot(centres.handle.x - centres.plate.x, centres.handle.y - centres.plate.y);
      // The handle's place on the Door is unchanged: centre (105, 800) in room units, 18 units across.
      const want = { x: ox + 105 * scale, y: oy + 800 * scale };
      console.log("DOOR handle-to-plate", `${width}x${height}`, offset.toFixed(2), "px; handle centre off (105, 800) by", Math.hypot(centres.handle.x - want.x, centres.handle.y - want.y).toFixed(2));
      expect(offset, "handle centre to plate centre").toBeLessThanOrEqual(0.5);
      expect(Math.abs(centres.handle.x - want.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(centres.handle.y - want.y)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(centres.handle.d - 18 * scale)).toBeLessThanOrEqual(0.1);

      // R1.12: keyboard focus on the Door. No outline; the line is the border on the top (arch) and the sides (jambs), none at the foot.
      for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.id === "door")); i++) await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.id)).toBe("door");
      const line = await page.locator("#door").evaluate((el) => {
        const cs = getComputedStyle(el), before = getComputedStyle(el, "::before"), b = el.getBoundingClientRect();
        return { focus: el.matches(":focus-visible"), outline: cs.outlineStyle, top: parseFloat(cs.borderTopWidth), left: parseFloat(cs.borderLeftWidth), right: parseFloat(cs.borderRightWidth), bottom: parseFloat(cs.borderBottomWidth),
          colour: cs.borderTopColor, sides: [cs.borderLeftColor, cs.borderRightColor], radius: cs.borderTopLeftRadius, foot: cs.borderBottomLeftRadius, hitBackground: before.backgroundColor,
          box: { x: b.x, y: b.y, w: b.width, h: b.height } };
      });
      expect(line.focus).toBe(true);
      expect(line.outline).toBe("none");
      for (const w of [line.top, line.left, line.right]) expect(w, "line width").toBeGreaterThanOrEqual(2);
      expect(line.bottom, "no line at the foot").toBe(0);
      expect(line.sides).toEqual([line.colour, line.colour]);
      expect(parseFloat(line.radius)).toBeCloseTo(60 * scale, 1);
      expect(parseFloat(line.foot)).toBe(0);
      // The line's box is the drawn Door (the stone surround). Its foot is the floor line the eye sees: y 884 compact, y 868 landscape,
      // where the deeper table top is drawn over the Door's last 16 units (the button's clip-path cuts the line there).
      const drawn = await boxOf(page, ".w-surround");
      for (const [got, exp] of [[line.box.x, drawn.x], [line.box.y, drawn.y], [line.box.w, drawn.w], [line.box.h, drawn.h]] as const) expect(Math.abs(got - exp)).toBeLessThanOrEqual(0.5);
      const land = placeControls(width, height).landscapeScene;
      const floorY = oy + (land ? 868 : 884) * scale;
      const clip = await page.locator("#door").evaluate((el) => getComputedStyle(el).clipPath);
      const footY = line.box.y + line.box.h - (land ? 16 * scale : 0);
      expect(clip, "clip").toBe(land ? `inset(0px 0px ${+(16 * scale).toFixed(4)}px)` : "none");
      expect(Math.abs(footY - floorY)).toBeLessThanOrEqual(0.5);
      // The hit area stays invisible and at least 44 px (it may be larger than the Door).
      expect(line.hitBackground).toBe("rgba(0, 0, 0, 0)");
      expect(Math.min(line.box.w, line.box.h)).toBeGreaterThanOrEqual(44);
      // 3:1 for the line against the wall just outside the Door, from browser pixels: the line on the left jamb at mid-height, the wall
      // 6 px further out; and nothing of the line below the floor line (the pixel under the jamb's foot is the floor, not the line colour).
      await page.mouse.move(1, 1);
      const png = await page.screenshot({ animations: "disabled" });
      const midY = line.box.y + line.box.h * 0.6, jambX = line.box.x + line.left / 2;
      const [onLine, wall, underFoot] = await pixels(page, png, [[jambX, midY], [line.box.x - 6, midY], [jambX, footY + 2]]);
      const ratio = contrast(onLine, wall);
      console.log("DOOR focus line", `${width}x${height}`, `${line.left.toFixed(2)} px`, "contrast against the wall", ratio.toFixed(2), "under the foot", JSON.stringify(underFoot));
      expect(ratio).toBeGreaterThanOrEqual(3);
      expect(contrast(underFoot, rgb(line.colour))).toBeGreaterThan(2);

      // Hover (a pointer that can hover): the same line in amber, at least 3:1 against the wall, still nothing at the foot.
      await page.locator("#door").blur();
      await page.mouse.move(line.box.x + line.box.w / 2, line.box.y + line.box.h / 2);
      const hover = await page.locator("#door").evaluate((el) => { const cs = getComputedStyle(el); return { colour: cs.borderLeftColor, bottom: parseFloat(cs.borderBottomWidth), outline: cs.outlineStyle }; });
      expect(hover.bottom).toBe(0);
      expect(hover.outline).toBe("none");
      const hoverPng = await page.screenshot({ animations: "disabled" });
      const [onHover, wall2] = await pixels(page, hoverPng, [[jambX, midY], [line.box.x - 6, midY]]);
      console.log("DOOR hover line", `${width}x${height}`, hover.colour, "contrast against the wall", contrast(onHover, wall2).toFixed(2));
      expect(contrast(onHover, wall2)).toBeGreaterThanOrEqual(3);
      expect(app.errors).toEqual([]);
    } finally { await app.close(); }
  });
}

test("forced colours: the usable Door keeps its full system border, the foot included, and focus turns it Highlight", async ({ browser }) => {
  const app = await openGraveyardApp(browser, { fixture: graveyardFixture("door-forced", "idle"), viewport: { width: 1280, height: 800 } });
  try {
    const { page } = app;
    await page.emulateMedia({ forcedColors: "active" });
    const read = () => page.locator("#door").evaluate((el) => { const cs = getComputedStyle(el); return { bottom: parseFloat(cs.borderBottomWidth), top: parseFloat(cs.borderTopWidth), colour: cs.borderTopColor }; });
    const rest = await read();
    expect(rest.bottom).toBeGreaterThanOrEqual(2);
    expect(rest.colour).not.toBe("rgba(0, 0, 0, 0)");
    await page.locator("#door").focus();
    const focused = await read();
    expect(focused.bottom).toBeGreaterThanOrEqual(2);
    expect(focused.colour).not.toBe(rest.colour);
  } finally { await app.close(); }
});
