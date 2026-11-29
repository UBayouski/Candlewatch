// Test-only read of the approved reference. No runtime module reads these files.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { stoneRect, stubRect } from "../graveyard/geometry";
import { DEFAULT_LIMITS } from "../graveyard/visible";
import { WALL, wallTile } from "../scene/setting";
import { DOOR_RECT, FLOOR_UNITS, GHOST_CELLS, KEEP_CLEAR_COLUMN_UNITS, ROOM_H, ROOM_W } from "../ui/layout";

/** The frozen Prototype records the Door of room-art (80 by 85 at y 805); the live Door is 75 by 150 since night-and-graveyard D7. */
const FROZEN_DOOR_RECT: typeof DOOR_RECT = { x: 20, y: 805, w: 80, h: 85 };
/** The frozen Prototype records the room-art window (x 240, w 120); the live window is 145 wide at x 228 since room-furniture R2 (option A'). */
const FROZEN_WINDOW: typeof DOOR_RECT = { x: 240, y: 50, w: 120, h: 210 };
const root = join(import.meta.dirname, "../..");
const reference = join(root, ".kiro/specs/room-art/prototype");
interface Tokens { scene: Record<string,string>; geometry: {stage: number[]; floorY:number; doorRect:typeof DOOR_RECT; ghostCells:typeof GHOST_CELLS; window:typeof FROZEN_WINDOW; column:typeof KEEP_CLEAR_COLUMN_UNITS; stone0:ReturnType<typeof stoneRect>; stub00:ReturnType<typeof stubRect>; limits:typeof DEFAULT_LIMITS} }
function readTokens(): Tokens {
  return JSON.parse(readFileSync(join(reference,"tokens.json"),"utf8")) as Tokens;
}
it("the recorded palette and geometry retain the values shared with the live build",()=>{
 const tokens=readTokens(),css=readFileSync(join(root,"src/scene/scene.css"),"utf8");
 const placeCss=readFileSync(join(root,"src/graveyard/graveyard.css"),"utf8");
 const placeDawn=new Set(["--window-dawn","--dawn-cool","--dawn-warm"]);
 for(const [name,value] of Object.entries(tokens.scene)){
  // The frozen wash used an alpha that the directional room field supersedes.
  if(name==="--dawn-alpha"){expect(value).toBe("0.85");continue;}
  const source=placeDawn.has(name)?placeCss:css;
  expect(source.match(new RegExp(name+":\\s*([^;]+);"))?.[1]?.trim(),name).toBe(value);
 }
 expect(tokens.geometry).toEqual({stage:[ROOM_W,ROOM_H],floorY:FLOOR_UNITS,doorRect:FROZEN_DOOR_RECT,ghostCells:GHOST_CELLS,window:FROZEN_WINDOW,column:KEEP_CLEAR_COLUMN_UNITS,stone0:{...stoneRect(0),x:30},stub00:stubRect(0,0),limits:DEFAULT_LIMITS});
});
/** The frozen Prototype records the wall before the non-adjacent stagger rule of night-and-graveyard D8 (R11); the live wall is re-rolled. */
it("the joint rect and all five tone paths equal the approved tile",()=>{
 const html=readFileSync(join(reference,"index.html"),"utf8");
 const pattern=html.match(/<pattern\b[^>]*id="cw\d+-stone"[^>]*>[\s\S]*?<\/pattern>/)?.[0];
 expect(pattern).toBeDefined();
 expect(pattern?.replace(/cw\d+-/g,"cw-")).toBe(wallTile(WALL.seed,false));
});
const walk=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);
it("the reference stays outside shipped folders and runtime imports",()=>{
 for(const folder of ["src","public"]){
  expect(existsSync(join(root,folder,"prototype"))).toBe(false);
  const dir=join(root,folder);if(!existsSync(dir))continue;
  for(const path of walk(dir).filter(p=>/\.(?:ts|css|js)$/.test(p)&&!/(?:\.test\.ts|test-kit\.ts|scene-kit\.ts)$/.test(p)))expect(readFileSync(path,"utf8"),path).not.toMatch(/prototype[\\/]/);
 }
});

it("room-art: both sheets hold the same 44 distinct setting tokens as the reference (Q52)",()=>{
 const parse=(s:string)=>[...s.matchAll(/(--set-[\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map(m=>[m[1]??"",m[2]?.toLowerCase()??""] as const);
 const referenceTokens=new Map(parse(readFileSync(join(reference,"art.mjs"),"utf8")));
 const actual=new Map<string,string>();
 for(const path of ["scene/scene.css","graveyard/graveyard.css"]){
  for(const [name,value] of parse(readFileSync(join(root,"src",path),"utf8"))){
   if(actual.has(name))expect(actual.get(name),`conflicting copy ${name} in ${path}`).toBe(value);
   actual.set(name,value);
  }
 }
 // Owner correction, 2026-11-28 (room-furniture R5.11): the five spine tokens (four, then a fifth by 14.3) are new in the live sheets; the frozen Prototype has none.
 const spines=["--set-spine-red","--set-spine-green","--set-spine-blue","--set-spine-ochre","--set-spine-brown"];
 for(const s of spines){expect(actual.has(s),s).toBe(true);actual.delete(s);}
 expect(referenceTokens.size).toBe(44);expect(actual.size).toBe(44);
 // The frozen Prototype records the flat Door surround of room-art (#3b4358); since night-and-graveyard owner correction 1 the live surround
 // is the wall's own stone tone. This is the one token that differs, and it differs in a known way.
 expect(referenceTokens.get("--set-surround")).toBe("#3b4358");
 expect(actual.get("--set-surround")).toBe("#566683");
 const frozen=new Map(referenceTokens);frozen.set("--set-surround","#566683");
 expect(Object.fromEntries(actual)).toEqual(Object.fromEntries(frozen));
});
