import * as fc from "fast-check";
import { expect, it } from "vitest";
import { INITIAL_STATE, serializeHistory, serializeSession, step } from "../engine";
import type { State } from "../engine";
import { PROP_PARAMS, arbScript, arbT0, runScript } from "../engine/test-kit";
import { DEFAULT_SETTINGS, parseSettings, serializeSettings } from "../storage/settings";
import { initialUi, uiStep } from "../ui/ui-state";
import { sceneModel } from "../scene/model";
import { cardStep, NO_CARD } from "./card";
import { viewStep } from "./view";
import { initialPlayedKey, playedKeyStep } from "./falling-star";
import { lampLit } from "./lamp";
import { moonPhase, stateStarCount, stubsOnStarDay } from "./sky";
import { fixedOffsetDay } from "./test-kit";
import { windowMoonPosition } from "../scene/moon";
import { createScene } from "../scene/render";
import type { SceneRoot } from "../scene/render";
import { placeControls } from "../ui/layout";
import { viewOf } from "../ui/view";
import { bookShelfShown, planGhosts } from "../ghosts/place";
import type { Settings } from "../storage/settings";

/** A scene root that records nothing: the room shelf's count and the moon go through the real renderer. */
const quietRoot = (): SceneRoot => ({ innerHTML: "", style: { setProperty: () => undefined }, classList: { add: () => undefined }, setAttribute: () => undefined });
/** The settings of a run, frozen, so a write would throw. */
const SETTINGS: Settings = Object.freeze({ ...DEFAULT_SETTINGS, ghosts: false });
const SETTINGS_STORED = serializeSettings(SETTINGS);

/** The five reference viewports and one in the former failing band, placed once (the ghost plan is cached per placement). */
const FURNITURE_LAYOUTS = ([[360,640],[1470,1390],[1280,800],[1920,1080],[3840,2160],[420,660]] as const).map(([w,h])=>placeControls(w,h));
type Art="viewSwitch"|"openCard"|"reducedMotion"|"ghostsOff"|"sky"|"windowMoon"|"doorLift"|"roomShelf"|"pauseMark"|"furniture";
/** An interleaver models only art inputs; engine events are deliberately confined to runScript. */
function artInput(state:State,kind:Art,now:number):State {
 const before=structuredClone(state);
 switch(kind){
  case "viewSwitch":viewStep("room",{type:"open",phase:state.phase});viewStep("graveyard",{type:"leave"});break;
  case "openCard":cardStep(NO_CARD,{type:"focus",id:"stone-0"});break;
  case "reducedMotion":sceneModel(state,now,{reducedMotion:true});uiStep(initialUi(DEFAULT_SETTINGS),{type:"action",action:{type:"open-settings"}},state.phase);break;
  case "ghostsOff":parseSettings(serializeSettings({...DEFAULT_SETTINGS,ghosts:false}));break;
  // night-and-graveyard Property 9 (Batch 2): the lamp, the state stars, the moon and the falling star read the state only.
  case "sky":{const day=fixedOffsetDay(0);lampLit(state.history);stateStarCount(state.history,now,day);moonPhase(state.history,now,day);playedKeyStep(state.history,now,day,initialPlayedKey(state));break;}
  // night-and-graveyard Property 9 (Batch 3): the window moon, the Door lift and the room shelf read the state only.
  case "windowMoon":{const m=sceneModel(state,now);windowMoonPosition(m.phase,m.waxHeight);createScene(quietRoot()).apply(m);break;}
  case "doorLift":for(const [w,h] of [[360,640],[640,360],[844,390],[1280,800],[3840,2160]] as const)placeControls(w,h).doorLift.toFixed(3);break;
  // room-furniture Property 9: the pause-allowance figure's level and sentence (the whole view model), the book shelf and the ghost plan read the state and the viewport only.
  case "pauseMark":{for(const reduced of [false,true])sceneModel(state,now,{reducedMotion:reduced}).spiderLevel.toFixed(3);JSON.stringify(viewOf(state,initialUi(DEFAULT_SETTINGS),DEFAULT_SETTINGS,now,placeControls(360,640),{finePointer:true}));break;}
  case "furniture":for(const layout of FURNITURE_LAYOUTS){createScene(quietRoot()).apply(sceneModel(state,now),{labelSuffix:"0 distractions",bookShelf:bookShelfShown(layout),todaysStubCount:5});planGhosts(layout);}break;
  case "roomShelf":{const n=stubsOnStarDay(state.history,now,fixedOffsetDay(0),state.phase==="burned-out"?state.endedAt:null);createScene(quietRoot()).apply(sceneModel(state,now),{labelSuffix:"0 distractions",todaysStubCount:n});break;}
 }
 expect(state).toEqual(before);
 expect(serializeSettings(SETTINGS)).toBe(SETTINGS_STORED);
 return state;
}
it("Feature: room-art, Property 12: Art-only inputs never change the engine state; Feature: room-furniture, Property 9: The new art leaves stored data unchanged; Feature: night-and-graveyard, Property 9: The new art leaves engine state, stored history and settings unchanged",()=>{
 fc.assert(fc.property(arbT0,arbScript,fc.array(fc.constantFrom<Art>("viewSwitch","openCard","reducedMotion","ghostsOff","sky","windowMoon","doorLift","roomShelf","pauseMark","furniture"),{minLength:1,maxLength:12}),(t0,script,arts)=>{
  const lit=step(INITIAL_STATE,{type:"light",length:25},t0);
  const trace=runScript(script,t0,lit),alone=trace.at(-1)?.after??lit;
  let interleaved:State=lit;
  // Run every original event at the original time; art inputs may never settle the engine themselves.
  for(const row of trace){for(const art of arts)interleaved=artInput(interleaved,art,row.now);interleaved=step(interleaved,row.event,row.now);}
  for(const art of arts)interleaved=artInput(interleaved,art,t0+90*60000);
  expect(interleaved).toEqual(alone);
  expect(serializeSession(interleaved)).toBe(serializeSession(alone));expect(serializeHistory(interleaved.history)).toBe(serializeHistory(alone.history));
 }),{...PROP_PARAMS,examples:[[1800000000000,[],["openCard"]]]});
});
