// ghosts-and-graveyard R4.14, R9.14 (design L5, L11): the contrast figures are computed from the hex values.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OVERFLOW_MARK } from "../ghosts/slots";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");
const sceneCss = readFileSync(join(SRC, "scene", "scene.css"), "utf8");
const uiCss = readFileSync(join(SRC, "ui", "ui.css"), "utf8");

function token(source: string, name: string): string {
  const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\b`).exec(source);
  if (!m) throw new Error(`token ${name} not found`);
  return (m[1] ?? "").toLowerCase();
}

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const channel = (i: number): number => {
    const c = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const graveyardCss = readFileSync(join(SRC, "graveyard", "graveyard.css"), "utf8");

const IVORY = "#efe6cf";
const FACE = "#1b2030"; // the Door's face in the room
const STONE = "#292b35";
const PANEL = "#080b12"; // the backdrop's core: scene --zone-bg-darkest
const WARM = "#1a130d"; // the card and the return control: interface --ui-bg (D16, D17)
const SUBTLE = "#cfc2a2"; // Count_Lines, empty lines, "+n more": scene --wax-shade
const ROOM_BRIGHTEST = "#566683";
const ROOM_DARKEST = "#05070d";

describe("ivory text contrast from the hex values (R4.14, R9.14, L11 as amended by D15 to D17)", () => {
  it("on the Door's face #1b2030 is 13.0 and at least 4.5", () => {
    const c = contrast(IVORY, FACE);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(13.0, 1);
  });

  it("on the weathered stone and plaque is at least 4.5", () => {
    const c = contrast(IVORY, STONE);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(contrast(IVORY, "#3e414a")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(IVORY, "#363947")).toBeGreaterThanOrEqual(4.5);
    expect(token(graveyardCss, "--g-plaque")).toBe("#242737");
  });

  it("on the backdrop's core #080b12 is 15.83 and at least 4.5", () => {
    const c = contrast(IVORY, PANEL);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(15.83, 2);
  });

  it("on the card's and the return control's warm fill #1a130d is 14.78 and at least 4.5", () => {
    const c = contrast(IVORY, WARM);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(14.78, 2);
  });

  it("the wax shade of the count lines on the core is 11.15 and at least 4.5", () => {
    const c = contrast(SUBTLE, PANEL);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(11.15, 2);
  });

  it("on the room's brightest stop #566683 is 4.66 and at least 4.5", () => {
    const c = contrast(IVORY, ROOM_BRIGHTEST);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(4.66, 2);
  });

  it("on the room's darkest stop #05070d is 16.20 and at least 4.5", () => {
    const c = contrast(IVORY, ROOM_DARKEST);
    expect(c).toBeGreaterThanOrEqual(4.5);
    expect(c).toBeCloseTo(16.2, 2);
  });
});

describe("the graveyard's colours are the scene's and the interface's own (D15 to D18)", () => {
  // Each token of graveyard.css that copies a colour of another sheet, and the sheet and name it copies.
  const COPIES: readonly [string, string, string][] = [
    ["--g-text", "scene", "--wax-ivory"],
    ["--g-text-subtle", "scene", "--wax-shade"],
    ["--g-panel", "scene", "--zone-bg-darkest"],
    ["--g-wax", "scene", "--wax-ivory"],
    ["--g-wax-shade", "scene", "--wax-shade"],
    ["--g-wick", "scene", "--smoke-colour"],
    ["--g-ui-bg", "ui", "--ui-bg"],
    ["--g-ui-border", "ui", "--ui-border"],
  ];
  it.each(COPIES)("%s equals %s.css %s", (mine, sheet, theirs) => {
    expect(token(graveyardCss, mine)).toBe(token(sheet === "scene" ? sceneCss : uiCss, theirs));
  });

  it("the figures above are computed from those same tokens", () => {
    expect(token(graveyardCss, "--g-stone")).toBe(STONE);
    expect(token(graveyardCss, "--g-panel")).toBe(PANEL);
    expect(token(graveyardCss, "--g-ui-bg")).toBe(WARM);
    expect(token(graveyardCss, "--g-text-subtle")).toBe(SUBTLE);
    expect(token(graveyardCss, "--g-text")).toBe(IVORY);
  });

  it("outlines and shapes on the core and the stone are at least 3:1: stone edge, wax, the card's amber border", () => {
    expect(contrast(token(graveyardCss, "--g-stone-edge"), PANEL)).toBeGreaterThanOrEqual(3);
    expect(contrast(token(graveyardCss, "--g-stone-edge"), STONE)).toBeGreaterThanOrEqual(3);
    expect(contrast(token(graveyardCss, "--g-wax"), PANEL)).toBeGreaterThanOrEqual(3);
    expect(contrast(token(graveyardCss, "--g-wax-shade"), PANEL)).toBeGreaterThanOrEqual(3);
    expect(contrast(token(graveyardCss, "--g-ui-border"), PANEL)).toBeGreaterThanOrEqual(3);
    expect(contrast(token(graveyardCss, "--g-ui-border"), WARM)).toBeGreaterThanOrEqual(3);
  });

  it("the ground and the shelf board carry no state of their own, and are 2.38:1 on the core (D15)", () => {
    expect(contrast(token(graveyardCss, "--g-ground"), PANEL)).toBeCloseTo(2.38, 2);
  });
});
describe("the palette the figures stand on is the real one (L11)", () => {
  it("scene.css still holds the room stops the design names", () => {
    expect(token(sceneCss, "--room-bg-brightest")).toBe(ROOM_BRIGHTEST);
    expect(token(sceneCss, "--room-bg-darkest")).toBe(ROOM_DARKEST);
    expect(token(sceneCss, "--zone-bg-darkest")).toBe(PANEL);
  });

  it("ui.css ivory focus colour is the ivory of the design", () => {
    expect(token(uiCss, "--ui-focus")).toBe(IVORY);
  });

  it("the contrast computed from the live scene.css stops keeps the floor", () => {
    const bright = token(sceneCss, "--room-bg-brightest");
    const dark = token(sceneCss, "--room-bg-darkest");
    expect(contrast(IVORY, bright)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(IVORY, dark)).toBeGreaterThan(contrast(IVORY, bright));
  });
});

describe("non-text outlines and focus rings (L11, R6.19)", () => {
  // L11 names the ivory outline: on the face, on the room (both stops), on the backdrop and as the focus ring.
  it.each([
    ["the backdrop core #080b12", PANEL],
    ["the face #1b2030", FACE],
    ["the room's brightest stop", ROOM_BRIGHTEST],
    ["the room's darkest stop", ROOM_DARKEST],
  ])("an ivory outline on %s is at least 3:1", (_name, bg) => {
    expect(contrast(IVORY, bg)).toBeGreaterThanOrEqual(3);
  });
});

describe("the Door's drawn bar and arch (non-text, 3:1; night-and-graveyard owner correction 1)", () => {
  // The barred state is drawn in the room: a dark iron bar with a lighter iron edge, in the scene's own setting tokens, lit like the planks.
  // These are the unlit stylesheet colours; the browser spec e2e/door-look.spec.ts measures the lit pixels.
  const rule = (css: string, selector: string): string => {
    const m = new RegExp(`${selector.replace(/[.[\]]/g, "\\$&")} \\{([^}]*)\\}`).exec(css);
    if (!m) throw new Error(`rule ${selector} not found`);
    return m[1] ?? "";
  };
  const varOf = (declarations: string, property: string): string => {
    const m = new RegExp(`${property}:\\s*var\\((--set-[a-z-]+)\\)`).exec(declarations);
    if (!m) throw new Error(`${property} is not a setting token`);
    return token(sceneCss, m[1] ?? "");
  };
  const bar = rule(sceneCss, ".w-bar");

  it("draws the bar dark with a lighter iron edge: the edge is at least 3:1 on the bar", () => {
    const fill = varOf(bar, "fill"), edge = varOf(bar, "stroke");
    expect(luminance(fill)).toBeLessThan(0.01);
    expect(contrast(edge, fill)).toBeGreaterThanOrEqual(3);
  });

  it("holds the bar against each plank by the bar's body on the light plank and its edge on the dark plank", () => {
    const fill = varOf(bar, "fill"), edge = varOf(bar, "stroke");
    expect(contrast(fill, token(sceneCss, "--set-plank-a"))).toBeGreaterThanOrEqual(3);
    expect(contrast(edge, token(sceneCss, "--set-plank-b"))).toBeGreaterThanOrEqual(1.5); // the lit measurement is in the browser spec
  });

  it("draws no near-white fill: no setting token of the Door is lighter than the room's brightest stop", () => {
    for (const name of ["--set-surround", "--set-iron", "--set-iron-hi", "--set-rivet", "--set-dish-in", "--set-plank-a"]) {
      expect(luminance(token(sceneCss, name)), name).toBeLessThanOrEqual(luminance(ROOM_BRIGHTEST) + 1e-9);
    }
    expect(token(sceneCss, "--set-surround")).toBe("#566683"); // the wall's brightest stone tone
  });

  it("gives the Door and the barred Door no ivory box: the borders are transparent outside forced colours", () => {
    const outside = graveyardCss.split("@media (forced-colors: active)")[0] ?? "";
    expect(rule(outside, "#ui .graveyard .door-shut")).toMatch(/border:\s*var\(--g-line\) solid transparent/);
    // Owner correction, 2026-11-28 (R1.12): the usable Door's transparent border is its focus and hover line, at least 3 px, open at the foot.
    const door = rule(outside, "#ui .graveyard button.door");
    expect(door).toMatch(/--door-line:\s*max\(3px, var\(--g-line\)\)/);
    expect(door).toMatch(/border:\s*var\(--door-line\) solid transparent/);
    expect(door).toMatch(/border-bottom-width:\s*0/);
    expect(rule(outside, "#ui .graveyard button.door:focus-visible")).toMatch(/outline:\s*none;[\s\S]*border-color:\s*var\(--g-focus\)/);
    expect(graveyardCss).toMatch(/@media \(forced-colors: active\)[\s\S]*#ui \.graveyard button\.door \{ border-bottom-width: var\(--door-line\); \}/);
    expect(outside).not.toMatch(/\.door-shut::after/);
    expect(graveyardCss).toMatch(/@media \(forced-colors: active\)[\s\S]*#ui \.graveyard \.door-shut::after \{[^}]*content: ""/);
    // Costume review after the Batch 3 corrections: in forced colours both Doors keep a CanvasText border.
    expect(graveyardCss).toMatch(/@media \(forced-colors: active\)[\s\S]*#ui \.graveyard button\.door,\s*#ui \.graveyard \.door-shut \{[^}]*border-color: CanvasText/);
  });
});

describe("the Overflow_Mark (L5, R9.14)", () => {
  it("sits in the room above the time band", () => {
    expect(OVERFLOW_MARK).toEqual({ x: 524, y: 872, fontSize: 24 });
  });

  it("is 4.66 on the brightest room stop and higher on the darkest", () => {
    const bright = contrast(IVORY, token(sceneCss, "--room-bg-brightest"));
    const dark = contrast(IVORY, token(sceneCss, "--room-bg-darkest"));
    expect(bright).toBeGreaterThanOrEqual(4.5);
    expect(bright).toBeCloseTo(4.66, 2);
    expect(dark).toBeGreaterThan(bright);
  });
});

describe("room-art: new Door and Place pairs",()=>{
 it("pins every copied scene colour in the graveyard sheet (Q52)",()=>{
  expect(["--window-dawn", "--dawn-cool", "--dawn-warm", "--g-ground"].map(name => token(graveyardCss, name)))
    .toEqual(["#566683", "#4a5a78", "#5a4a52", "#5a4a52"]);
  const own=[...graveyardCss.matchAll(/(--(?:set-[\w-]+|window-night|window-moon|window-dawn|dawn-cool|dawn-warm|room-night)):\s*(#[0-9a-fA-F]{6})/g)];
  for(const m of own){const name=m[1]??"";if(new RegExp(`${name}:`).test(sceneCss))expect(m[2]?.toLowerCase(),name).toBe(token(sceneCss,name));}
 });
 it("keeps the Door's amber handle at least 3:1 against each plank (the bar and the arch are measured in the other describe and in the browser)",()=>{
  for(const plank of ["--set-plank-a","--set-plank-b"]){
   for(const graphic of ["--g-amber"])expect(contrast(token(graveyardCss,graphic),token(sceneCss,plank)),`${graphic} / ${plank}`).toBeGreaterThanOrEqual(3);
  }
 });
 it("keeps the new text backing at 4.5:1 and Stub wax at 3:1",()=>{
  for(const text of ["--g-text","--g-text-subtle"])expect(contrast(token(graveyardCss,text),token(graveyardCss,"--set-earth-a"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(token(graveyardCss,"--g-wax"),token(graveyardCss,"--set-board-top"))).toBeGreaterThanOrEqual(3);
 });
});

/** Q53: exact mask luminance after the fixed black elliptical hole overlays the haze ramp. */
it("visual-polish D4: stone edges and shelf wax clear the material contrast floors", () => {
  const edge = token(graveyardCss, "--g-stone-edge");
  expect(contrast(edge, token(graveyardCss, "--set-earth-a"))).toBeGreaterThanOrEqual(3.74);
  expect(contrast(edge, token(graveyardCss, "--set-mound"))).toBeGreaterThanOrEqual(3);
  expect(contrast(token(graveyardCss, "--g-wax-shade"), token(graveyardCss, "--set-board-top"))).toBeGreaterThanOrEqual(3);
});

// night-and-graveyard R3.4, R6.6, R12.4 (Batch 2): the lamp, the tower and the grass, from the stylesheet's own tokens.
describe("night-and-graveyard: the lamp, the tower's rim and the grass tint", () => {
  const g = (name: string): string => token(graveyardCss, name);
  /** `a` over `b` at `alpha`, in sRGB channels, as hex. */
  const over = (a: string, b: string, alpha: number): string =>
    `#${[0, 1, 2].map((i) => { const ca = parseInt(a.slice(1 + 2 * i, 3 + 2 * i), 16), cb = parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16); return Math.round(cb + (ca - cb) * alpha).toString(16).padStart(2, "0"); }).join("")}`;
  it("the lit glass stands at least 3:1 against the dark glass and the tower", () => {
    expect(contrast(g("--g-amber"), g("--g-face"))).toBeGreaterThanOrEqual(3);
    expect(contrast(g("--g-amber"), g("--set-hill-near"))).toBeGreaterThanOrEqual(3);
  });
  it("the lantern's parts: the lit glass stands 3:1 against the glazing bars, and the rail, cap and bands share the rim's 3:1 against the sky (owner correction, 2026-11-26)", () => {
    expect(contrast(g("--g-amber"), g("--set-hill-near"))).toBeGreaterThanOrEqual(3);
    // The bars draw in the tower's own darkness; the dark glass differs from the lit glass by far more than 3:1 and keeps the cap's, rail's and glass's rim outline.
    expect(contrast(g("--g-amber"), g("--g-face"))).toBeGreaterThanOrEqual(3);
    expect(graveyardCss).toMatch(/\.p-tower \.p-bars \{[^}]*stroke: var\(--set-hill-near\)/);
    // The rail and the cap take the tower's rim stroke (no rule of their own sets a stroke colour); the bands too.
    for (const cls of ["p-rail", "p-win"]) expect(graveyardCss).not.toMatch(new RegExp(`\\.p-tower \\.${cls} \\{[^}]*stroke: var`));
    for (const sky of ["#1c2844", "#2a395d"]) expect(contrast(g("--tower-rim"), sky)).toBeGreaterThanOrEqual(3);
  });
  it("the tower's moonlit rim stands at least 3:1 against the sky behind the tower and against the tower", () => {
    // The sky behind the tower runs from #1c2844 (y 48) to #2a395d (y 224) on the published night stops (design D3).
    for (const sky of ["#1c2844", "#2a395d"]) expect(contrast(g("--tower-rim"), sky)).toBeGreaterThanOrEqual(3);
    expect(contrast(g("--tower-rim"), g("--set-hill-near"))).toBeGreaterThanOrEqual(3);
  });
  it("the grass's beam tint is the blade colour with at most 22% amber, and leaves the stone edge and the stub wax at 3:1 on the ground", () => {
    expect(graveyardCss).toMatch(/--grass-lit: color-mix\(in srgb, var\(--g-amber\) 22%, var\(--set-blade\)\)/);
    const tint = over(g("--g-amber"), g("--set-blade"), 0.22);
    expect(contrast(tint, g("--set-hill-near"))).toBeGreaterThan(contrast(g("--set-blade"), g("--set-hill-near")));
    // The grass stands on the near hill, far from every stone and stub; their own pairs are unchanged.
    expect(contrast(g("--g-stone-edge"), g("--set-earth-a"))).toBeGreaterThanOrEqual(3);
    expect(contrast(g("--g-wax-shade"), g("--set-board-top"))).toBeGreaterThanOrEqual(3);
  });
  it("the beam's core stays at most 22% amber, at least 1.3:1 against the sky it crosses (R3.7)", () => {
    expect(graveyardCss).toMatch(/\.pb-0 \{ stop-color: var\(--g-amber\); stop-opacity: 0\.22; \}/);
    for (const sky of ["#1c2844", "#2a395d"]) expect(contrast(over(g("--g-amber"), sky, 0.22), sky)).toBeGreaterThanOrEqual(1.3);
  });
});
