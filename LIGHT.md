# Rendering the pass

## Daylight and performance

The main scene uses WebGL 2. In HDR, eight jitter positions and the previous frame's depth, colour and motion reconstruct the output. The filter rejects history at the car silhouette and on moving highlights. Heat distortion over sunlit asphalt happens after reconstruction so it leaves no trail. The air and contact lighting passes cap their combined sample grid at about 0.52 megapixels.

[Fit](src/fit.js) budgets scene and output pixels separately. It looks up to 2.5 seconds ahead for expensive sections identified in the route profile. It also remembers sustained slowdowns in 200 m sectors separately for each direction. When near budget, it can lower the input by one step before entry. The frame-time controller handles the rest. Auto can reconstruct up to 1.5 times the input width on larger displays. Photo mode locks the resolution.

The directional light bake traces rays through terrain, trees, roofs and retaining walls. It stores colour and sky occlusion every four metres at three lateral positions, two heights and two directions. The car interpolates these probes along and across the road. Asphalt uses the lower probes. A second diffuse bounce samples the surroundings of the first surface hit. It approximates indirect light for the main daylight sun. Direct sun, moving cloud shade and local reflections remain live.

The near shadow map reuses the scenery depth for up to 12 frames or 2.5 metres of movement, extending to 24 frames at walking speed. Layer 7 adds the car on every frame. The economy tiers use one near pass. A roof probe stores colour, depth and a separate origin per face. The paint shader corrects for depth, filters the reflected image over each pixel and broadens sun highlights on curved panels. A short ray against the previous frame adds reflections on paint and glass. Misses, camera cuts and low-budget frames use the probe. Brake heat, load, distance and tyre slip gradually change the wheels and lower body.

Near conifers share tapered branch meshes generated along their largest sprays. Low plants, exposed rock, roots, chalet details and loose shoulder stones switch detail with distance. The asphalt shader shifts the aggregate by its height under grazing light. The road surface and tyre contacts share the same small height variation. Rubber follows the recorded driving line. Filtered suspension movement and wind feed the camera.

The outer terrain tiles use the existing survey normals and heights to refine steep ridges. Shared interior edges gain a midpoint with a height correction capped at five metres. Boundaries are unchanged. The valley and slope surveys now share a moving 4 × 4 cache of 816 × 1184 pages with eight texels of overlap. Fifth-width base maps cover the entire pass while pages load. With RGBA8 and mip levels this allocation is about 96 MiB, down from 150 MiB. This estimate covers only these two surveys. Golden hour loads the low sun survey and sky separately on demand.

The build packs both collision surveys with meshoptimizer and verifies that decoding leaves every byte intact in the compression tests. Intermediate terrain indices stream in 1.5 km sectors. Coarse terrain stays resident during loads. Shader compilation overlaps scene assembly. Contact lighting and shafts reuse projected samples when the geometry still agrees. Fewer rays are cast at the screen edges during fast driving.

## Progressive scenery and driver feedback

The packaged build shows a low-resolution version of 26 maps first. It keeps full collision geometry and all contact data available at launch. After reveal, three loaders prioritize the current elevation, decode large payloads in a worker and promote at most one texture per animation frame. A missing upgrade leaves its starter map visible. The same texture objects feed daylight, mist and the cached lighting maps. The full package grew from 243.95 to 248.39 MB to include the starter images. The initial local HTTP resource payload fell from 155.13 to 95.85 MB. This counts encoded response bodies for requests started before the first playable frame, excluding the HTML navigation and HTTP headers.

The three camera rigs follow two distances along the road and converge on the nearer heading in tight bends. Settings → Camera motion reduces shake, roll, head travel, anticipation and lens movement. The road book traces altitude in the selected direction and shows the net height change of each stretch. The route and profile use the same metre stations as the tyres.

The tyres send contact-load-weighted combined slip to the front and rear sound filters and to the two controller motors. The recording ring stores both signals and the left-right load bias for replay. Reflected exhaust follows two probes along the road normal, interpolating the first rising terrain contact out to 80 metres. The audio mixer bounds and slews the delay. This approximates the surroundings without tracing a full acoustic scene.

## Local driving check

The reference machine is an Apple M5 Pro running headless Chrome with Metal. In a continuous 72-second sample starting at 6,890 m with a 2560 × 1440 viewport, adaptive resolution, and 36 camera changes, the game averaged 59.64 FPS. The 95th and 99th percentiles were 16.7 and 16.8 ms. Sixteen frame gaps exceeded 25 ms and the longest was 83 ms. The output height reached a minimum of 1307 pixels. These are frame intervals measured by requestAnimationFrame. The slower rendering budgets in the simulator are synthetic.

A second route started at 2,960 m and crossed the forest and two tunnels. On this route the 72-second sample improved from 59.28 to 59.77 FPS after moving payload decoding off the main thread and preparing the rear view at launch. Frame intervals above 25 ms fell from 14 to 8. The maximum fell from 367 to 67 ms. The 99th percentile stayed at 16.8 ms. Output height reached a minimum of 1181 pixels in both runs. These are individual runs with adaptive settings, so they cannot isolate the effect of either change.

The automated pilot finished both directions without wall strikes. A separate level-track test stopped from 100 km/h in 33.06 m with keyboard controls and 32.28 m with analog inputs. Both recovered from a handbrake slide after 26 simulation ticks of driver reaction delay. Five stereo renders of the game mixer had no silent 1/120-second blocks and the largest sampled absolute amplitude was 0.924. These measurements do not establish controller feel or listening quality.

### Earlier rendering baseline

Headless Chrome on Apple M5 Pro with Metal, recorded on 26 December 2026. The packaged site shrank from 299.56 to 243.95 MB. Twenty fixed 1080p stations averaged 3.21 million submitted triangles before and 2.77 million afterwards. Draw calls increased from 463 to 473. Both profiles wait for the GPU planting mask. Earlier counts taken before that mask settled included plants later discarded. Browser GPU timers were unavailable. Blocking readbacks include CPU work and synchronization.

Six adaptive 4.8-second driving samples at a 2560 × 1440 viewport averaged 58.7 FPS before and 60.0 FPS after. Frames over 25 ms fell from 11 to zero. The final run delivered 1,728 frames with 1440p output and a 95th percentile frame time of at most 16.8 ms in each view. The scene was rendered at lower resolution, between 1713 and 2087 pixels wide at the sample endpoints. Another run before the mirror correction also reached 60 FPS, with output height ranging from 1181 to 1440 pixels. Results depend on the startup calibration and system load. These short samples do not establish native 1440p performance or a guaranteed frame rate.

The temporal pass reads the GT3's actual opaque coverage from negative alpha in the floating-point scene buffer. Sunlit road heat uses alpha above one. Windows blend over the underlying surface. This keeps road texture moving underneath the bumper when the suspension pitches or the road slopes. At 395, 840, 5340 and 14390 metres, three sampled frames per resolution had no player motion outside the visible car in the tested strip of road. The coverage test allows two input texels around the silhouette for jitter and foreground depth selection. The mirrors share the material uniforms but use their own opaque shader variant. In their foreground atlas alpha marks coverage for compositing the road behind the wing.

The indirect-light pass samples the current scene when history is invalid, when the old coordinate is outside the viewport or when the surface is within 2.5 m of the camera. This prevents a bright exterior frame from illuminating the first cockpit view. The camera-cut test compares the bottom-left 50% by 45% of the picture in the first eight cockpit frames. The largest change fell from 58.91 to 0.92 grayscale levels at native resolution and from 60.01 to 1.01 with reconstruction.

## Optional rendering paths

- Add `?gpu=on` to try the WebGPU depth renderer. It compacts 32 m and 64 m terrain cells into two GPU-generated indirect draws and tests terrain tiles and forest stands against a 48 × 27 maximum-depth grid and the underlying 192 × 108 depth map. WebGL draws the final scene. The result is discarded after the camera moves six metres. Support and performance vary by browser. Across six driving views the scene used 53 distinct pairs of GLSL vertex and fragment sources and up to 157 compiled programs. Three’s WebGPU material library has no automatic translation for these custom shaders. A full migration would require porting the materials, depth and motion targets, temporal resolve and readbacks, then verifying both paths. The optional pass keeps that risk out of the default renderer.
- Add `?bc1=off` to compare uncompressed surface textures. On S3TC devices, production loads precomputed KTX2 containers with BC1 mip chains for timber, roofing and concrete. A worker compresses six other opaque maps, or all nine during development. Unsupported browsers keep the original textures.
- Add `?msaa=on` to combine multisampling with temporal reconstruction. Devices without HDR use multisampling by default.

## Rebuilding and checking

- Run `node tools/checks/delivery.mjs dist` for a cold, nested HTTP launch. Set `STATIC_PORT` to an unused port. Run `node tools/checks/endurance.mjs 2960` for an uninterrupted 72-second drive. Avoid concurrent browser workloads during pacing tests.
- Run `node tools/checks/sequences.mjs` to save consecutive native and reconstructed frames, including a tunnel exit, reverse hairpin, braking and camera changes. For a quick regression run, use `CUTS=1 node tools/checks/sequences.mjs && node tools/checks/cut-light.mjs` to test the first eight cockpit frames in both modes. Run `node tools/checks/experience.mjs` and `SMALL=1 node tools/checks/experience.mjs .tmp/phone` for input, menu, sound and arrival checks.
- Run `node tools/checks/road-test.mjs` for telemetry, full-route physics runs and stereo WAV files. Run `node --test tools/checks/feedback.mjs` for camera, terrain probe and vibration tests.

- After changing the scans, run `node tools/outcrops.mjs path/to/folder`. Put the two 1K glTF files, their referenced binary meshes and all four 1K diffuse JPEGs together in that folder. See the [credits](README.md) for sources.
- Run `node --test tools/checks/{alpine,compression,forest}.mjs` to check the cache, light probes, scan atlas, compressed mip sizes and resolution prediction.
- Run `node tools/checks/route-captures.mjs dist` for six deterministic 1080p captures and diagnostics. Use `OPTIONS="?gpu=on"` to require the optional renderer. Run `node tools/checks/experience.mjs` to check acceleration, audio output, rewind, all three pause tabs and resume.
- Run `node tools/checks/motion.mjs` for camera cuts, blur, reflections and motion continuity in all three views. Run `node tools/checks/mirrors.mjs` to verify foreground opacity at the forest and Steingletscher. Run `node tools/checks/coverage.mjs` on an HDR device to check the bumper and the road behind it at native 1080p and a reconstructed 1440p.
- Run `node tools/pass-profile.mjs dist` for 20 fixed 1080p samples in Chrome. CPU measures submission including simulation. Synced time includes a blocking pixel read. GPU time is null when timer queries are unavailable or invalid.

- After changing the road, land or building surveys, run `node tools/pass-light.mjs` to rebuild the light samples and the conservative terrain heights.
- After repacking the aerial surveys, run `node tools/survey-index.mjs`. For new valley or slope JPEGs run `bash tools/terrain-mips.sh` using the project’s Sharp dependency.
- After `npm run build`, run `node tools/checks/quality.mjs` for resolution, streaming and daylight checks. Run `node tools/checks/rendering.mjs` for six fixed-resolution drives or `OPTIONS="?gpu=on" node tools/checks/rendering.mjs hybrid` to test the optional renderer. Set `SIZE=2560x1440` for a larger viewport and add `ADAPTIVE=1` to allow resolution changes. Each starts its own local server. Set `STATIC_PORT` to use a free port. Each sample lasts 2.4 seconds by default. Set `SAMPLE_MS=4800` for longer drives, or `CAR_URL` to run a saved build under the same conditions.

---

# Historical notes on light, car and effects in version 2

## The ten biggest differences to the best racing games

Ordered by what the player notices. Compared by eye with memory of recent racing games and of mountain-road photographs, not measured against reference files.

| # | What was missing | What became of it |
| --- | --- | --- |
| 1 | Air. Sun and shade met without anything between them. | Light is marched through both shadow maps (`airLight` in `optical.js`): shafts through trees, at ridges and portals. Haze is thickest on the valley floor. |
| 2 | Contrast and film. The picture was correct and flat. | New curve with toe and shoulder, warm light and cool shade, more life in pale colours, grain in the midtones (`develop`). |
| 3 | A sky that lives. | Marched clouds that drift, are mirrored in the paint and throw shadows on the slopes (`fx/sky.js`). |
| 4 | Speed. Only the landscape blurred. | Landscape, own car and the three nearest cars blur by their own movement, more at the edges as speed rises. |
| 5 | Traces of driving. | Smoke with volume and light, dust, gravel, grass, petals, snow, meltwater, sparks, flames, rubber, hot air (`fx/`). |
| 6 | Paint. | Pigment, flakes and clear coat, mirror at twice the size per edge. Any colour works. |
| 7 | Things did not touch the ground. | Darkness of corners from depth. |
| 8 | One time of day. | `morning`, `golden`, `dusk`, with their own baked light, lit windows, street lamps, headlamps. |
| 9 | A car without wear. | Brake discs glow, dirt builds up in meadows and gravel and washes off in water and snow, the driver leans and looks into the bend. |
| 10 | Edges in motion. | Eight positions per pixel, sharp history, tighter clipping. Two samples per pixel instead of four. |

## Round 2

| Point | What became of it |
| --- | --- |
| Golden | Warm only where the sun hits. Shade is cool blue, grass green-gold. |
| Lamps at dusk | Less light, natural fall-off, bright things are compressed instead of burnt out. |
| Haze | A third less, cooler away from the sun. |
| Smoke | Shaded from the sun and by itself, grey below and bright on top, goes with the wind. |
| Blur | Little up to 95 km/h, then growing. `blow` adds to it. |
| Jumps, changes of light | The sky is painted ahead in tiles, everything is drawn once behind the title. |
| Suspension | `src/dynamics.js`: on top of the physics, from outside only. |
| Shadows | `nearShade` in `graphics.js`: whatever is more than 1.5 m above draws a soft edge, everything nearer a sharp one. |
| Film and photo | The air is driven again for the 4.2 s before every moment that is shown. |
| Cockpit | More contrast by day. Dials and map light the cabin at dusk and in tunnels. |
| Rivals | Halos of the lamps shrink from close by, yellow stays yellow in the shade, own suspension. |

## The photographic picture

Tuned against photographs of the real road, by numbers (brightness, hue and strength of greens and blues) and by eye.

| Part | How it works |
| --- | --- |
| Light | Sun and sky are added as light with `sumLight(sky, sun)`. Never `sky + sun`: these are square roots, and slopes in grazing sun came out twice as bright, which made everything flat. |
| Sky | `fx/air.js` computes the atmosphere (molecules, dust, ozone, light scattered many times) once per time of day. `openSky(d)` reads it. |
| Air | `throughAir()`: blue scattering by height and distance, dust, valley mist. A pass of its own (`compose` in `optical.js`) before the picture is steadied. The probe and the mirror do it in `fogged()`, switched by `airLocal`. |
| Shadows in the air | `landAt(p).a` is the height from which the air is in the sun. Ten steps along each ray, out to 14 km, with the shadows of the clouds. |
| Light of the land | `landAt(p).rgb`: what the slopes around throw back, baked by `tools/air.py`. `daylight(p)` remembers it, `skyTone(up)` uses it. Call `daylight` or `shadeAt` first. |
| Open sky | Third colour of the relief maps, `field.b`: how much of the sky a slope gets, of what its own plane would allow (`tools/daylight.py`, then `tools/evening.py`). No floor under it is needed. Occlusion is a share of light, so take a root of it before multiplying colours. |
| Film | AgX curve with a grade per time of day: `grade` in `MOODS` (slope, power, sat). |
| Shadows | Near map 52 m, far map 600 m at 15 cm, then the baked map. |

Far away (`compose`, from 250 m on) dark slopes get darker and bluer and snow keeps its light: woods are full of shadows smaller than a pixel. Dusk has its own colours low and high in the sky (`air.low`, `air.filter`). Motion blur starts at about 85 km/h. Damp road where the sun hardly comes and at tunnel mouths: `dank` in `roadway.js`.

## Exhaust

`fx/flame.js`. A flame is a small cloud of gas, walked through from the eye in 16 steps inside a box behind each pipe: round from every side, blue inside the pipe, seen there only through its mouth. Two to four pictures on a downshift above 4300 rpm and on lifting off above 7400, a tiny flash on an upshift at the red line. A thin puff when the engine catches and after a flame, vapour at idle where it is cold, shimmer while standing and after hard driving. `car.pipes` = `[{position, direction, radius}]` in the car's own space (right, up, back) moves all of it.

## Interfaces

| Call | What it does |
| --- | --- |
| `stage.mood('morning' \| 'golden' \| 'dusk', seconds)` | Changes the light, at once or over some seconds. |
| `stage.fx.burst(kind, x, y, z, vx, vy, vz, size)` | `smoke dust gravel grass petals snow spray sparks flame wood straw plastic confetti` |
| `stage.fx.clear()` | Forget everything in the air. Jumps do it by themselves. |
| `stage.fx.grime` | How dirty the car is, 0.05 to 1. Set it to wash the car. |
| `new Rivals(stage, 7)`, `place(i, car, colour)`, `hide(i)` | Other cars. `place` once a frame. Build it before the first picture, then nothing stutters. |
| `car.paint(hex, metal?)`, `car.rims(hex)`, `car.plate(text)` | At any time. |
| `new Stance()`, `update(car, dt)` | `pitch roll bob` to add to the body, `wheel[0..3]` in metres: front left, front right, rear left, rear right. Reads `ax ay hop landing under away rough`. |
| `actor.tape`, `actor.playback` | Set by `Tape.actor`. With them `stage.fx` rebuilds the air for the moment shown. Without `tape` it behaves as before. |
| `stage.moods.prepare()` | Paints the skies of the other moods ahead. Runs by itself 4 s after the title. |
| `stage.rivalParts(name)` | The light car. Its body also throws the shadow of the player's car. |
| `(stage.warm \|\|= []).push(on => …)` | Shown once behind the title, so the first use is ready. |

## For shaders

`common` in `graphics.js` is shared by everything. `sparkle(p, n, toEye, d)` gives single snow crystals, `snowSun()` the sun as snow shows it: white with a warm touch by day. Colours of the sun go through `sunLight()`, of the sky through `skyLight()`. The land shader uses all 16 samplers, so `common` must not get another one. The scene is stored as the square root of light and becomes light in `develop`.

Baked data: `tools/evening.py` writes the evening relief, `tools/rivals.mjs` the lighter cars.

## Cost

Whole game, 1920×1080, milliseconds per frame, processor included, best runs. `v2-play-4` and `v2-light-7` turn by turn in one browser on a fairly quiet Mac.

| Place and camera | `v2-play-4` | `v2-light-7` | Difference |
| --- | --- | --- | --- |
| 840 chase | 12.2 | 10.2 | -2.0 |
| 1500 chase | 11.9 | 9.4 | -2.5 |
| 2860 chase | 12.4 | 9.3 | -3.1 |
| 5200 chase | 10.8 | 9.2 | -1.6 |
| 6060 chase | 11.4 | 9.9 | -1.5 |
| 14400 chase | 9.5 | 9.4 | -0.0 |
| 840 cockpit | 12.5 | 11.2 | -1.3 |
| 6060 cockpit | 12.6 | 11.4 | -1.2 |

What saves time without being seen: the land is drawn last (`renderOrder` 8), so trees and grass in front of it cost nothing twice; leaves and needles decide whether they are there before any light is worked out; blades beside the picture skip their colour; the far shadow map is drawn anew every 26 m, one side of the probe every third picture.

`fit.js` chooses the size of the picture. It measures a small and a large one in turns until both repeat, so it knows what pixels cost and what they do not. `node tools/fitsim.mjs` tries it on machines that do not exist.
