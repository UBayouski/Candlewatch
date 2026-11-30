import { readdirSync, readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createGhostLayer } from "../ghosts/layer";
import { frontSvg, placeSvg, ringSvg } from "../graveyard/view-dom";
import { planView } from "../graveyard/plan";
import { placeControls } from "../ui/layout";
import { DEFAULT_LIMITS, visibleHistory } from "../graveyard/visible";
import type { HistoryEntry } from "../engine";
import { MAX_BUILT_CODE_BYTES, MAX_ELEMENTS, REPORT_AT } from "./constants";
import { ROOM_SVG } from "./room";
const elements=(svg:string)=>(svg.match(/<[A-Za-z][^/\s>]*(?:\s|>)/g)??[]).length;
it("publishes the production byte ceiling that the built-file test enforces", () => {
  const steering = readFileSync(new URL("../../.kiro/steering/tech.md", import.meta.url), "utf8");
  const ceiling = steering.match(/JS and CSS in `dist\/` total at most ([\d ]+) bytes/)?.[1];
  expect(Number(ceiling?.replaceAll(" ", ""))).toBe(MAX_BUILT_CODE_BYTES);
});
it("room-art budget: actual scene, 12 ghosts, full Place and the ring total at most 560 elements",()=>{
 let ghostCount=0;
 const make=()=>{ghostCount++;const attrs=new Map<string,string>();return {setAttribute:(k:string,v:string)=>attrs.set(k,v),getAttribute:(k:string)=>attrs.get(k)??null,hasAttribute:(k:string)=>attrs.has(k),removeAttribute:(k:string)=>attrs.delete(k),append:()=>{},insertBefore:()=>{}};};
 vi.stubGlobal("document",{createElementNS:make});
 try {
  createGhostLayer({append:()=>{}} as unknown as HTMLElement).apply({on:true,reduced:true,phase:"lit",layout:placeControls(1280,800),ghosts:{hidden:0,drawn:Array.from({length:12},(_,index)=>({index,slot:index,size:1}))}});
 } finally {vi.unstubAllGlobals();}
 const history:HistoryEntry[]=Array.from({length:22},(_,i)=>({startedAt:1800000000000+i*60000,endedAt:1800000000000+i*60000+30000,lengthMin:1,intent:null,outcome:i<10?"snuffed":"burned-out",distractions:0,timeAwayMs:0}));
 const visible=visibleHistory(history,{...DEFAULT_LIMITS,dayKeyOf:ms=>String(Math.floor((ms-1800000000000-630000)/240000))});
 const plan=planView(visible);expect(plan.stones).toHaveLength(10);expect(plan.rows).toHaveLength(3);for(const row of plan.rows)expect(row.stubs).toHaveLength(4);
 // Maximum content of the sky (night-and-graveyard Batch 2): 12 state stars and the falling star while it plays (R4.9).
 const ghosts=ghostCount;placeSvg(plan,{createElementNS:make} as unknown as Document,{lit:true,stars:12,moon:3,fall:"streak"});
 const place=ghostCount-ghosts;ringSvg({createElementNS:make} as unknown as Document);
 // The graveyard's one focus and card ring is counted too, so the counted total is the real total (owner correction 1, round 4),
 // and so is the mound layer in front of the stones (owner correction B, round 5).
 const ring=ghostCount-ghosts-place;frontSvg(plan,{createElementNS:make} as unknown as Document);
 const counts={scene:elements(ROOM_SVG),ghosts,place,ring,front:ghostCount-ghosts-place-ring};
 const total = counts.scene + counts.ghosts + counts.place + counts.ring + counts.front;
 console.log("Maximum-content element count", { ...counts, total });
 expect(total,JSON.stringify(counts)).toBeLessThanOrEqual(MAX_ELEMENTS);
 // room-furniture R8.2 (raised from night-and-graveyard R13.3): at 550 the work stops and reports.
 expect(total,"stop-and-report line").toBeLessThan(REPORT_AT.elements);
 expect(counts.ghosts).toBe(78);
 // The scene: 219 before night-and-graveyard task 12; the window moon adds 7 (the masked group, the moon group, the glow and the disc,
 // the glow's gradient and its two stops). The pane mask `cw-panes` is reused, so no clip path is added (design estimate +4).
 // Task 14: the room shelf adds 6 (board top, board front, iron plates, all stubs' wax in one path, all wicks in one path, the overflow
 // text); the design estimated 13. Task 16A.1 removes the dawn band (.zone-dawn): -1. The maximum-content total is 483 (stop line 490).
 // Owner correction 1 (the Door): the stone arch's mortar path, the iron bar and its brackets add 3 (stop line 490): the maximum-content total is 486.
 // Owner correction 2 (the shelf): the overflow text goes (-1) and the stubs' wax becomes four paths in the candle's own gradient (+3):
 // net +2, so the maximum-content total is 488 (stop line 490).
 // room-furniture D1 (task 2.1): the redrawn Door adds the planks' lit left edges (1) and the bar's lit top edge (1): scene 238.
 // room-furniture D3 (task 5.1): the stub shelf's cast shadow on the wall adds one path: scene 239.
 // room-furniture D3 (task 6.1): the book shelf adds 10 (group, board top and front, brackets, three books, bands, jar, cork; the cup was dropped by owner
 // decision 2026-11-27 so the shelf ends at x 160) and the cobweb 3 (group, spokes, rings): scene 252.
 // room-furniture D4 (task 7.2): the spider adds its rig group, thread, spider group, body and legs: scene 257.
 // Owner item 4 (2026-11-27): the spider moves above the night layer and the thread keeps its own group in the setting: one more group, scene 258.
 // Owner correction, 2026-11-28 (tasks 13.2, 13.3): the landscape book shelf group (board, brackets, six books, bands) adds 12 elements: scene 270.
 // Owner correction, 2026-11-28 (task 14.1): the spider's pale edge for the legs is one more path (`spider-edge`): scene 271.
 // Owner correction, 2026-11-28 (night-and-graveyard task 21, R7.12): each drip adds a shadow (full and run), a core (full and run) and a
 // bead highlight, five elements each: scene 286.
 expect(counts.scene).toBe(286);
 // night-and-graveyard R2.7: the stand adds its group, shadow, back, plank path and two legs; round 7 the mound's fade (a gradient
 // and its three stops); Batch 2 the sky: 30 star circles become 1 path, 12 state stars, the falling star (2), the moon (4), the sun,
 // the glow band (5), the lamp's glow (4), the beam (7) and 15 grass clumps; owner item D before Batch 3 the sun's gradient (5).
 // Owner correction after deployment, 2026-11-26: 4 grass clumps instead of 15 (-11), and the tower's windows and bands, the lantern's
 // glazing bars and the gallery rail as one path each (+3): 155, so the maximum-content total is 480.
 // Owner correction, 2026-11-28 (task 13.10): the seven-blade clump is two clumps (+1): 156.
 // Owner correction, 2026-11-28 (task 20.2): one soft-shadow path per shelf row (3 rows at most): 159.
 // Owner correction, 2026-11-29 (night-and-graveyard task 25): the eased haze has six stops in the mask ramp (was 2) and seven in the
 // ground gradient (was 3), and the mask is one rectangle (was 2): +7, 166.
 expect(counts.place).toBe(166);
 // The ring: its svg, the glow's filter and blur, the clip path and its hole, the glow and the line.
 expect(counts.ring).toBe(7);
 // The mound layer: its svg, the caps and the night over them (a second copy). Owner correction, 2026-11-28 (task 13.9): the contact line
 // across the face is gone (-1); the contact shadow is part of the existing p-shadow path.
 expect(counts.front).toBe(3);
});
it("no stylesheet uses attr() with a type or a unit, which only Chromium reads (owner correction D, Batch 1 round 5)",()=>{
 const root=new URL("../",import.meta.url),files=(readdirSync(root,{recursive:true}) as string[]).filter(f=>f.endsWith(".css"));
 expect(files.length).toBeGreaterThanOrEqual(4);
 for(const file of files){
  const text=readFileSync(new URL(file.replaceAll("\\","/"),root),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
  // attr(name type(...)), attr(name px) and attr(name, fallback) with a type all fail outside Chromium; plain attr(name) in content is fine.
  expect(text,file).not.toMatch(/attr\(\s*[\w-]+\s+(?:type\(|[a-z%]+\s*[,)])/i);
 }
});
it("room-art budget: no expensive filter and no CSS filter on per-frame groups",()=>{
 for(const file of ["scene/room.ts","scene/scene.css","ghosts/layer.ts","ghosts/ghosts.css","graveyard/view-dom.ts","graveyard/graveyard.css"]){
  const text=readFileSync(new URL("../"+file,import.meta.url),"utf8");
  expect(text,file).not.toMatch(/feTurbulence|feDisplacementMap|feMorphology|feConvolveMatrix/);
  if(file.endsWith(".css"))for(const m of text.replace(/\/\*[\s\S]*?\*\//g,"").matchAll(/([^{}]+)\{([^{}]*)\}/g)){
   if(/(?:^|;)\s*filter\s*:/.test(m[2]??""))expect(m[1]?.trim(),file).toMatch(/^\.zone-(?:rest|dawn)$/);
  }
 }
});
