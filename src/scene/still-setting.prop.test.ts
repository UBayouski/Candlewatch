// Property 6 of room-furniture: the book shelf and the cobweb are unchanging still setting.
// Feature: room-furniture, Property 6: The book shelf and the web are unchanging still setting
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { INITIAL_STATE } from "../engine";
import { PROP_PARAMS, arbScript, arbT0, runScript } from "../engine/test-kit";
import { sceneModel } from "./model";
import { createScene } from "./render";
import type { SceneRoot } from "./render";
import { ROOM_SVG } from "./room";

const CSS = readFileSync(new URL("./scene.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The markup of one group, from its opening tag to the matching close (the groups hold no nested group except the jar's own paths). */
const groupOf = (svg: string, cls: string): string => {
  const start = svg.indexOf(`<g class="${cls}"`);
  if (start < 0) return "";
  let depth = 0;
  for (const m of svg.slice(start).matchAll(/<g[\s>]|<\/g>/g)) {
    depth += m[0] === "</g>" ? -1 : 1;
    if (depth === 0) return svg.slice(start, start + m.index + 4);
  }
  return "";
};

/** Every rule that styles the book shelf or the cobweb, and what each one reads. */
const RULES = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map((m) => ({ selector: (m[1] ?? "").trim(), body: m[2] ?? "" }))
  .filter(({ selector }) => /\.bookshelf|\.cobweb|\.bs-|\.web-/.test(selector));
const READ_PROPERTIES = new Set(RULES.flatMap(({ body }) => [...body.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] ?? "")));
const READ_ATTRIBUTES = new Set(RULES.flatMap(({ selector }) => [...selector.matchAll(/\[(data-[\w-]+)/g)].map((m) => m[1] ?? "")));

interface Recording {
  readonly root: SceneRoot;
  readonly properties: Map<string, Set<string>>;
  readonly attributes: Map<string, Set<string>>;
  htmlWrites: number;
  html: () => string;
}

function recorder(): Recording {
  const properties = new Map<string, Set<string>>(), attributes = new Map<string, Set<string>>();
  const note = (map: Map<string, Set<string>>, name: string, value: string): void => {
    map.set(name, (map.get(name) ?? new Set<string>()).add(value));
  };
  let html = "";
  const recording: Recording = {
    root: {
      get innerHTML() { return html; },
      set innerHTML(value: string) { html = value; recording.htmlWrites += 1; },
      style: { setProperty: (name, value) => note(properties, name, value) },
      classList: { add: () => undefined },
      setAttribute: (name, value) => note(attributes, name, value),
    },
    properties,
    attributes,
    htmlWrites: 0,
    html: () => html,
  };
  return recording;
}

describe("Property 6: The book shelf and the web are unchanging still setting", () => {
  it("styles them from setting tokens and the viewport only, never from a value the scene writes", () => {
    expect(RULES.length).toBeGreaterThan(0);
    for (const name of READ_PROPERTIES) expect(name, `${name} read by a book shelf or web rule`).toMatch(/^--set-/);
    for (const name of READ_ATTRIBUTES) expect(["data-landscape", "data-bookshelf"], name).toContain(name);
  });

  it("keeps their markup and every property or attribute they read byte-identical over any event sequence, in both motion settings", () => {
    const shelf = groupOf(ROOM_SVG, "bookshelf"), web = groupOf(ROOM_SVG, "cobweb");
    expect(shelf).not.toBe("");
    expect(web).not.toBe("");
    fc.assert(
      fc.property(arbT0, arbScript, fc.boolean(), fc.boolean(), (t0, script, reduced, bookShelf) => {
        const rec = recorder();
        const scene = createScene(rec.root);
        const start = rec.html();
        const trace = runScript(script, t0);
        // An empty script applies nothing; start the sequence from the idle state in that case.
        const steps = trace.length > 0 ? trace : [{ after: INITIAL_STATE, now: t0 }];
        for (const { after, now } of steps) {
          scene.apply(sceneModel(after, now, { reducedMotion: reduced }), { labelSuffix: "0 distractions", bookShelf, todaysStubCount: script.length % 7 });
          // The markup is written once, at creation, and never again.
          expect(rec.htmlWrites).toBe(1);
          expect(rec.html()).toBe(start);
          expect(groupOf(rec.html(), "bookshelf")).toBe(shelf);
          expect(groupOf(rec.html(), "cobweb")).toBe(web);
        }
        // No property the rules read is ever written; the one attribute they read besides the composition is the viewport's.
        for (const name of READ_PROPERTIES) expect(rec.properties.has(name), `${name} written`).toBe(false);
        for (const name of READ_ATTRIBUTES) {
          if (name === "data-bookshelf") expect([...(rec.attributes.get(name) ?? [])]).toEqual([bookShelf ? "on" : "off"]);
          else expect(rec.attributes.has(name), `${name} written`).toBe(false);
        }
      }),
      PROP_PARAMS,
    );
  });
});
