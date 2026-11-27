# Turkey Run — The Great Escape

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/thaotb30fec-dev/makefun-turkey-run-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/thaotb30fec-dev/makefun-turkey-run-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01)


A turkey escape game for the make.fun bounty **turkey-run-game-01**. Thanksgiving morning, the
farmer wants dinner — run 1000 metres across the farm to the forest gate and escape. It plays
offline in a desktop browser from its own files: no network, no CDN, no image or audio files —
every picture is drawn in code and every sound is synthesised with WebAudio.

## How to play

| Key | Action |
| --- | --- |
| Space / ↑ / W (or click / tap) | Jump — and start the game |
| ↓ / S | Duck (under the farmer's high knives) |
| → / D (hold) | Sprint — faster, but tighter dodging |
| P / Esc | Pause |
| M | Mute |

**The chase.** The farmer runs behind you. Run clean and he tires and falls back; stumble on a
fence, a hay bale or the oven and he closes in by 30 metres; a knife costs 20. If he catches
you (gap 0) you lose a life. Three lives — lose them all and Thanksgiving dinner is served.

**The hazards.** Fences and hay bales (jump them), mud puddles (they slow you down and let him
gain 12 metres), the farmer's oven (jump it — it is lit, with fire and chimney smoke), and the
carving knives he throws with a visible wind-up: high knives must be ducked under, low knives
jumped over.

**The pickups.** Corn +10, a rare golden feather +25, and a very rare slice of pumpkin pie that
restores a life (only when you are down one).

**The run.** 1000 metres to the forest gate, in 8 levels: the farm scrolls faster, obstacles
come closer together and knives fly more often as you go. The HUD shows score, a progress bar
to the gate, lives as hearts, and the level; the screen edge pulses red when the farmer is
right behind you. Win by reaching the gate, lose by running out of lives. Best score is kept
in the browser between visits.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the page, press Space and run. `?seed=N` fixes the run; `?shot=start|play|chase|end`
(with `&seed=N`) stages a screenshot scene instead of the game loop.

## Files

- `game/index.html` — the page: canvas plus a screen-reader status line.
- `game/src/main.js` — boot and the one fixed-timestep loop (title / play / paused / over).
- `game/src/world.js` — the rules and state: turkey physics, the chasing farmer, obstacles,
  knives, pickups, the scrolling farm and particles. No drawing, no browser.
- `game/src/render.js` — all drawing: the dawn farm, barn and windmill, the turkey and the
  farmer, the oven's fire, the HUD and the screens.
- `game/src/input.js` — keyboard, mouse and touch; one-shot presses are queued, held keys are
  held state.
- `game/src/sound.js` — synthesised sound effects (jump, pickup, hit, knife, caught, win);
  starts only after a gesture, guarded so a silent browser never breaks the game.
- `game/src/random.js` — a seeded RNG (mulberry32) so the same seed gives the same run.
- `game/src/shots.js` — the four staged screenshot scenes, played forward by a rule-based
  autopilot: title, mid-run, the farmer closing in, and the escape at the gate.
- `game/src/config.js` — every tuning number and colour in one place.
- `main.ts` — the entrypoint the grader runs: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the four screenshots and the URL that stages each one.
- `screenshots/` — the four screenshots (first by name is the cover).

## Notes

- Deterministic where it matters: fixed 1/60 s simulation steps and a seeded RNG, so a given
  seed replays the same run and the same screenshots.
- The game never fetches anything: no network requests at all once the page loads.
