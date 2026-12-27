# Rendering the pass

## Measuring on a busy Mac

Timings from one build at a time say more about the other programs than about the game. These tools make candidates take turns every few frames and report paired differences with their error.

- `node tools/check.mjs` runs the checks side by side in about four minutes. `all` adds the slow ones, a name runs just that one. Logs go to `.tmp/checks`.
- `node tools/lab/try.mjs ideas.js` times shader edits and hidden objects inside one running game, before anything is built, and counts the pixels each changes. `WHAT=frame` times whole frames. Trust that one: passes overlap on the chip, so the cost of a pass by itself overstates the gain.
- `node tools/lab/tune.mjs compose edits.mjs` does the same for one full-screen pass, to about .01 ms.
- `node tools/lab/bench.mjs dist <old build>` compares builds. Of two identical pages the second one loaded is up to 1 ms faster, so it runs both orders. It also reads how much of the GPU other programs used and says when absolute times mean nothing.
- `node tools/lab/same.mjs dist <old build>` compares pictures at ten views with camera, car, clocks and random numbers pinned. Two copies of one build differ by .03 to .8 of a display step on average.
- `tools/lab/groups.js` and `tools/lab/passes.js` are ready-made questions for `try.mjs`: what does each kind of object, or each pass, cost?

## What the performance pass changed

- **Car depth first** (`src/prime.js`). The car's shader ran for every layer of its million small triangles, from the wing to the seats. It now writes depth alone first and paints only what shows. The road and hills behind the cabin are skipped too.
- **Clear glass** (`finish.js`). From the driver's seat, panes with an opacity of zero ran the whole paint shader. They now leave at once, and the windscreen computes only the reflection of the dash.
- **Air pass** (`optical.js`). On continuous surfaces one filtered fetch replaces a four-tap depth-aware blend. Mean difference .01 of a display step.
- **Shadows** (`graphics.js`). Pixels in full shadow leave before the contact taps.

Tried and dropped: sorting by distance (slower), removing `discard` from the car (no gain), caching daylight (no gain), skipping unused reflections (no gain).

Against the build before this pass, on a chip that was warm and shared, six stations averaged 1.37 ± .21 ms less native and .85 ± .37 ms less reconstructed, about a tenth. Scaled to the last cool measurement that is roughly 8.2 and 6.5 ms, against targets of 8 and 6.5. A heated M5 Pro ran the same view in 11 to 13 ms instead of 8.6, so a cool, idle machine has to confirm the absolute numbers.

What is left in the main pass is the shading of visible surfaces. The largest single item is the relief of distant rock, about .5 ms.

## Phase 12 optimisation and independent judging

- **Local exposure** (`optical.js`). The meter weighs what lies ahead; shade and sky are held apart locally, so a forest bend stays readable next to a sunlit summit. The uniform `aboard` keeps the cabin in its own shade.
- **Rock** (`src/world/slabs.js`, `cuttings.js`, `land.js`). Gneiss splits along its layers. `slabs()` is a 3D Voronoi diagram in the axes of the bedding: it returns the exact distance to the nearest joint, how far the neighbour stands out, and whether the joint follows the layers. From this the shader draws a joint, a chipped edge, a tilt for every face and the shadow a block throws on the next, sharp at any distance. Road cuts use two sizes. On natural cliffs the size doubles with the distance, so a far wall breaks into buttresses. Two of five joints are healed; cross breaks are faint. Without that it looks like crazy paving.
- **Retaining walls** (`fieldstone.js`) are coursed granite, drawn by one rule for mesh and shader. The scanned `facing` texture is gone.
- **Steep turf** (`slope_` in `land.js`). The aerial photo has few points per metre of height on a steep slope and smears downhill. Only its tone is kept there; clumps and shrubs are drawn from the side.
- **Contrast.** Morning light has less haze, a deeper blue, a darker print black (`negative.js`) and more local lift in the shade.
- **Clouds.** `cloudFilter` reads the sky map with a cubic kernel, `calm()` averages the 4 x 4 jitter tile of the banks with a rounded kernel. Neither shows grain or squares any more.
- **Leaves** let light through; broadleaf and scrub are duller, spruces can no longer turn yellow.
- **Nothing roots in the lanes** (`roadway.js`). The whole carriageway outside tunnels is cut out of the meadow map; tall herbs used to come up through bridge decks.
- **Shaders of the road ahead** are touched before they are needed (`thaw(road)`).
- `node tools/route.mjs` visits the whole pass and names the stations that stand out in cost, light or colour. `node tools/soak.mjs dist 30` drives for half an hour and reports memory, frame gaps and drift.

- **Colour was set by measurement.** In 60 photographs of the pass the sky has a hue of 214° and foliage 72° at a brightness of .36. The first Phase 12 pictures had 207°, 85° and .48. The film layers (`negative.js`), the sky filter and both sun tints were changed until they met. Asphalt lost most of its stains for the same reason.

### Blind judging

Three models (GPT, Gemini, Claude) scored 21 places and a 20 s clip of the live build and the new one, side by side, without knowing which was which, next to eight photographs of the pass. 9 means level with the best current racing games at maximum settings. Mean of the three in the last round:

| | Live | New |
|---|---:|---:|
| Car exterior | 7.0 | 7.8 |
| Cockpit and driver | 6.7 | 7.0 |
| Road and furniture | 6.2 | 6.8 |
| Rock nearby | 4.7 | 5.5 |
| Grass, flowers, shrubs | 5.7 | 6.0 |
| Trees and forest | 5.5 | 6.0 |
| Buildings and people | 5.3 | 5.7 |
| Mountains, sky, haze | 6.2 | 6.7 |
| Light and shadow | 6.0 | 6.8 |
| Colour and exposure | 5.8 | 6.7 |
| Image clarity | 6.2 | 6.7 |
| Motion | 6.0 | 6.7 |
| Photo mode | 6.5 | 7.5 |
| **Mean** | **6.0** | **6.6** |

All three preferred the new build. **The goal of 9 was not reached in any category.** After this round the last cloud squares, floating umbels, dense flowers and grey bumper trim were fixed; that version was not judged again.

What they still name: drawn-looking joints and creases in road cuts (worst at 14.3 km in evening light), smeared slopes around 14.8 km, bare lay-bys at 16.4 km, spruce branches like cards, shrubs dotted instead of in patches, stiff gloves, plain buildings and few people. Rock and vegetation need scanned geometry; shading alone will not carry them further.

### Measured on the final build

All on an M5 Pro in Chrome at 2560×1440, against the live build.

| | Live | New |
| --- | --- | --- |
| Frame at native size, builds in turns | 13.6 ms | 11.6 ms (2.0 ± 0.3 less) |
| Frame with reconstruction | 9.8 ms | 8.8 ms (1.0 ± 0.1 less) |

- **Whole route:** 133 places uphill, one every 125 m: median 10.4 ms, 95 % under 12.6 ms, worst 14.3 ms at 3310 m. No WebGL error.
- **Long drive:** 30 minutes, 44.8 km, turning at both ends (`tools/soak.mjs`, `FROM=` starts elsewhere). Clean JavaScript memory 146 MB at the start, 157 MB at the end and level from minute 10. Shaders constant at 206. No thermal limit. 60 Hz median throughout.
- **Late frames:** that drive had 2.5 % late frames, nearly all in two stretches while other programs were busy. `src/fit.js` had returned to full size and stayed there, because it judged a smaller picture by the average frame, which a 60 Hz screen hides. It now tries less than half the pixels and counts late frames. Beside a synthetic graphics load, late frames went from 11–34 % to 0–3 % once settled, with one short retry at 5–7 %. An 8-minute drive on the final build, on a busy Mac, had 0.4 %.
- **Checks:** all 29 pass on the final build.

## Phase 11 cinematic presentation

- **Colour as on film** (`src/negative.js`). The curve is a negative and its print: three layers that see a little of each other's light, hold each other back, lose colour in the dark and near white. It is worked out once per light into a table of 48 x 48 x 48 colours; the developer reads two texels. `grade` in `MOODS` still sets warmth, power and colour. It applies to driving, film and photos.
- **The lens** (`src/lens.js`), only in film and photos, never while driving. `stage.lens={mm,stop,focus,grain,spot,sharp,ev,reach}` switches it on, `null` off. Depth of field comes from focal length, f-stop and distance on a 36 mm frame; eight iris blades; barrel distortion, falling light and grain follow the lens.
- **Shutter** (`smear`, `Lens.drag`). A 180° shutter of at most 8.3 ms from the motion texture, with the largest movement of each tile, so blur reaches past the edge of what moves. What stands nearer smears over what lies behind, not the other way round.
- **Diffraction.** The star round the sun and the lamps is the power spectrum of the iris (`pattern()`), summed over 41 wavelengths. With only a few, the rays break into rainbow bars. Ghosts are pictures of the iris along the line through the middle of the frame.
- **Exposure.** Film and photos are metered on the car (`spot`), driving on the whole frame.
- **Detail follows the lens.** An 85 mm lens at 100 m must show grass that a driver 100 m away never sees. `lodShift` moves the point from which detail is measured towards the subject; `stage.eye` is the same on the CPU. In shaders, `(cameraPosition+lodShift)` is for detail and `cameraPosition` for fog, reflections and everything physical. It is zero while driving.
- **Photos** (`stage.plate`, `src/play/photo.js`). 96 to 440 exposures are summed in floating point before the film sees them. Each has another point of the pixel, of the iris, of the shutter time and of the sun's disc. A 3840 x 2160 picture took 5 s.
- **Turf on cut rock** hangs over the edge (`bankF` in `src/world/meadow.js`), and culvert outlets below the road are one piece bedded in the slope (`src/road/loose.js`).

Cost: driving is unchanged against phase 10 (native +0.16 ± 0.23 ms, reconstructed +0.02 ± 0.15 ms). Replays at 2560 x 1440 take 16 to 20 ms per picture, 17 to 22 before.

## Phase 10 atmosphere and living world

- **Cloud banks on the mountains** (`src/fx/banks.js`). 30 hand-placed banks on real ridges, each an elliptic box marched in 18 steps (11 when saving) at the size of the air pass. They know the height of the land (`survey`, one 1000 x 800 map drawn at load), lean on it, are lit by the sun and lie in the shadow of the mountains. Each mood has its own amount per bank. They are blended into the air before the picture is composed.
- **Their shadows** go into the free corner of the sky map (`BANK` in `src/fx/sky.js`); `cloudShade` reads them for all land, trees and the car together with those of the rolling sky.
- **Height in the sky.** `src/fx/air.js` works out the clear sky for an eye at 1150 m and at 2350 m and blends by the height of the camera: deeper blue at the pass.
- **Mirage.** The road writes how flat it is seen into alpha (1 to 2; below 1 it is shimmer). The develop pass then shows what stands above it. Only on sunlit dry asphalt seen at less than 0.7 degrees.
- **Specks in the air** (`src/fx/motes.js`): pollen, willowherb down and midges, bright against the sun, fading with speed.
- **Parked cars in the aerial photo** showed as black stains and false snow on the gravel lots. `survey` in `src/world/land.js` now holds level bare ground close to the tone around it.

Cost against phase 9, same run: native 9.36 to 9.71 ms (+0.35 ± 0.13), reconstructed 7.63 to 7.85 ms (+0.22 ± 0.07). Of this the banks are about 0.16 ms. Load time 5.73 to 5.80 s.

## Phase 9 cockpit and driver

- **Cloth** (`cabin/grain.js`, `cabin/light.js`). One small texture array holds leather, suede, knit and carpet, drawn at start-up. Kinds in `cloth` (`coach/packed.js`) carry their UV in centimetres along the surface, so a pebble is as large on the seat as on the door. `Kit.lay` measures them. Rows round a closed ring share one width, or the pattern shears into streaks.
- **Instrument glass** (`cabin/glass.js`). A clear cover over the dials, the map and the clock reflects the windows of the cabin through its coating. Prints and dust show in the sun.
- **Cabin light**. The sun's patch on dash and seats lights what faces it, and light from road and bonnet reaches pillars and roof.
- **Windscreen** (`screenVeil` in `finish.js`). The dash and, in tunnels, the dials reflect in it. It has a grey band, dots at the foot of the mirror, and haze with fine wiper arcs when the sun stands low ahead.
- **Screen-space bounce** no longer lights the dark cabin, which removed its blocky blue noise.
- **Driver** (`cabin/driver.js`, `cabin/gloves.js`). Elbows, chest and helmet hang on springs (`src/spring.js`) fed by the body's real motion. After three seconds of calm the hands sink a little on the rim.
- **Cockpit camera** (`seated` in `play/camera.js`). The seat follows heave, pitch, roll and the twist between the axles; the head follows the seat on a spine and a neck. The eyes hold the horizon, so the cabin moves and the road stays steady. The eye is placed along the car's own axes: before, it sat 8 cm too far forward on a climb of 8 %.

`node tools/bake-car.mjs` runs everything that depends on the car's geometry, in order. The search for panel gaps takes over a minute and is kept in `.tmp` until the body changes.

Cost against the build before, GPU free: .08 ± .05 ms native, .06 ± .04 ms reconstructed on average, about .15 ms in the cockpit. Absolute: 8.23 and 6.66 ms.

### Speed pass before it

- **Car far away** (`tools/far.mjs`, `far.bin`, `coach/far.js`). From outside, the car draws shorter index lists over the same points: about 190,000 triangles instead of 1.04 million. Near cameras, photos and dents use the full list. An earlier note here said fewer car triangles gain nothing. That was wrong.
- **Coloured rim line** (`finish.js`). It is drawn by radius and never thinner than about a pixel, so it stays whole when the camera swings.
- Against the build before: .47 ± .05 ms less native, .31 ± .05 ms less reconstructed. On a free GPU 7.98 and 6.53 ms, against targets of 8 and 6.5.

## Phase 8 GT3 exterior

- **Paint** (`finish.js`). Pigment is limited to what real paint reflects, so the clear coat reads as a layer above it. Metallic light comes from the flakes. Reflections are stronger towards the sky and lose their stepped edges.
- **Lamps**. The projector is traced through a thick lens to a shield, a chrome bowl and the matrix behind it. Daytime lights are collimators with a chip, brake lamps are single LED cups.
- **Heat**. Discs glow along a black-body ramp in rings and spots, and light the caliper. Very hot brakes smoke at low speed.
- **Tyres and body**. Stronger bulge, shear and lateral give under load. The body rocks on revs, trembles at idle, and the wheels lean with their travel.
- **Dirt and wear** (`fx/index.js`). Film from the wheels, sills and wake, wiped by the real path of the wipers, plus stone chips. Both grow with distance and are kept between visits (`coat`). **Garage → Wash the car** removes the dirt; chips stay.
- **Car edges** (`optical.js`, `integrate`). The outline of the body keeps its history on both sides, and so do gaps thinner than a pixel. Before, both lost it and stayed stepped.
- **Panels** (`tools/coach.mjs`, `blend`). Normals of the front corner panels meet halfway, which removes two hard breaks in the reflections.

Two rules for `finish.js`, both learned from crashes of the Metal compiler that WebGL reports only as an empty link error on some later program:

- Choose between textures with `mix`, never with a branch.
- After the chain of materials, test for several kinds with `among()`, a bit mask.

- The car's shadow comes from `shade.bin`: the body in 40,000 triangles, at most 2.2 mm off, written by `tools/shade.mjs`.
- Panel gaps are 3 mm wide, less than a pixel from a few metres. `tools/coach.mjs` stores the distance to the nearest gap or cord in the paint's UV and the shader draws the line from it. Run it again after a change to the panels.
- A gap is a darker shade of the paint, never black: `gapShade` in `finish.js`. Black lines make the car look drawn. Fillers and cords in a gap use the colour `shut` from `curves.js`, by which the shader knows them.
- `integrate` closes a single dark pixel amid even paint: panels with different points along a shared edge leave such holes.
- A thin cord across an unbroken panel gets no such line, as no paint point lies beside it. Give it a radius of at least 1.5 mm.

## Phase 7 asphalt and roadside

Phases 6 and 7 together add 0.15 ms (native) and 0.10 ms (reconstructed) at the six usual stations: 8.3 and 6.7 ms. Forest stretches take about 9 ms native. Absolute times moved by up to 30 % between runs; trust the differences.

A depth prepass for foliage was tried and dropped: it cost 0.46 ms. The second vertex pass outweighs what it saves in shading.

## Phase 4 global illumination and shadows

`node tools/light-probes.mjs [rays]` compiles `tools/pathtrace.cpp` and traces the light beside the road offline. The scene holds 2.5 million surveyed land triangles, the road, retaining walls, tunnel bores, buildings and 77,280 tree crowns. Ground reflectance comes from the aerial survey. Crowns are ellipsoids of thin foliage that light can enter and leave. Each path follows up to six surfaces and samples the morning sun, the evening sun and both skies. The default of 256 rays per probe takes about a minute on the M5 Pro. The shipped data used 640. `KEEP=1` repacks the last trace.

- **Adaptive probe field** (`src/world/probes.js`, `probes.bin`). 1,738 tiles of 32 m follow the road to about 40 m on each side. Each keeps probes 8, 4 or 2 m apart, whichever stays within .035 of the traced square root of light: 802, 343 and 593 tiles. That stores 219,210 of 452,942 traced probes. A probe holds the mean light of its surroundings, how much sky it sees, where that light comes from and the height of the ground. It lies in the unused corner of the cloud map, so no material needs another texture unit. Every material that calls `daylight()` reads it. It fades to the coarse land map 5–15 m above the ground, at the edge of the field and beyond 200–300 m.
- **Car probes** (`indirect.bin`, `indirect-evening.bin`) keep the previous layout of 24 directional samples per metre, now one file per sun. Golden hour previously used the morning sun. Their overall gain is tuned to the earlier brightness of the paint, not derived.
- **Contact-hardening shadows.** `nearShade()` estimates the distance to the blocker from depth comparisons at 1.5, 4, 8, 11 and 26 m and sizes a ten-tap disc from it. The measured 10–90% edge is 4 cm at the foot, limited by the 2.5 cm shadow texels, 11 cm at 20 m and 15 cm at 35 m. The search radius caps it there. A real sun gives about 22 cm at 35 m. The distant cascade keeps its fixed filter.
- **Screen-space bounce.** The lighting pass walks along a slice on both sides of a pixel and adds only what rises above the horizon found so far. The previous version took single samples without testing whether they were hidden. It sees only what is on screen and within about five metres.
- **Local exposure.** A guided filter at 80 × 45 separates large areas of light from detail. Shade opens by up to one stop and highlights drop by up to .4. The global meter is unchanged.

The path tracer omits vehicles, people, rails, signs and moving clouds, which are represented by a fixed 13% loss of sun. Probes cannot resolve shadows narrower than their spacing.

### Checks and measurements

- `node --test tools/checks/light-probes.mjs` compares the tracer with an analytic plane under two suns and with a white furnace, then checks atlas overlap, road coverage and shared tile edges.
- `node tools/checks/light.mjs` runs the shipped shaders on synthetic input: penumbra width, light leaks, banding, probe values read back from the GPU for both suns, and halos of the local exposure.
- Against the Phase 3 build at six stations, Phase 4 added .44 ± .16 ms native and .26 ± .16 ms reconstructed. Earlier figures of .08 to .29 came from a bench that favoured whichever page loaded last. Frame-to-frame brightness change stayed within 2.5% of Phase 3.
- Pacing on a shared machine is noisy, and the cause of the remaining late frames is not settled. Three alternating 36-second traced drives had 0, 0 and 5 intervals over 40 ms in this build, and 0, 10 and 3 in the Phase 3 build. A 72-second drive was once clean (17 ms at most) and once had 14, with other programs busy. Neither a stretch of road nor one renderer event explains them, and a resolution change normally costs 1 to 2 ms of page time. Load from other programs is the likely cause. Repeat the drive on an idle machine to be sure.
- `node tools/checks/stalls.mjs dist 72` prints what the renderer did around each late frame. Use it before blaming the route or the renderer.
- `node tools/checks/fallback.mjs` runs the game without full float targets. Chips with half-float targets only now get the complete HDR path. Without either, the picture is plain 8 bit: no probes, temporal history or local exposure, and no grass blades, whose height map needs signed values.
- `probes.bin` carries a fingerprint of the road, land, trees, houses, aerial colour and both suns. A unit test fails when any of them changes without a new trace.

## Phase 3 image quality and motion

The HDR resolver uses a centred 16-frame sample pattern. It reconstructs a sparse input with a tent filter and clips the previous colour in YCoCg. Depth, elapsed time, velocity and brightness changes control how much history survives. A camera cut, invalid projection or change of object discards the old sample before sharpening. A bounded directional filter restores fine contrast on the output grid.

Leaf cards encode their coverage in scene alpha. Stable needles can keep clipped history across jitter samples. Village cables use a projected ribbon that integrates their 13 mm diameter across each pixel. Their transparent edges follow the depth behind them.

The body and 21 moving parts share the existing HDR and motion buffers. Each marked rigid part carries an ID and a transform back to the last rendered pose. Glass and swept spokes preserve the underlying ID. Wheel angles advance between physics ticks without changing simulation state. Wind deformation and tyre flex still rely on history rejection.

Motion blur integrates linear light along screen-space motion over a centred 180° shutter, capped at 1/120 s. Depth and object tests limit bleeding across silhouettes. The filter samples up to 12 points along a span capped at 48 pixels at native 1080p. Spokes integrate their actual angular coverage over the same exposure. Hidden and off-screen colours are unavailable.

### Checks and measurements

Run `npm run build` first. The browser checks use the local production build.

- `node --test tools/checks/temporal-math.mjs` checks sample spacing, projection and exposure.
- `node tools/checks/object-motion.mjs` moves the steering wheel, replaces history with two extreme colours and tests a rotating camera cut. It also checks a 240 Hz render between physics steps with four different wheel speeds.
- `node tools/checks/motion.mjs` and `node tools/checks/coverage.mjs` test moving cameras and player coverage.
- `node tools/checks/temporal.mjs [build-directory]` samples 16 adjacent frame pairs at 351, 840 and 3480 m. It measures the mean absolute brightness difference in a fixed 1024 × 256 region before display sharpening and grain. The camera, simulation and wind clock stay fixed.
- `node tools/checks/refresh-cost.mjs dist <previous-build>` alternates builds at six stations. Each score is the mean of the six median batch times, including GPU completion.

On the M5 Pro with Chrome and ANGLE Metal, brightness change (× 255) fell from 0.687 to 0.564 at native 1080p and from 0.828 to 0.557 at 1398 pixels wide reconstructed to 1920. Adjacent-pixel contrast fell 2.8% and 3.1% respectively before display sharpening. In a separate paired run, frame cost rose from 8.63 to 8.79 ms native and from 6.77 to 6.95 ms reconstructed. These timings use the 120 Hz rendering policy and do not measure display refresh.

## Phase 2 rendering architecture

WebGL 2 still renders the game. WebGPU runs a separate visibility pass where available on high-refresh displays. This keeps the original materials, reflections, cockpit, shadows and temporal reconstruction working on the same device context. The game backs off the extra pass after missed deadlines. Use `?gpu=on` and `?gpu=off` for diagnostics.

- In `src/world/horizon.js` a compute pass selects 4 × 4 patches in two terrain rings. A single indexed indirect command draws the resulting list into a 192 × 108 depth target. Each patch uses 25 shared vertices and 32 triangles. Each coarse vertex uses the minimum height of its surrounding 16 cells.
- Maximum depth propagates through 4, 8, 16 and 32 pixel blocks. The query checks a padded projected bound and descends at partially covered edges. A hole in the depth image prevents a whole block from hiding geometry. Near objects bypass occlusion. The only readback is one bit per candidate plus the patch count. The renderer never waits for it. It rejects old results after 16 frames, 6 m of movement or a large change of direction.
- Dense ground and cockpit meshes use spatially sorted, bounded meshlets with up to 64 vertices and 96 triangles. The CPU tests parents before leaves. Adjacent runs share draw ranges. At most three ranges for each terrain tile and six for each cockpit component limit submission costs. The original geometry is restored after the main camera draw.
- High-refresh shading adapts diffuse lighting, occlusion and air sampling to depth variation, speed and screen position. At native 1080p the broad light buffer is 640 × 360 instead of 768 × 432 above 90 Hz. Smaller internal images use a smaller reduction. The car, instruments, material shaders and final output retain their own resolution. Photo mode keeps the original light grid.
- Prediction follows the route every 96 m in either direction and adjusts for speed and measured transfer time. The two finest survey layers can decode four future 512 × 512 pages in spare time. They occupy up to 4 MiB of decoded RGBA pixels outside the live atlas. The permanent coarse data remains available through network failures.

### WebGPU colour experiment

`node tools/checks/webgpu-terrain.mjs` builds an isolated test bundle with the same meshlet partitioner. It draws the full terrain survey to an offscreen 1080p colour target, then repeats using GPU frustum tests, index compaction and a single indexed indirect draw. It checks every coverage pixel in five views. It uses simple directional lighting, with no game materials, vehicle or post-processing.

On the M5 Pro, the test partitioned 2,524,593 triangles into 34,678 meshlets. Visible work ranged from 278,846 to 1,833,955 triangles. No coverage pixels differed. The resident vertex, index, compaction and bounds buffers totalled 79.3 MiB. The reference draws the entire survey, whereas the shipping game already uses tile culling and multiple detail levels. These triangle counts cannot predict a full-game speedup.

Including compaction and queue completion, the five-view mean was 0.378 ms for a direct draw and 0.428 ms for an indirect draw. Only the two views with the most rejected geometry were faster. The probe interleaves five batches of eight frames per path and takes each view’s median. The test bundle imports its own Three.js helpers, which can produce a duplicate-library warning confined to the test.

Keep the production colour path on WebGL 2 until a WebGPU material port matches the game's appearance and timings. In particular, the terrain depends on the streamed texture arrays, shadow samplers and per-pixel surface lighting. A hybrid colour pass would also need to share scene depth and motion with the temporal resolve.

### Phase 2 checks on Apple M5 Pro

A 72-second adaptive run on the 60 Hz test surface held 1440p output, with 36 camera switches and two tunnels. It averaged 59.59 FPS, with a 16.8 ms 99th percentile and eight intervals over 40 ms. The longest was 50.1 ms. The predictive cache supplied 22 previously decoded atlas tiles.

Five in-game views with WebGPU visibility and the same five with WebGL 2 alone matched the uncropped reference in every RGB pixel before temporal filtering. All five camera jumps discarded the previous visibility result.

Whole-game timings used the Phase 1 local build as the reference. Each number is the average of six station medians in milliseconds per frame, alternating which build renders first at each station. The second run reversed the initial page load order.

| First page loaded | Native Phase 1 | Native Phase 2 | Reconstructed Phase 1 | Reconstructed Phase 2 |
| --- | ---: | ---: | ---: | ---: |
| Phase 2 | 9.05 | 9.59 | 6.69 | 7.10 |
| Phase 1 | 15.44 | 13.99 | 12.68 | 15.29 |

Native results changed direction. Both reconstructed runs took longer. System load varied enough that these figures should not be used to predict a specific frame rate. Further profiling should isolate the cost of each path on a quiet machine before expanding the WebGPU port.

### Reproducing the checks

After `npm run build`, run the browser checks separately so they do not compete for GPU time.

- `node --test tools/checks/architecture.mjs` checks the grid, meshlets, oblique frusta and prediction.
- `node tools/checks/visibility.mjs` checks completed GPU work, stale results after cuts and the main scene with and without culling. Repeat with `GPU=off` for WebGL 2 alone.
- `FAST=1 node tools/checks/route-captures.mjs dist` captures the high-refresh light grid at six locations.
- `node tools/checks/endurance.mjs 2960` measures live frame intervals and counts pages that finished decoding before use.

## Measuring frame cost

Build with `npm run build`. Run each measurement on its own in a quiet session.

- `node tools/gpu-profile.mjs dist native.json` measures six chase and cockpit views at 1920 × 1080. Prefix with `SCALE=1` for 1398 × 787 reconstructed to 1080p. Use `FRAMES=60` for a longer sample.
- The report separates CPU submission, batches of 12 frames followed by a readback, whole-frame GPU queries and individual render passes. Each pass records its frame number, draw count and triangle count. The per-pass medians are conditional on that pass running. Compare render counts as well as time for intermittent work such as cloud tiles and reflections.
- Isolating a pass forces the GPU to finish work on its current attachment. This can change tile storage and scheduling on Apple Silicon. Never sum those timings. Missing, disjoint or expired timer samples are excluded. The batch timings still work without the timer extension.
- `node tools/checks/refresh-cost.mjs dist path/to/previous/dist` alternates builds in the same browser. Each station reports the median of nine batches per resolution under a fixed 120 Hz rendering policy. Use `node tools/checks/endurance.mjs 2960` for real callback intervals during a drive with adaptive resolution.

The main camera packs visible distant forest cells into one instanced draw. A visibility change updates the live prefix of each instance buffer. The original cells remain available for other views. The moving shadow pass traverses only the GT3. Four depth targets retain their depth precision and use R8 colour attachments, saving 72.3 MiB of logical texture storage at full size. This calculation excludes driver padding and compression.

Wind and camera parallax update every frame. The rolling sky generates at most 48 tiles per second and can defer work on a shadow refresh. A camera jump or lighting change can still require an immediate rebuild.

### Phase 1 measurements

On the M5 Pro in headless Chrome with ANGLE Metal, the six-view profile averaged 11.37 ms native and 8.69 ms reconstructed. These are averages of per-view median batch costs. Both exceed the 8 ms and 6.5 ms targets. Main scene submission fell from 524 to 469 draws per frame. At 840 m the distant forest went from 78 draws to one.

Two separate paired runs gave mixed native results (12.74 to 13.60 ms and 11.00 to 10.35 ms). Reconstruction improved in both (13.14 to 11.83 ms and 9.07 to 8.82 ms). Timing varies with machine load. The isolated main scene was the most expensive pass in all six views at both resolutions.

The 20-station survey identified the cockpit at 3,480 m and the road at 4,040 m as the two most expensive GPU samples. The adaptive predictor now checks the approach to 3,950–4,200 m in both directions. It can reduce the internal workload when there is little headroom.

Two 72-second adaptive runs after the predictor change averaged 59.71 and 59.89 FPS on a 60 Hz clock, with a 16.8 ms 99th percentile in both. Each crossed two tunnels and switched cameras 36 times. Both had eight intervals over 25 ms. One run had five stalls near 3.1 km with a maximum of 100 ms. The other peaked at 33.4 ms. Output height ranged down to 1,307 pixels on a 1,440-pixel surface. Neither run establishes sustained 120 Hz performance.

## Daylight and performance

The main scene uses WebGL 2. In HDR, sixteen jitter positions and the previous frame's depth, colour and motion reconstruct the output. The filter rejects history at the car silhouette and on moving highlights. Heat distortion over sunlit asphalt happens after reconstruction so it leaves no trail. The air and contact lighting passes cap their combined sample grid at about 0.52 megapixels.

[Fit](src/fit.js) budgets scene and output pixels separately. It looks up to 2.5 seconds ahead for expensive sections identified in the route profile. It also remembers sustained slowdowns in 200 m sectors separately for each direction. When near budget, it can lower the input by one step before entry. The frame-time controller handles the rest. The game draws at each browser refresh up to 240 Hz, carrying fractional frame time on faster panels. It automatically reconstructs up to 1.5 times the input width on large displays. Above 90 Hz it limits that ratio to 1.42 and spends less time on distant grass, reflections and low-frequency lighting. Photo mode locks resolution and restores full vegetation and shadows.

The car reads directional probes stored every metre at three lateral positions and two heights, looking left, right, forward and back, and interpolates them along and across the road. Everything else beside the road reads the adaptive probe field described under Phase 4. Direct sun, moving cloud shade and local reflections remain live.

The near shadow map reuses the scenery depth for up to 3 metres of movement or about 0.2 seconds at the target refresh rate, extending to 0.4 seconds at walking speed. Only the previous car footprint is restored from the cached depth between updates. Layer 7 draws the current car into that map every frame. The lowest resolutions use one near pass. A roof probe stores colour, depth and a separate origin per face. The paint shader corrects for depth, filters the reflected image over each pixel and broadens sun highlights on curved panels. A short ray against the previous frame adds reflections on paint and glass. Misses, camera cuts and low-budget frames use the probe. Brake heat, load, distance and tyre slip gradually change the wheels and lower body.

Near conifers share tapered branch meshes generated along their largest sprays. Low plants, exposed rock, roots, chalet details and loose shoulder stones switch detail with distance. The asphalt shader shifts the aggregate by its height under grazing light. The road surface and tyre contacts share the same small height variation. Rubber follows the recorded driving line. Filtered suspension movement and wind feed the camera.

The outer terrain tiles use the existing survey normals and heights to refine steep ridges. Shared interior edges gain a midpoint with a height correction capped at five metres. Boundaries are unchanged. The valley and slope surveys now share a moving 4 × 4 cache of 816 × 1184 pages with eight texels of overlap. Fifth-width base maps cover the entire pass while pages load. With RGBA8 and mip levels this allocation is about 96 MiB, down from 150 MiB. This estimate covers only these two surveys. Golden hour loads the low sun survey and sky separately on demand.

The build packs both collision surveys with meshoptimizer and verifies that decoding leaves every byte intact in the compression tests. Intermediate terrain indices stream in 1.5 km sectors. Coarse terrain stays resident during loads. Shader compilation overlaps scene assembly. Contact lighting and shafts reuse projected samples when the geometry still agrees. Fewer rays are cast at the screen edges during fast driving.

The main camera uses small groups of triangles for close terrain and the cockpit view. The groups share vertex buffers with the original meshes and keep separate, sorted indices. Their bounds include all three corners of every triangle. The renderer restores the full meshes before the reflection and shadow passes. Stream stones keep independent draw lists for the driver and the sun, with the waterline attached to the original instance.

Fine blades keep their root and tip positions as they lose intermediate bends. At high refresh the wide lighting pass uses one sample per 2.5 × 2.5 input pixels at 1080p. Shadows near the tyres stay sharp.

For replays, the director looks for inside viewpoints when the heading swings by more than 1.38 radians and checks each candidate against the recorded drive. Lens and photos: see phase 11. Driving uses no lens blur.

## Progressive scenery and driver feedback

The packaged build shows a low-resolution version of 26 maps first. It keeps full collision geometry and all contact data available at launch. After reveal, three loaders prioritize the current elevation, decode large payloads in a worker and promote at most one texture per animation frame. A missing upgrade leaves its starter map visible. The same texture objects feed daylight, mist and the cached lighting maps. The full package grew from 243.95 to 248.39 MB to include the starter images. The initial local HTTP resource payload fell from 155.13 to 95.85 MB. This counts encoded response bodies for requests started before the first playable frame, excluding the HTML navigation and HTTP headers.

The three camera rigs follow two distances along the road and converge on the nearer heading in tight bends. Settings → Camera motion reduces shake, roll, head travel, anticipation and lens movement. The road book traces altitude in the selected direction and shows the net height change of each stretch. The route and profile use the same metre stations as the tyres.

The tyres send contact-load-weighted combined slip to the front and rear sound filters and to the two controller motors. The recording ring stores both signals and the left-right load bias for replay. Reflected exhaust follows two probes along the road normal, interpolating the first rising terrain contact out to 80 metres. The audio mixer bounds and slews the delay. This approximates the surroundings without tracing a full acoustic scene.

## Daylight and geometry benchmark

Chrome on an M5 Pro, 26 December 2026. The baseline was the immediately preceding local build with automatic graphics. The camera test used the same six stations, times of day and fields of view. Total triangles submitted to the main camera fell from 18,084,462 to 16,402,060 (9.3%). This excludes shadow maps and reflections.

The separate timing test alternated builds at each location and reversed their order at the next location. It held the refresh policy at 120 Hz and measured the median of nine batches of 12 frames including GPU readback. The native run used 1920 × 1080. The reconstructed run used a 1398-pixel-wide scene and 1920 × 1080 output. Times are milliseconds per frame. GPU load varies between runs.

| Start (m) | Native before | Native after | Reconstructed before | Reconstructed after |
| ---: | ---: | ---: | ---: | ---: |
| 395 | 9.17 | 9.05 | 7.28 | 7.33 |
| 840 | 9.47 | 9.41 | 7.44 | 7.20 |
| 3480 | 11.13 | 10.37 | 8.17 | 7.80 |
| 5340 | 11.10 | 11.23 | 8.39 | 8.57 |
| 11000 | 10.23 | 9.81 | 8.12 | 7.78 |
| 14390 | 9.78 | 9.07 | 7.81 | 7.45 |
| **Mean** | **10.15** | **9.82** | **7.87** | **7.69** |

A separate 72-second adaptive run at 2560 × 1440 averaged 60.00 FPS on a 60 Hz browser clock through 2 tunnels and 36 camera changes. The 95th and 99th percentiles were 16.7 and 16.8 ms. Of 4,321 intervals, 0 exceeded 25 ms and the longest took 16.8 ms. The lowest output height was 1440 pixels. Sustained 120 or 240 FPS on a high-refresh display remains unverified.

## Earlier automatic graphics benchmark

Chrome on an M5 Pro, 26 December 2026. The test alternated the baseline (`2a0902b`) and updated build at each location, reversing the order at the next location. Both used a 120 Hz rendering policy, with native 1920 × 1080 and 1398 × 787 reconstructed to 1920 × 1080. Each number is the median frame time in milliseconds across nine batches of 12 frames, including a GPU readback per batch. These timings include other activity on the machine. They do not measure display refresh.

| Start (m) | Native before | Native after | Reconstructed before | Reconstructed after |
| ---: | ---: | ---: | ---: | ---: |
| 395 | 11.72 | 11.69 | 9.39 | 9.39 |
| 840 | 12.38 | 14.49 | 11.33 | 9.71 |
| 3480 | 18.03 | 12.97 | 12.64 | 9.98 |
| 5340 | 13.73 | 12.52 | 11.15 | 9.56 |
| 11000 | 12.24 | 10.38 | 9.24 | 8.47 |
| 14390 | 10.97 | 11.28 | 8.98 | 8.51 |
| **Mean** | **13.18** | **12.22** | **10.46** | **9.27** |

The 120 FPS budget is 8.33 ms. The interleaved run exceeded it in all six locations. Frame delivery on a physical high-refresh screen remains unverified.

In a separate 72-second adaptive drive from 2,960 m, Chrome delivered 59.49 FPS on its 60 Hz clock. Both p95 and p99 were 16.8 ms. Of 4,284 intervals, 27 exceeded 25 ms and the longest was 66.6 ms. The 2560 × 1440 test included 36 camera changes and two tunnels. Output height never dropped below 1307 pixels. Internal scene widths ranged from 1549 to 2560 pixels.

## Earlier local driving checks

The reference machine is an Apple M5 Pro running headless Chrome with Metal. In a continuous 72-second sample starting at 6,890 m with a 2560 × 1440 viewport, adaptive resolution, and 36 camera changes, the game averaged 59.64 FPS. The 95th and 99th percentiles were 16.7 and 16.8 ms. Sixteen frame gaps exceeded 25 ms and the longest was 83 ms. The output height reached a minimum of 1307 pixels. These are frame intervals measured by requestAnimationFrame. The slower rendering budgets in the simulator are synthetic.

A second route started at 2,960 m and crossed the forest and two tunnels. On this route the 72-second sample improved from 59.28 to 59.77 FPS after moving payload decoding off the main thread and preparing the rear view at launch. Frame intervals above 25 ms fell from 14 to 8. The maximum fell from 367 to 67 ms. The 99th percentile stayed at 16.8 ms. Output height reached a minimum of 1181 pixels in both runs. These are individual runs with adaptive settings, so they cannot isolate the effect of either change.

The automated pilot finished both directions without wall strikes. A separate level-track test stopped from 100 km/h in 33.06 m with keyboard controls and 32.28 m with analog inputs. Both recovered from a handbrake slide after 26 simulation ticks of driver reaction delay. Five stereo renders of the game mixer had no silent 1/120-second blocks and the largest sampled absolute amplitude was 0.924. These measurements do not establish controller feel or listening quality.

### Earlier rendering baseline

Headless Chrome on Apple M5 Pro with Metal, recorded on 26 December 2026. The packaged site shrank from 299.56 to 243.95 MB. Twenty fixed 1080p stations averaged 3.21 million submitted triangles before and 2.77 million afterwards. Draw calls increased from 463 to 473. Both profiles wait for the GPU planting mask. Earlier counts taken before that mask settled included plants later discarded. Browser GPU timers were unavailable. Blocking readbacks include CPU work and synchronization.

Six adaptive 4.8-second driving samples at a 2560 × 1440 viewport averaged 58.7 FPS before and 60.0 FPS after. Frames over 25 ms fell from 11 to zero. The final run delivered 1,728 frames with 1440p output and a 95th percentile frame time of at most 16.8 ms in each view. The scene was rendered at lower resolution, between 1713 and 2087 pixels wide at the sample endpoints. Another run before the mirror correction also reached 60 FPS, with output height ranging from 1181 to 1440 pixels. Results depend on the startup calibration and system load. These short samples do not establish native 1440p performance or a guaranteed frame rate.

The temporal pass reads the GT3's actual opaque coverage from negative alpha in the floating-point scene buffer. Sunlit road heat uses alpha above one. Windows blend over the underlying surface. This keeps road texture moving underneath the bumper when the suspension pitches or the road slopes. At 395, 840, 5340 and 14390 metres, three sampled frames per resolution had no player motion outside the visible car in the tested strip of road. The coverage test allows two input texels around the silhouette for jitter and foreground depth selection. The mirrors share the material uniforms but use their own opaque shader variant. In their foreground atlas alpha marks coverage for compositing the road behind the wing.

The indirect-light pass samples the current scene when history is invalid, when the old coordinate is outside the viewport or when the surface is within 2.5 m of the camera. This prevents a bright exterior frame from illuminating the first cockpit view. The camera-cut test compares the bottom-left 50% by 45% of the picture in the first eight cockpit frames. The largest change fell from 58.91 to 0.92 grayscale levels at native resolution and from 60.01 to 1.01 with reconstruction.

## Optional rendering paths

- On displays above 90 Hz, secure contexts with WebGPU try an auxiliary depth pass and suspend it for five seconds after missed deadlines. It compacts 32 m and 64 m terrain cells into two indirect draws and tests terrain tiles and forest stands against 24 × 14 and 48 × 27 maximum-depth grids and a 192 × 108 depth map. WebGL draws the final scene. Stale results, unsupported devices and device loss fall back to frustum checks. Use `?gpu=off` to isolate the fallback in tests.
- Add `?bc1=off` to compare uncompressed surface textures. On S3TC devices, production loads precomputed KTX2 containers with BC1 mip chains for timber, roofing and concrete. A worker compresses six other opaque maps, or all nine during development. Unsupported browsers keep the original textures.
- Add `?msaa=on` to combine multisampling with temporal reconstruction. Devices without HDR use multisampling by default.

## Rebuilding and checking

- Run `node --test tools/checks/refresh.mjs` to verify frame scheduling with synthetic 30–480 Hz timestamps. After building, `node tools/checks/refresh-cost.mjs dist` measures six views with a 120 Hz rendering budget. Each result contains input width, output width, median milliseconds per frame including GPU readback, and triangle count. This measures rendering cost independently of display refresh. Add a second build directory to alternate the builds at each location. Use `node tools/checks/endurance.mjs 2960` for actual browser frame delivery. Run `node tools/checks/drive-detail.mjs` to compare incremental and full shadow restores, check the hot brakes and verify replay overlooks in both directions.

- Run `node tools/checks/delivery.mjs dist` for a cold, nested HTTP launch. Set `STATIC_PORT` to an unused port. Run `node tools/checks/endurance.mjs 2960` for an uninterrupted 72-second drive. Avoid concurrent browser workloads during pacing tests.
- Run `node tools/checks/sequences.mjs` to save consecutive native and reconstructed frames, including a tunnel exit, reverse hairpin, braking and camera changes. For a quick regression run, use `CUTS=1 node tools/checks/sequences.mjs && node tools/checks/cut-light.mjs` to test the first eight cockpit frames in both modes. Run `node tools/checks/experience.mjs` and `SMALL=1 node tools/checks/experience.mjs .tmp/phone` for input, menu, sound and arrival checks.
- Run `node tools/checks/road-test.mjs` for telemetry, full-route physics runs and stereo WAV files. Run `node --test tools/checks/feedback.mjs` for camera, terrain probe and vibration tests.

- After changing the scans, run `node tools/outcrops.mjs path/to/folder`. Put the two 1K glTF files, their referenced binary meshes and all four 1K diffuse JPEGs together in that folder. See the [credits](README.md) for sources.
- Run `node --test tools/checks/{alpine,compression,forest,clusters,light-probes}.mjs` to check the cache, light probes, scan atlas, compressed mip sizes, camera culling and resolution prediction.
- Run `node tools/checks/route-captures.mjs dist` for six deterministic 1080p captures and diagnostics. Use `OPTIONS="?gpu=on"` to require the WebGPU depth pass. Run `node tools/checks/experience.mjs` to check acceleration, audio output, rewind, all three pause tabs and resume.
- Run `node tools/checks/motion.mjs` for camera cuts, blur, reflections and motion continuity in all three views. Run `node tools/checks/mirrors.mjs` to verify foreground opacity at the forest and Steingletscher. Run `node tools/checks/coverage.mjs` on an HDR device to check the bumper and the road behind it at native 1080p and a reconstructed 1440p.
- Run `node tools/pass-profile.mjs dist` for 20 fixed 1080p samples in Chrome. CPU measures submission including simulation. Synced time includes a blocking pixel read. GPU time is null when timer queries are unavailable or invalid.

- After changing the road, land or building surveys, run `node tools/pass-light.mjs` to rebuild the conservative terrain heights and trace the light probes again. Run `node tools/light-probes.mjs` alone after changing the colour or direction of a sun in `src/fx/mood.js`.
- After repacking the aerial surveys, run `node tools/survey-index.mjs`. For new valley or slope JPEGs run `bash tools/terrain-mips.sh` using the project’s Sharp dependency.
- After `npm run build`, run `node tools/checks/quality.mjs` for resolution, streaming and daylight checks. Run `node tools/checks/rendering.mjs` for six fixed-resolution drives or `OPTIONS="?gpu=on" node tools/checks/rendering.mjs hybrid` to test the WebGPU depth pass. Set `SIZE=2560x1440` for a larger viewport and add `ADAPTIVE=1` to allow resolution changes. Each starts its own local server. Set `STATIC_PORT` to use a free port. Each sample lasts 2.4 seconds by default. Set `SAMPLE_MS=4800` for longer drives, or `CAR_URL` to run a saved build under the same conditions.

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
| Film | A negative and its print, `src/negative.js`, with a grade per time of day: `grade` in `MOODS`. |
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
| `car.paint(hex, metal?)`, `car.rims(hex)`, `car.plate(text)` | At any time. |
| `new Stance()`, `update(car, dt)` | `pitch roll bob` to add to the body, `wheel[0..3]` in metres: front left, front right, rear left, rear right. Reads `ax ay hop landing under away rough`. |
| `actor.tape`, `actor.playback` | Set by `Tape.actor`. With them `stage.fx` rebuilds the air for the moment shown. Without `tape` it behaves as before. |
| `stage.moods.prepare()` | Paints the skies of the other moods ahead. Runs by itself 4 s after the title. |
| `(stage.warm \|\|= []).push(on => …)` | Shown once behind the title, so the first use is ready. |

## For shaders

`common` in `graphics.js` is shared by everything. `sparkle(p, n, toEye, d)` gives single snow crystals, `snowSun()` the sun as snow shows it: white with a warm touch by day. Colours of the sun go through `sunLight()`, of the sky through `skyLight()`. The land shader uses all 16 samplers, so `common` must not get another one. The scene is stored as the square root of light and becomes light in `develop`.

Baked data: `tools/evening.py` writes the evening relief, `tools/shade.mjs` the light body for the car's shadow.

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
