# Starlight Salvage — 星海拾荒

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Woewen/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Woewen/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Fly a salvage tug across a forgotten star map. Dock at planets, abandoned
stations and asteroid belts, scan them, and bring home all **5 ancient
relics** before the fuel runs out. A small, complete, original space
exploration game that runs in desktop Chrome from static files — no install,
no network, no build step. Open `game/index.html` and play.

## How to play

- **WASD / arrow keys** — thrust. The tug drifts, so every burn is a
  decision: overshoot and you waste fuel turning around.
- **Click a site (or press E when close)** — dock and scan it. A scan takes
  a moment, then the discovery lands in the log: fuel, scrap, and — at five
  far-flung places — an ancient relic.
- **Fuel** burns while you thrust and trickles while you live. Planets and
  some stations refuel you; asteroid belts are rich in scrap but have no
  fuel. Run the tank dry and you get 8 seconds of reserve drift to reach a
  fuel site — after that, the run ends adrift.
- **Win:** recover all 5 relics. **Lose:** run out of fuel with no reserve
  left. The minimap (top right) shows the whole star map; the discovery log
  (bottom right) records everything you find.

## The map

12 places, each with a name and a job: 5 planets (Ashara, Brumal, Cindral,
Duskhaven, Emberdeep), 3 abandoned stations (Hollow Anchorage, Waystation
Kestrel, Derelict Meridian) and 4 asteroid belts (Shatterfield, Pale Drift,
The Long Scar, Widow's Belt). The relics hide far from home — the route out
is the game.

## Controls

- Mouse: click a site to dock & scan, click to launch / play again.
- Keyboard: **WASD / arrows** thrust, **E** dock & scan, **P** pause,
  **Enter** launch / play again.

## Files

- `game/index.html` — page + styling for the game.
- `game/src/config.js` — every tuning number (physics, fuel, scoring).
- `game/src/random.js` — seeded random numbers for the map.
- `game/src/world.js` — the star map: stars, nebulae and the 12 sites.
- `game/src/ship.js` — the salvage tug: thrust, drift and fuel.
- `game/src/scan.js` — docking, scanning and what a discovery pays.
- `game/src/log.js` — the discovery log.
- `game/src/render.js` — all canvas drawing: space, sites, ship, HUD, screens.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the `?shot=` scenes and the autopilot that plays them.
- `game/src/main.js` — game flow, loop and the debug hook.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

## Screenshots

`?shot=start` shows the title screen, `?shot=play` a mid-flight scene with
resources and log, `?shot=scan` a scan in progress, `?shot=end` the win
screen — each is a real render of the real game.
