# World

What stands, grows and moves beside the road. Light: `LIGHT.md`. Gameplay: `HANDOFF.md`.

## Files

| File | What it does |
| --- | --- |
| `src/world/ground.js` | `stage.world`: `height(x,z)` exact to the triangle on screen, `land`, `normal`, `surface`, `hit(x,z,r)` with `world.deep`, `mark(x,z,r,kind,h)`, `press(x,z,yaw,w,l,k)` for tracks in the grass. |
| `src/world/land.js` | Shader of the land. `survey()` decides what lies where; land, blades and flowers all ask it. `nz()` is noise from a texture: use it instead of `fb()` wherever a pixel needs more than two. `dapple(p, vis)` puts sun patches into a dark forest by day; whatever stands there asks it too. `sward()` makes the fields. |
| `src/world/meadow.js`, `planting.js` | Blades, flowers and wheel tracks. One-metre ground cells and one bit per flower stem let empty ground skip the corresponding geometry. `node tools/checks/planting.mjs` compares the raw scene with those checks on and off. |
| `src/world/fest.js` | A village on a holiday: a few flags, a tent, lamps, small groups. `PLACES` says where; `open()` finds level ground at least 8 m (flags) or 15 m (people) beside the road. Also cattle and chimney smoke. |
| `src/world/people.js`, `herd.js` | Crowd in four and cattle in three levels of detail, moved in the shader. |
| `src/world/aloft.js` | Four paragliders, eagles, choughs. |
| `src/world/wild.js` | Waterfalls from surveyed sites that find their own way down, fallen trunks and stumps. |
| `src/world/kit.js` | Material and shapes of tent, flags, tables and dead wood. |
| `src/fracture.js`, `cuttings.js` | Shape and surface of rock cuts and snow walls. Rock takes blocks, cracks and stains from one map, `crag.jpg`, `cragT.jpg` and `crag.bin`, for mesh and shader alike. It asks the land how much room there is behind it. Beyond 150 m a coarse mesh on the same corners. |
| `src/world/slabs.js` | Upright slabs along the bedding, for road cuts, fallen blocks and natural cliffs. |
| `src/fieldstone.js` | Retaining walls: coursed, squared granite blocks 33.5 cm high, as on the real pass. `course()`, `edge()` and `block()` place the joints; mesh and shader use the same rule, so a wall keeps its joints at any distance. `wallWings()` closes the ends, `crests()` the top. |
| `src/shoots.js`, `boughs.js`, `forest.js` | Broadleaf trees use individual leaves and stems up to 5.6 m from the camera. Each shoot shares its centre and wind with the pair of cards it replaces. The crown uses two cards per branch, then four views of the whole tree beyond 40–66 m. All levels share colour, orientation and light measured through the canopy. |
| `src/props.js` | Empty shell. The road is clean, every call is accepted and does nothing. |

Kinds in `world.hit`: `tree rock house mast table crowd cow log stump`, and the kinds of the yards.
Nothing stands on, over or right beside the road that a real pass road would not have.

## Mountains

`tools/geology.mjs` turns swisstopo's lithology and ice-thickness maps and the game's own terrain into `geology.bin`, two layers of the soil array covering the whole map, and `falls.json`.

| Layer | Red | Green | Blue | Alpha |
| --- | --- | --- | --- | --- |
| 13 | limestone | granite | glacier ice thickness | water flow |
| 14 | snow at the start of July | facing north | steepness | water meeting a drop |

- **Rock** (`src/world/land.js`). Schist and gneiss dip 75° to the south-south-east (`bedding`), limestone lies nearly flat. The road cuts, the far relief and the outcrops all take their layers from this.
- **Glaciers.** Old snow above about 2750 m, bare ice below, crevasses across the flow where the bed is steep. Where the aerial photo shows rubble, the ice stays hidden.
- **Snow** also lies where it slides to: gullies and the foot of faces. The ground below it is damp.
- **Outcrops** (`tools/crags.mjs`, `src/world/crags.js`). Scanned rocks, set into steep faces and crests within about 750 m of the road, turned so their layers follow the dip.
- **Waterfalls** (`src/world/wild.js`). Water is let go at each site of `falls.json` and followed down the drawn land.

Rebuild: `node tools/geology.mjs`, then `node tools/crags.mjs` after `tools/poly_get.py` has fetched the scans. Run `node tools/light-probes.mjs` if the land itself changes.

## Vegetation

- **Species** (`tools/trees.py`): Norway spruce forms, larch, mountain pine, maple, ash, birch and alder, all grown from scanned sprays and leaves. The pine's needle shoots are modelled (`tools/sprays.py`). The build reproduces the shipped art byte for byte.
- **Tree line** (`tools/flora.mjs`, `krummholz.bin`): green alder in wet and northern gullies, mountain pine on dry sunny slopes, 1550–2200 m.
- **Forest floor** (`src/world/floor.js`): where the canopy closes, grass thins out and bilberry, moss, twigs, cones and dead branches take its place. Roots run from the trunks near the road.
- **Flowers** (`src/world/flora.js`): thirteen species in drifts chosen by height and water. Alpenrose leads the shrub belt from about 1700 to 2200 m.
- **Wind** (`src/world/wind.js`): one gust field for everything, stronger towards the pass, and the car's wake that stems spring back from. `gustAt()` is the same field on the processor.

`src/world/patches.js` plants small things in patches round the camera.

Tree art: `python tools/trees.py boughs`, `trees`, `pack` (needs numpy, opencv, pillow, scipy, the fir_sapling, shrub_01 and shrub_03 scans, and `tools/plants.cpp` built).

## Road and roadside

The pavement is one shader in `src/roadway.js`, its parts in `src/road/`:

- **Surface** (`surface.js`, `tread.js`, `tools/tread.py` → `tread.jpg`): four scanned wearing courses with their height and slope, so single stones stand out close by. The layers sit at the end of the soil array.
- **Works** (`works.js`): resurfaced sections, patches, trenches, sealed cracks, rubber and oil. `repairs.js` holds the wear map. Patches come in three layers (an older patch, trenches, the newest patch); where the crew cut through a painted line, `redone` and `slip` draw it again, fresher and a little off. Skid marks you leave are kept between visits (`src/fx/skids.js`). They are born on the clock of the tape, so a film shows each at its moment and a rewind takes back what came after it.
- **Details** (`details.js`): paint, gravel from the verge, drains, lids and gratings. `loose.js` adds stones below rock cuts, inside bends and at field entrances (`litter()`).
- **Weathering** (`objects.js`, `grime.js`, `tools/grime.py` → `grime.jpg`): rust, rain runs, lichen and road spray on rails, signs, walls and portals, soot at portals. Tracks of water and moss on stone walls (`src/fieldstone.js`) follow `wetland`, damp stretches between long clean ones, the joints and the weep holes.

## Daylight

`src/fx/mood.js` defines the three dry presets. The garage stores daylight as `morning`, morning mist as `mist` and golden hour as `golden`. The fog layer in `src/fx/air.js` sets the valley fog and cloud base. Older saves with retired light settings open in daylight.

## Parked cars

`tools/parked.py` turns detailed models into `parked.bin`: only what can be seen from outside, two levels, finishes of `src/stock.js`, Swiss plates. `src/yards.js` says who stands where (`PARK`), places come from `yards.json`, `tools/parking.mjs` sets them level.

## Crowd

`stage.crowd.cheer(x, z, power = 1, radius = 45)`: people within `radius` metres raise their arms, jump and wave, spreading at 17 m/s, and calm down after 3 to 7 seconds. `power` 0 to 1 sets how loud and how long. Four cheers can run at once. By themselves people follow the car with their heads, cheer when it passes fast and step back when it comes close. Obstacles in `stage.world` stay where they are.

## Animals and walkers

People are modelled the same way by `node tools/bodies.mjs` (`public/data/bodies.bin`, shared tools in `tools/lib/soft.mjs`): one body with every hat, scarf, backpack and hair style; the shader folds away what a person does not have and moves the joints.

`node tools/beasts.mjs` models marmot, chamois and ibex as soft volumes, meshes them in three sizes and writes `public/data/beasts.bin`: points, colour, joint and weight, fur length, combing and open sky per point. Close by, `fauna.js` draws nine more layers of hair over the skin. Living things write .2 to alpha (.26 when running), so that the picture's memory does not smear them over the grass they leave (`owner` in `optical.js`).

`src/world/fauna.js`: marmot colonies, chamois and ibex herds and butterflies, moved in the shader. A colony whistles (`fauna.call`) and runs to its burrow when a car comes near. It remembers how often (`store` key `marmots`) and gets shyer. `src/world/people.js` pose 6 walks along a path (`walk(path, n, rnd)`).

## Landmarks

`src/world/landmarks.js`, with texts in `inscriptions.js`: kilometre stones, the plaque of the interned Polish soldiers, the tablet at Himmelrank, the wall basin, the arms of Bern and Uri in the summit tunnel, the open vault above Himmelrank, grit boxes, the market at the pass, Tierberglihütte. Source: [inventory of historic roads, BE 1508](https://data.geo.admin.ch/ch.astra.ivs-nat/PDF/BE00150800.pdf). Placing is by hand and approximate.

## What a drive leaves behind

`src/play/traces.js` keeps flattened grass (`grass`, the last 1,600 places) and broken rails and fallen things (`broken`) from visit to visit; `src/fx/skids.js` keeps the rubber. `Edges.keep()` ends a run without repairing, `older()` counts runs: from the second the road crew closes gaps with trestles (`src/world/roadcrew.js`), after the third everything is repaired. "Forget everything" in the menu clears it. Checks get an unbroken road at every jump (`game.lasting = false` in `tools/browser.mjs`). `node tools/checks/traces.mjs` tests all of it across a reload.

## Tools

`tools/check.sh [--site]` before every commit: fresh server, ground, build, with `--site` also the built site in three embeddings.
`tools/world.mjs out views…` takes stills (`MOOD=golden`, `DIR=…`). A view is a name, `station,mode,direction`, `@` a free camera, `^` the same above the ground, `~` the car driving on open land.
`tools/worldcost.mjs` measures features in turn, with `BASE=url` against another build and `BOTH=1` feature by feature. One at a time.
`tools/flicker.mjs` creeps forward and marks what blinks. `tools/room.mjs` tells how much room the land leaves behind the rock.
`tools/crowd.mjs` shows a cheer and a car driving past. `tools/title.mjs out.jpg [seconds] [bare]` takes the first picture as a visitor sees it.
`tools/crag.py` rebuilds the rock map. `tools/soils.py` brings the ground scans to measured reflectance.
Set `SCANS` to the plant cache from `tools/foliage_source.py` and build `tools/plants.cpp` as shown in `tools/trees.py`. Run `python tools/trees.py boughs`, `python tools/trees.py trees`, then `python tools/trees.py pack`. The first step builds conifers from `tools/sprays.py` and broadleaf shoots from `tools/leaves.py`. The last step writes the meshes, colour and normal maps, shadow slices and per-leaf lighting. `python tools/bark.py` rebuilds the two bark textures. `node --test tools/checks/forest.mjs` checks the resulting files and attachment points.
`tools/summit.py` splits and shapes the land at the end of the road and round the car park on the pass. It also marks where the snow is one closed drift (red vertex colour of the land, 0 = closed) and sets boulders there. It reads `raw/summit/land0.bin` and `raw/summit/boulders.bin`, the state before, and needs `raw/summit/lot.json` (road points 15880 to 16130). `mids.bin` and `levels.bin` stay valid.

Pictures and measurements must run at `stage.economy(0)`: on a busy machine the game halves the near shadow map and shortens the grass by itself. `world.mjs`, `worldcost.mjs`, `flicker.mjs` and `title.mjs` do that now.

`tools/slopes.py`, `tools/lods.mjs` and `tools/levels.mjs` rebuild `slopes.jpg`, `mids.bin` and `levels.bin`.

## Colour

Base colours are the square root of measured reflectance, because the scene stores the square root of light. Add sky and sun with `sumLight(sky, sun)`. Typical values: needles (.225,.295,.175), leaves (.24,.34,.17), fresh grass (.21,.26,.15) to (.40,.42,.24), straw (.56,.50,.34), gravel (.45,.44,.42), forest floor (.27,.22,.16). Blue is never near zero: that is what turns green into neon.
