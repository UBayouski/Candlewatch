import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DAWN_FIELD, WINDOW_LIGHT } from "./setting";
import { CANDLE_H, FLOOR_Y, LANDSCAPE_CANDLE_H, LANDSCAPE_WAX_BASE_Y } from "./constants";

const CSS_PATH = join(dirname(fileURLToPath(import.meta.url)), "scene.css");
const RAW = readFileSync(CSS_PATH, "utf8");
const CSS = RAW.replace(/\/\*[\s\S]*?\*\//g, "");

// --- parsing ---------------------------------------------------------------------------------

/** `--name: value;` declarations, in file order. */
const declarations = [...CSS.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => ({ name: m[1] ?? "", value: (m[2] ?? "").trim() }));

function palette(name: string): string {
  const found = declarations.filter((d) => d.name === name);
  if (found.length !== 1) throw new Error(`${name} is declared ${found.length} times`);
  return found[0]?.value ?? "";
}

/** `selector { body }` blocks that contain no braces (so nested at-rule contents are matched on their own). */
const blocks = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
  selectors: (m[1] ?? "").split(",").map((s) => s.trim()),
  body: (m[2] ?? "").trim(),
}));

const rule = (selector: string): string =>
  blocks
    .filter((b) => b.selectors.includes(selector))
    .map((b) => b.body)
    .join(" ");

const usesVar = (name: string): boolean => new RegExp(`var\\(${name}(?=[\\s,)])`).test(CSS);

// --- colour maths (WCAG 2.x relative luminance) -------------------------------------------------

function rgb(hex: string): [number, number, number] {
  const h = hex.trim().replace(/^#/, "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// --- tests -----------------------------------------------------------------------------------

describe("reduced motion (R9.5)", () => {
  it("has a prefers-reduced-motion block that switches off every animation and transition", () => {
    expect(CSS).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    const body = blocks.find((b) => b.selectors.includes(".candle-scene *"))?.body ?? "";
    expect(body).toMatch(/animation:\s*none/);
    expect(body).toMatch(/transition:\s*none/);
  });

  it("only switches motion on after the first paint (data-settled), outside the reduced-motion block", () => {
    const motion = blocks.filter((b) => /\b(transition|animation)\s*:/.test(b.body) && !/:\s*none\s*!important/.test(b.body));
    expect(motion.length).toBeGreaterThan(0);
    for (const b of motion) {
      expect(b.selectors.every((s) => s.includes('[data-settled="true"]')), b.selectors.join(",")).toBe(true);
    }
  });
});

describe("custom properties (design 6.2)", () => {
  const written = [
    "--wax-height",
    "--drips",
    "--flame-height",
    "--flame-blue",
    "--flame-ragged",
    "--flame-glow",
    "--smoke",
    "--stub",
    "--light-radius",
    "--dawn",
    "--flicker-lean",
    "--flicker-height",
    "--flicker-glow",
  ];

  it("every property the renderer writes is read by at least one rule", () => {
    for (const name of written) expect(usesVar(name), name).toBe(true);
  });

  it("every one of them has a default for the instant before the first model", () => {
    for (const name of written) expect(declarations.some((d) => d.name === name), name).toBe(true);
  });

  it("keeps the head and both light layers aligned with the wax in each composition", () => {
    expect(rule(".candle-scene")).toContain(`* ${CANDLE_H}px - var(--wax-height) * var(--candle-extra-height)`);
    expect(rule(".candle-scene[data-landscape]")).toContain(`--candle-extra-height: ${LANDSCAPE_CANDLE_H - CANDLE_H}px`);
    expect(rule(".candle-scene[data-landscape]")).toContain(`--foot-lift: ${FLOOR_Y - LANDSCAPE_WAX_BASE_Y}px`);
    for (const selector of [".pool", ".pool-tint", ".head"]) expect(rule(selector)).toContain("var(--head-offset)");
    expect(rule(".candle-scene[data-landscape] .body")).toContain(`var(--wax-height) * ${LANDSCAPE_CANDLE_H} / ${CANDLE_H}`);
  });
});

describe("one thing per element (F4, F6)", () => {
  it(".pool has no opacity rule: its intensity is constant", () => {
    expect(rule(".pool")).not.toMatch(/opacity/);
    expect(rule(".pool")).not.toContain("--flame-glow");
  });

  it(".night is constant: no opacity, and it reads neither --dawn nor --flame-glow", () => {
    const body = rule(".night");
    expect(body).not.toMatch(/opacity/);
    expect(body).not.toContain("--dawn");
    expect(body).not.toContain("--flame-glow");
    expect(body).toContain("var(--room-night)");
  });

  it("the directional light and tint use the same field and eased dawn amount", () => {
    const { compact, landscape, exposure, tint, warmth } = DAWN_FIELD;
    expect(rule(".dawn-field")).toContain(`translate(${compact.x}px, ${compact.y}px) scale(${compact.rx}, ${compact.ry})`);
    expect(rule(".candle-scene[data-landscape] .dawn-field")).toContain(
      `matrix(${landscape.rx}, 0, ${landscape.shift}, ${landscape.ry}, ${landscape.x}, ${landscape.y})`,
    );
    expect(rule(".dawn-light")).toContain(`calc(var(--wl-k) * ${exposure})`);
    expect(rule(".dawn-tint")).toContain(`calc(var(--wl-k) * ${tint})`);
    expect(palette("--wl-night")).toBe(String(WINDOW_LIGHT.dawn));
    expect(rule(".candle-scene")).toContain("--wl: var(--wl-night)");
    expect(rule('.candle-scene[data-phase="snuffed"]')).toContain("--wl: var(--wl-snuffed)");
    expect(rgb(palette("--room-dawn-warmth"))).toEqual(warmth);
    expect(rule(".window-dawn")).toContain("var(--dawn)");
    expect(CSS).not.toContain(".zone-dawn");
  });

  it(".halo is the only reader of the flame glow", () => {
    const readers = blocks.filter((b) => b.body.includes("--flame-glow") || b.body.includes("--flicker-glow"));
    const names = new Set(readers.flatMap((b) => b.selectors).filter((s) => !s.startsWith(".candle-scene {")));
    expect([...names].filter((s) => s !== ".candle-scene")).toEqual([".halo"]);
  });

  it(".stub takes its opacity from --stub, and .body is scaleY(--wax-height)", () => {
    expect(rule(".stub")).toContain("opacity: var(--stub)");
    expect(rule(".body")).toContain("scaleY(var(--wax-height))");
    expect(rule(".body")).toContain("transform-origin: 50% 100%");
  });

  it("the drips are scaled by the drip count", () => {
    expect(rule(".drip-1")).toContain("var(--drips) - 0");
    expect(rule(".drip-2")).toContain("var(--drips) - 1");
    expect(rule(".drip-3")).toContain("var(--drips) - 2");
  });

  it("the zone is one flat rest fill with a fixed short shadow of itself, in every phase (R11A.1)", () => {
    // The fill is flat (the contrast handoff of R7.8: the shadow lies above y = 900, never over the text area).
    expect(rule(".zone-rest")).toContain("fill: var(--zone-bg-darkest);");
    // The top edge melts into the room: the shadow is the band's own colour, moved up, so it cannot cover the band. It does not follow --dawn.
    expect(rule(".zone-rest")).toMatch(/filter:\s*drop-shadow\(0 -2px 3px var\(--zone-bg-darkest\)\)/);
    expect(rule(".zone-rest")).not.toContain("--dawn");
    expect(CSS).not.toContain("zone-bg-brightest");
  });

  it("frames the lit table and dish in landscape with a separate lip and rim", () => {
    expect(CSS).not.toMatch(/--(table|dish|floor)\b|\.(table|dish|floor)\b/);
    expect(rule(".candle-scene[data-landscape] .t-lip")).toContain("height: 3.4px");
    // night-and-graveyard R7.5: the rim sits higher and flatter over the deeper near rim; the recess is wider than the wax.
    expect(rule(".candle-scene[data-landscape] .h-rim")).toContain("ry: 6px");
    expect(rule(".candle-scene[data-landscape] .h-in")).toContain("rx: 60px");
  });

  it("defines the visually-hidden class for the placeholder heading", () => {
    const body = rule(".visually-hidden");
    expect(body).toContain("width: 1px");
    expect(body).toContain("height: 1px");
    expect(body).not.toMatch(/display:\s*none/);
  });
});

describe("palette and contrast (R7.7, R7.8)", () => {
  const ivory = palette("--wax-ivory");
  const roomDark = palette("--room-bg-darkest");
  const roomBright = palette("--room-bg-brightest");
  const zoneDark = palette("--zone-bg-darkest");

  it("publishes the three handoff colours", () => {
    expect([roomDark, roomBright, zoneDark]).toEqual(["#05070d", "#566683", "#080b12"]);
    expect(ivory).toBe("#efe6cf");
  });

  it("every background colour the scene paints above the floor lies between the room bounds", () => {
    const lo = luminance(roomDark);
    const hi = luminance(roomBright);
    const night = palette("--room-night");
    const stops: Record<string, string> = {
      "--room-night": night,
      "--wall-top": palette("--wall-top"),
      "--wall-low": palette("--wall-low"),
      "--window-moon": palette("--window-moon"),
      "--window-night": palette("--window-night"),
      "--room-dawn-pane": palette("--room-dawn-pane"),
      "--room-dawn-pane-top": palette("--room-dawn-pane-top"),
      "--room-dawn-warmth": palette("--room-dawn-warmth"),
    };
    for (const [name, colour] of Object.entries(stops)) {
      expect(luminance(colour), name).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(luminance(colour), name).toBeLessThanOrEqual(hi + 1e-9);
    }
  });

  it("ivory against the room bounds and the zone is at least 4.5:1, with the documented figures", () => {
    const figures: [string, string, number][] = [
      ["room darkest", roomDark, 16.2],
      ["room brightest", roomBright, 4.66],
      ["zone darkest", zoneDark, 15.83],
    ];
    for (const [name, colour, expected] of figures) {
      const ratio = contrast(ivory, colour);
      expect(ratio, name).toBeGreaterThanOrEqual(4.5);
      expect(Math.round(ratio * 100) / 100, name).toBe(expected);
    }
  });

  it("ivory against the warm dawn tokens meets 4.5:1", () => {
    for (const token of ["--room-dawn-pane", "--room-dawn-pane-top", "--room-dawn-warmth"])
      expect(contrast(ivory, palette(token))).toBeGreaterThanOrEqual(4.5);
  });

  it("text at least as bright as ivory keeps 4.5:1 on the zone (the handoff rule)", () => {
    const brightest = "#ffffff";
    expect(luminance(ivory)).toBeCloseTo(0.7945, 3);
    expect(contrast(brightest, zoneDark)).toBeGreaterThan(contrast(ivory, zoneDark));
  });

  it("the window at rest is a constant, faint moonlight gradient: dimmer than before, visible against the night and the wall (F3)", () => {
    const moon = palette("--window-moon");
    const base = palette("--window-night");
    const round = (x: number): number => Math.round(x * 100) / 100;
    expect(round(contrast(moon, palette("--room-night")))).toBe(1.33);
    expect(round(contrast(moon, palette("--wall-top")))).toBe(1.15);
    expect(round(contrast(base, palette("--room-night")))).toBe(1.1);
    expect(contrast(moon, palette("--room-night"))).toBeGreaterThanOrEqual(1.25);
    expect(contrast(moon, palette("--wall-top"))).toBeGreaterThanOrEqual(1.1);
    expect(contrast(base, palette("--room-night"))).toBeGreaterThanOrEqual(1.08);
    expect(luminance(moon)).toBeGreaterThan(luminance(base)); // lighter at the top
    expect(luminance(moon)).toBeLessThan(0.0259); // dimmer than the first pane (#233152)
    // Constant: each colour is declared once, and nothing in a state rule changes the resting pane.
    expect(CSS.match(/--window-moon\s*:/g)).toHaveLength(1);
    expect(CSS.match(/--window-night\s*:/g)).toHaveLength(1);
    expect(rule(".window-rest")).toBe("fill: url(#cw-window-grad);");
    expect(rule(".st-window-moon")).toBe("stop-color: var(--window-moon);");
    expect(rule(".st-window-night")).toBe("stop-color: var(--window-night);");
  });

  it("the drips use a wax fill with a darker edge", () => {
    const body = rule(".drip");
    expect(body).toContain("fill: url(#cw-drip-wax)");
    expect(rule(".st-drip-edge")).toContain("var(--wax-shade)");
  });
});

describe("review changes (task 23)", () => {
  it("the halo is tinted by the flame's blue amount: both halo stops mix the blue flame colour in by --flame-blue", () => {
    for (const name of [".st-halo-in", ".st-halo-out"]) {
      const body = rule(name);
      expect(body, name).toContain("color-mix(in srgb");
      expect(body, name).toContain("var(--flame-blue-outer)");
      expect(body, name).toContain("var(--flame-blue) * 100%");
      expect(body, name).toContain("var(--halo)");
    }
    // The halo's blue is the flame's own blue, not a new colour.
    expect(CSS).not.toMatch(/--halo-blue/);
  });

  it("the ember is hidden at rest and fades over 10 s under data-ember=on, and is still under reduced motion (R11A.3, R11A.4)", () => {
    expect(rule(".ember")).toContain("opacity: 0");
    expect(rule(".candle-scene[data-settled=\"true\"][data-ease=\"true\"][data-ember=\"on\"] .ember")).toContain("animation: ember-fade 10s linear forwards");
    expect(CSS).toMatch(/@keyframes ember-fade \{\s*from \{ opacity: 1; \}\s*to \{ opacity: 0; \}\s*\}/);
    expect(CSS).not.toContain("--cooling");
    // The existing reduced-motion rule removes every animation, so the ember stays at opacity 0.
    expect(CSS).toMatch(/prefers-reduced-motion: reduce\) \{[^@]*animation: none !important/);
  });

  it("the ember has a strong mid stop and an opaque centre", () => {
    expect(rule(".st-ember-in")).toContain("stop-opacity: 1");
    expect(rule(".st-ember-mid")).toMatch(/stop-opacity:\s*0\.[7-9]/);
    expect(rule(".st-ember-out")).toContain("stop-opacity: 0");
  });
});

describe("room-art: static setting and light rules",()=>{
 // Owner correction, 2026-11-28 (room-furniture R5.11, R5.13): the five spine colours are muted and clearly below the flame in brightness and colourfulness.
 it("keeps each spine below the flame in brightness and chroma and away from the flame, wax and amber colours",()=>{
  const spines=["--set-spine-red","--set-spine-green","--set-spine-blue","--set-spine-ochre","--set-spine-brown"].map(n=>[n,palette(n)] as const);
  const chroma=(h:string)=>{const c=rgb(h);return Math.max(...c)-Math.min(...c);};
  const value=(h:string)=>Math.max(...rgb(h));
  const flame=["--flame-amber-outer","--flame-amber-mid","--flame-core"].map(palette);
  const amber=palette("--flame-amber-outer");
  for(const [name,hex] of spines){
   expect(value(hex),`${name} brightness`).toBeLessThanOrEqual(value(amber)*0.7);
   expect(luminance(hex),`${name} luminance`).toBeLessThan(luminance(palette("--flame-amber-mid"))*0.35);
   expect(chroma(hex),`${name} chroma`).toBeLessThanOrEqual(chroma(amber)*0.6);
   for(const f of [...flame,palette("--wax-ivory"),palette("--wax-shade"),palette("--halo")]){
    const a=rgb(hex),b=rgb(f);
    expect(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),`${name} against ${f}`).toBeGreaterThan(100);
   }
   expect(usesVar(name),name).toBe(true);
  }
 });
 it("has exactly the thirty-five scene-owned tokens (30 + the five spine tokens, owner corrections 2026-11-28) within the room luminance stops",()=>{
  const tokens=declarations.filter(d=>d.name.startsWith("--set-"));expect(tokens).toHaveLength(35);
  for(const t of tokens){expect(luminance(t.value),t.name).toBeGreaterThanOrEqual(luminance(palette("--room-bg-darkest")));expect(luminance(t.value),t.name).toBeLessThanOrEqual(luminance(palette("--room-bg-brightest")));}
 });
 it("keeps setting descendants static and free of model variables",()=>{
  const model=readFileSync(new URL("./render.ts",import.meta.url),"utf8").match(/"--[\w-]+"/g)??[];
  for(const b of blocks.filter(b=>b.selectors.some(s=>/\.(?:setting|s-[\w-]+|t-[\w-]+|h-[\w-]+|f-[\w-]+|w-[\w-]+|st-veil|st-table-[\w-]+)(?=[\s.:#>{,]|$)/.test(s)))){
   expect(b.body,b.selectors.join(",")).not.toMatch(/(?:animation|transition)\s*:/);
   for(const v of model)expect(b.body,b.selectors.join(",")).not.toContain(`var(${v.slice(1,-1)}`);
  }
 });
 it("registers and eases the window level, with the reduced-motion override",()=>{
  expect(CSS).toMatch(/@property --wl-k\s*\{[^}]*syntax: "<number>";[^}]*inherits: true;[^}]*initial-value: 0/);
  expect(rule('.candle-scene[data-settled="true"][data-ease="true"]')).toContain("transition: --wl-k 3s ease");
  expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: none !important/);
 });
 it("lifts the drawn Door by --door-lift room units and never eases it (R9.2, R9.6)",()=>{
  expect(rule(".door-wood")).toContain("translateY(calc(var(--door-lift, 0) * -1px))");
  expect(rule(".door-wood")).not.toMatch(/transition|animation/);
 });
 it("draws the Door's iron bar and brackets only while a session runs, from the existing data-phase (owner correction 1)",()=>{
  for(const part of [".w-bar",".w-brackets"])expect(rule(part)).toContain("display: none");
  for(const phase of ["lit","paused"])for(const part of ["w-bar","w-brackets"])expect(CSS).toContain(`.candle-scene[data-phase="${phase}"] .${part}`);
  for(const phase of ["idle","burned-out","snuffed"])expect(CSS).not.toContain(`.candle-scene[data-phase="${phase}"] .w-bar`);
  expect(rule(".w-mortar")).toContain("var(--set-joint)");
  expect(rule(".w-bar")).not.toMatch(/animation|transition|filter/);
 });
 it("hides both pool holes in idle and drops setting/tint in forced colours",()=>{
  for(const cls of ["pool","pool-tint"])expect(rule(`.candle-scene[data-phase="idle"] .${cls}`)).toContain("display: none");
  expect(CSS).toMatch(/@media \(forced-colors: active\)[\s\S]*\.setting, \.warm-tint, \.door-wood, \.stars, \.spider-rig \{ display: none/); // the spider now sits above the night layer (room-furniture owner item 4)
  expect(CSS).toMatch(/@media \(forced-colors: active\)[\s\S]*\.candle-scene\[data-landscape\] \.holder-foreground \{ display: none/);
  expect(rule(".h-shadow")).toContain("display: none");
 });
});
