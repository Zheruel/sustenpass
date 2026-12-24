# Version 2: who does what

Goal: the most fun and best-looking driving game that has ever run in a browser. Version 1 (`v1.0`) was a calm, realistic drive. Version 2 has the spirit of Forza Horizon: generous, fast, loud, colourful, hard to put down. Same road, same car.

Four people work at the same time. Each has an own checkout and branch and changes only the files listed. The director merges. This is a private project.

## Ownership

| Who | Files |
| --- | --- |
| **Gameplay** | `src/dynamics.js`, `src/controls.js`, `src/pilot.js`, `src/play/**`, `index.html`, `src/style.css`, `src/main.js` |
| **World** | `src/terrain.js`, `cuttings.js`, `fracture.js`, `stones.js`, `masonry.js`, `tunnel.js`, `roadway.js`, `margin.js`, `water.js`, `verge.js`, `forest.js`, `boughs.js`, `settlements.js`, `joinery.js`, `yards.js`, `signage.js`, `encounters.js`, `stock.js`, new `src/props.js`, new `src/world/**`, `public/art`, `public/data` except the car and times |
| **Light and car** | `src/graphics.js`, `optical.js`, `fit.js`, `reflections.js`, `finish.js`, `vehicle-light.js`, `car.js`, `cockpit.js`, `model.js`, `src/coach/**`, `src/cabin/**`, new `src/fx/**`, new `src/rivals.js`, `vehicle.bin`, `coach.bin` |
| **Sound** | `src/engine.js`, `audio.js`, `sound-state.js`, `ear.js`, `voices.js`, new `src/sound/**`, new `public/sound/**`, `src/play/hearing.js` |

A file not listed belongs to whoever touches it least: ask by writing the wish in your notes. If you need a change in someone else's file, keep it to a small hook, put it in a commit of its own and name it in your report.

## Agreements between the four

Deliver these early, in a small first commit, even if the inside is still rough. Write against them from the start, and do nothing if the other side is missing (`stage.fx?.`).

- **`car.shift`** (gameplay gives, sound uses): `{serial, from, to, manual, down, rpmFrom, rpmTo, age}`. `serial` counts up at every change of gear, `age` is seconds since. Downshifts have a real throttle blip in `car.rpm`, not a step.
- **`stage.fx`** (light and car gives): draws tyre smoke, dust, gravel, grass, snow and water spray, sparks, skid marks, exhaust flame and speed effects by itself from the state of the car. Gameplay may add `stage.fx.burst(kind, x, y, z, vx, vy, vz, size)`. Exhaust flame follows `car.pop` (0 to 1), which sound and light both read; gameplay sets it on hard downshifts, upshifts at full load and lift-off at high revs.
- **`Props`** in `src/props.js` (world gives): things gameplay places in the world. `new Props(stage)`, `place(kind, id, x, y, z, yaw, pitch, roll)`, `hide(kind, id)`, `SIZE[kind]`. Kinds to start with: `board` (breakable bonus board), `hay`, `crate`, `cone`, `fence` (a breakable section), `ramp`, `arch` (start or finish), `flag`, `camera` (speed trap). Gameplay uses plain boxes until they arrive.
- **`Rivals`** in `src/rivals.js` (light and car gives): up to 7 further cars at 60 fps. `new Rivals(stage, max)`, `place(i, car, colour)`, `hide(i)`. `car` has the fields of a `Vehicle` or `tape.js` actor.
- **`stage.mood(name, seconds)`** (light and car gives): `morning` (today's look), and at least `golden` and `dusk`. Gameplay chooses when.

## Working on one Mac

- Ports: gameplay 5185, world 5186, light and car 5187, sound 5184. Use your own Chrome profile, and stop only processes you started.
- Measure performance through `"/Users/tinzeljar/Documents/kratos bench/alps/.snapshots/gpu.sh" <command>`. It lets one measurement run at a time. Without it, the others spoil your numbers. Keep each run under a minute and don't use it for screenshots.
- 60 fps on this Mac at 1920×1080 in every camera is the floor, with room to spare, because four people's work comes together. Report the cost in milliseconds of what you add. Budget over version 1 per frame: world 2 ms, light and car 3 ms, gameplay 1 ms.
- The whole download may reach 200 MB: world +25 MB, light and car +12 MB, sound +10 MB.
- Don't download new files. If one would make a clear difference, name the link and the reason in your report.
- Commit often on your own branch. End with a clean tree and the build passing.
