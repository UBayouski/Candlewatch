// Ghost geometry in the scene's 600 x 1000 viewBox (visual-polish D1).

/** The full-size ghost box (`ghostSize` 1.0): 70 by 75 units, centred on its slot (L2). Smaller ghosts scale about the same centre. */
export const GHOST_BOX = { w: 70, h: 75 } as const;

/** How far a ghost drifts from its resting place, in x and in y (L3). */
export const DRIFT_UNITS = 8;

export const GHOST_LIMIT = 12;

/** The overflow text stays above the room's time band. */
export const OVERFLOW_MARK = { x: 524, y: 872, fontSize: 24 } as const;

export const PORTRAIT_ANCHORS = [
  [149, 199], [437, 211], [49, 305], [477, 317], [49, 199], [537, 211],
  [49, 411], [477, 423], [49, 517], [477, 529], [477, 635], [477, 741],
] as const;

// Re-solved on 2026-11-28 (room-furniture task 13.4, owner correction R3.9) for the larger landscape book shelf, the moved stub shelf and the
// larger web, at 1280 x 800, 1920 x 1080 and 3840 x 2160. Slot 9 sits between the stub shelf and the web, and slot 7 under the window.
export const LANDSCAPE_ANCHORS = [
  [506, 364], [502, 678], [-84, 726], [668, 534], [844, 562], [740, 802],
  [-250, 658], [98, 426], [1006, 610], [430, 80], [-414, 752], [1002, 818],
] as const;
