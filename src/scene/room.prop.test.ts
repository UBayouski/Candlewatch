import * as fc from "fast-check";
import { expect, it } from "vitest";
import { INITIAL_STATE } from "../engine";
import { PROP_PARAMS } from "../engine/test-kit";
import { BODY_X, CANDLE_H, DRIP_CLEARANCE, DRIP_INSET, DRIPS, FLOOR_Y, RIM } from "./constants";
import { candleHeightUnits, sceneModel } from "./model";
import { ROOM_SVG, dripPath, rimNearAt } from "./room";

const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
it("Feature: room-art, Property 9: The compact base stays behind the candle",()=>{
 fc.assert(fc.property(fc.double({min:0,max:1,noNaN:true}),wax=>{
  const errors:string[]=[];
  const candle=ROOM_SVG.indexOf('<g class="candle">');
  for(const name of ["holder","table"]){
   const at=ROOM_SVG.indexOf(`<g class="${name}">`),end=ROOM_SVG.indexOf("</g>",at);
   if(!(at>=0 && end<candle))errors.push(`${name} must finish before candle: ${at}/${end}/${candle}`);
   const inner=ROOM_SVG.slice(at,end),ys:number[]=[],xs:number[]=[];
   for(const tag of inner.matchAll(/<(rect|ellipse|path)\b[^>]*>/g)){
    const a=attrs(tag[0]);
    if(a.class==="h-shadow")continue; // The landscape-only shadow is checked in the browser with the drawn dish.
    if(tag[1]==="rect")ys.push(Number(a.y),Number(a.y)+Number(a.height));
    if(tag[1]==="ellipse"){
     ys.push(Number(a.cy)-Number(a.ry),Number(a.cy)+Number(a.ry));
     xs.push(Number(a.cx)-Number(a.rx),Number(a.cx)+Number(a.rx));
    }
    if(tag[1]==="path"){
     const d: string=String(a.d ?? "");
     for(const m of d.matchAll(/[MLQC]([^A-Za-z]*)/g)){
      const n=(m[1]?.match(/-?\d+(?:\.\d+)?/g)??[]).map(Number);
      n.forEach((v,i)=>(i%2?ys:xs).push(v));
     }
     // The holder lip's arc rises by at most its vertical radius; table H commands preserve y.
     for(const m of d.matchAll(/A([\d.]+) ([\d.]+) \d+ \d+ \d+ ([\d.]+) ([\d.]+)/g)){
      xs.push(Number(m[3]));ys.push(Number(m[4])-Number(m[2]),Number(m[4])+Number(m[2]));
     }
    }
   }
   const lo=Math.min(...ys),hi=Math.max(...ys),floor=name==="holder"?886:884,limit=name==="holder"?14:16;
   if(!(lo>=floor && hi<=FLOOR_Y && hi-lo<=limit))errors.push(`${name} y ${lo}..${hi}, floor ${floor}, height limit ${limit}`);
   if(name==="holder" && !(Math.min(...xs)>=236 && Math.max(...xs)<=364))errors.push(`holder x ${Math.min(...xs)}..${Math.max(...xs)}`);
   if(name==="table" && hi!==FLOOR_Y)errors.push(`table face ends ${hi}, expected ${FLOOR_Y}`);
  }
  const body=attrs(ROOM_SVG.match(/<rect class="body"[^>]*>/)?.[0]??"");
  const model={...sceneModel(INITIAL_STATE,0),waxHeight:wax};
  if(Number(body.height)*wax!==candleHeightUnits(model))errors.push(`drawn body ${Number(body.height)*wax} differs from model ${candleHeightUnits(model)}`);
  if(Number(body.y)+CANDLE_H!==FLOOR_Y)errors.push(`body base ${Number(body.y)+CANDLE_H}`);
  expect(errors).toEqual([]);
 }),PROP_PARAMS);
});

const coordinates = (d: string): [number, number][] => {
  const n = (d.split(" A")[0]?.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  return Array.from({ length: Math.floor(n.length / 2) }, (_, i) => [n[2 * i] ?? 0, n[2 * i + 1] ?? 0]);
};

it("Feature: night-and-graveyard, Property 7: Drip outlines stay inside the wax with a rounded or clipped end", () => {
  // Owner correction, 2026-11-28 (R7.11; task 22 made the inset 5 units, was 9.6): centres inside the inset range, so the bead keeps DRIP_INSET from both sides.
  const lo = BODY_X.x0 + DRIP_INSET, hi = BODY_X.x1 - DRIP_INSET;
  const input = fc.record({
    cx: fc.double({ min: lo, max: hi, noNaN: true }),
    length: fc.integer({ min: 50, max: 140 }),
    width: fc.integer({ min: 4, max: 24 }),
  });
  fc.assert(
    fc.property(input, ({ cx, length, width }) => {
      const path = dripPath(cx, length, width);
      const pts = coordinates(path);
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      // R7.2 and R7.11: every point, control points and beads included, DRIP_INSET (5 units since task 22) in from either side of the body.
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(lo - 0.01);
      expect(Math.max(...xs)).toBeLessThanOrEqual(hi + 0.01);
      // R7.11: the top edge starts on the near (front) half of the rim ellipse and returns along it; nothing lies above the rim's centre line.
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(RIM.cy - 0.01);
      expect(Math.abs((pts[0]?.[1] ?? 0) - rimNearAt(pts[0]?.[0] ?? cx))).toBeLessThan(0.01);
      expect(path).toMatch(/A32 6 0 0 1 [\d.]+ [\d.]+ Z$/);
      // The neck is narrower than the bead, which stays within its requested width.
      const neck = cx - (pts[0]?.[0] ?? cx);
      const half = Math.max(...xs.map((x) => Math.abs(x - cx)));
      expect(neck).toBeLessThanOrEqual(half + 0.01);
      expect(half).toBeLessThanOrEqual(width / 2 + 0.01);
      const bottom = Math.max(...ys);
      expect((bottom - Math.min(...ys)) * 0.8).toBeGreaterThanOrEqual(24);
      // The endpoint shared by the two lower cubics is at the centre, with both
      // horizontal tangent handles and a curved path on either side of it.
      const bottomCurves = [...path.matchAll(/C([^CLA]+)/g)].slice(1, 3).map((curve) => coordinates(curve[1] ?? ""));
      expect(bottomCurves[0]?.[2]?.[0]).toBeCloseTo(cx, 2);
      if (half > 0.04) {
        expect(bottomCurves.map((curve) => curve.filter(([, y]) => y === bottom).length)).toEqual([2, 1]);
      }
      const run = coordinates(dripPath(cx, length, width, true));
      expect(run[0]).toEqual(pts[0]);
      expect(run.every(([x]) => x >= lo - 0.01 && x <= hi + 0.01)).toBe(true);
      // When clearance is lost, the narrow run reaches beyond the entire possible
      // clipping interval. The shared near-rim clip sets its actual visible end.
      expect(Math.max(...run.map(([, y]) => y))).toBeGreaterThan(bottom + DRIP_CLEARANCE);
    }),
    PROP_PARAMS,
  );
});

it("Feature: night-and-graveyard, Property 7: the shipped drips keep their order, lengths and marks", () => {
  // Task 23 (owner correction, 2026-11-28): the oldest drip is the longest, so lengths fall in order of appearance (78, 62, 50).
  const [first, second, third] = DRIPS;
  expect(first.length).toBeGreaterThan(second.length);
  expect(second.length).toBeGreaterThan(third.length);
  // R7.11: three different centres, every point (beads included) at least DRIP_INSET (5 units) in from either side, starting on the near rim.
  expect(new Set(DRIPS.map((d) => d.x)).size).toBe(3);
  for (const d of DRIPS) {
    const pts = coordinates(dripPath(d.x, d.length, d.width));
    const xs = pts.map((p) => p[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(BODY_X.x0 + DRIP_INSET);
    expect(Math.max(...xs)).toBeLessThanOrEqual(BODY_X.x1 - DRIP_INSET);
    expect(Math.abs((pts[0]?.[1] ?? 0) - rimNearAt(pts[0]?.[0] ?? 0))).toBeLessThan(0.01);
  }
  // Inset rule, outside the generator's range too: a centre given at the side is pulled in, so no point reaches the side edge.
  for (const x of [BODY_X.x0, BODY_X.x1, 250, 350]) {
    const xs = coordinates(dripPath(x, 60, 16)).map((p) => p[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(BODY_X.x0 + DRIP_INSET - 0.01);
    expect(Math.max(...xs)).toBeLessThanOrEqual(BODY_X.x1 - DRIP_INSET + 0.01);
  }
});
