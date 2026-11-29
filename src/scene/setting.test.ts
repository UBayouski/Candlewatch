import { describe, expect, it } from "vitest";
import { DOOR_WOOD, HOLDER, PANES, PANE_FRAME, SETTING_TOKENS, STARS, TABLE, WALL, wallBlocks, wallCoursesB, wallHeights, wallTile } from "./setting";
describe("room-art static setting", () => {
 it("restarts a cornered wall course sequence", () => {
  for (const seed of [-932354939, -1625496267, 29564193, 1199295222, 1353508983, 1354698148]) {
   expect(wallCoursesB(seed)).toHaveLength(8);
  }
 });
 it("pins the shipped tile heights, blocks, widths, tones and determinism", () => {
  const a=wallCoursesB(WALL.seed),flat=a.flat();
  expect(wallHeights(WALL.seed)).toEqual([79,84,75,68,78,81,95,68]);
  expect(flat).toHaveLength(40); expect(wallHeights(WALL.seed).reduce((a,b)=>a+b,0)).toBe(628);
  expect(a).toEqual(wallCoursesB(WALL.seed));
  for(const row of a){ expect(row.reduce((s,b)=>s+b.w,0)).toBe(960); for(const b of row){expect(b.w).toBeGreaterThanOrEqual(105);expect(b.w).toBeLessThanOrEqual(240);}}
  expect([0,1,2,3,4].map(t=>flat.filter(b=>b.t===t).length)).toEqual([12,11,11,4,2]);
  let stacked=0,longest=0;
  for(let x=0;x<960;x++){
   const tones=a.map(row=>row.find(b=>(x-b.x+960)%960<b.w)?.t);
   let run=1;
   for(let i=1;i<tones.length;i++){ if((tones[i]??0)>=3&&(tones[i-1]??0)>=3)stacked++; run=tones[i]===tones[i-1]?run+1:1;longest=Math.max(longest,run); }
  }
  expect(stacked).toBe(0);expect(longest).toBe(3);
 });
 it("exports the same tile geometry and available centre-line joints",()=>{
  const blocks=wallBlocks(WALL.seed);expect(blocks).toHaveLength(40);
  const joints=blocks.flatMap(b=>b.joint?[b.joint]:[]);
  expect(joints.length).toBe(39); // Q44: the approved sampler leaves vertical gaps unread.
  expect(blocks.filter(b=>b.joint===null).map(b=>[b.c,b.i])).toEqual([[2,4]]);
  for(const j of joints)expect(j.width).toBeGreaterThanOrEqual(3.4);
  expect(Math.abs(joints.reduce((s,j)=>s+j.width,0)/joints.length - 5.5)).toBeLessThanOrEqual(.1);
  expect(wallTile(WALL.seed)).toContain('width="960" height="628"');
  expect(wallTile(WALL.seed).match(/<path /g)).toHaveLength(5);
 });
 it("keeps non-adjacent courses' joints apart (night-and-graveyard D8, R11)",()=>{
  const a=wallCoursesB(WALL.seed),h=wallHeights(WALL.seed),H=h.reduce((s,v)=>s+v,0);
  const cd=(p:number,q:number)=>Math.min(Math.abs(p-q),960-Math.abs(p-q));
  // every pair of courses, adjacent or not, keeps its joints at least 12 units apart around the 960-unit repeat
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)for(const p of a[i]??[])for(const q of a[j]??[])expect(cd(p.x,q.x),`c${i}/c${j}`).toBeGreaterThanOrEqual(12);
  // worst aligned-joint column: courses with a joint inside a 6-unit window, as a share of the tile height (was 40.1% with courses 0, 4 and 6)
  let worst=0;
  for(let x=0;x<960;x++){
   const share=a.reduce((s,row,ci)=>s+(row.some(b=>cd(b.x,x+3)<=3)?h[ci]??0:0),0)/H;
   worst=Math.max(worst,share);
  }
  expect(worst).toBeLessThanOrEqual(.16);expect(worst).toBeGreaterThan(.14);
 });
 it("keeps the table, holder, frame and stars inside their specified bounds",()=>{
  expect(TABLE).toEqual({y:884,h:16,topEnd:889,lipEnd:891.4,underY:891.9,faceY:892.4});expect(TABLE.y+TABLE.h).toBe(900);
  expect(HOLDER.x).toBeGreaterThanOrEqual(236);expect(HOLDER.x+HOLDER.w).toBeLessThanOrEqual(364);expect(HOLDER.h).toBeLessThanOrEqual(14);expect(HOLDER.rim.cy-HOLDER.rim.ry).toBe(886);
  expect(PANE_FRAME).toMatchObject({x:228,y:50,w:145,h:210});expect(STARS).toHaveLength(9);
  for(const [x,y,r] of STARS){expect(r*2).toBeGreaterThanOrEqual(1);expect(r*2).toBeLessThanOrEqual(2);expect(PANES.some(p=>x-r>=p.x&&x+r<=p.x+p.w&&y-r>=p.y&&y+r<=p.y+p.h)).toBe(true);}
  expect(SETTING_TOKENS).toHaveLength(49);/* 44 + the five spine tokens, owner corrections 2026-11-28 (R5.11, R5.13) */expect(SETTING_TOKENS.every(t=>t.startsWith("--set-"))).toBe(true);
  expect(DOOR_WOOD.planks).toHaveLength(4);
 // room-furniture D1 (R1): 120 by 240, the foot on the top of the floor strip (y 884), hinges, latch, threshold.
 expect(DOOR_WOOD.arch).toEqual({x:20,y:644,w:120,h:240,r:60});
 expect(DOOR_WOOD.arch.y+DOOR_WOOD.arch.h).toBe(TABLE.y);
 expect(DOOR_WOOD.hinges).toEqual([694.4,766.4]);
 expect(DOOR_WOOD.threshold).toEqual({x:16,y:878,w:128,h:6,highlightY:878.8});
 expect(DOOR_WOOD.threshold.y+DOOR_WOOD.threshold.h).toBe(TABLE.y);
 expect(DOOR_WOOD.latch).toEqual({x:90.6,y:786.4,w:28.8,h:27.2,rx:3.2});/* centred on the handle, owner correction 2026-11-28 (R1.11) */
 expect(DOOR_WOOD.planks.every(p=>p.y===644&&p.h===240&&p.w===28&&p.x>=24&&p.x+p.w<=136.01)).toBe(true);
 });
});
