# Light, car and effects in version 2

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
