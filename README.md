# Caldera Coast GP

[![competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/melatim80186/makefun-best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/melatim80186/makefun-best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A sunset kart racer around a coastal caldera: 8 karts, 3 laps, a grid start
under a checkered gantry, drift-charged boosts (blue, violet and gold spark
tiers), item boxes with a position-weighted roulette — ember-pepper boost,
bubble shield, oil slick and a seeker shell that hunts the kart ahead — a
packed-sand shortcut at the Sand Cut, mild rubber-banding, live standings,
a minimap, and a podium finish. Every sprite and sound is procedural; the
game is static files with no network requests.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Controls: arrows / WASD drive, Shift or Space drifts (release to boost),
E or Ctrl uses an item, P pauses, M mutes. Mouse runs the menus.

Hand in / verify the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source layout: `game/src/track.js` builds the circuit, `karts.js` is driving
physics and drifting, `items.js` the roulette and hazards, `ai.js` the rival
drivers, `sprites.js` all procedural art, `render.js` the chase-camera road
renderer, `hud.js` standings/minimap/screens, `audio.js` synthesised sound,
`shots.js` the deterministic screenshot scenes, `main.js` the race itself.
