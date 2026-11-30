// The graveyard view and the Door (ghosts-and-graveyard design 4.2, 4.3, 5; R3 to R8). The DOM layer: it builds elements,
// applies a plan and turns DOM events into the inputs of the pure modules (card.ts, focus.ts, keys.ts, tap-guard.ts). It decides
// nothing itself, never calls the engine's dispatch and never reads a clock.
//
// ---------------------------------------------------------------------------------------------------------------------------
// HOW main.ts WIRES IT (task 16.1)
//
//   const graveyard = createGraveyard(graveRoot, { phase, overlay, onView });
//
//   hooks.phase():   the engine phase now, `() => state.phase`. Read at every key press for the Door's key `g` (R3.3).
//   hooks.overlay(): "none" | "snuff" | "settings", the interface's open overlay. With one open every graveyard key does nothing (R6).
//   hooks.onView(request): fires with "open" when the Door is clicked or `g` is pressed in the Room, and with "leave" when the
//                    return button is clicked, `g` is pressed in the view, or Escape is pressed with no card shown. main.ts runs
//                    `viewStep(view, { type: request, phase: state.phase })`, keeps the new `view`, and when it changed:
//                    announces STRINGS.graveyard.announceOpen / announceLeave, calls `graveyard.apply(...)` with the new view
//                    (so the elements are shown), and THEN calls `focusFirst()` (focus "first-group") or `focusDoor()` (focus
//                    "door") in the same frame (CR3). The module never changes the view by itself.
//
//   graveyard.apply({ view, door: doorView(state.phase), history: state.history, dayKeyOf: localDayKey }) runs EVERY frame. It is
//   idempotent and cheap: it writes an attribute only when it changed and rebuilds the items only when the view becomes the
//   graveyard, `history` (by identity) or `dayKeyOf` changes. Pass the same `dayKeyOf` function each frame. The viewport is read
//   from the window (design 4.3: `--u` follows `stageBox`) unless `viewport` is given.
//
//   The card state, the focus memory, the roving tabindex and the tap/focus rule live inside this module. When `apply` receives
//   `view: "room"` after the graveyard it clears the card, so main.ts has nothing to clear.
//
//   Append `graveRoot` after the scene and ghost roots and before the interface root: the Tab order is then the Door (Room) or the
//   Graveyard group, the Shelf group and the return button (view), and then the interface's controls (R6.1).
// ---------------------------------------------------------------------------------------------------------------------------
//
// User text (the intent) reaches the page only through textContent and setAttribute of non-style attributes. Positions are custom
// properties set with style.setProperty (--x, --y in room units; --u, --ox, --oy on the section): no style attribute, no inline CSS.
import type { HistoryEntry, State } from "../engine";
import { STRINGS } from "../strings";
import { stageBox } from "../ui/layout";
import type { KeyDescriptor } from "../ui/keys";
import { cardMarker, cardStep, NO_CARD } from "./card";
import type { CardInput, CardState } from "./card";
import type { DayKeyFn } from "./days";
import { navigate, NO_MEMORY, remember, tabStops } from "./focus";
import type { FocusMemory, GroupId } from "./focus";
import { COMPACT, DOOR_RECT, LABEL_Y, STAND, TEXT_LINE_H, compositionFor, moundLowest, placeCard, stoneCrack } from "./geometry";
import type { Composition, Rect, StoneFace } from "./geometry";
import { graveKeyAction } from "./keys";
import type { GraveKeyContext } from "./keys";
import { planView } from "./plan";
import type { PlacedItem, PlacedStone, ViewPlan } from "./plan";
import { guardCancel, guardClick, guardDown, guardFocus, guardReset, NO_GESTURE } from "./tap-guard";
import type { TapGuard } from "./tap-guard";
import { DEFAULT_LIMITS, visibleHistory } from "./visible";
import { dawnFor } from "./view";
import { BACKGROUND_STARS, BEAM, DOORWAY, FALL_START, GLOW_TOP, GRASS, HAZE, HAZE_RAMP, HAZE_TAIL, LAMP_GLOW_R, SKY_RECT, grassBaseY, grassPath, lanternPaths, HILLS, HORIZON_Y, MOON, MOUND_OPAQUE, STATE_STAR_POSITIONS, SUN, TOWER, buriedOutline, groundMarks, hillPath, moundBelow, moundCap, shelfBoard, stoneBury, stoneMound, stoneShadow, stoneShadowBehind, visibleOutline } from "./place";
import { lampLit } from "./lamp";
import { moonPhase, moonShadow, stateStarCount } from "./sky";
import { fill } from "../ui/format";
import type { DoorView, View } from "./view";

const n=(v:number)=>String(Math.round(v*100)/100);
const HORIZON=HORIZON_Y;
/** Where the eased haze ends (task 25). */
const HAZE_END=HORIZON_Y+HAZE+HAZE_TAIL;
/** A gradient offset or opacity to four decimals (0.0001 of the ground's 676 units is under 0.07 units). */
const f4=(v:number)=>String(Math.round(v*10000)/10000);
/** An sRGB grey for a mask value in [0, 1]. */
const grey=(v:number)=>`#${Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,"0").repeat(3)}`;

/** What the sky shows (night-and-graveyard R3 to R6): the lamp, the state stars, the moon's phase and the falling star. */
export interface SkyInput {
  readonly lit: boolean;
  /** State stars drawn, 0 to 12. */
  readonly stars: number;
  /** The moon's phase, 0 to 7. */
  readonly moon: number;
  /** This opening plays the falling star: as a streak, or under reduced motion as the newest star's still halo. */
  readonly fall: "none" | "streak" | "halo";
}
export const NO_SKY: SkyInput = { lit: true, stars: 0, moon: 0, fall: "none" };
/** The beam's angle from straight down at the apex for a point, in degrees, positive to the right. */
const angleAt=(x:number,y:number)=>Math.atan2(x-TOWER.apex[0],y-TOWER.apex[1])*180/Math.PI;
/** Builds only numeric SVG geometry; user text is always handled by the existing textContent calls. */
/** One SVG element with its attributes, appended to the parent when there is one. */
function svgEl<T extends SVGElement = SVGElement>(doc:Document,parent:Element|null,tag:string,values:Readonly<Record<string,string|number>>={}):T {
 const el=doc.createElementNS(SVG_NS,tag) as T;for(const [key,value] of Object.entries(values))el.setAttribute(key,String(value));parent?.append(el);return el;
}
export function placeSvg(plan:ViewPlan,doc:Document,sky:SkyInput=NO_SKY):SVGSVGElement {
 const add=(parent:Element,tag:string,values:Readonly<Record<string,string|number>>={})=>svgEl(doc,parent,tag,values);
 const path=(parent:Element,cls:string,d:string)=>add(parent,"path",{class:cls,d});
 const rect=(parent:Element,cls:string,x:number,y:number,width:number,height:number,extra:Readonly<Record<string,string|number>>={})=>add(parent,"rect",{...(cls?{class:cls}:{}),x,y,width,height,...extra});
 const svg=svgEl<SVGSVGElement>(doc,null,"svg",{class:"place",viewBox:"0 0 600 1000",preserveAspectRatio:"xMidYMid meet","aria-hidden":"true",focusable:"false","data-lamp":sky.lit?"lit":"dark"});
 const defs=add(svg,"defs");rect(add(defs,"clipPath",{id:"cw-place-clip"}),"",-2200,-600,5000,1500);
 const grad=(tag:string,id:string,values:Readonly<Record<string,string|number>>,stops:Readonly<Record<string,string|number>>[])=>{const g=add(defs,tag,{id,...values});for(const stop of stops)add(g,"stop",stop);};
 grad("linearGradient","cw-place-sky",{gradientUnits:"userSpaceOnUse",x1:0,y1:-600,x2:0,y2:HORIZON+HAZE},[{class:"ps-0",offset:0},{class:"ps-1",offset:.7},{class:"ps-2",offset:1}]);
 // night-and-graveyard R2.21 (task 25): the ground's fade-in and the night overlay's mask follow the same eased HAZE_RAMP, which keeps
 // the old straight slope under the hills and then slows to a stop at HAZE_END, so the haze has no corner where it ends.
 grad("linearGradient","cw-place-ground",{gradientUnits:"userSpaceOnUse",x1:0,y1:HORIZON,x2:0,y2:900},[...HAZE_RAMP.map(([y,v]):Record<string,string>=>v<1?{class:"pg-h",offset:f4((y-HORIZON)/(900-HORIZON)),"stop-opacity":f4(v)}:{class:"pg-0",offset:f4((y-HORIZON)/(900-HORIZON))}),{class:"pg-1",offset:1}]);
 // The mask ramp is grey in sRGB, as the old black-to-white ramp was, so down to two thirds of HAZE it is the same ramp as before.
 grad("linearGradient","cw-haze-ramp",{gradientUnits:"userSpaceOnUse",x1:0,y1:HORIZON,x2:0,y2:HAZE_END},HAZE_RAMP.map(([y,v])=>({offset:f4((y-HORIZON)/(HAZE_END-HORIZON)),"stop-color":grey(v)})));
 grad("linearGradient","cw-mound-fade",{x1:0,y1:0,x2:0,y2:1},[{class:"mf-0",offset:0},{class:"mf-0",offset:MOUND_OPAQUE},{class:"mf-1",offset:1}]);
 grad("radialGradient","cw-doorway-hole",{},[{offset:0,"stop-color":"#000","stop-opacity":.95},{offset:.6,"stop-color":"#000","stop-opacity":.7},{offset:1,"stop-color":"#000","stop-opacity":0}]);
 const mask=add(defs,"mask",{id:"cw-place-mask",maskUnits:"userSpaceOnUse",x:-2200,y:HORIZON,width:5000,height:900-HORIZON});
 // One rectangle over the whole ground (task 25): two rectangles meeting at HORIZON + HAZE left a one-pixel seam when the view was scaled.
 rect(mask,"haze",-2200,HORIZON,5000,900-HORIZON,{fill:"url(#cw-haze-ramp)"});
 add(mask,"circle",{class:"doorway",cx:DOORWAY.cx,cy:DOORWAY.cy,r:DOORWAY.r,fill:"url(#cw-doorway-hole)",transform:`translate(${DOORWAY.cx} ${DOORWAY.cy}) scale(${DOORWAY.sx} 1) translate(${-DOORWAY.cx} ${-DOORWAY.cy})`});
 // Batch 2 defs: the Dawn glow band, the lamp's glow, the beam's fade and its clip to the sky and hills, the moon's phase mask.
 grad("linearGradient","cw-glow",{gradientUnits:"userSpaceOnUse",x1:0,y1:GLOW_TOP,x2:0,y2:HORIZON},[{class:"pd-0",offset:0},{class:"pd-1",offset:.25},{class:"pd-2",offset:1}]);
 grad("radialGradient","cw-lamp-glow",{},[{class:"pl-0",offset:0},{class:"pl-1",offset:1}]);
 // Owner item D: the sun is one circle of radius SUN.glow filled by this gradient: a bright warm disc of radius SUN.r with a soft glow.
 const disc=SUN.r/SUN.glow;grad("radialGradient","cw-sun",{},[{class:"psn-0",offset:0},{class:"psn-1",offset:n(disc-.02)},{class:"psn-2",offset:n(disc+.02)},{class:"psn-3",offset:1}]);
 const [ax,ay]=TOWER.apex,spread=BEAM.length*Math.tan(BEAM.half*Math.PI/180);
 grad("linearGradient","cw-beam",{gradientUnits:"userSpaceOnUse",x1:ax,y1:ay,x2:ax,y2:ay+BEAM.length},[{class:"pb-0",offset:0},{class:"pb-1",offset:1}]);
 rect(add(defs,"clipPath",{id:"cw-beam-clip"}),"",-2200,-600,5000,HORIZON+600);
 const moonMask=add(defs,"mask",{id:"cw-moon"});
 add(moonMask,"circle",{cx:MOON.cx,cy:MOON.cy,r:MOON.r,fill:"#fff"});add(moonMask,"circle",{cx:n(MOON.cx-moonShadow(sky.moon)*MOON.r),cy:MOON.cy,r:MOON.r+.5,fill:"#000"});
 const content=add(svg,"g",{"clip-path":"url(#cw-place-clip)"});rect(content,"p-sky",SKY_RECT.x,SKY_RECT.y,SKY_RECT.w,SKY_RECT.h,{fill:"url(#cw-place-sky)"});
 // R5: the low sun, partly behind the far hills, shown by --dawn; drawn first so its glow passes behind the stars and the moon.
 add(content,"circle",{class:"p-sun",cx:SUN.cx,cy:SUN.cy,r:SUN.glow,fill:"url(#cw-sun)"});
 // The warm horizon band is sky: it sits behind every hill (pixel check, item 4: drawn over the far and middle hills it brightened
 // 89% and 99% of them by up to 93 and 153 levels), so a hill in front of the sun and of the band stays a dark silhouette.
 rect(content,"p-glow",-2200,GLOW_TOP,5000,HORIZON-GLOW_TOP,{fill:"url(#cw-glow)"});
 // R4.1: the 30 background stars as one path of round dots, dim sky surface.
 path(content,"p-stars",BACKGROUND_STARS.map(([x,y])=>`M${n(x)} ${n(y)}h0`).join(""));
 // R4.2, R4.3: one state star per one of Today's stubs, a prefix of the frozen list; R4.8 the newest one's still halo.
 const count=Math.max(0,Math.min(12,sky.stars)),newest=STATE_STAR_POSITIONS[count-1];
 if(sky.fall==="halo"&&newest)add(content,"circle",{class:"p-halo",cx:newest[0],cy:newest[1],r:9});
 STATE_STAR_POSITIONS.slice(0,count).forEach(([x,y],i)=>add(content,"circle",{class:sky.fall==="streak"&&i===count-1?"p-state-star p-arrive":"p-state-star",cx:x,cy:y,r:i%3===0?3:2.6}));
 // R4.14 (owner correction, 2026-11-28): with the falling star, the newest state star is dim until it arrives, flashes once and settles (graveyard.css .p-arrive); no element is added.
 // R4.5: the falling star, ending at the newest state star; view-dom removes it when it has played (R4.9).
 if(sky.fall==="streak"&&newest){add(content,"path",{class:"p-fall",d:`M${FALL_START.join(" ")} L${newest.join(" ")}`,pathLength:1});add(content,"circle",{class:"p-fall-head",cx:newest[0],cy:newest[1],r:5});}
 // R4.10: the moon, its lit part cut by the shadow disc of its phase.
 add(content,"circle",{class:"p-moon",cx:MOON.cx,cy:MOON.cy,r:MOON.r,mask:"url(#cw-moon)"});
 path(content,"p-hill-far",hillPath(HILLS.far));
 path(content,"p-hill-mid",hillPath(HILLS.mid));
 // R3: the lighthouse at x 540, its lamp room glass, the lamp's glow and the beam, clipped to the sky and hills.
 // Owner correction after deployment, 2026-11-26: a lantern (glass, glazing bars, cap, gallery rail) and two windows and two bands on the
 // tower; the lit lamp's soft glow is drawn behind the tower, clipped to the sky.
 add(content,"circle",{class:"p-lamp-glow",cx:ax,cy:ay,r:LAMP_GLOW_R,fill:"url(#cw-lamp-glow)","clip-path":"url(#cw-beam-clip)"});
 const tower=add(content,"g",{class:"p-tower"}),g=TOWER.glass,tx=TOWER.cx,lantern=lanternPaths();path(tower,"",`M${TOWER.x0} ${HORIZON} L${tx-12} ${HORIZON-122} H${tx+12} L${TOWER.x1} ${HORIZON} Z`);
 path(tower,"p-win",lantern.windows);
 rect(tower,"",tx-17,HORIZON-130,34,8);rect(tower,"p-lamp",g.x,g.y,g.w,g.h);path(tower,"p-bars",lantern.bars);path(tower,"p-rail",lantern.rail);path(tower,"p-cap",lantern.cap);rect(tower,"",tx-1,TOWER.top,2,9);
 add(add(content,"g",{class:"p-beam-clip","clip-path":"url(#cw-beam-clip)"}),"polygon",{class:"p-beam",points:`${ax},${ay} ${n(ax-spread)},${ay+BEAM.length} ${n(ax+spread)},${ay+BEAM.length}`,fill:"url(#cw-beam)"});
 path(content,"p-hill-near",hillPath(HILLS.near));
 // R6: the grass clumps on the near hill's crest under the beam; each stirs as the beam passes (its delay from its angle).
 for(const clump of GRASS){
  // Under the still beam (R6.4): within its half-angle of the still angle, which points down and to the left (negative to the right).
  const x=clump.x,a=angleAt(x,grassBaseY(x)),under=Math.abs(a+BEAM.still)<=BEAM.half;
  add(content,"path",{class:"p-grass",d:grassPath(clump),"data-delay":n(BEAM.period*(Math.max(-BEAM.sweep,Math.min(BEAM.sweep,a))+BEAM.sweep)/(2*BEAM.sweep)-.3+(clump.lag??0)),...(clump.sway?{"data-sway":n(clump.sway)}:{}),...(under?{"data-under":x<tx?"l":"r"}:{})});
 }
 const setting=add(content,"g",{class:"p-setting"});rect(setting,"p-ground",-2200,HORIZON,5000,900-HORIZON,{fill:"url(#cw-place-ground)"});
 const L=plan.lines,line=(y:number):Rect=>({x:14,y,w:572,h:TEXT_LINE_H}),avoid:Rect[]=[line(L.stonesLabel),line(L.shelfLabel)];
 if(plan.stonesCount!==null)avoid.push(line(L.stonesCount));if(plan.daysCount!==null||!plan.rows.length)avoid.push(plan.frame.count);
 if(!plan.stones.length)avoid.push(line(L.stonesEmpty));
 for(const r of plan.rows){avoid.push(r.labelRect);if(r.more)avoid.push(r.more.rect);}
 const {pebbles,blades}=groundMarks(7741,avoid);
 const slope = "M-850 470 C-460 476 -362 397 -117 381 C72 369 86 320 252 312 C475 283 563 301 751 375 S1090 443 1510 464 L1510 901 H-850 Z";
 path(setting,"e-pebble",slope + pebbles.map(([x,y])=>`M${n(x)} ${n(y)}h0`).join(""));
 path(setting,"e-blade",blades.map(([x,y],i)=>`M${n(x)} ${n(y)}l${i%2?1.4:-1.4} -6M${n(x+3.5)} ${n(y+.6)}l${i%3?-.8:1.2} -5`).join(""));
 const k=plan.k;
 for(const {face} of plan.stones){
  const r = face.rect,b=stoneBury(face);
  // Owner correction B, round 5: the shaded side goes down to the buried foot, behind the mound; the mound's lower edge dips under the
  // stone (a keel 2 units below the foot), so it is deeper than the buried body everywhere the cap in front of the stone reaches.
  path(setting,"p-side",`M${buriedOutline(face,b).map(([x,y])=>`${n(r.x+x+2*k)} ${n(r.y+y)}`).join(" L")} Z`);
  // Round 7: no straight lower edge. The mound curves back under the stone and its fill (#cw-mound-fade) stays opaque past the buried
  // foot, then fades into the ground.
  const mound=stoneMound(r,k),below=moundBelow(face,b);path(setting,"p-mound",`M${mound[0]?.map(n).join(" ")} Q${mound.slice(1,3).map(p=>p.map(n).join(" ")).join(" ")} Q${mound.slice(3).map(p=>p.map(n).join(" ")).join(" ")} Q${below.control.map(n).join(" ")} ${mound[0]?.map(n).join(" ")} Z`);
  // The cast shadow lies on the mound (round 6): after it in paint order, soft and low in contrast.
  // Owner correction, 2026-11-28 (R2.19): one path, the patch beside the stone on the right and the strip behind it and to its left; no line on the face.
  path(setting,"p-shadow",[stoneShadow(r,k),stoneShadowBehind(r,k)].map(pts=>`M${pts.map(p=>p.map(n).join(" ")).join(" L")} Z`).join(""));
  // The two tufts that stood at the foot inside the face's width now stand just outside it, in front of the mound as the others do.
  const f=r.y+r.h,q=(v:number)=>n(v*k),at=(dx:number,dy:number)=>`${n(r.x+dx)} ${n(f+dy*k)}`;
  path(setting,"p-tuft",`M${at(-12*k,3)} q${q(1)} ${q(-5)} ${q(-3)} ${q(-10)} M${at(-6*k,4)} l${q(2)} ${q(-9)} M${at(-3*k,2)} l${q(-2)} ${q(-5)} M${at(r.w+3*k,4)} l${q(1)} ${q(-7)} M${at(r.w+4*k,4)} q${q(-1)} ${q(-5)} ${q(2)} ${q(-10)} M${at(r.w+10*k,3)} l${q(3)} ${q(-7)}`);
 }
 // The stand (R2.7, owner decision 4, corrections 3 to 5): one board per day shown (one, empty, with no day), a back of upright
 // planks under a top rail behind those boards, two short legs that end STAND.legDrop below the lowest board, and a shadow there.
 const {tiers,top,low,foot}=plan.frame,rowY=(i:number)=>505+84*i+plan.shift,legTop=rowY(0)+69,cx=STAND.x+STAND.w/2;
 const stand=add(setting,"g",{class:"p-stand"});
 add(stand,"ellipse",{class:"s-shadow",cx,cy:foot,rx:STAND.shadowRx,ry:STAND.shadowRy});
 rect(stand,"s-back",STAND.x,top,STAND.w,low-top);
 // One path: the rail (a filled strip) and the seams between six planks (open strokes).
 path(stand,"s-planks",`M${STAND.x} ${top}h${STAND.w}v9h-${STAND.w}Z`+[1,2,3,4,5].map(i=>`M${n(STAND.x+STAND.w*i/6)} ${top+9}V${low-12}`).join(""));
 for(const lx of [STAND.x+STAND.legInset,STAND.x+STAND.w-STAND.legInset-STAND.legW])rect(stand,"s-leg",lx,legTop,STAND.legW,foot-legTop);
 Array.from({length:tiers},(_,i)=>i).forEach((i)=>{
  const y=rowY(i),board=shelfBoard(y,4),x=board.x,w=board.w,g=add(setting,"g",{class:"p-board"});
  rect(g,"b-top",x,board.y,w,board.h,{rx:1.5});rect(g,"b-front",x,y+75,w,6,{rx:1});
  // Owner correction, 2026-11-28 (R2.20): one continuous faint grain line (it was two segments with a gap), and one path of soft, short
  // shadows under the day's stubs in place of the flat bar the stubs' own ::after used to draw.
  path(g,"b-grain",`M${x+8} ${y+72} H${x+w-8}`);
  const shades=(plan.rows[i]?.stubs??[]).map((_,j)=>`M${114+84*j+37-17} ${y+73}a17 2.5 0 1 0 34 0a17 2.5 0 1 0 -34 0Z`).join("");
  if(shades)path(g,"b-shade",shades);
  rect(g,"b-iron",x+6,y+81,5,10);rect(g,"b-iron",x+w-11,y+81,5,10);
 });
 rect(content,"p-night",-2200,HORIZON,5000,900-HORIZON,{mask:"url(#cw-place-mask)"});return svg;
}

/**
 * The mound in front of the stones (owner correction B, round 5): one layer above the stones and below their inscriptions, holding the
 * part of each mound that covers its stone's buried foot, darkened by the Place's own night mask, so it matches the mound behind it.
 * Numbers only.
 */
export function frontSvg(plan:ViewPlan,doc:Document):SVGSVGElement {
 const svg=svgEl<SVGSVGElement>(doc,null,"svg",{class:"p-front",viewBox:"0 0 600 1000",preserveAspectRatio:"xMidYMid meet","aria-hidden":"true",focusable:"false"});
 const d=plan.stones.map(({face})=>moundCap(face)).join("");
 // The night over the caps is a second copy of them under the Place's mask (round 7). Both have crisp edges: two antialiased edges
 // painted one over the other left a lighter hairline round each cap.
 svgEl(doc,svg,"path",{class:"p-cap",d,"shape-rendering":"crispEdges"});
 svgEl(doc,svg,"path",{class:"p-night",d,mask:"url(#cw-place-mask)","shape-rendering":"crispEdges"});
 return svg;
}

/**
 * The one focus and card ring of the view (owner correction 1, round 4): a bright line and a soft glow along the outline of the
 * item that has the focus or the open card, clipped to the outside of that outline, so the line's inner edge is the outline itself.
 * Room units over the whole section; the strokes do not scale. Numbers only.
 */
export function ringSvg(doc: Document): { svg: SVGSVGElement; paths: SVGPathElement[]; blur: SVGElement } {
 const svg=svgEl<SVGSVGElement>(doc,null,"svg",{class:"item-ring",viewBox:"0 0 600 1000",preserveAspectRatio:"none","aria-hidden":"true",focusable:"false"});
 const blur=svgEl(doc,svgEl(doc,svg,"filter",{id:"cw-ring-glow",x:"-50%",y:"-50%",width:"200%",height:"200%"}),"feGaussianBlur",{stdDeviation:2});
 const hole=svgEl<SVGPathElement>(doc,svgEl(doc,svg,"clipPath",{id:"cw-ring-out"}),"path",{"clip-rule":"evenodd"});
 const stroke=(cls:string,extra:Readonly<Record<string,string>>={})=>svgEl<SVGPathElement>(doc,svg,"path",{class:cls,"clip-path":"url(#cw-ring-out)","vector-effect":"non-scaling-stroke",...extra});
 return {svg,paths:[hole,stroke("ring-glow",{filter:"url(#cw-ring-glow)"}),stroke("ring-line")],blur};
}

/** A stone's outline in room units. */
const stonePath=(face:StoneFace,points=buriedOutline(face),close=true)=>`M${points.map(([x,y])=>`${n(face.rect.x+x)} ${n(face.rect.y+y)}`).join(" L")}${close?" Z":""}`;
/**
 * A stub's wax and wick in room units, as graveyard.css draws them in its 74-unit box: under 1000 px a 28 x 30 body with 4-unit top
 * corners and a 3 x 10 wick; from 1000 px a 40 x 42 body with a domed top and rounded foot and a 3 x 13 wick.
 */
const stubPath=(r:Rect,wide:boolean)=>{
 // Half width, height, wick above the wax, top corner radii, foot corner radii; each corner a quarter curve.
 const [w,h,up,rx,ry,fx,fy]=wide?[20,42,9,18.5,5,18.4,3]:[14,30,6,4,4,0,0],X=r.x+37,B=r.y+70,t=B-h,a=(v:number)=>n(X+v);
 return `M${a(-w)} ${n(B-fy)}V${n(t+ry)}Q${a(-w)} ${n(t)} ${a(rx-w)} ${n(t)}H${a(-1.5)}V${n(t-up)}H${a(1.5)}V${n(t)}H${a(w-rx)}Q${a(w)} ${n(t)} ${a(w)} ${n(t+ry)}V${n(B-fy)}Q${a(w)} ${n(B)} ${a(w-fx)} ${n(B)}H${a(fx-w)}Q${a(-w)} ${n(B)} ${a(-w)} ${n(B-fy)}Z`;
};

export interface GraveyardHooks {
  /** The engine phase now. */
  readonly phase: () => State["phase"];
  /** The interface's open overlay. */
  readonly overlay: () => GraveKeyContext["overlay"];
  /** The Door or a key asks to open the view, or to leave it. The caller runs `viewStep`. */
  readonly onView: (request: "open" | "leave") => void;
}

export interface GraveyardInput {
  readonly view: View;
  readonly door: DoorView;
  readonly history: readonly HistoryEntry[];
  readonly dayKeyOf: DayKeyFn;
  /** The viewport in CSS px; read from the window when absent. */
  readonly viewport?: { readonly w: number; readonly h: number };
  /** `now` from main.ts's clock, for Today's stubs and the moon (night-and-graveyard R4.13); without it the sky shows none. */
  readonly now?: number;
  /** The `endedAt` of the state while its phase is `burned-out`, else null: the state stars then count that day (R4.2). */
  readonly burnedOutAt?: number | null;
  /** This opening plays the falling star (main.ts's Played key, R4.6), and whether reduced motion is requested (R4.8). */
  readonly fall?: boolean;
  readonly reduced?: boolean;
}

export interface Graveyard {
  apply(input: GraveyardInput): void;
  /** Focuses the Graveyard's Remembered_Item, else the Shelf's, else the return button (CR3). Call after `apply` with the view. */
  focusFirst(): void;
  /** Focuses the Door button (CR3). Call after `apply` with the Room. */
  focusDoor(): void;
}

const LINE = { x: 20, w: 560, h: TEXT_LINE_H } as const;

const IDS = {
  section: "graveyard",
  title: "graveyard-title",
  door: "door",
  back: "graveyard-back",
  stones: "graveyard-stones",
  shelf: "graveyard-shelf",
  stonesCount: "graveyard-stones-count",
  shelfCount: "graveyard-shelf-count",
  card: "graveyard-card",
  moon: "graveyard-moon",
} as const;

const SVG_NS = "http://www.w3.org/2000/svg";

interface ItemRef {
  readonly el: HTMLButtonElement;
  readonly id: string;
  readonly group: GroupId;
  readonly rect: Rect;
  readonly lines: readonly string[];
  /** A stone's face, for its outline; absent for a stub. */
  readonly face?: StoneFace;
}

function make<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, attrs: Readonly<Record<string, string>> = {}, text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Puts an element at a rectangle of room units through custom properties (CSS multiplies them by --u). */
function place(el: HTMLElement, r: Rect, withSize = false): void {
  el.style.setProperty("--x", String(r.x));
  el.style.setProperty("--y", String(r.y));
  if (withSize) {
    el.style.setProperty("--w", String(r.w));
    el.style.setProperty("--h", String(r.h));
  }
}

const setHidden = (el: HTMLElement, hidden: boolean): void => {
  if (el.hidden !== hidden) el.hidden = hidden;
};

const setAttr = (el: Element, name: string, value: string): void => {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};

/** What has the focus, as far as keys care (same classes as the interface's focusKindOf). */
function focusKindOf(el: Element | null): GraveKeyContext["focus"] {
  if (el === null || el === el.ownerDocument.body) return "body";
  if (el instanceof HTMLTextAreaElement) return "text";
  if (el instanceof HTMLInputElement) return el.type === "text" || el.type === "search" || el.type === "" ? "text" : "button";
  if (el instanceof HTMLButtonElement || el instanceof HTMLSelectElement || (el instanceof HTMLAnchorElement && el.hasAttribute("href"))) return "button";
  return "other";
}

export function createGraveyard(root: HTMLElement, hooks: GraveyardHooks): Graveyard {
  const doc = root.ownerDocument;

  // --- built once: the section, the Door, the shut door, the view and the return button ---
  const section = make(doc, "section", { id: IDS.section, class: "graveyard", "data-view": "room" });
  const shutDoor = make(doc, "span", { class: "door door-shut", "aria-hidden": "true" });
  const doorButton = make(doc, "button", { id: IDS.door, type: "button", class: "door", "aria-label": STRINGS.graveyard.door });
  place(shutDoor, DOOR_RECT);
  place(doorButton, DOOR_RECT);

  // The wrapper has no box of its own: its children sit at room units relative to the section (L6).
  const wrapper = make(doc, "div", { class: "view" });
  // The view's heading names it for a screen reader (R7.9) and is not seen: the visible "Graveyard" label would repeat it (D19).
  const title = make(doc, "h2", { id: IDS.title, class: "title" }, STRINGS.graveyard.title);

  const stonesGroup = make(doc, "div", { id: IDS.stones, class: "group stones", role: "group", "aria-label": STRINGS.graveyard.graveyardLabel });
  const shelfGroup = make(doc, "div", { id: IDS.shelf, class: "group shelf", role: "group", "aria-label": STRINGS.graveyard.shelfLabel });
  const stonesLabel = make(doc, "p", { class: "label", "aria-hidden": "true" }, STRINGS.graveyard.graveyardLabel);
  const shelfLabel = make(doc, "p", { class: "label", "aria-hidden": "true" }, STRINGS.graveyard.shelfLabel);
  place(stonesLabel, { ...LINE, y: LABEL_Y.stones });
  place(shelfLabel, { ...LINE, y: LABEL_Y.shelf });

  const card = make(doc, "div", { id: IDS.card, class: "card", "aria-hidden": "true" });
  card.hidden = true;

  const back = make(doc, "button", { id: IDS.back, type: "button", class: "back", "aria-label": STRINGS.graveyard.back });
  place(back, DOOR_RECT);
  // The visible label (R2.12, Q6): the same string as the accessible name, so it adds nothing for a screen reader.
  const backText = make(doc, "span", { class: "back-text", "aria-hidden": "true" }, STRINGS.graveyard.back);
  const arrow = svgEl(doc, null, "svg", { viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false", class: "back-icon" });
  svgEl(doc, arrow, "path", { d: "M15 4 L7 12 L15 20" });
  back.append(arrow, backText);

  // The one ring, first in the view: under the card, and clipped off the item it outlines (owner correction 1, round 4).
  const ring = ringSvg(doc);
  ring.svg.toggleAttribute("hidden", true);
  // R12.6, C2: the moon's state as one hidden sentence, the graveyard group's description; hidden, so it is read and not shown.
  const moonText = make(doc, "span", { id: IDS.moon, hidden: "" });
  wrapper.append(ring.svg, title, stonesGroup, shelfGroup, card, moonText);
  section.append(shutDoor, doorButton, wrapper, back);
  root.append(section);
  wrapper.hidden = true;
  back.hidden = true;
  shutDoor.hidden = true;
  doorButton.hidden = true;

  // --- state ---
  let view: View = "room";
  let cardState: CardState = NO_CARD;
  let memory: FocusMemory = NO_MEMORY;
  let guard: TapGuard = NO_GESTURE;
  let plan: ViewPlan | null = null;
  let builtHistory: readonly HistoryEntry[] | null = null;
  let builtDayKeyOf: DayKeyFn | null = null;
  let builtComp: Composition = COMPACT;
  let builtSky = "";
  let cardShownId: string | null = null;
  /** The id of the item that carries the marker of the open card (D22), or null. */
  let markedId: string | null = null;
  /** CSS px per room unit, from the last `apply` (the card is measured in px and placed in units). */
  let scale = 1;
  const items = new Map<string, ItemRef>();
  const written = new Map<string, string>();
  /** The viewport is at least 1000 px wide: the stubs use their larger drawing (graveyard.css). */
  let wide = false;
  let ringDrawn = "";

  /**
   * The ring goes to the item with the visible focus, else to the item of the open card (the marker of D22), else nowhere. Writes
   * only when the outline changed.
   */
  const updateRing = (): void => {
    const active = refOf(doc.activeElement);
    const ref = active !== null && active.el.matches(":focus-visible") ? active : markedId === null ? undefined : items.get(markedId);
    // A stone's ring runs along its visible outline and ends at the mound line on both sides (owner correction B, round 5); the clip
    // keeps it outside the whole buried body.
    const shape = ref === undefined ? "" : ref.face !== undefined ? stonePath(ref.face) : stubPath(ref.rect, wide);
    const d = ref?.face !== undefined ? stonePath(ref.face, visibleOutline(ref.face), false) : shape;
    if (d === ringDrawn) return;
    ringDrawn = d;
    const [hole, ...strokes] = ring.paths;
    hole?.setAttribute("d", `M-2200 -600H2800V1600H-2200Z${shape}`);
    for (const p of strokes) p.setAttribute("d", d);
    setAttr(ring.svg, "data-for", ref?.id ?? "");
    ring.svg.toggleAttribute("hidden", d === "");
  };

  const writeVar = (name: string, value: string): void => {
    if (written.get(name) === value) return;
    written.set(name, value);
    section.style.setProperty(name, value);
  };

  // --- items and the card ---
  const refOf = (target: EventTarget | null): ItemRef | null => {
    const el = target instanceof Element ? target.closest("button.item") : null;
    if (el === null) return null;
    const ref = items.get(el.id);
    return ref !== undefined && ref.el === el ? ref : null;
  };

  /** The marker of the open card (D22): the ivory ring on the item the card describes, in every input mode; one item at most. */
  const renderMarker = (): void => {
    const next = cardMarker(cardState, new Set(items.keys()));
    if (next === markedId) return;
    if (markedId !== null) items.get(markedId)?.el.removeAttribute("data-card-open");
    if (next !== null) items.get(next)?.el.setAttribute("data-card-open", "");
    markedId = next;
    updateRing();
  };

  const renderCard = (): void => {
    renderMarker();
    const id = cardState.shown;
    const ref = id === null ? undefined : items.get(id);
    if (id === null || ref === undefined) {
      cardShownId = null;
      setHidden(card, true);
      return;
    }
    if (cardShownId !== id) {
      cardShownId = id;
      card.toggleAttribute("data-stone", ref.group === "graveyard");
      card.replaceChildren(...ref.lines.map((line) => make(doc, "span", { class: "card-line" }, line)));
      setHidden(card, false);
      card.style.removeProperty("--h"); // measure the content, not the size a previous placement set
      card.style.removeProperty("--w");
      // The card is sized by its content (D16): measure it, in units, and place it beside its item, off the other Group's label
      // when one side allows.
      const box = card.getBoundingClientRect();
      const size = { w: box.width / scale, h: box.height / scale };
      // Owner correction after deployment, 2026-11-26 (R2.16): directly below its item (below a stone's mound), else directly above;
      // nothing is avoided, so it may cover labels, other stones, stubs and the stand.
      place(card, placeCard(ref.rect, size, plan?.cardBounds, ref.face === undefined ? undefined : moundLowest(ref.face)));
    }
    setHidden(card, false);
  };

  const stepCard = (input: CardInput): boolean => {
    const result = cardStep(cardState, input);
    cardState = result.state;
    renderCard();
    return result.handled;
  };

  /** Roving tabindex: "0" for the one stop of each Group, "-1" for the rest (R6.2 to R6.6). */
  const applyTabStops = (): void => {
    if (plan === null) return;
    const stops = tabStops(plan.layout, memory);
    for (const ref of items.values()) setAttr(ref.el, "tabindex", stops[ref.group] === ref.id ? "0" : "-1");
  };

  const buildItem = (placedItem: PlacedItem, group: GroupId, cls: string): { button: HTMLButtonElement; desc: HTMLElement } => {
    const descId = `${placedItem.id}-desc`;
    const button = make(doc, "button", {
      id: placedItem.id,
      type: "button",
      class: `item ${cls}`,
      "data-group": group,
      tabindex: "-1",
      "aria-label": placedItem.name,
      "aria-describedby": descId,
    });
    place(button, placedItem.rect);
    // The visually hidden description: the five card lines, present whether or not the card is shown (R7.3, R7.4).
    const desc = make(doc, "span", { id: descId, class: "desc" }, placedItem.lines.join(". "));
    button.addEventListener("pointerenter", (e: PointerEvent) => {
      if (e.pointerType === "mouse") stepCard({ type: "hover", id: placedItem.id });
    });
    button.addEventListener("pointerleave", (e: PointerEvent) => {
      if (e.pointerType === "mouse") stepCard({ type: "unhover", id: placedItem.id });
    });
    const face = "face" in placedItem ? (placedItem as PlacedStone).face : undefined;
    items.set(placedItem.id, { el: button, id: placedItem.id, group, rect: placedItem.rect, lines: placedItem.lines, ...(face ? { face } : {}) });
    return { button, desc };
  };

  const line = (cls: string, text: string, r: Rect, id?: string): HTMLElement => {
    const p = make(doc, "p", id === undefined ? { class: cls } : { class: cls, id }, text);
    place(p, r);
    return p;
  };

  const rebuild = (next: ViewPlan): void => {
    plan = next;
    items.clear();
    cardState = NO_CARD;
    renderCard();

    place(shelfLabel, { ...LINE, y: next.lines.shelfLabel });
    place(back, next.back);
    const stoneNodes: HTMLElement[] = [stonesLabel];
    for (const stone of next.stones) {
      const { button, desc } = buildItem(stone, "graveyard", "stone");
      place(button, stone.rect, true);
      const { rect } = stone.face;
      // The body goes on below the ground line to its buried foot (owner correction B, round 5): the box is that much taller.
      const bury = stoneBury(stone.face);
      const outline = buriedOutline(stone.face, bury).map(([x, y]) => `${n(x / rect.w * 100)}% ${n(y / (rect.h + bury) * 100)}%`);
      button.style.setProperty("--stone-shape", `polygon(${outline.join(",")})`);
      button.dataset.crown = String(stone.face.crown);
      // The text block, centred in the writable area (R1.1, D2); two intent lines only where the face has room (R1.4, R1.5).
      button.toggleAttribute("data-wrap-intent", stone.text.lines === 2);
      // A word breaks inside only when it alone is wider than the line at the smallest size (owner correction 1).
      button.toggleAttribute("data-break-word", stone.text.breakWord);
      for (const [key,value] of Object.entries({
        x: rect.x - stone.rect.x, y: rect.y - stone.rect.y, w: rect.w, h: rect.h,
        tx: n(stone.text.x), tw: n(stone.text.w), dx: n(stone.text.dateX), dw: n(stone.text.dateW), ty: n(stone.text.y), k: next.k,
        f: n(stone.text.f), is: n(stone.text.size), b: n(bury),
        // The crack's box, clear of the text (round 6); a zero height draws no crack.
        ...(() => { const c = stoneCrack(stone.face, stone.text); return { cx: n(c?.x ?? 0), cy: n(c?.y ?? 0), cw: n(c?.w ?? 0), ch: n(c?.h ?? 0) }; })(),
      })) button.style.setProperty(`--stone-${key}`, String(value));
      button.append(make(doc, "span", { class: "stone-date" }, stone.date), make(doc, "span", { class: "stone-intent" }, stone.text.shown));
      stoneNodes.push(button, desc);
    }
    if (next.stones.length === 0) stoneNodes.push(line("empty", STRINGS.graveyard.noStones, { ...LINE, y: next.lines.stonesEmpty }));
    if (next.stonesCount !== null) stoneNodes.push(line("count", next.stonesCount, { ...LINE, y: next.lines.stonesCount }, IDS.stonesCount));
    stonesGroup.replaceChildren(...stoneNodes);
    setAttr(stonesGroup, "aria-describedby", next.stonesCount !== null ? `${IDS.stonesCount} ${IDS.moon}` : IDS.moon);

    const shelfNodes: HTMLElement[] = [shelfLabel];
    for (const row of next.rows) {
      const day = make(doc, "div", { class: "day", "data-day": row.dayKey });
      day.append(line("day-label", row.label, row.labelRect));
      for (const stub of row.stubs) {
        const { button, desc } = buildItem(stub, "shelf", "stub");
        // A burned-down candle: a short wax body and its wick, standing on the day's shelf (D15). Shapes only; the name is the label.
        button.append(make(doc, "span", { class: "stub-wax" }), make(doc, "span", { class: "stub-wick" }));
        day.append(button, desc);
      }
      if (row.more !== null) day.append(line("more", row.more.text, row.more.rect));
      shelfNodes.push(day);
    }
    // Under the stand, or right of it (owner correction 3, round 4): the line carries its own width.
    const slot = (cls: string, text: string, id?: string): HTMLElement => { const p = line(cls, text, next.frame.count, id); place(p, next.frame.count, true); return p; };
    if (next.rows.length === 0) shelfNodes.push(slot("empty", STRINGS.graveyard.noStubs));
    if (next.daysCount !== null) shelfNodes.push(slot("count", next.daysCount, IDS.shelfCount));
    shelfGroup.replaceChildren(...shelfNodes);
    if (next.daysCount !== null) setAttr(shelfGroup, "aria-describedby", IDS.shelfCount);
    else shelfGroup.removeAttribute("aria-describedby");

    applyTabStops();
    ringDrawn = "-";
    updateRing();
  };

  // --- events (design 4.3) ---
  section.addEventListener("focusin", (e) => {
    const ref = refOf(e.target);
    if (ref === null) return;
    memory = remember(memory, ref.group, ref.id); // R6.18
    applyTabStops();
    const result = guardFocus(guard, ref.id);
    guard = result.guard;
    if (!result.drop) stepCard({ type: "focus", id: ref.id });
    updateRing();
  });

  section.addEventListener("focusout", (e) => {
    const ref = refOf(e.target);
    if (ref !== null) stepCard({ type: "blur", id: ref.id });
    updateRing();
  });

  section.addEventListener("click", (e) => {
    const ref = refOf(e.target);
    if (ref === null) return;
    const result = guardClick(guard, ref.id);
    guard = result.guard;
    if (result.tap) stepCard({ type: "tap", id: ref.id });
  });

  doorButton.addEventListener("click", () => hooks.onView("open"));
  back.addEventListener("click", () => hooks.onView("leave"));

  doc.addEventListener("pointerdown", (e: PointerEvent) => {
    // Every view: a press on the Door in the Room sets the modality before the click opens the view (D24).
    const result = guardDown(guard, e.pointerType, view === "graveyard" ? (refOf(e.target)?.id ?? null) : null);
    guard = result.guard;
    if (view === "graveyard" && result.away) stepCard({ type: "tap-away" });
  });
  doc.addEventListener("pointercancel", () => {
    guard = guardCancel(guard);
  });

  doc.addEventListener("keydown", (e: KeyboardEvent) => {
    guard = guardReset(); // a key press ends any touch gesture, so a keyboard focus is never dropped
    if (e.isComposing) return;
    const active = doc.activeElement;
    const focused = refOf(active);
    const context: GraveKeyContext = {
      view,
      phase: hooks.phase(),
      overlay: hooks.overlay(),
      focus: focusKindOf(active),
      cardShown: cardState.shown !== null,
      onItem: focused === null ? null : focused.group,
    };
    const key: KeyDescriptor = { key: e.key, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey, shift: e.shiftKey, repeat: e.repeat };
    const action = graveKeyAction(context, key);
    if (action === null) return; // no action: the browser keeps the key
    e.preventDefault();
    switch (action.type) {
      case "open":
        hooks.onView("open");
        return;
      case "leave":
        hooks.onView("leave");
        return;
      case "hide-card":
        stepCard({ type: "escape" });
        return;
      case "show-card":
        if (focused !== null && cardState.shown !== focused.id) stepCard({ type: "focus", id: focused.id });
        return;
      case "nav": {
        if (plan === null || focused === null) return;
        const target = items.get(navigate(plan.layout, focused.group, focused.id, action.key));
        if (target !== undefined && target.id !== focused.id) target.el.focus();
        return;
      }
    }
  });

  return {
    apply(input) {
      const previous = view;
      view = input.view;

      const win = doc.defaultView;
      const vp = input.viewport ?? { w: win?.innerWidth ?? 600, h: win?.innerHeight ?? 1000 };
      const stage = stageBox(vp.w, vp.h);
      if (stage.scale !== scale) {
        scale = stage.scale;
        cardShownId = null; // a new scale: the next shown card is measured and placed again
        ring.blur.setAttribute("stdDeviation", n(2 / scale)); // the glow's softness in CSS px, at any scale
      }
      wide = vp.w >= 1000;
      writeVar("--u", `${stage.scale}px`);
      writeVar("--ox", `${stage.ox}px`);
      writeVar("--oy", `${stage.oy}px`);
      writeVar("--dawn",String(dawnFor({phase:hooks.phase()})));

      setAttr(section, "data-view", view);
      setHidden(shutDoor, !input.door.shut);
      setHidden(doorButton, !input.door.usable || view !== "room");

      // The composition (D1): the stones spread over the visible field on landscape, so a resize that changes it lays them out again.
      const comp = compositionFor(vp.w, vp.h);
      const compChanged = comp.landscape !== builtComp.landscape || Math.abs(comp.x0 - builtComp.x0) > 0.01;
      // The sky (Batch 2): computed from the history and `now` when the view is built, and rebuilt when the opening's falling star
      // or the motion setting changes; the day key of `now` stands in for `now` so a new minute does not rebuild it.
      const fallKind: SkyInput["fall"] = input.fall === true ? (input.reduced === true ? "halo" : "streak") : "none";
      const skyKey = `${input.now === undefined ? "" : input.dayKeyOf(input.now)}|${fallKind}|${input.burnedOutAt === undefined || input.burnedOutAt === null ? "" : input.dayKeyOf(input.burnedOutAt)}`;
      if (view === "graveyard") {
        if (previous !== "graveyard" || builtHistory !== input.history || builtDayKeyOf !== input.dayKeyOf || compChanged || skyKey !== builtSky) {
          builtHistory = input.history;
          builtDayKeyOf = input.dayKeyOf;
          builtComp = comp;
          builtSky = skyKey;
          const now = input.now;
          const sky: SkyInput = {
            lit: lampLit(input.history),
            stars: now === undefined ? 0 : stateStarCount(input.history, now, input.dayKeyOf, input.burnedOutAt ?? null),
            moon: now === undefined ? 0 : moonPhase(input.history, now, input.dayKeyOf),
            fall: fallKind,
          };
          moonText.textContent = fill(STRINGS.graveyard.moonText, { n: String(sky.moon) });
          const next=planView(visibleHistory(input.history,{...DEFAULT_LIMITS,dayKeyOf:input.dayKeyOf}),comp);
          // A rebuild while the view is open (a resize across compositions) keeps the focus on the same item.
          const focusedId = previous === "graveyard" ? refOf(doc.activeElement)?.id ?? null : null;
          rebuild(next);
          if (focusedId !== null) items.get(focusedId)?.el.focus();
          section.querySelector(":scope > svg.place")?.remove();
          const placeEl = placeSvg(next, doc, sky);
          // R6.2: each grass clump's stir delay, from its angle in the sweep (custom properties only, no style attribute).
          for (const el of placeEl.querySelectorAll<SVGElement>("[data-delay]")) {
            el.style.setProperty("--d", `${el.dataset["delay"] ?? "0"}s`);
            if (el.dataset["sway"]) el.style.setProperty("--a", `${el.dataset["sway"]}deg`);
          }
          // R4.9: the falling star's two elements exist only while it plays.
          placeEl.querySelector(".p-fall-head")?.addEventListener("animationend", () => placeEl.querySelectorAll(".p-fall, .p-fall-head").forEach((el) => el.remove()));
          section.prepend(placeEl);
          // The mound in front of the stones: after them in paint order, before the shelf and the card (owner correction B).
          wrapper.querySelector(":scope > svg.p-front")?.remove();
          stonesGroup.after(frontSvg(next, doc));
        }
      } else if (previous === "graveyard") {
        section.querySelector(":scope > svg.place")?.remove();
        cardState = NO_CARD;
        guard = guardCancel(guard); // the gesture ends; no key was pressed, so the modality stays (D24)
        renderCard();
      }
      setHidden(wrapper, view !== "graveyard");
      setHidden(back, view !== "graveyard");
      // Every frame: a key press can make the focus visible without a focus event; this writes only on a change.
      if (view === "graveyard") updateRing();
    },

    focusFirst() {
      const stops = plan === null ? null : tabStops(plan.layout, memory);
      const id = stops === null ? null : (stops.graveyard ?? stops.shelf);
      (id === null ? back : (items.get(id)?.el ?? back)).focus();
    },

    focusDoor() {
      doorButton.focus();
    },
  };
}
