import { INITIAL_STATE, distractionCount, ghostSpansMs, step } from "./engine";
import type { Event, State } from "./engine";
import { createAfterStep } from "./after-step";
import { browserAudioFactory, createAudioPlayer } from "./audio/audio-player";
import { armFirstGesture } from "./audio/gesture";
import { browserVisibilityTarget } from "./distraction/visibility";
import { countWords } from "./ghosts/label";
import { createGhostLayer } from "./ghosts/layer";
import { bookShelfShown } from "./ghosts/place";
import { GHOST_LIMIT } from "./ghosts/slots";
import { visibleGhosts } from "./ghosts/visible";
import "./ghosts/ghosts.css";
import { localDayKey } from "./graveyard/day-key";
import { initialPlayedKey, playedKeyStep } from "./graveyard/falling-star";
import type { SessionKey } from "./graveyard/falling-star";
import { stubsOnStarDay } from "./graveyard/sky";
import { doorView, viewStep } from "./graveyard/view";
import type { View, ViewInput } from "./graveyard/view";
import { createGraveyard } from "./graveyard/view-dom";
import { createScene, sceneModel } from "./scene";
import "./scene/scene.css";
import { createHiddenTick } from "./page/hidden-tick";
import { titleFor } from "./page/title";
import { createTitleAdapter } from "./page/title-adapter";
import { browserStore, createStorage } from "./storage/storage";
import { createSettingsStore } from "./storage/settings";
import { STRINGS } from "./strings";
import { createInterface } from "./ui";
import "./ui/ui.css";
import "./graveyard/graveyard.css"; // after ui.css: the graveyard lives inside #ui, so source order settles ties with `#ui button`
import { wireVisibility } from "./wiring";

// The one place that owns the clock and the redraw loop (candle-scene R1.3, R13.1).
// Every user action and every visibility change reaches the engine through `dispatch`, and only through it.
// The ghosts and the graveyard add no engine event: they read the state and keep their own UI-only state (ghosts-and-graveyard R1.3).

const kv = browserStore();
const storage = createStorage(kv);
const settingsStore = createSettingsStore(kv);
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

// Settings are read first: the player, the first-gesture listener and `afterStep` all follow `settings.sound` (sound-and-title D16).
let settings = settingsStore.load();

// Sound: nothing is created until a user gesture. The capture listeners are armed before any control exists, so the key press or
// click that lights the candle unlocks audio first (R4.16, D31).
const player = createAudioPlayer({ factory: browserAudioFactory(), sound: settings.sound });
armFirstGesture(document, () => settings.sound, player.unlock);

const titleAdapter = createTitleAdapter(document);

const app = document.getElementById("app");
if (app) {
  // The placeholder heading and tagline stay in the page for screen readers, but are not seen (design 10.1).
  const heading = document.createElement("h1");
  heading.textContent = STRINGS.title;
  heading.className = "visually-hidden";
  const tagline = document.createElement("p");
  tagline.textContent = STRINGS.tagline;
  tagline.className = "visually-hidden";

  // The roots, bottom to top: the scene, the ghosts, the graveyard and its Door, the interface. DOM order is also the Tab order, so
  // the graveyard's items come before the interface's controls (ghosts-and-graveyard R6.1).
  const sceneRoot = document.createElement("div");
  sceneRoot.id = "scene";
  const ghostRoot = document.createElement("div");
  ghostRoot.id = "ghost-root"; // not "ghosts": the settings switch already has that id
  const graveRoot = document.createElement("div");
  graveRoot.id = "graveyard-root";
  const uiRoot = document.createElement("div");
  app.append(sceneRoot, ghostRoot, uiRoot, heading, tagline);
  const scene = createScene(sceneRoot);
  const ghostLayer = createGhostLayer(ghostRoot);

  // A stored session whose time ran out while the page was closed is settled by the first reload step. This path does not use
  // `dispatch` and never reaches `afterStep`, so it plays no Cue (R2.6, R2.10); the title is written once (R6.14).
  const loadNow = Date.now();
  let state: State = step(INITIAL_STATE, { type: "reload", state: storage.load() }, loadNow);
  titleAdapter.write(titleFor(state, loadNow));

  // The Hidden_Tick keeps a hidden tab honest: a plain timer chain that sends `tick` through `dispatch` (declared just below; the
  // closure reads it only when it runs).
  const hidden = createHiddenTick({
    schedule: (fn, ms) => window.setTimeout(fn, ms),
    cancel: (id) => window.clearTimeout(id),
    clock: Date.now,
    dispatch: (event, now) => dispatch(event, now),
    getState: () => state,
  });

  const afterStep = createAfterStep({ sound: () => settings.sound, play: player.play, writeTitle: titleAdapter.write, hidden });

  const dispatch = (event: Event, now: number): void => {
    const prev = state;
    const next = step(prev, event, now);
    if (next !== prev) {
      storage.save(prev, next);
      state = next;
    }
    // Last: the Cue, the title and the Hidden_Tick control can never delay or lose the save (D18).
    afterStep(prev, next, event, now);
  };

  // Visibility: sync once after the reload step and before the first frame, then watch for the life of the page.
  wireVisibility({ target: browserVisibilityTarget(), clock: Date.now, dispatch });

  // The view is UI state, never stored: every page load starts in the room whatever phase is stored (R3.11).
  let view: View = "room";
  // The falling star's Played key (night-and-graveyard R4.6, R4.7): UI state beside the view, never stored. `fall` is true for the
  // one opening that plays it, until the view is left.
  let playedKey: SessionKey | null = initialPlayedKey(state);
  let fall = false;

  // Settings and the controls. The interface gets `dispatch`, never `step`.
  const ui = createInterface({
    root: uiRoot,
    sceneRoot,
    dispatch,
    now: Date.now,
    getState: () => state,
    view: () => view,
    settings,
    onSettings: (next) => {
      settings = next;
      player.setSound(next.sound); // turning sound on is a gesture: it unlocks inside this click (R4.5)
      settingsStore.save(next);
    },
  });

  // The graveyard root sits inside the interface, just before the zone, so the Tab order reads: length, intent, Light, the Door, Settings
  // (controls-and-access E4). In the graveyard view the same place holds the groups and the return control.
  const watchSection = uiRoot.querySelector("#watch");
  if (watchSection) uiRoot.insertBefore(graveRoot, watchSection);
  else uiRoot.append(graveRoot);

  const drawGraveyard = (): void =>
    graveyard.apply({ view, door: doorView(state.phase), history: state.history, dayKeyOf: localDayKey, now: Date.now(), burnedOutAt: state.phase === "burned-out" ? state.endedAt : null, fall, reduced: reduced.matches });

  /** Runs a view input. A change of view is announced once through the live region, then the graveyard is drawn and focus moves, in the same frame (CR3). */
  const changeView = (input: ViewInput): void => {
    const result = viewStep(view, input);
    if (result.view === view) return;
    view = result.view;
    if (view === "graveyard") {
      // R4.6: the key is set when the view opens with an eligible session, whether or not the star gets to play to its end.
      const step = playedKeyStep(state.history, Date.now(), localDayKey, playedKey, state.phase === "burned-out" ? state.endedAt : null);
      playedKey = step.played;
      fall = step.play;
    } else fall = false;
    ui.announce(view === "graveyard" ? STRINGS.graveyard.announceOpen : STRINGS.graveyard.announceLeave);
    drawGraveyard();
    if (result.focus === "first-group") graveyard.focusFirst();
    else if (result.focus === "door") graveyard.focusDoor();
  };

  const graveyard = createGraveyard(graveRoot, {
    phase: () => state.phase,
    overlay: () => ui.overlay(),
    onView: (request) => changeView(request === "open" ? { type: "open", phase: state.phase } : { type: "leave" }),
  });

  let doorLift = "";

  const frame = (): void => {
    const now = Date.now();
    dispatch({ type: "tick" }, now);

    // A candle lit or paused shuts the Door and forces the room in this very frame (R3.5, R3.6, R3.12).
    changeView({ type: "phase", phase: state.phase });
    drawGraveyard();
    const layout = ui.update(state, now);
    // The Door's lift (R9.2, R9.6): one custom property on the common ancestor, read by the drawn Door and the Door button alike.
    const lift = String(Math.round(layout.doorLift * 1e6) / 1e6);
    if (lift !== doorLift) {
      doorLift = lift;
      app.style.setProperty("--door-lift", lift);
    }
    // The scene is drawn after the layout is known: the book shelf gives way where 12 ghosts do not fit with it (room-furniture R3.8).
    // `bookShelfShown` is a pure rule on the viewport, cached per layout, so the drawing and the ghost plan always agree.
    // The scene's label says the engine's count, whatever the ghost setting and however many ghosts are drawn (R10.1, R10.4).
    scene.apply(sceneModel(state, now, { reducedMotion: reduced.matches }), {
      labelSuffix: countWords(distractionCount(state)),
      // The room shelf's stubs, recomputed every frame so a new local day or a session that has just burned out shows at once (R10.5, R10.6).
      // Same day rule and same function as the state stars: in burned-out, the day the session ended (R10.4, R4.2).
      todaysStubCount: stubsOnStarDay(state.history, now, localDayKey, state.phase === "burned-out" ? state.endedAt : null),
      bookShelf: bookShelfShown(layout),
    });
    ghostLayer.apply({
      ghosts: visibleGhosts(ghostSpansMs(state), GHOST_LIMIT),
      on: settings.ghosts && view === "room",
      reduced: reduced.matches,
      phase: state.phase,
      layout,
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
