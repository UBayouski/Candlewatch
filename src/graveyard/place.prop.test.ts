import { INITIAL_STATE, step } from "../engine";
import { arbScript, arbT0, runScript } from "../engine/test-kit";
import { sceneModel } from "../scene/model";
import { dawnFor } from "./view";
import { isDeepStrictEqual } from "node:util";
import * as fc from "fast-check";
import { expect,it } from "vitest";
import { PROP_PARAMS } from "../engine/test-kit";
import type { HistoryEntry } from "../engine";
import { COMPACT, TEXT_LINE_H, compositionFor, stoneLayout, stubRect } from "./geometry";
import type { Rect } from "./geometry";
import { GROUND_RECT, groundMarks, shelfBoard, stoneMound, stoneShadow, stoneShadowBehind, stoneOutline } from "./place";
import { planView } from "./plan";
import { arbCrowdedHistory, arbHistory, fixedOffsetDay } from "./test-kit";
import { DEFAULT_LIMITS, visibleHistory } from "./visible";
const intersects=(a:Rect,b:Rect)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const contains=(a:Rect,b:Rect)=>a.x<=b.x&&a.y<=b.y&&a.x+a.w>=b.x+b.w&&a.y+a.h>=b.y+b.h;
const bounds=(pts:readonly (readonly [number,number])[]):Rect=>{
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
 return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
};
// Scatter depends only on these rectangles; reuse each distinct layout without changing the source function.
const marksByLayout = new Map<string, ReturnType<typeof groundMarks>>();
function marksFor(texts: Rect[]): ReturnType<typeof groundMarks> {
 const key=JSON.stringify(texts);
 let marks=marksByLayout.get(key);
 if (!marks) { marks=groundMarks(7741,texts); marksByLayout.set(key,marks); }
 return marks;
}
it("Feature: room-art, Property 11: The Place keeps off every text line",()=>{
 const fullStones: HistoryEntry[]=Array.from({length:11},(_,i)=>({startedAt:i*60000,endedAt:i*60000+30000,lengthMin:1,intent:null,outcome:"snuffed",distractions:0,timeAwayMs:0}));
 const fullShelf: HistoryEntry[]=Array.from({length:5},(_,i)=>({startedAt:i*60000,endedAt:(i+1)*60000,lengthMin:1,intent:null,outcome:"burned-out",distractions:0,timeAwayMs:0}));
 // night-and-graveyard D1: every composition of the five reference viewports, the stones scaled by k and the shelf block moved down.
 const comps=[COMPACT,...[[1470,1390],[1280,800],[1920,1080],[3840,2160]].map(([w,h])=>compositionFor(w??0,h??0))];
 fc.assert(fc.property(fc.oneof(arbHistory,arbCrowdedHistory),fc.constantFrom(...comps),(history,comp)=>{
  const violations:string[]=[];
  const visible=visibleHistory(history,{...DEFAULT_LIMITS,dayKeyOf:fixedOffsetDay(0)}),plan=planView(visible,comp);
  const line=(y:number):Rect=>({x:14,y,w:572,h:TEXT_LINE_H}),L=plan.lines;
  const texts:Rect[]=[line(L.stonesLabel),line(L.shelfLabel)];
  if(plan.stonesCount!==null)texts.push(line(L.stonesCount));
  // The shelf's Count_Line, or with no day the empty-state line, in the frame's slot (owner corrections 3 and 4, round 4).
  if(plan.daysCount!==null||plan.rows.length===0)texts.push(plan.frame.count);
  if(plan.stones.length===0)texts.push(line(L.stonesEmpty));
  for(const row of plan.rows){texts.push(row.labelRect);if(row.more)texts.push(row.more.rect);}
  // Q48: the sky, hills and ground are backing Surfaces; only Props and marks must keep off text.
  const props:{kind:string;rect:Rect}[]=[];
  plan.rows.forEach((row,ri)=>{
   props.push({kind:`board row ${ri}`,rect:shelfBoard(505+84*ri+plan.shift,4)});
   row.stubs.forEach((stub,si)=>{
    const base=stubRect(ri,si),expected={...base,y:base.y+plan.shift};
    if (!isDeepStrictEqual(stub.rect,expected)) violations.push(`stub ${ri}/${si} rectangle ${JSON.stringify(stub.rect)} != ${JSON.stringify(expected)}`);
    if (!contains(GROUND_RECT,stub.rect)) violations.push(`stub ${ri}/${si} ${JSON.stringify(stub.rect)} outside ground ${JSON.stringify(GROUND_RECT)}`);
   });
  });
  const rects=stoneLayout(plan.stones.map(s=>s.id),comp,plan.stonesCount!==null).rects,k=plan.k,n=plan.stones.length;
  plan.stones.forEach((stone,i)=>{
   const r=stone.rect, expected=rects[i], face=stone.face.rect, back=n>=5&&i<Math.ceil(n/2), eps=1e-9;
   const foot={x:face.x,y:face.y+face.h,w:face.w,h:0};
   expect(contains({x:r.x-1e-6,y:r.y-1e-6,w:r.w+2e-6,h:r.h+2e-6},face),`${JSON.stringify(r)} holds ${JSON.stringify(face)}`).toBe(true);
   expect(face.h).toBeGreaterThanOrEqual((back ? 54 : 60)*k-eps);
   expect(face.h).toBeLessThanOrEqual((back ? 70 : 74)*k+eps);
   expect(Math.abs(face.x + face.w / 2 - r.x - r.w / 2)).toBeLessThanOrEqual(8*k+eps);
   expect(Math.abs(face.y + face.h - (r.y + r.h - 5*k))).toBeLessThanOrEqual(5*k+eps);
   expect(Math.abs(stone.face.lean)).toBeLessThanOrEqual(4*k+eps);
   for (const [x,y] of stoneOutline(stone.face)) expect(contains({x:r.x-eps,y:r.y-eps,w:r.w+2*eps,h:r.h+2*eps},{x:face.x+x+2*k,y:face.y+y,w:0,h:0})).toBe(true);
   if (!isDeepStrictEqual(r,expected)) violations.push(`stone ${i} rectangle ${JSON.stringify(r)} != ${JSON.stringify(expected)}`);
   if (!contains(GROUND_RECT,foot)) violations.push(`stone ${i} foot ${JSON.stringify(foot)} outside ground ${JSON.stringify(GROUND_RECT)}`);
   props.push({kind:`stone ${i} mound`,rect:bounds(stoneMound(face,k))},{kind:`stone ${i} shadow`,rect:bounds(stoneShadow(face,k))},{kind:`stone ${i} shadow behind`,rect:bounds(stoneShadowBehind(face,k))});
   props.push({kind:`stone ${i} side`,rect:{...face,x:face.x+2*k}});
  });
  for(const prop of props)texts.forEach((text,ti)=>{
   if (intersects(prop.rect,text)) violations.push(`${prop.kind} ${JSON.stringify(prop.rect)} intersects text ${ti} ${JSON.stringify(text)}`);
  });
  const marks=marksFor(texts);
  for (const [kind,points] of [["pebble",marks.pebbles],["blade",marks.blades]] as const) points.forEach((point,pi)=>{
   texts.forEach((text,ti)=>{
    if (point[0]>=text.x&&point[0]<=text.x+text.w&&point[1]>=text.y&&point[1]<=text.y+text.h) violations.push(`${kind} ${pi} [${point}] intersects text ${ti} ${JSON.stringify(text)}`);
   });
  });
  expect(violations).toEqual([]);
 }),{...PROP_PARAMS,examples:[[fullStones,COMPACT],[fullShelf,COMPACT]]});
});

it("Feature: room-art, Property 6b: The Place sky follows the scene dawn",()=>{
 fc.assert(fc.property(fc.constantFrom("idle","lit","paused","snuffed","burned-out"),arbT0,arbScript,(phase,t0,script)=>{
  const lit=step(INITIAL_STATE,{type:"light",length:25},t0);
  const sample=phase==="idle"?INITIAL_STATE:phase==="paused"?step(lit,{type:"pause"},t0):phase==="snuffed"?step(lit,{type:"snuff"},t0):phase==="burned-out"?step(lit,{type:"tick"},t0+25*60000):lit;
  const errors:string[]=[];
  for(const {state,now} of [{state:sample,now:t0+25*60000},...runScript(script,t0).map(t=>({state:t.after,now:t.now}))]){
   if(dawnFor(state)!==sceneModel(state,now).dawn)errors.push(`${state.phase}: Place ${dawnFor(state)}, scene ${sceneModel(state,now).dawn}`);
   if(state.phase==="idle" && dawnFor(state)!==0)errors.push(`idle dawn ${dawnFor(state)}`);
  }
  expect(errors).toEqual([]);
 }),PROP_PARAMS);
});
