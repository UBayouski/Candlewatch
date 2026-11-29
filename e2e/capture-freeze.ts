// Repeatable captures (owner item E, before night-and-graveyard Batch 3). Two runs of the capture specs gave different bytes with no
// code change: up to 16 of 76 files differed, always by 1 level per channel in a few to a few thousand pixels. Three causes, each
// found by capturing the same page many times:
//  1. The four infinite CSS animations (the beam's sweep, the grass's stir, the ghosts' drift, the smoke's sway) run in real time,
//     not on the page's frozen clock. `animations: "disabled"` cancels them only at the moment of the picture, and what was painted
//     while they ran left 1-level differences behind (2 to 4 of 16 loads of graveyard-empty-phone.png differed).
//  2. Chromium's raster: with several raster threads the thin grass strokes varied in 1 to 2 of 16 loads even with the animations
//     stopped, and after a key press (focus ring, typed text) partial re-raster of the changed tiles left wall gradients 1 level
//     apart from a full raster (controls-focus-light, controls-invalid-length, graveyard-card-keyboard). One raster thread and no
//     partial raster fixed both (`CAPTURE_ARGS`).
//  3. A browser shared by the earlier captures of the run still changed 3 of 76 files between runs; a fresh browser per capture
//     gave 76 of 76 identical files over two full runs.
// So a capture run stops the four animations before the page loads (each element stands at its rest state, the picture "disabled"
// already took: the beam at its still angle, the ghosts on their anchors, the grass and the smoke upright), launches its own browser
// with `CAPTURE_ARGS` for each picture, and the config uses the same flags. Only for CANDLEWATCH_SHOTS=1: the normal run is unchanged.

/** Source of an init script that adds a constructed stylesheet stopping the infinite animations. */
export const CAPTURE_FREEZE = `{ const s = new CSSStyleSheet(); s.replaceSync(".ghost-layer .drift, .p-beam, .p-grass, .smoke-wisp { animation: none !important; }"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; }`;

/** The Chromium flags of a capture run (playwright.config.ts uses the same list). */
export const CAPTURE_ARGS = ["--disable-lcd-text", "--num-raster-threads=1", "--disable-partial-raster"];

/** True in a capture run, where the freeze applies. */
export const CAPTURING = process.env["CANDLEWATCH_SHOTS"] === "1";
