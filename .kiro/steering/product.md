# Candlewatch - Product

Candlewatch is a focus timer where a candle is the clock, ghosts are your distractions and abandoned sessions get a grave. Tagline: **Keep the candle lit.**

Hackathon: Kiroween 2026, category Costume Contest. Deadline Dec 4, 2026, 2:00 PM PT (submit Dec 3).

Source of truth for scope: `docs/BRIEF.md`. Do not edit it unless the user asks.

## The rule

**The costume is the function: every spooky element shows one piece of state.** Anything that moves or changes shows one piece of state. A still setting (a wall, a table, a window frame, door wood, ground) may be drawn only where the candle's light or the window's light falls on it, so it makes the light's state easier to read. No still setting may look like a state element. Nothing is a stock Halloween ornament. Owner decision, 2026-11-27, saying what this has always meant: a familiar Halloween figure is allowed only when it shows exactly one piece of state, as the ghosts and gravestones do, or is the lit still setting that such a figure needs. Two cases are named: the spider shows how much of the pause allowance is used, and the cobweb is the still setting it hangs from (room-furniture R5, R6). Everything else stays banned. Take the setting off and every state is still readable. Any new moving or changing element must map to a piece of state, and any new still element must be a lit setting, or it does not ship.

| Element | Shows |
|---|---|
| Candle | Time left (wax height is exactly the fraction left; a drip at each quarter) |
| Flame | Session state (steady when lit, small and blue when paused, gutters in the last minute, smoke when out) |
| Room's light | Progress (the pool of light shrinks with the wax) |
| Ghosts | Distractions (one per distraction this session; size grows with time away) |
| Graveyard | Snuffed sessions (a gravestone with intent and date) |
| Shelf | Finished sessions (a candle stub, one shelf per day) |
| Dawn | Completion (the window's shaft, the graveyard's glow band over the hills, the session's ghosts paler and drifting a third as far (still under reduced motion), and for the first 10 s of a live burn-out an ember at the wick tip) |
| Lighthouse lamp and beam (graveyard) | Whether the last session was not let go dark: lit with a sweeping beam, or dark; the grass leans in the beam the same way |
| State stars (graveyard) | Sessions burned to the end today, up to 12; a falling star marks a newly completed one. Fainter background stars show nothing |
| Graveyard moon | Days of the last 7 with a completed session (thin crescent to full disc) |
| Window moon (room) | Session progress; it sets by dawn |
| Room shelf | Sessions completed today (up to 4 wax stubs; the count beyond that stays in the graveyard) |
| Door | A usable Door (amber handle, no bar) or a running session (dark iron bar with two brackets, no handle) |
| Spider | How much of the pause allowance is used (at the web when not paused; lowers on its thread while paused) |
| Setting (wall, table, holder, window frame, door wood, ground, book shelf, cobweb, the stub shelf's board and brackets) | Nothing of its own: where the candle's light or the window's light reaches, so the light is easier to read |

Time left is also always shown as text (`12:31`), in the page title while a session runs, and to screen readers.

## Who it is for

- People who work in timed focus sessions and lose them to one more tab.
- Anyone who finds a plain countdown easy to ignore and a guilty feeling hard to ignore.

## Core model (summary)

- Session: optional one-line intent, length in whole minutes (presets 15, 25, 50; custom 5 to 90), start time, paused spans, outcome.
- States: `idle` -> `lit` <-> `paused` -> `burned-out` (completed) or `snuffed` (abandoned). No other transitions. Total pause time is capped at 10 minutes; past that the session is snuffed.
- Distraction: while `lit`, each time the page goes hidden and comes back is one distraction, with time away. Distractions never change the timer; they only summon ghosts.
- Break: optional, skippable 5-minute break after a burned-out session ("the wax cools").
- History: every finished or snuffed session in localStorage, lossless JSON round-trip. The current session survives a reload.

## Interaction (summary)

Light (Enter), pause/resume (Space), snuff (Esc, then confirm; the dialog reads "Let it go dark?" with **Keep burning** focused). Graveyard and shelf are a second view through a door on the left. Settings: sound, ghosts on/off, default length. Everything works with the keyboard alone; focus is always visible.

## Story and tone

A lighthouse keeper's last candle. Keep it lit until the watch ends; whatever you leave unwatched comes back as a ghost. Short, dry flavour text in one strings file. No long cutscenes; the first visit shows one line of instructions, then the candle.

## Non-goals (brief section 9)

- Accounts, sync, cloud history, a task manager, to-do lists, statistics dashboards beyond the graveyard and shelf.
- Browser notifications and background push. The page title and the chime are enough.
- A native app or a browser extension. Blocking websites.
- Themes other than the one room.

## Naming

Never use the word "Pomodoro" (trademark); say "focus session". No trademarks, logos or real product names anywhere.
