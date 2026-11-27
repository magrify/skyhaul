# Skyhaul

A pseudo-3D chase-view flight game in vanilla JavaScript on a 2D canvas. No libraries, no build step, no network requests. You start on a dawn runway in a small red-and-white prop plane, throttle up, rotate, fly a loop of twelve glowing rings over hills, a river, a coastline and a small town, watch the fuel burn down, then turn for home and put it back on the strip.

## Quickstart

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Everything the page loads lives under `game/`, so it also plays fully offline from the static files.

## Controls

- W / S: throttle up / down (Shift and Ctrl work too)
- Arrow Up / Arrow Down: pitch up / down
- Arrow Left / Arrow Right or A / D: bank and turn
- Space or B: brake on the ground, speed brake in the air
- Mouse: steers when the keys are quiet. Right of centre banks right, low on the screen pulls the nose up
- P: pause, R: restart

Take off past about 60 knots with a gentle pull. The gold ring is next; teal rings are still ahead of it. Banked flight turns the plane, a low speed with the nose high stalls it, and the nose drops on its own until the speed comes back. Landings want the strip, a sink rate the gear can take, and less than about 100 knots.

## How it is built

- `game/index.html` and `game/style.css`: the page and its layout.
- `game/src/main.js`: boot, the frame loop, pause and restart, and the deterministic screenshot scenes.
- `game/src/flight.js`: aircraft physics. Throttle, pitch, roll, lift, stall, ground roll and touchdown capture.
- `game/src/world.js`: the world. A simple perspective projection, a chase camera behind and above the plane, banded terrain with a river, coast and town, hills, trees, the runway and the rings, plus the plane itself drawn as canvas polygons.
- `game/src/hud.js`: altitude, speed, heading and fuel readouts, the guidance arrow, centre messages, and the lit instrument panel with three gauges and status lamps.
- `game/src/missions.js`: the ring sequence, fuel burn, the landing check and scoring.
- `game/src/audio.js`: generated WebAudio engine hum and wind noise. No audio files.
- `game/src/input.js`: keyboard and mouse, reduced to one plain state object per frame.
- `serve.ts`: a small static server for `game/` on port 8080.
- `main.ts`: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` there.
- `vendor/makefun-game.ts`: the vendored dossier library used by `main.ts`.

## Screenshots

Four scenes at 1280x800 live in `screenshots/`, first by name is the cover. Each is a real render of the game, selected with a query parameter, for example `game/index.html?shot=2`:

1. On the runway at dawn, HUD lit, first ring ahead.
2. Mid-flight, lining up a ring over the river.
3. Final approach to the home runway.
4. The mission complete screen.
