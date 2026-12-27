# Handoff: gameplay side

Everything is in `src/play/`. `main.js` builds the world, creates `Game` and runs the loop. `Session` and `Rhythm` know nothing about pixels or sound: they say what happened, `Game.on` shows it.

## Interfaces

| File | What it gives you |
| --- | --- |
| `game.js` | `Game`: state (`drive`, `book`, `film`, `photo`), keys, rewind and the tap on R, one `frame(dt)`. `window.susten.game` in the console. |
| `session.js` | Reads the drive, also in Node: bends and how well they went, the eleven stretches, whole trips. `session.feel` is flow from 0 to 1, smoothed. Events: `bend chapter arrive place able`. |
| `rhythm.js` | The row of good things, the push out of a bend, personal bests, and what a rewind has to put back. Events: `link end best sling`. |
| `../fx/mood.js` | `Game.mood` applies the daylight preset from the garage on load or when the driver changes it. |
| `garage.js` | What there is to choose, and what was chosen. |
| `hud.js` | Dial, row, map, one line of text. |
| `book.js` | The pause: road, garage, settings. |
| `folk.js` | People and cows are never hit. `guard` brakes and turns early, `keep` has the last word. |
| `jingle.js` | Three small sounds: a best, the push, the tape. Through `audio.bus`. |
| `tape.js` | Last 20 minutes at 40 Hz. `tape.read(t, actor)` fills a `Vehicle`-shaped object. |
| `film.js`, `land.js` | Camera director. Reads terrain from meshes with `userData.land`, trees from `forest.bin`, bushes from `brush.bin`, walls from the road table. If tree or plant sizes change in `forest.js` or `verge.js`, change them in `land.js` too. Kinds of shot: scene, road, tele, hill, heli, drone, track, board. The cut is timed so that the car reaches the next viewpoint; at the best moment the film slows down (`shot.slow`, `Film.pace`). |
| `scenes.js` | 29 chosen viewpoints. After moving road, trees or houses run `node tools/scenes.mjs dist` (`--write` stores the new windows). `node tools/scout.mjs out dist` looks for new ones and draws them. |
| `photo.js` | Renders 96 to 440 exposures through `stage.render` with `stage.plate` set; the optics add them up as light. |
| `wander.js`, `arrival.js` | The slow camera around the parked car, and the card at both ends of the road. |
| `rehearse.js` | Draws one of every material behind the title, so nothing compiles while driving. |
| `hearing.js` | The only link to the sound engine: listener in the car and at the cameras, the crowd, silence in menus, cuts, jumps and hidden tabs. |
| `touch.js` | Left thumb steers, Go and Brake on the right. `inputs.source` says `keys`, `pad` or `touch`. |
| `src/fit.js` | How many pixels the game draws. See below. |

Film and photos set `stage.lens`, see phase 11 in `LIGHT.md`. Check the cameras with a dev server on port 5185: `node tools/framing.mjs` (is the car in the picture) and `node tools/clear.mjs` (does anything stand in the way).

Light, effects and paint: see `LIGHT.md`.

Version 2 on the car: `drift` 0–1 with `driftDir`, `wind` (stored tailwind), `fling` and `flung` (seconds and strength of a push out of a bend) and `blow` (0–1 while either pushes), `hop` metres above the ground, `air` seconds, `landing {serial, time, metres, hard}`, `away` (off the road), `under` (`road grass gravel rock snow`), `struck`, `glance`, `backing` (easing back from an obstacle), `shift {serial, from, to, manual, down, rpmFrom, rpmTo, age}`, `blip`, `pop`. The tape carries what film and sound need. `car.real = true` is the car of version 1. In Play all gears are 16 % shorter.

New fields on the car: `jolt` (0–1 when an axle crosses a bridge joint), `seam` (the same for joints in the tarmac), `analog`, `playback` (true for film actors), `plans` and `care` (what the driving help knows and how much it may do, set by `game.js`), `brakeHelp` (0–1 while the car brakes for the player). `shown` and `cabin` in `game.js` are the car plus render smoothing, passed to `car.update` and `stage.render`. Please keep reading car state only from the object you are given.

Things I rely on. Please keep them, or tell the director:

- `stage.render(car, dt)`, `stage.view`, `stage.shadows(camera, target, matrix, reach)`. Film and photo wrap `shadows` to aim the near cascade at the car.
- `stage.optics.clock`. I set it to `Infinity` to mark a cut.
- `car.update(car, 0 | 1 | 2)`.

`node tools/offline.mjs` needs port 5185 free. It drives, plays the film, saves a photo and opens the book in a sandboxed iframe, on a sub-path and from a file.

`node tools/clear.mjs [seconds] [seeds] [0|1]` looks for film cameras in or behind drawn geometry. `node tools/hear.mjs` checks the sound path, cuts, jumps and hidden tabs. `node tools/sharp.mjs retina|qhd|uhd|fast|smooth|resize|gpu|hard|cpu` prints the resolution the game settles on. Run that one alone.

`node tools/framing.mjs [seconds] [seeds] [0|1|all]` drives the road, projects the car through every film shot and counts shots where it is cropped, tiny or behind a rail. Restart the dev server after editing `tools/people.js`: Vite does not watch `tools/`.

The wheel in the cockpit shows the true angle. `Hands` in `play/camera.js` only limits how fast it gets there (about 720° a second), because a key moves the rack at up to 2200° a second.

After changes to the road, its edges or `dynamics.js`, run `node tools/line.mjs`. It rewrites `public/data/pace.bin`.

## Sharpness

`Fit` times a few frames behind the loading screen, picks a picture size and then watches the pace. 60 fps comes first. It changes size at cuts, stops, tunnels and menus. Sustained misses or predicted heavy sections can trigger a change while driving. The steps are in `STEPS`, from 8.3 to 0.46 megapixels. The last ones also halve edge samples and the mirror's rate, then shorten grass and coarsen the near shadow.

The game measures itself at the opening, which is cheaper than the heaviest places. `HARD = 1.5` in `fit.js` covers that. If a new shader makes one place much heavier, run `node tools/cost.mjs` and raise it.

Fast screens get every frame only if the picture stays at 64 % of full resolution or more, otherwise an even half. The road book has *Picture: Sharper or Smoother* on such screens. Photo mode sets `fit.hold` and is not affected.

Changed outside my files, with permission:

- `graphics.js`: `resize()`, `economy(n)`, `render` calls `fit.settle`. `station()` patches the herb shader and looks for the text `float dist=length(view);`. If that line changes in the grass shader, grass keeps its full distance at the lowest steps.
- `optical.js`: history survives a resize. Glow, contact shadow and motion blur are scaled, so they look the same at every size.

## The moment the engine starts

The page opens on the parked car at 300 m, silent, with the title. The first touch of any key, button or pedal ends that, starts the engine and rocks the body for half a second. Controls are live at once. Inside a frame that has no keyboard focus the line reads *Click to begin*.

## Requests

Light and car:
1. Drift smoke hides the car for as long as the slide lasts. It should stay behind and beside it.

World: `encounters.js` still has the models of bus, cyclist and plough. Only `cow` and `bicycle` are used.
