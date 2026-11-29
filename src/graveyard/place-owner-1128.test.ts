// night-and-graveyard owner corrections, 2026-11-28 (room-furniture task 13): R2.19 stone seating, R6.7 two grass clumps, R4.14 the
// falling star's arrival flash. Pure geometry, plus the stylesheet and the view source read as text (this folder reads no DOM).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { stoneFace, stoneRect } from "./geometry";
import { GRASS, HILLS, TOWER, grassBaseY, grassPath, moundTopAt, stoneShadow, stoneShadowBehind } from "./place";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, "graveyard.css"), "utf8").replace(/\r\n/g, "\n");
const view = readFileSync(join(here, "view-dom.ts"), "utf8").replace(/\r\n/g, "\n");
const rule = (selector: string): string => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";

// --- R2.19 ---------------------------------------------------------------------------------------------------------------------
it("R2.19: the stone face has no darkening toward its foot, and the rim runs down into the mound", () => {
  const face = /\.stone::after \{\n {2}transform:([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(face).not.toBe("");
  // One flat mineral layer under the texture, and the buried padding in the same colour: no foot gradient, no darker bottom colour.
  expect(face).toContain("linear-gradient(var(--stone-mineral), var(--stone-mineral))");
  expect(face).not.toMatch(/#282820|55%/);
  expect(face).toContain("background-color: var(--stone-mineral);");
  // The rim (::before) is as tall as the face plus the buried body, so it ends under the mound's front cap, not on the face.
  expect(css).toMatch(/\.stone::before,\n#ui \.graveyard \.stone::after \{[^}]*height: calc\(\(var\(--stone-h\) \+ var\(--stone-b, 0\)\) \* var\(--u\)\);/);
  // No line is drawn across the face where the stone meets the mound.
  expect(css).not.toContain(".p-contact");
  expect(view).not.toContain("p-contact");
});

it("R2.19: the contact shadow lies on the mound beside and behind the stone, never above the mound's top edge", () => {
  const face = stoneFace("0:1:0", stoneRect(0), true);
  const r = face.rect;
  for (const [x, y] of stoneShadowBehind(r)) {
    expect(x).toBeGreaterThanOrEqual(r.x - 4);
    expect(x).toBeLessThanOrEqual(r.x + r.w);
    expect(y).toBeGreaterThanOrEqual(moundTopAt(r, 1, x) + 1 - 1e-9);
  }
  // Some of it shows to the left of the stone, and some of it is behind the face; the right-hand patch of round 6 stays.
  expect(Math.min(...stoneShadowBehind(r).map(([x]) => x))).toBeLessThan(r.x);
  expect(Math.max(...stoneShadowBehind(r).map(([x]) => x))).toBeGreaterThanOrEqual(r.x + r.w);
  expect(Math.min(...stoneShadow(r).map(([x]) => x))).toBeGreaterThan(r.x + r.w);
  expect(view).toMatch(/p-shadow",\[stoneShadow\(r,k\),stoneShadowBehind\(r,k\)\]/);
});

// --- R6.7 ----------------------------------------------------------------------------------------------------------------------
it("R6.7: four or five clumps, each one path at most 30 units wide, the two new ones with their own angle and delay", () => {
  expect(GRASS.length).toBeGreaterThanOrEqual(4);
  expect(GRASS.length).toBeLessThanOrEqual(5);
  for (const c of GRASS) {
    const xs = c.blades.flatMap(([dx, , lean]) => [c.x + dx, c.x + dx + lean]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(30);
    expect(c.blades.length).toBeLessThanOrEqual(4 + (c.x === 470 ? 1 : 0));
    expect(grassPath(c).match(/M/g)?.length).toBe(c.blades.length);
    expect(grassBaseY(c.x)).toBeLessThan(214);
  }
  const split = GRASS.filter((c) => c.sway !== undefined);
  expect(split).toHaveLength(2);
  const [a, b] = split;
  expect(a?.blades.length).toBeGreaterThanOrEqual(3);
  expect(b?.blades.length).toBeGreaterThanOrEqual(3);
  expect(a?.sway).not.toBe(b?.sway);
  expect(a?.lag).not.toBe(b?.lag);
  // Slightly different: within 3 degrees and 0.3 s of the old 10 degrees and the beam's delay.
  for (const c of split) {
    expect(Math.abs((c.sway ?? 10) - 10)).toBeLessThanOrEqual(3);
    expect(Math.abs(c.lag ?? 0)).toBeLessThanOrEqual(0.3);
  }
  // Each clump is its own element with its own transform origin at its own base (fill-box, bottom centre); the tip travel stays small.
  expect(rule(".p-grass")).toMatch(/transform-box: fill-box; transform-origin: 50% 100%;/);
  expect(css).toContain("rotate(var(--a, 10deg))");
  for (const c of GRASS) {
    const tallest = Math.max(...c.blades.map(([, h]) => h)), half = (Math.max(...c.blades.map(([dx]) => dx)) - Math.min(...c.blades.map(([dx]) => dx))) / 2;
    expect(Math.hypot(tallest, half) * Math.sin(((c.sway ?? 10) * Math.PI) / 180)).toBeLessThanOrEqual(4);
  }
  // The clumps still stand about the tower's foot, under the beam.
  for (const c of GRASS) expect(Math.abs(c.x - TOWER.cx)).toBeLessThan(80);
  expect(HILLS.near[0]).toBeLessThan(224);
});

it("R6.3, R6.4: the dark lamp's upright clumps and the reduced-motion lean are unchanged", () => {
  expect(css).toContain('[data-lamp="dark"] .p-grass { animation: none; }');
  expect(css).toContain('[data-lamp="lit"] .p-grass[data-under] { transform: rotate(8deg); stroke: var(--grass-lit); }');
  expect(css).toContain('[data-lamp="lit"] .p-grass[data-under="l"] { transform: rotate(-8deg); }');
});

// --- R4.14 ---------------------------------------------------------------------------------------------------------------------
it("R4.14: the flash is bound to the falling star's own class, adds no element, and ends on today's resting look", () => {
  // Only the newest star while the streak plays gets the class; nothing is added for it.
  expect(view).toMatch(/sky\.fall==="streak"&&i===count-1\?"p-state-star p-arrive":"p-state-star"/);
  expect(view.match(/p-arrive/g)?.length).toBe(2);
  // Resting look: the rule for the star is unchanged and the flash rule sits on the two classes together.
  expect(css).toContain(".p-state-star { fill: var(--sky-star); }");
  expect(css).toContain(".p-state-star.p-arrive {");
  expect(css).not.toMatch(/(^|\n)\.p-arrive \{/);
  const frames = /@keyframes star-arrive \{(.*)\}\n/.exec(css)?.[1] ?? "";
  // Dim until 10 ms after the contact (1.51 s of 1.91 s), brighter and larger for 400 ms, then today's resting values
  // (owner correction, 2026-11-28, R4.15: the flash starts at contact or up to 50 ms after it, never before).
  expect(frames).toMatch(/0%, 79\.058% \{ opacity: 0\.15; transform: scale\(1\); \}/);
  expect(frames).toMatch(/84\.293% \{ opacity: 1; fill: #fff; transform: scale\(1\.6\); \}/);
  expect(frames).toMatch(/100% \{ opacity: 1; fill: var\(--sky-star\); transform: scale\(1\); \}/);
  expect(rule(".p-state-star.p-arrive")).toContain("animation: star-arrive 1.91s linear both;");
  // The streak's head reaches the star at 1.5 s, 85.714% of its 1.75 s, at full opacity, then fades; the head's glow starts there too.
  expect(rule(".p-fall")).toContain("animation: fall-streak 1.75s linear forwards;");
  expect(rule(".p-fall-head")).toContain("animation: fall-head 1.75s linear forwards;");
  expect(css).toMatch(/@keyframes fall-streak \{ 0% \{ stroke-dashoffset: 0\.12; opacity: 1; animation-timing-function: ease-in; \} 85\.714% \{ stroke-dashoffset: -0\.88; opacity: 1;/);
  expect(css).toMatch(/@keyframes fall-head \{ 0%, 85\.714% \{ opacity: 0; \}/);
  const contact = Math.round(1750 * 0.85714), flash = Math.round(1910 * 0.79058);
  expect(contact).toBe(1500);
  expect(flash - contact).toBeGreaterThanOrEqual(0);
  expect(flash - contact).toBeLessThanOrEqual(50);
  expect(Math.round(1910 * (1 - 0.79058))).toBe(400);
  // Nothing flashes under reduced motion.
  expect(css).toMatch(/\.p-beam, \.p-grass, \.p-fall, \.p-fall-head, \.p-arrive \{ animation: none !important; \}/);
});
