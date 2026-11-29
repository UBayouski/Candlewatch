// night-and-graveyard R11A.5 (task 16A.3): in `burned-out` the ghost layer keeps the same plan (placement, variant, tilt, size and
// overflow count) and only marks its root with data-dawn, so ghosts.css draws them paler and still. A new session clears the mark.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { State } from "../engine";
import { placeControls } from "../ui/layout";
import { createGhostLayer } from "./layer";
import type { GhostLayerInput } from "./layer";

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "ghosts.css"), "utf8");

interface FakeElement {
  readonly tag: string;
  readonly attrs: Map<string, string>;
  readonly children: FakeElement[];
  textContent: string;
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  hasAttribute(name: string): boolean;
  removeAttribute(name: string): void;
  append(...nodes: FakeElement[]): void;
  insertBefore(node: FakeElement, before: FakeElement | null): void;
  remove(): void;
  readonly firstElementChild: FakeElement | null;
  readonly classList: { add(token: string): void };
  addEventListener(): void;
}

function fakeElement(tag: string): FakeElement {
  const el: FakeElement = {
    tag,
    attrs: new Map(),
    children: [],
    textContent: "",
    setAttribute: (name, value) => void el.attrs.set(name, value),
    getAttribute: (name) => el.attrs.get(name) ?? null,
    hasAttribute: (name) => el.attrs.has(name),
    removeAttribute: (name) => void el.attrs.delete(name),
    append: (...nodes) => void el.children.push(...nodes),
    insertBefore: (node, before) => {
      const at = before === null ? -1 : el.children.indexOf(before);
      if (at < 0) el.children.push(node);
      else el.children.splice(at, 0, node);
    },
    remove: () => undefined,
    get firstElementChild() {
      return el.children[0] ?? null;
    },
    classList: { add: (token) => void el.attrs.set("class", `${el.attrs.get("class") ?? ""} ${token}`.trim()) },
    addEventListener: () => undefined,
  };
  return el;
}

/** The layer's svg: the one child the layer appends to its host. */
function svgOf(parent: FakeElement): FakeElement {
  const svg = parent.children[0];
  if (svg === undefined) throw new Error("no ghost layer svg");
  return svg;
}

let host: FakeElement;
beforeEach(() => {
  host = fakeElement("div");
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => fakeElement(tag) });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const input = (phase: State["phase"], reduced = false): GhostLayerInput => ({
  on: true,
  reduced,
  phase,
  layout: placeControls(1280, 800),
  ghosts: { hidden: 3, drawn: Array.from({ length: 12 }, (_, index) => ({ index, slot: index, size: 1 + (index % 3) * 0.25 })) },
});

/** Every ghost's slot, index, size, position and tilt and scale, and the overflow mark: the plan as drawn. */
function drawn(svg: FakeElement): unknown {
  const ghosts = svg.children
    .filter((c) => c.attrs.get("class") === "ghost")
    .map((g) => ({
      slot: g.attrs.get("data-slot"),
      index: g.attrs.get("data-index"),
      size: g.attrs.get("data-size"),
      at: g.attrs.get("transform"),
      drift: g.firstElementChild?.attrs.get("transform"),
      variant: g.firstElementChild?.children[0]?.attrs.get("d"),
    }));
  const mark = svg.children.find((c) => c.attrs.get("class") === "overflow");
  return { ghosts, mark: mark?.textContent, markHidden: mark?.attrs.has("hidden") };
}

describe("the ghosts at dawn (R11A.5)", () => {
  it("draws the same plan in lit and in burned-out, and marks the root only at dawn", () => {
    const lit = createGhostLayer(host as unknown as HTMLElement);
    lit.apply(input("lit"));
    const litSvg = svgOf(host);
    expect(litSvg.attrs.get("data-dawn")).toBe("false");
    const before = drawn(litSvg);

    lit.apply(input("burned-out"));
    expect(litSvg.attrs.get("data-dawn")).toBe("true");
    expect(drawn(litSvg)).toEqual(before);

    // A page loaded at dawn draws the very same plan.
    const other = fakeElement("div");
    createGhostLayer(other as unknown as HTMLElement).apply(input("burned-out"));
    expect(svgOf(other).attrs.get("data-dawn")).toBe("true");
    expect(drawn(svgOf(other))).toEqual(before);
    expect((before as { ghosts: unknown[] }).ghosts).toHaveLength(12);
  });

  it("with a plan of fewer than 12 anchors, draws only the ghosts that have an anchor and counts the rest in the overflow mark (R3.8)", () => {
    // 360 x 560 holds 10 anchors (the book shelf omitted); the engine's count is unchanged, only the drawing is.
    const layer = createGhostLayer(host as unknown as HTMLElement);
    layer.apply({ ...input("lit"), layout: placeControls(360, 560) });
    const { ghosts, mark, markHidden } = drawn(svgOf(host)) as { ghosts: unknown[]; mark: string; markHidden: boolean };
    expect(ghosts).toHaveLength(10);
    expect(markHidden).toBe(false);
    expect(mark).toContain("5"); // 3 older ones plus the 2 without an anchor
  });

  it("returns to the lit look when a new session is lit, and is not set in any other phase", () => {
    const layer = createGhostLayer(host as unknown as HTMLElement);
    for (const [phase, dawn] of [["burned-out", "true"], ["lit", "false"], ["paused", "false"], ["snuffed", "false"], ["idle", "false"]] as const) {
      layer.apply(input(phase));
      expect(svgOf(host).attrs.get("data-dawn"), phase).toBe(dawn);
    }
  });

  it("ghosts.css: at dawn the drift is one third of the lit translation with the same duration, and none under reduced motion (R11A.8)", () => {
    const frames = (name: string): number[][] => {
      const body = new RegExp(`@keyframes ${name} \\{([^@]*?)\\n\\}`).exec(css)?.[1] ?? "";
      return [...body.matchAll(/translate:\s*(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])]);
    };
    const lit = frames("ghost-drift"), dawn = frames("ghost-drift-dawn");
    expect(lit).toHaveLength(3);
    expect(dawn).toHaveLength(3);
    lit.forEach((p, i) => p.forEach((v, j) => expect(dawn[i]?.[j]).toBeCloseTo(v / 3, 2)));
    // Only the name changes at dawn, so each slot's own duration (and delay) stays: the same period.
    expect(css).toMatch(/\.ghost-layer\[data-dawn="true"\] \.drift \{\s*animation-name: ghost-drift-dawn;\s*\}/);
    expect(css).toMatch(/\.ghost-layer\[data-reduced="true"\]\[data-dawn="true"\] \.drift \{\s*animation: none;\s*\}/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*animation: none !important;/);
  });

  it("ghosts.css: at dawn the body takes the published pale values; the lit values stay the default", () => {
    expect(css).toMatch(/\.ghost-layer \.body \{[^}]*fill-opacity: var\(--ghost-opacity\);[^}]*stroke-opacity: var\(--ghost-stroke-opacity\);/);
    expect(css).toMatch(/\.ghost-layer\[data-dawn="true"\] \.body \{\s*fill-opacity: var\(--ghost-opacity-dawn\);\s*stroke-opacity: var\(--ghost-stroke-opacity-dawn\);\s*\}/);
    const num = (name: string): number => Number(new RegExp(`${name}:\\s*([\\d.]+);`).exec(css)?.[1]);
    expect(num("--ghost-opacity-dawn")).toBeLessThan(num("--ghost-opacity"));
    expect(num("--ghost-stroke-opacity-dawn")).toBeLessThan(num("--ghost-stroke-opacity"));
    // The per-slot rules set only the duration and delay, so they cannot restart the drift at dawn.
    for (const rule of css.match(/\[data-slot="\d+"\] \.drift \{[^}]*\}/g) ?? []) expect(rule).not.toMatch(/animation(?:-name)?:\s*ghost-drift|animation:\s/);
  });
});
