# World

What stands, grows and moves beside the road. Light: `LIGHT.md`. Gameplay: `HANDOFF.md`.

## Files

| File | What it does |
| --- | --- |
| `src/world/ground.js` | `stage.world`: `height(x,z)` exact to the triangle on screen, `land`, `normal`, `surface`, `hit(x,z,r)` with `world.deep`, `mark(x,z,r,kind,h)`, `press(x,z,yaw,w,l,k)` for tracks in the grass. |
| `src/world/land.js` | Shader of the land. `survey()` decides what lies where; land, blades and flowers all ask it. `nz()` is noise from a texture: use it instead of `fb()` wherever a pixel needs more than two. `dapple(p, vis)` puts sun patches into a dark forest by day; whatever stands there asks it too. `sward()` makes the fields. |
| `src/world/meadow.js`, `planting.js` | Blades, flowers and wheel tracks. One-metre ground cells and one bit per flower stem let empty ground skip the corresponding geometry. `node tools/checks/planting.mjs` compares the raw scene with those checks on and off. |
| `src/world/fest.js` | A village on a holiday: a few flags, a tent, lamps at dusk, small groups. `PLACES` says where; `open()` finds level ground at least 8 m (flags) or 15 m (people) beside the road. Also cattle and chimney smoke. |
| `src/world/people.js`, `herd.js` | Crowd in four and cattle in three levels of detail, moved in the shader. |
| `src/world/aloft.js` | Four paragliders, eagles, choughs. |
| `src/world/wild.js` | Waterfalls that find their own way down, fallen trunks and stumps. |
| `src/world/kit.js` | Material and shapes of tent, flags, tables and dead wood. `bulb()` glows at dusk. |
| `src/fracture.js`, `cuttings.js` | Shape and surface of rock cuts and snow walls. Rock takes blocks, cracks and stains from one map, `crag.jpg`, `cragT.jpg` and `crag.bin`, for mesh and shader alike. It asks the land how much room there is behind it. Beyond 150 m a coarse mesh on the same corners. |
| `src/shoots.js`, `boughs.js`, `forest.js` | Broadleaf trees use individual leaves and stems up to 5.6 m from the camera. Each shoot shares its centre and wind with the pair of cards it replaces. The crown uses two cards per branch, then four views of the whole tree beyond 40–66 m. All levels share colour, orientation and light measured through the canopy. |
| `src/props.js` | Empty shell. The road is clean, every call is accepted and does nothing. |

Kinds in `world.hit`: `tree rock house mast table crowd cow log stump`, and the kinds of the yards.
Nothing stands on, over or right beside the road that a real pass road would not have.

## Weather

`src/fx/mood.js`: `mist` and `rain` stand beside `morning`, `golden` and `dusk`. `layer` in a mood sets valley fog and cloud base (`src/fx/air.js`). Rain wets everything (`lit()`), falls as streaks that stop under roofs and trees (`src/fx/rain.js`), and turns the road into a mirror that follows the ray through the picture (`compose` in `src/optical.js`; road pixels carry their wetness in alpha, 2 to 3). Grip on open road drops to 0.8 (`c.wetGrip`). A new day picks morning, mist, morning, rain in turn (`src/play/day.js`).

## Parked cars

`tools/parked.py` turns detailed models into `parked.bin`: only what can be seen from outside, two levels, finishes of `src/stock.js`, Swiss plates. `src/yards.js` says who stands where (`PARK`), places come from `yards.json`, `tools/parking.mjs` sets them level.

## Crowd

`stage.crowd.cheer(x, z, power = 1, radius = 45)`: people within `radius` metres raise their arms, jump and wave, spreading at 17 m/s, and calm down after 3 to 7 seconds. `power` 0 to 1 sets how loud and how long. Four cheers can run at once. By themselves people follow the car with their heads, cheer when it passes fast and step back when it comes close. Obstacles in `stage.world` stay where they are.

## Tools

`tools/check.sh [--site]` before every commit: fresh server, ground, build, with `--site` also the built site in three embeddings.
`tools/world.mjs out views…` takes stills (`MOOD=dusk`, `DIR=…`). A view is a name, `station,mode,direction`, `@` a free camera, `^` the same above the ground, `~` the car driving on open land.
`tools/worldcost.mjs` measures features in turn, with `BASE=url` against another build and `BOTH=1` feature by feature. Use `gpu.sh`.
`tools/flicker.mjs` creeps forward and marks what blinks. `tools/room.mjs` tells how much room the land leaves behind the rock.
`tools/crowd.mjs` shows a cheer and a car driving past. `tools/title.mjs out.jpg [seconds] [bare]` takes the first picture as a visitor sees it.
`tools/crag.py` rebuilds the rock map. `tools/soils.py` brings the ground scans to measured reflectance.
Set `SCANS` to the plant cache from `tools/foliage_source.py` and build `tools/plants.cpp` as shown in `tools/trees.py`. Run `python tools/trees.py boughs`, `python tools/trees.py trees`, then `python tools/trees.py pack`. The first step builds conifers from `tools/sprays.py` and broadleaf shoots from `tools/leaves.py`. The last step writes the meshes, colour and normal maps, shadow slices and per-leaf lighting. `python tools/bark.py` rebuilds the two bark textures. `node --test tools/checks/forest.mjs` checks the resulting files and attachment points.
`tools/summit.py` splits and shapes the land at the end of the road and round the car park on the pass. It also marks where the snow is one closed drift (red vertex colour of the land, 0 = closed) and sets boulders there. It reads `raw/summit/land0.bin` and `raw/summit/boulders.bin`, the state before, and needs `raw/summit/lot.json` (road points 15880 to 16130). `mids.bin` and `levels.bin` stay valid.

Pictures and measurements must run at `stage.economy(0)`: on a busy machine the game halves the near shadow map and shortens the grass by itself. `world.mjs`, `worldcost.mjs`, `flicker.mjs` and `title.mjs` do that now.

`tools/slopes.py`, `tools/lods.mjs` and `tools/levels.mjs` rebuild `slopes.jpg`, `mids.bin` and `levels.bin`.

## Colour

Base colours are the square root of measured reflectance, because the scene stores the square root of light. Add sky and sun with `sumLight(sky, sun)`. Typical values: needles (.225,.295,.175), leaves (.24,.34,.17), fresh grass (.21,.26,.15) to (.40,.42,.24), straw (.56,.50,.34), gravel (.45,.44,.42), forest floor (.27,.22,.16). Blue is never near zero: that is what turns green into neon.
