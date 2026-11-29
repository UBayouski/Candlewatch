// Owner correction, 2026-11-28 (night-and-graveyard R4.15): the falling star's timing. The streak's head must end on the newest state star's centre, the streak
// must still be clearly visible at that contact and fade only after it, and the star's flash must start at contact or up to 50 ms
// after it, never before. CSS animations run on the document timeline, not the page's frozen clock, so the test pauses every
// animation of the falling star and of the newest star and sets them all to the same time, then reads what is drawn.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { HistoryEntry } from "../src/engine";
import { MIN, T0 } from "./controls-fixtures";
import { entryAt, graveyardFixture, openGraveyardApp, openView, stoneHistory } from "./graveyard-fixtures";

const NOON = T0 - 8 * 60 * MIN;
const today = (n: number): HistoryEntry[] => Array.from({ length: n }, (_, i) => entryAt({ endedAt: NOON + (i + 1) * 20 * MIN, outcome: "burned-out", lengthMin: 15 }));
const lit = [...stoneHistory(3), ...today(4)];

interface Sample { t: number; headX: number; headY: number; dist: number; streak: number; glow: number; star: number; scale: number }

/** Samples the falling star and the newest state star from 0 to `end` ms in `step` ms steps, all animations set to the same time. */
async function sample(page: Page, end: number, step: number): Promise<{ starX: number; starY: number; samples: Sample[] }> {
  return page.evaluate(({ end, step }) => {
    const svg = document.querySelector("#graveyard svg.place") as SVGSVGElement;
    const path = svg.querySelector<SVGPathElement>(".p-fall");
    const head = svg.querySelector<SVGCircleElement>(".p-fall-head");
    const stars = [...svg.querySelectorAll<SVGCircleElement>(".p-state-star")];
    const star = stars.at(-1);
    if (!path || !head || !star) throw new Error("no falling star");
    const anims = [path, head, star].flatMap((el) => el.getAnimations());
    for (const a of anims) a.pause();
    const toScreen = (x: number, y: number, el: SVGGraphicsElement) => { const m = el.getScreenCTM(); if (!m) throw new Error("no CTM"); const p = new DOMPoint(x, y).matrixTransform(m); return [p.x, p.y] as const; };
    const [sx, sy] = toScreen(Number(star.getAttribute("cx")), Number(star.getAttribute("cy")), star);
    const total = path.getTotalLength();
    const out: Sample[] = [];
    for (let t = 0; t <= end; t += step) {
      for (const a of anims) a.currentTime = t;
      const cs = getComputedStyle(path);
      // pathLength 1: the dash covers [-offset, -offset + dash]; its front is the streak's head, clamped to the path.
      const offset = parseFloat(cs.strokeDashoffset), dash = parseFloat(cs.strokeDasharray.split(/[ ,]+/)[0] ?? "0");
      const front = Math.max(0, Math.min(1, -offset + dash));
      const p = path.getPointAtLength(front * total);
      const [hx, hy] = toScreen(p.x, p.y, path);
      const sc = getComputedStyle(star), m = new DOMMatrix(sc.transform === "none" ? undefined : sc.transform);
      out.push({ t, headX: hx, headY: hy, dist: Math.hypot(hx - sx, hy - sy), streak: Number(cs.opacity) * (front > 0 && -offset < 1 ? 1 : 0), glow: Number(getComputedStyle(head).opacity), star: Number(sc.opacity), scale: m.a });
    }
    return { starX: sx, starY: sy, samples: out };
  }, { end, step });
}

/** The three times the owner asked for, from the samples. */
function times(samples: readonly Sample[]) {
  const contact = samples.find((s) => s.dist <= 0.5);
  const lastVisible = [...samples].reverse().find((s) => s.streak >= 0.05);
  const restDim = samples[0]?.star ?? 0;
  const flash = samples.find((s) => s.star > restDim + 0.01 || s.scale > 1.001);
  const glow = samples.find((s) => s.glow > 0.01);
  return {
    contact: contact?.t ?? null, contactAt: contact ? [Math.round(contact.headX * 10) / 10, Math.round(contact.headY * 10) / 10] : null,
    streakAtContact: contact?.streak ?? null, streakGone: lastVisible ? lastVisible.t + 1 : null, flash: flash?.t ?? null, headGlow: glow?.t ?? null,
  };
}

for (const viewport of [{ width: 360, height: 640 }, { width: 1470, height: 1390 }, { width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 3840, height: 2160 }]) {
  test(`falling star ${viewport.width} x ${viewport.height}: the head ends on the star, the streak is visible at contact, the flash starts at contact or up to 50 ms after`, async ({ browser }) => {
    const app = await openGraveyardApp(browser, { fixture: graveyardFixture(`fall-${viewport.width}`, "burned-out", lit), viewport, mobile: viewport.width < 600 });
    try {
      const { page } = app;
      await openView(page);
      const { starX, starY, samples } = await sample(page, 2_000, 1);
      const r = times(samples);
      console.log("FALL", `${viewport.width}x${viewport.height}`, JSON.stringify({ star: [Math.round(starX * 10) / 10, Math.round(starY * 10) / 10], ...r }));
      const end = samples.at(-1);
      expect(r.contact, "the head reaches the star's centre").not.toBeNull();
      expect(end && Math.min(...samples.filter((s) => s.streak >= 0.05).map((s) => s.dist)), "the head ends on the star's centre").toBeLessThanOrEqual(0.5);
      expect(r.streakAtContact ?? 0, "the streak is clearly visible at contact").toBeGreaterThanOrEqual(0.8);
      expect(r.streakGone ?? 0, "the streak fades after contact, not before").toBeGreaterThan(r.contact ?? Infinity);
      expect(r.flash, "the flash starts").not.toBeNull();
      expect((r.flash ?? 0) - (r.contact ?? 0), "the flash starts at contact or up to 50 ms after").toBeGreaterThanOrEqual(0);
      expect((r.flash ?? 0) - (r.contact ?? 0)).toBeLessThanOrEqual(50);
      expect(r.headGlow ?? Infinity, "no glow at the star before contact").toBeGreaterThanOrEqual(r.contact ?? 0);
    } finally { await app.close(); }
  });
}
