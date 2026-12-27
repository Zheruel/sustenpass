# Sustenpass audio

## GT3 drive

The WAVs named here are not in the repository; the tools below write them to `reports/sound/`. Play the same 60 seconds outside (`reports/sound/gt3-drive.wav`) and in the cabin (`reports/sound/gt3-cabin.wav`). Both are 48 kHz stereo WAVs at game levels. The long holds (`reports/sound/holds.wav`) last 20 seconds each. Alpine (`reports/sound/alpine.wav`) includes two tunnel entries.

| Seconds | What to listen for |
|---|---|
| 0–4.7 | Starter, flare and settling idle |
| 4.7–18.7 | Full throttle through first to fifth |
| 18.7–24 | Lift, hard braking, two downshifts, then 80 km/h |
| 24–37 | Pilot braking into a Sustenpass hairpin, two blips, exit in first and upshifts |
| 37–55 | Controlled holds at 3,000, 5,000, 7,500 and 8,800 rpm |
| 55–60 | First gear against the limiter, lift and brake |

The reel samples the 120 Hz vehicle model at 75 Hz. The holds specify shaft speed directly. Short fades at 24 and 37 seconds mark edits between independent drives. There is a final fade to silence. The game has no such edits.

## What plays

Porsche AG and Akrapovič recordings supply 323.237 seconds after merging overlapping time ranges within each master. The cuts total 326.882 seconds. The 992 and 992.2 supply the engine voice. The 991.2 supplies five short exhaust pops. No generated audio was added.

| Material | Takes | Seconds |
|---|---:|---:|
| Start / idle | 1 / 3 | 4.660 / 5.920 |
| Power / light load / coast | 36 / 12 / 19 | 94.140 / 42.830 / 50.640 |
| Onboard power / braking | 13 / 13 | 58.020 / 17.750 |
| Sustained high gears | 4 | 35.640 |
| Upshifts, exterior / onboard | 11 / 12 | 3.103 / 3.399 |
| Downshifts, exterior / onboard | 13 / 11 | 4.237 / 3.883 |
| Passing air / snaps / exhaust pops | 1 / 4 / 5 | 1.540 / 0.536 / 0.584 |

The packer follows the six-cylinder firing frequency and related harmonics, refines the pitch from phase, then stores a speed measurement every 10 ms. Slow level matching and broad EQ relative to crank speed bring microphones closer in colour. The high-gear recordings retain the low engine orders. Two brief road bumps are attenuated against the surrounding 0.6 seconds of sound. The longest continuous take runs 23 seconds.

A playback head follows one recording at a time. It looks ahead for a suitable speed and slope, favours the current microphone and picks a point within the usable speed range. A waveform search over 720° aligns the next take. Both heads follow the same shaft during a short crossfade. Pedal position controls level immediately and chooses power, part load or coast. Light load and sustained notes retain small variations in pitch, grain and level. The starter, flare, first uneven firings and settling idle are one continuous take.

Each gear change briefly takes over the engine channel. The player chooses a real shift by rpm, ratio, source, view and recent use. Load and braking also set its level. The recording carries the clutch exchange or throttle blip. From a measured point near clutch engagement or the top of a blip, the player brings the tail to the current wheel-driven pitch. Each limiter cut comes from the vehicle model. The player follows its speed drop with a small additional dip and recovery. The sharper edge dies first while low exhaust pressure carries through the gap. A cut no longer starts a pop sample. There is no verified sustained limiter recording.

The cabin favours onboard takes at high revs. The hood favours road footage. At other speeds the views share takes with different filtering. On approach the intake faces the listener. Air from a real pass peaks near the crossing, then the rear exhaust comes forward. The pass recording has its pitched partials reduced so the moving engine sets the Doppler pitch. The tunnel receives continuous audio and the eight delay lines decay through lift-off. This shared space also receives a little of the road mix. The tyre recordings and pitch keys are byte-identical to R5.

Muting the old fixed resonators and the synthetic layer separately and together left the old periodic buzz audible. Both are out of the running engine mix. The old synth is a fallback during the first download or if it fails. A small PCM set plays independently while a worker unpacks the extended bank. The browser decodes mono 192 kb/s MP3 at 48 kHz. A sync pulse outside all takes measures decoder delay. Conversion runs in chunks before the PCM buffer transfers to the worklet. No MP3 support leaves the PCM set playable.

## Listening test

Each trio matches duration and integrated loudness in mono, with a common gain reduction if any member would peak above 0.87. The game versions use identical control traces. I shuffled each trio, listened and recorded scores before opening the key. I knew the source recordings and could recognise some examples. These are development scores out of ten. A separate listener rated R5 at 6.8 and the same real references at 8.4 in an earlier test. That listener has yet to judge R6.

| Scene | R5 | R6 | Unused real take | Remaining difference |
|---|---:|---:|---:|---|
| 3,000 rpm | 7.0 | 7.3 | 8.2 | A faint recurring swell under the bass |
| 5,000 rpm | 6.9 | 7.2 | 8.4 | The note sits at one load for longer |
| 7,500 rpm | 6.7 | 7.6 | 8.4 | Less variation in the rasp |
| 8,800 rpm | 6.3 | 7.1 | 8.3 | Traces of the road in the long sixth-gear take |
| Pull and upshift | 6.5 | 7.6 | 8.7 | Less bite at re-engagement |
| Lift and downshift | 6.3 | 7.1 | 8.0 | The blips are short and the coast is smooth |
| Limiter | 4.7 | 5.8 | 7.8 | The regular cut pattern still sounds like flutter |
| Start and idle | 7.3 | 7.8 | 8.7 | Shorter cranking, less clatter at idle |
| Cabin | 6.6 | 7.1 | 8.8 | A shift can still change microphone colour |
| Hood | 7.5 | 7.5 | 7.3 | The harder note comes in abruptly |
| Roadside pass | 7.0 | 8.0 | 9.0 | The fixed test drive lacks the real driver's changes of load |
| Tunnel | 6.9 | 7.2 | 8.3 | Less depth after the lift |
| **Mean** | **6.64** | **7.28** | **8.33** | |

The real takes are different drives. Three are proxies. The limiter clip has a brief interruption near redline, the hood clip is a road pull and the tunnel clip is a reverberant exterior pass. There was no verified sustained limiter, bonnet microphone or matched tunnel recording. Start temperature is unknown. A listener can still tell the game from a real capture. Random joins remove a fixed loop period but cannot guarantee that no recognisable detail repeats in 20 seconds.

The matched trios contain R5, R6 and the unused real take for each scene. The original listening references, R5 backup and R4 backup stay local. The development clips and masters are excluded from the build.

## Blind test of the whole mix

A fresh listener compared recorded drives of the live version (commit 2a0902b) and this one without knowing which was which, and preferred this one.

| | Live | Now |
|---|---:|---:|
| Engine | 6.5 | 7.0 |
| Shifts | 5.0 | 7.0 |
| Satisfaction | 6.5 | 7.5 |
| Tyres and road | 6.0 | 5.0 |
| Impacts | 5.0 | 4.5 |
| Surroundings | 5.5 | 6.5 |
| Mix | 6.0 | 7.0 |
| Artefacts | 5.0 | 6.0 |

Road and impacts had been mixed too low. `src/engine.js` now plays them louder (tyre seams, bed and rough road 1.35 to 1.95, contacts 1.45). `node tools/sound-verify.mjs` passes with the new levels. That change has not been judged again.

## Checks and rebuilding

These checks used the isolated R6 engine with the R5 field bank. Recheck the combined worklet after merging any other audio changes.

- `node tools/sound-bench.mjs` measured **14.77 ms/s**, median of seven warmed runs at 48 kHz. The range was 14.71 to 15.57 ms/s.
- `node tools/sound-verify.mjs` checks indexing, shift timing markers, live bank installation, fallback, limiter recovery, approach, view changes and resets. The engine gain rose by 3.5 dB in 9, 8 and 7 ms of rendered sound at 44.1, 48 and 96 kHz. This excludes the frame, device and output buffers.
- On both drives over 99% of main playback speed measurements above idle and outside shifts were within 6.6% of the master. The 95th percentile correction was 6.0% outside and 5.7% inside. Real idle is around 770 rpm, so 950 rpm in the game needs about 22% correction. Transitions and recorded shifts can also exceed 6%.
- The isolated Chrome production build passed `node tools/check-audio.mjs` with 94 additional takes and 0 silent readings out of 208. `node tools/hear.mjs` passed start, reset, menu, replay at 1×, ½× and ¼×, visibility and single-output checks.
- Separate smoke tests played both banks in headless Firefox and WebKit with AudioWorklet and in Chrome with workers and AudioWorklet disabled. The Safari application itself was not tested.
- A 4× oversampled peak scan found no clipping in 12 mixes. The highest peak was −1.06 dBTP. The exterior drive peaked at −1.47 dBTP and the cabin at −1.71 dBTP.
- Engine download including scripts, indices and base64 is **13,173,426 bytes**. The PCM file uses 3,017,591 bytes and the extended file 10,155,835 bytes.

Run `node tools/sound-reel.mjs gt3-drive gt3-cabin holds` with FFmpeg on the path. Set `MIX` for another output directory. Add `--r4` to use the backup, `--core` to exercise PCM alone, or `--trace` to save the control trace. The full reel accepts `--voices` with node-web-audio-api 2.3.0 installed. OFFLINE_AUDIO can point at its index.js.

To rebuild the engine bank, decode each master below with FFmpeg to a 48 kHz PCM WAV in `.tmp/sound/gt3/` using the input name in the first column. Keep the existing `public/sound/gt3.js` for the tyre PCM. Remove the corresponding cached NumPy pitch trace if replacing a source. Run `python3 src/sound/gt3.py` from the project root with NumPy, SciPy, SoundFile and FFmpeg. It writes both banks and a local cut list.

YouTube audio for VKZ1o4m2iuE, yfeK0w19sAI, f1dxAIMaVwo and NawUsCKVqtE and the Rennlist cold-start thread 1270617 returned HTTP 403. Reddit yielded no usable media. None is used.

## GT3 sources

For every GT3 master and listening reference below, **all rights with the author**. The links identify the source recordings. No open licence or redistribution permission was established. The bank includes stock and aftermarket exhausts. The camera view in the footage does not establish microphone placement.

| Input | Author | Recording | Unique seconds |
|---|---|---|---:|
| 173346 | Porsche AG | [992 driving footage](https://newstv.porsche.com/en/article/173346.html) · [master](https://newstv.porsche.com/porschevideos/173346_en_1500000.mp4) | 47.741 |
| 213735 | Porsche AG | [992 Manthey Performance Kit](https://newstv.porsche.com/en/article/213735.html) · [master](https://newstv.porsche.com/porschevideos/213735_en_3000000.mp4) | 42.348 |
| 298509 | Porsche AG | [992.2 Weissach package](https://newstv.porsche.com/en/article/298509.html) · [master](https://newstv.porsche.com/porschevideos/298509_en_1500000.mp4) | 43.090 |
| a0 | Akrapovič | [992 Slip-On Race Line](https://www.akrapovic.com/en/car/product/21563?brandId=15&modelId=1212&yearId=7530) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/21563/0fb06388-11cb-4a76-8905-f194df5b30ae.wav) | 15.770 |
| a1 | Akrapovič | [992 stock](https://www.akrapovic.com/en/car/product/21563?brandId=15&modelId=1212&yearId=7530) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/21563/43486d5b-ee61-41c7-902d-d1235cd7914f.wav) | 18.048 |
| a2 | Akrapovič | [992.2 Slip-On Race Line](https://www.akrapovic.com/en/car/product/22593?brandId=15&modelId=1420&yearId=8352) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/22593/f1c4b97c-1032-42d9-bfd7-9bbabab2d565.wav) | 17.966 |
| a3 | Akrapovič | [992.2 stock](https://www.akrapovic.com/en/car/product/22593?brandId=15&modelId=1420&yearId=8352) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/22593/398ea7c7-9249-4539-83cf-ff453c0c3ed0.wav) | 28.763 |
| a5 | Akrapovič | [992 Evolution Exhaust System](https://www.akrapovic.com/en/car/product/21566?brandId=15&modelId=1212&yearId=7530) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/21566/85dd56bd-5a64-4456-bca2-9882de377e5d.wav) | 13.353 |
| a9 | Akrapovič | [991.2 Slip-On](https://www.akrapovic.com/en/car/product/20578?brandId=15&modelId=948&yearId=5458) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/20578/616a56d9-d488-4aa2-9a1d-d685f14ea010.mp3) | 0.584 |
| lap | Porsche AG | [992 Nürburgring onboard](https://newstv.porsche.com/en/article/173330.html) · [master](https://newstv.porsche.com/porschevideos/173330_en_3000000.mp4) | 70.324 |
| tour | Porsche AG | [992.2 Touring package](https://newstv.porsche.com/en/article/298510.html) · [master](https://newstv.porsche.com/porschevideos/298510_en_3000000.mp4) | 25.250 |

### Exact cuts

Seconds from the beginning of each linked master, start inclusive and end exclusive. The same instant can supply a continuous take and a separate transient. Steady denotes sustained high gears, roll light load, trail in-car braking and rush the broadband air at the crossing. Spit is the high-passed crackle after a free rev.

| Input | Use | Intervals in seconds |
|---|---|---|
| 173346 | roll | 20.640–24.240, 201.240–204.020, 204.680–206.690, 209.380–213.170 |
| 173346 | power | 24.550–26.530, 28.410–30.890, 41.240–42.510, 42.760–46.140, 46.410–49.280, 131.790–134.530, 134.930–136.990, 141.250–144.350, 217.120–219.390, 219.810–222.390 |
| 173346 | up | 26.515–26.780, 51.890–52.170 |
| 173346 | snap | 51.937–52.065, 62.550–62.720, 178.740–178.875, 208.537–208.640 |
| 173346 | steady | 81.910–84.760, 85.140–88.310 |
| 173346 | rush | 106.600–108.140 |
| 173346 | coast | 206.880–208.260, 208.660–209.530 |
| 173346 | down | 208.304–208.628 |
| 213735 | cabin | 8.720–12.160, 17.390–19.870, 20.370–24.900, 64.730–70.530, 86.440–89.490, 201.000–205.610, 377.150–383.980 |
| 213735 | insideUp | 16.966–17.231, 20.012–20.250, 49.568–49.819, 115.531–115.818, 164.211–164.458 |
| 213735 | trail | 37.600–39.770, 84.170–86.030, 149.840–151.570, 314.190–315.690, 409.430–412.490 |
| 298509 | power | 11.120–12.490, 70.910–78.170, 78.600–81.150, 130.500–133.760, 134.120–137.070, 160.270–162.040, 233.770–235.380 |
| 298509 | roll | 60.950–63.670, 149.690–154.310, 155.270–159.990, 235.730–240.040, 242.760–245.870, 256.200–259.040 |
| a0 | power | 17.080–18.060, 18.160–21.640, 22.060–24.020 |
| a0 | up | 21.830–22.140, 24.048–24.316 |
| a0 | coast | 25.380–27.640, 28.080–30.340, 30.930–34.580 |
| a0 | down | 27.730–28.029, 30.415–30.798 |
| a1 | power | 13.020–14.160, 14.230–17.710, 18.010–19.930 |
| a1 | up | 17.772–18.076, 19.958–20.213 |
| a1 | coast | 21.230–24.700, 25.150–28.880, 29.360–32.530 |
| a1 | down | 24.769–25.105, 28.957–29.266 |
| a2 | power | 10.010–12.320, 12.650–14.320, 14.620–17.370 |
| a2 | up | 14.405–14.695, 17.383–17.643 |
| a2 | coast | 18.550–21.180, 21.660–24.460, 24.950–27.720, 28.150–29.740 |
| a2 | down | 21.299–21.638, 24.586–24.904, 27.786–28.100 |
| a3 | start | 0.160–4.820 |
| a3 | idle | 2.050–4.820, 9.940–11.390, 35.170–36.870 |
| a3 | power | 11.890–14.560, 14.840–16.260, 16.520–19.350, 19.640–20.510 |
| a3 | up | 14.635–14.940, 16.323–16.600, 19.421–19.710 |
| a3 | coast | 20.990–24.710, 25.150–26.650, 27.180–31.030, 31.460–33.960 |
| a3 | down | 24.786–25.122, 26.759–27.100, 31.096–31.391 |
| a5 | power | 16.520–18.980, 19.330–21.110 |
| a5 | coast | 22.830–26.290, 26.860–28.630, 29.270–32.530 |
| a5 | down | 26.450–26.762, 28.959–29.290 |
| a9 | spit | 3.053–3.180, 3.763–3.876, 4.209–4.320, 4.360–4.487, 4.522–4.628 |
| lap | insideDown | 24.955–25.308, 26.236–26.589, 42.108–42.461, 43.424–43.777, 95.744–96.097, 96.650–97.003, 119.410–119.763, 152.654–153.007, 171.540–171.893, 206.360–206.713, 207.305–207.658 |
| lap | trail | 25.360–26.100, 26.600–27.430, 41.340–41.980, 42.630–43.260, 56.100–57.580, 97.130–98.420, 185.040–185.860, 329.240–330.240 |
| lap | insideUp | 29.551–29.836, 33.061–33.315, 62.460–62.744, 129.148–129.472, 155.546–155.855, 219.916–220.240, 400.917–401.248 |
| lap | cabin | 29.970–32.870, 35.890–39.450, 58.210–62.260, 76.250–82.490, 214.910–219.750, 395.000–400.690 |
| lap | steady | 230.180–236.800, 401.390–424.390 |
| tour | power | 67.600–72.890, 116.380–119.680, 126.660–132.730, 157.730–159.990 |
| tour | roll | 75.350–78.720, 120.100–125.060 |

### Listening references

These files stay in the local reference folder. No excerpts from these masters are in the bank. Scene names match the WAV filenames. The 991.2 stock and Slip-On takes are separate recordings.

| Scene | Author | Recording | Seconds |
|---|---|---|---|
| low | Porsche AG | [911 GT3 with Touring Package](https://newstv.porsche.com/en/article/305500.html) · [master](https://newstv.porsche.com/porschevideos/305500_en_3000000.mp4) | 249.860–254.760 |
| mid | Porsche AG | [911 GT3 with Touring Package](https://newstv.porsche.com/en/article/305321.html) · [master](https://newstv.porsche.com/porschevideos/305321_en_3000000.mp4) | 290.190–292.790 |
| upper | Porsche AG | [992.2 Nürburgring onboard](https://newstv.porsche.com/en/article/312184.html) · [master](https://newstv.porsche.com/porschevideos/312184_en_3000000.mp4) | 394.030–399.630 |
| high | Porsche AG | [992.2 Nürburgring onboard](https://newstv.porsche.com/en/article/312184.html) · [master](https://newstv.porsche.com/porschevideos/312184_en_3000000.mp4) | 222.140–228.240 |
| pull | Akrapovič | [991.2 stock](https://www.akrapovic.com/en/car/product/20578?brandId=15&modelId=948&yearId=5458) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/20578/019b0531-dfbc-4908-afc3-40bcf21d1234.mp3) | 7.400–14.000 |
| lift | Akrapovič | [992.2 Evolution Line](https://www.akrapovic.com/en/car/product/22595?brandId=15&modelId=1420&yearId=8352) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/22595/26b1021c-3833-4220-b93d-68ed4bbc3a48.wav) | 21.540–26.860 |
| limiter | Porsche AG | [911 GT3 with Weissach Package](https://newstv.porsche.com/en/article/305967.html) · [master](https://newstv.porsche.com/porschevideos/305967_en_3000000.mp4) | 277.880–279.960 |
| start | Akrapovič | [991.2 stock](https://www.akrapovic.com/en/car/product/20578?brandId=15&modelId=948&yearId=5458) · [master](https://d1sfhav1wboke3.azureedge.net/ImageServer/Apim2Media/Documents/20578/019b0531-dfbc-4908-afc3-40bcf21d1234.mp3) | 0.000–3.200 |
| cabin | Porsche AG | [992.2 Manthey Kit onboard](https://newstv.porsche.com/en/article/327921.html) · [master](https://newstv.porsche.com/porschevideos/327921_en_3000000.mp4) | 197.570–203.590 |
| hood | Porsche AG | [911 GT3 with Touring Package](https://newstv.porsche.com/en/article/305322.html) · [master](https://newstv.porsche.com/porschevideos/305322_en_3000000.mp4) | 55.670–60.650 |
| pass | Porsche AG | [GT3 engine sound](https://a2.storyblok.com/f/322327/901a352a44/911-gt3-enginesound.mp3) | 3.000–9.660 |
| tunnel | Porsche AG | [911 GT3](https://newstv.porsche.com/en/article/305256.html) · [master](https://newstv.porsche.com/porschevideos/305256_en_3000000.mp4) | 140.050–144.810 |

## Field recordings and controls

Compare the first version (`reports/sound/before.wav`) and the current drive (`reports/sound/after.wav`) at the same volume. The exterior starts at 0 seconds, the cabin at 28 and the roadside pass at 56. Play the loaded impacts (`reports/sound/loaded.wav`), road surfaces (`reports/sound/surfaces.wav`), pasture (`reports/sound/pasture.wav`) and water (`reports/sound/water.wav`) next. Files ending in `-solo.wav` in the reel folder (`reports/sound/`) isolate the relevant layer. Birds, insects and bells share the pasture scene. The brook and falls share the water scene.

Run `node tools/sound-reel.mjs --voices` with FFmpeg and node-web-audio-api 2.3.0 installed. Set OFFLINE_AUDIO to the module's index.js if installed elsewhere. Omit `--voices` to skip Web Audio cues. The local snapshot in `.tmp/sound/before` supports `--before`. The current bank loads in the background. The game prepares short Web Audio clips on load and leaves continuous driving sounds to the worklet.

In the last test I compared two candidate banks against the preceding version with the same R6 engine. I then listened to 20 shuffled, loudness-matched A/B pairs including unchanged controls, followed by the unnormalized mixes. The local pairs are in `.tmp/sound/last/finalpairs` and the key is in `.tmp/sound/last/finalpairs-key.json`. The recorded sources include proxies such as a steel bar and loose rock. I had heard the masters before the shuffle. There was no matching GT3 crash, landing or brake microphone.

The first column of scores comes from the original listening log, before the field bank. A dash means that sound was absent. The current column uses a stricter comparison with recordings after independent feedback on R4. These are subjective assessments from different sessions. A 9 means the scene could pass for a good recording. For the two interface cues I judged clarity and fit while driving.

| Sound | First | Current | What changed and what still gives it away |
|---|---:|---:|---|
| Heavy crash | 4 | 8 | Panel collapse, body shock and debris arrive separately. Initial attack repeats |
| Rail | 4 | 8 | Steel strikes and dragging metal give separate clanks. No prolonged body flex |
| Rock | 4 | 8 | Falling stone and gravel break up sustained contact. Some rattles resemble loose cargo |
| Posts | 3 | 7.5 | Hollow plastic hits lack the full breakaway tail |
| Signs | 3 | 7.5 | Pipe resonance cuts through the engine but lacks sheet flutter |
| Fence | 3 | 8 | Timber, snaps and splinters. Repeated breaks share a rhythm |
| Landing | 5 | 8 | Secondary chassis clatter after compression. The first thud is too clean |
| Bridge joints | 5 | 7.5 | Two axle hits. Limited cabin vibration |
| Kerbs | 5 | 7.5 | Strip recordings with speed-dependent axle hits. Weak pulse at speed |
| Asphalt | 7 | 8 | Highway texture under tread noise. Broad hiss at a steady speed |
| Gravel | 5 | 8 | Real wheel and pebble bursts lack individual wheel-arch timing |
| Grass | 5 | 8 | Blades and turf swishes lack the weight of tread |
| Snow | 5 | 8 | Winter tyres and sledging. Light powder dominates packed snow |
| Slip and squeal | 8 | 8 | Progressive scrub masks the sample entrance. Limited long sweeps |
| Brakes | 5 | 7.5 | Rub and pedal release. Kept the subtle take after a squeal dominated the stop |
| Wind | 7 | 8 | Moving gust and shelter. Lacks a distinct window seal whistle |
| Birds | 5 | 8.5 | Three species with pauses. Recognisable phrases recur |
| Insects | — | 8 | Grasshopper pulses survive idle. Three foreground phrases and a short bed |
| Cowbells | 3 | 8.5 | Herd recordings at mapped cattle. Narrow range of bell distances |
| Brook | 5 | 8 | Offset splash layers. Short loop and some idle masking |
| Falls | — | 8 | Recorded spray follows proximity. Low detail behind idle |
| Crowd | 4 | 9 | Natural voices and claps rise and fall as the car passes |
| Marmot | 8.5 | 8.5 | Two sources and varied playback. Background water on a call |
| Rewind | 7 | 8 | One lever and accelerating reel while held. Short taps barely establish the reel |
| Best time | 7 | 8 | Stopwatch and timer bell. Ring still sounds like a kitchen timer |

### Combined checks

At 48 kHz, seven warmed 15-second renders gave a median of **20.82 ms/s for the original snapshot and 14.82 ms/s now** using the same trace. The separate R4 comparison in `tools/sound-bench.mjs` measured 22.97 and 17.84 ms/s on a busier run. Both current measurements are within 26 ms/s. The four Web Audio cues each took about 0.1 ms to schedule in the browser probe. That probe does not measure every frame during download.

All 56 WAVs stayed below full scale when resampled to 192 kHz. The current drive peaked at −0.91 dBFS. The previous drive peaked at −0.45 dBFS. The 44.1, 48 and 96 kHz checks in `tools/sound-verify.mjs` passed. The browser checks in `tools/hear.mjs` and `tools/check-audio.mjs` passed, as did feedback, road-test, experience and rainear. The weather check reported zero browser errors.

## Previous field and UI listening notes

These scores from the earlier R3 and R4 comparison describe the other sounds. The bird, insect and bell stems share the pasture mix. Brook and falls share the water mix.

| Sound | R3 game | R4 game | What changed or remains audible |
|---|---:|---:|---|
| Grass | 7.5 | 8 | Cloth and stalk grains. Missing the weight of tread on wet turf |
| Snow | 7.5 | 8 | Finnish winter tyre grains. No deep packed-snow compression |
| Posts / signs | 7.5 | 7.5 | Hollow impacts still lack real post breakaway |
| Fence | 7.5 | 8 | Two wood snaps. Splintering repeats |
| Brakes | 8 | 8.5 | Added rub and release. No matching hot GT3 rotor recording |
| Rail / rock | 8 | 8 | Rougher sustained contact. Too little material variation |
| Kerbs | 8 | 8 | Cobblestones lack a driven rumble strip’s regular impacts |
| Insects | 8 | 8 | Alternate meadows were inconsistent. Hiss persists |
| Gravel | 8.5 | 8.5 | Wheel-arch impacts do not follow individual stones |
| Heavy impact | 8.5 | 8.5 | Added panel and glass fracture. Cabin and body lack matched timing |
| Joints / landing | 8.5 | 8.5 | Reduced engine masking. Short bump-stop decay |
| Slip | 8.5 | 8.5 | Too few long lateral load sweeps |
| Asphalt / wind | 8.5 | 8.5 | Broad hiss. Need matched wheel and pillar tracks |
| Birds | 8.5 | 8.5 | Calls recur during long stops |
| Brook | 8.5 | 8.5 | Short splash patterns repeat |
| Best | 8.5 | 8.5 | Simple synthesized chime |
| Rewind | 8.5 | 8.5 | Added reel texture. Still brief under load |
| Bells / falls / crowd / marmot | 9 | 9 | Retained R3 recordings |


## Sources

The field bank is 6,026,005 bytes, up 1,186,543 bytes from R4. The packer trims, filters, fades, normalizes and combines these excerpts at 44.1 kHz, then encodes mono MP3. The worklet varies pitch, timing and distance. PD means public domain.

| Recording | Author | Licence |
|---|---|---|
| [Blackbird](https://commons.wikimedia.org/wiki/File:Turdus_merula_2.ogg), [chaffinch](https://commons.wikimedia.org/wiki/File:Fringilla_coelebs_short.ogg), [redstart](https://commons.wikimedia.org/wiki/File:Phoenicurus_phoenicurus.ogg), [grasshoppers](https://commons.wikimedia.org/wiki/File:Grasshoppers.ogg) | Oona Räisänen (Mysid) | PD |
| [Rolling in Grass](https://freesound.org/people/BBoz87/sounds/816446/) (cloth Foley), [911 starter and idle](https://freesound.org/people/jerry.berumen/sounds/772802/) | BBoz87, jerry.berumen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Wood snap 4](https://freesound.org/people/duncanlewismackinnon/sounds/159331/), [wood snap 5](https://freesound.org/people/duncanlewismackinnon/sounds/159335/) | duncanlewismackinnon | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Winter tyres](https://freesound.org/people/pogre/sounds/777524/), [crash Foley](https://freesound.org/people/magnuswaker/sounds/592388/), [911 pass](https://freesound.org/people/mharo/sounds/55727/) | pogre, magnuswaker, mharo | CC0 |
| [Herd](https://freesound.org/people/TheWoodlandNomad/sounds/363107/), [marmot](https://freesound.org/people/FrancoisTJP/sounds/351664/) | TheWoodlandNomad, FrancoisTJP | CC0 |
| [Front tyre](https://freesound.org/people/felix.blume/sounds/685231/), [gravel](https://freesound.org/people/TRP/sounds/577501/) | felix.blume, TRP | CC0 |
| [Crash](https://freesound.org/people/craigsmith/sounds/675475/), [crusher](https://freesound.org/people/craigsmith/sounds/675480/) | craigsmith | CC0 |
| [Steel](https://freesound.org/people/newagesoup/sounds/337829/), [suspension](https://freesound.org/people/buddhafish/sounds/327717/) | newagesoup, buddhafish | CC0 |
| [Muir Woods stream](https://www.nps.gov/media/video/view.htm?id=E05A8294-9F65-BB1D-0C618BF3F932A6A1) | National Park Service | PD, 22.05 kHz original |
| [Spodnji Martuljkov slap](https://commons.wikimedia.org/wiki/File:Spodnji_Martuljkov_slap.webm) | Bojan Marušič | CC0 |
| [Mangart summit](https://commons.wikimedia.org/wiki/File:At_the_top_of_the_mountain_Mangart..webm) | [andrejgolubkov](https://www.youtube.com/user/andrejgolubkov) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [Highway](https://commons.wikimedia.org/wiki/File:Highway_from_bridge_center.ogg) | stephan | PD |
| [Cobblestones](https://commons.wikimedia.org/wiki/File:Car_on_cobblestone.ogg) | mastermesh | PD |
| [Impact Sounds](https://kenney.nl/assets/impact-sounds) | Kenney | [CC0 mirror](https://github.com/Mcamento8/open-game-sfx-index/blob/main/SOURCES.md) |
| [Lever · 376058.mp3](https://freesound.org/people/stecman/sounds/376058/) | stecman | CC0 |
| [Tape transport · 754845.mp3](https://freesound.org/people/Poulpy2.0/sounds/754845/) | Poulpy2.0 | CC0 |
| [Stopwatch · 353108.mp3](https://freesound.org/people/Kinoton/sounds/353108/) | Kinoton | CC0 |
| [Timer · 181148.mp3](https://freesound.org/people/keweldog/sounds/181148/) | keweldog | CC0 |
| [Rumble strip · 104634.mp3](https://freesound.org/people/cognito%20perceptu/sounds/104634/) | cognito perceptu | CC0 |
| [Road pass · 176215.mp3](https://freesound.org/people/sengjinn/sounds/176215/) | sengjinn | CC0 |
| [Plastic · 826146.mp3](https://freesound.org/people/Mihacappy/sounds/826146/) | Mihacappy | CC0 |
| [Plastic · 828142.mp3](https://freesound.org/people/Mihacappy/sounds/828142/) | Mihacappy | CC0 |
| [Plastic · 385940.mp3](https://freesound.org/people/P%C3%B3l/sounds/385940/) | Pól | CC0 |
| [Timber · 481936.mp3](https://freesound.org/people/craigsmith/sounds/481936/) | craigsmith | CC0 |
| [Branch · 794523.mp3](https://freesound.org/people/modusmogulus/sounds/794523/) | modusmogulus | CC0 |
| [Pipes · 848209.mp3](https://freesound.org/people/Mihacappy/sounds/848209/) | Mihacappy | CC0 |
| [Grasshoppers · 817623.mp3](https://freesound.org/people/nicotep/sounds/817623/) | nicotep | CC0 |
| [Grass · 543508.mp3](https://freesound.org/people/Clusman/sounds/543508/) | Clusman | CC0 |
| [Marmot · 740057.mp3](https://freesound.org/people/Sacha.Julien/sounds/740057/) | Sacha.Julien | CC0 |
| [Marathon crowd · 517484.mp3](https://freesound.org/people/simonlgr/sounds/517484/) | simonlgr | CC0 |
| [Stone fall · 567249.mp3](https://freesound.org/people/iwanPlays/sounds/567249/) | iwanPlays | CC0 |
| [Stone fall · 567250.mp3](https://freesound.org/people/iwanPlays/sounds/567250/) | iwanPlays | CC0 |
| [Falling stone · 576104.mp3](https://freesound.org/people/Tim_Verberne/sounds/576104/) | Tim_Verberne | CC0 |
| [Gravel debris · 569745.mp3](https://freesound.org/people/Sheyvan/sounds/569745/) | Sheyvan | CC0 |
| [Bar strike · 873429.mp3](https://freesound.org/people/loganzsound/sounds/873429/) | loganzsound | CC0 |
| [Fence drag · 873430.mp3](https://freesound.org/people/loganzsound/sounds/873430/) | loganzsound | CC0 |
| [Sledging · 863338.mp3](https://freesound.org/people/alexarje/sounds/863338/) | alexarje | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

OpenAI Sound generated the pad rub and release (1fa1f2275fd2). The brake bed also uses filtered noise. The meadow pulses come from recorded Alpine grasshoppers. Soft saturation of the pulses raises quieter details relative to the peaks.

See [field.py](src/sound/field.py) for exact filenames and cuts. Place inputs in `.tmp/sound/`, preserving the `r4/`, `r5/raw/` and `last/raw/` subfolders. The numbered MP3 files use Freesound high-quality previews. Run `python3 src/sound/field.py` from the project root.
