# Emberhollow — Survive the Hollow Nights

[![Competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/helloworld-x3/best-survival-game-20261130/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/helloworld-x3/best-survival-game-20261130/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

An original 2D survival game that runs offline in a desktop browser from
static files — no build step, no network, no libraries. Your cart broke on
the old forest road. The pines go on for miles, and after dark the wolves
come down from the ridge.

## How to play

```sh
node serve.ts          # then open http://localhost:8080
```

- **Move** — WASD / arrow keys · **Sprint** — Shift · **Aim** — mouse
- **Swing axe / spear** — click or Space (chop pines, crack boulders, fight)
- **E** — pick brambleberries · **F** — eat · **C** — cook at a lit campfire · **T** — stoke the fire
- **Build & craft** — `1` Campfire (5 wood + 3 stone) · `2` Wall (4 wood) · `3` Snare (3 wood + 1 stone) · `4` Stone spear (3 wood + 2 stone)
- **P** / Esc — pause

## The loop

Gather by day, build by dusk, survive the night. Hunger always drains;
warmth drains after dark and faster in the rain, and a campfire gives both
safety and heat back — wolves will not cross its light, though they will
chew through your walls to reach you. Cook meat before you eat it if you
can: raw meat fills you up, but it can turn your stomach. A snare hunts
while you stand guard. Every dawn you still breathe is worth 150 points,
and each night the Hollow sends more wolves.

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with `vendor/makefun-game.ts`.
- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — all tuning: day length, drain rates, build costs.
- `game/src/world.js` — the simulation: terrain, creatures, buildings,
  day-night clock, weather, health / hunger / warmth.
- `game/src/render.js` — canvas drawing, day-night light, weather, HUD.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/audio.js` — procedural Web Audio effects, no audio files.
- `game/src/shots.js` — the deterministic scenes behind `shots.json`.
- `screenshots/` — four real renders of the game (day, dusk camp, night
  wolves, title), taken with the scenes in `shots.json`.

## License

MIT — see `LICENSE`.
