# Sustenpass

Drive a 911 GT3 up the real Susten Pass in the Swiss Alps, in your browser.

**Play: https://zheruel.github.io/sustenpass/**

![The GT3 on Susten Pass in daylight](public/share.jpg)

One car and an empty road of 16.7 km, from Gadmen to the summit tunnel, built from Swiss survey data. The car has real weight, tyres and springs. Barriers bend and break, and so does the car. R takes it back. Watch a film of every drive or stop for a photo.

The valley loads in stages. The road and lower-resolution terrain come first. Finer mountain textures and nearby aerial surveys stream in as you drive. The first playable frame needs about 113 MB of assets. The complete package is about 270 MB. Tested in Chrome on a Mac.

## Keys

| Key | Pad | Action |
| --- | --- | --- |
| W A S D or arrows | RT LT, left stick | Drive, steer, brake. Hold brake at rest to reverse |
| Space | A | Handbrake |
| R | Y | Tap: the last bend again. Hold: rewind |
| C, B, drag | X, RS, right stick | Camera, look back, look around |
| Q / E, M | LB RB, View | Shift by hand, gearbox |
| F, X | → · ← | Film, photo |
| Tab or Esc | Menu | Road, garage, settings |

On a phone the left thumb steers and buttons do the rest.

Open **Road** to preview a stretch on the map and elevation profile. Choose either direction to see its length, start and finish elevations, and net climb or descent. Use Q and E or the controller bumpers to change tabs.

Choose **Settings → Camera motion → Reduced** for a steadier horizon, gentler changes in field of view and less vibration. The game remembers this choice when browser storage is available.

The car collects road dirt and stone chips as you drive, and keeps them between visits. **Garage → Wash the car** cleans it.

## Light and picture quality

There is no rain or automatic time change. **Garage → Light** offers **Daylight** (default), **Morning mist** and **Golden hour**. Your choice holds for the whole drive, including the descent. Golden hour downloads its lighting maps on first use.

The game follows the display up to 240 FPS. It measures the machine during startup and adjusts rendering resolution, reflections, vegetation and shadows as you drive. On supported hardware it combines samples across frames to preserve detail at display resolution. Photo mode keeps full scenery detail. Actual frame rate depends on your browser, display and hardware.

## Run it yourself

Node 22.12 or newer.

```
npm install
npm run dev      # http://127.0.0.1:5185
npm run build    # static site in dist/
```

Every push to `main` builds the site and puts it on GitHub Pages.

How it is made: [DESIGN.md](DESIGN.md), [WORLD.md](WORLD.md), [LIGHT.md](LIGHT.md). The scripts in `tools/` prepared the data. Many need source files that are not in this repository.

## Credits

**Land:** © swisstopo. swissTLM3D, swissBUILDINGS3D, swissALTI3D, swissALTIRegio, swissSURFACE3D, swissNAMES3D, SWISSIMAGE, the lithological map 1:500 000 and the glacier ice thickness, under the [terms for free geodata](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices), processed for this game.

**Surfaces and plants** use CC0 scans from [Poly Haven](https://polyhaven.com) and [Birch bark from Denmark](https://commons.wikimedia.org/wiki/File:Birch_bark_from_Denmark.jpg) by WiseMan42 (CC0). The roadside atlas combines [Rock Face 02](https://polyhaven.com/a/rock_face_02), [Pine Roots](https://polyhaven.com/a/pine_roots) and [Forest Floor](https://polyhaven.com/a/forest_floor) under [CC0](https://polyhaven.com/license). The road surface is mixed from [Asphalt Pit Lane](https://polyhaven.com/a/asphalt_pit_lane), [Asphalt 02](https://polyhaven.com/a/asphalt_02) and [Tarred Gravel](https://polyhaven.com/a/tarred_gravel); the weathering from [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01), [Concrete Wall 006](https://polyhaven.com/a/concrete_wall_006) and [Lichen Rock](https://polyhaven.com/a/lichen_rock), all CC0. The rock outcrops are [Mountainside](https://polyhaven.com/a/mountainside), [Rock Face 01](https://polyhaven.com/a/rock_face_01) and [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), CC0.

**Parked cars:** models from Sketchfab, by way of [Objaverse](https://huggingface.co/datasets/allenai/objaverse). All were simplified, recoloured and given other plates.

| Model | Author | Licence |
| --- | --- | --- |
| [Volkswagen Passat Variant R-Line 2016](https://sketchfab.com/3d-models/volkswagen-passat-variant-r-line2016-f946c79a2e534137a5ffd30aa0173566) | ANDREO12 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [2021 Land Rover Defender 110](https://sketchfab.com/3d-models/2021-land-rover-defender-110-26f042fcf1594890a529bfb41f0fae0d) | David_Holiday | CC BY 4.0 |
| [Opel Astra GTC 2012](https://sketchfab.com/3d-models/opel-astra-gtc-2012-d76ad5a0495443eda24a9052565ef9a8) | comrade1280 | CC BY 4.0 |
| [1975 Porsche 911 (930) Turbo](https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e) | lionsharp | CC BY 4.0 |
| [Volkswagen Golf 2017](https://sketchfab.com/3d-models/volkswagen-golf20173ds1-0fcad8513cc248008fbd6c19d12ebb1f) | ArnaudGaidon | CC BY 4.0 |
| [Mercedes-Benz A45 AMG 2018](https://sketchfab.com/3d-models/mercedes-benz-a45-amg-2018-9482f251f9c34a6e91d7777db5934cfc) | Lexyc16 | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| [Volkswagen T3](https://sketchfab.com/3d-models/volkswagen-t3-a08d416576c64bec96b10fd889d6d274) | art_yom_3d | CC BY-NC 4.0 |

**Engine sound** uses 911 GT3 recordings by Porsche AG and Akrapovič, including stock and aftermarket exhausts. The rights stay with the authors. See the [sources and exact cuts](SOUND.md#gt3-sources).

**Other sounds** include edited recordings of [grass](https://freesound.org/people/BBoz87/sounds/816446/) by BBoz87, [911 starter and idle](https://freesound.org/people/jerry.berumen/sounds/772802/) by jerry.berumen and [sledging](https://freesound.org/people/alexarje/sounds/863338/) by alexarje ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Wood snaps [4](https://freesound.org/people/duncanlewismackinnon/sounds/159331/) and [5](https://freesound.org/people/duncanlewismackinnon/sounds/159335/) by duncanlewismackinnon and [Mangart summit](https://commons.wikimedia.org/wiki/File:At_the_top_of_the_mountain_Mangart..webm) by andrejgolubkov are [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). OpenAI Sound supplied the brake rub and release. See [all field sources and cuts](SOUND.md#sources).

Additional [CC0](https://creativecommons.org/publicdomain/zero/1.0/) recordings by [stecman](https://freesound.org/people/stecman/sounds/376058/), [Poulpy2.0](https://freesound.org/people/Poulpy2.0/sounds/754845/), [Kinoton](https://freesound.org/people/Kinoton/sounds/353108/), [keweldog](https://freesound.org/people/keweldog/sounds/181148/), [cognito perceptu](https://freesound.org/people/cognito%20perceptu/sounds/104634/), [sengjinn](https://freesound.org/people/sengjinn/sounds/176215/), [Mihacappy](https://freesound.org/people/Mihacappy/sounds/826146/), [Mihacappy](https://freesound.org/people/Mihacappy/sounds/828142/), [Pól](https://freesound.org/people/P%C3%B3l/sounds/385940/), [craigsmith](https://freesound.org/people/craigsmith/sounds/481936/), [modusmogulus](https://freesound.org/people/modusmogulus/sounds/794523/), [Mihacappy](https://freesound.org/people/Mihacappy/sounds/848209/), [nicotep](https://freesound.org/people/nicotep/sounds/817623/), [Clusman](https://freesound.org/people/Clusman/sounds/543508/), [Sacha.Julien](https://freesound.org/people/Sacha.Julien/sounds/740057/), [simonlgr](https://freesound.org/people/simonlgr/sounds/517484/), [iwanPlays](https://freesound.org/people/iwanPlays/sounds/567249/), [iwanPlays](https://freesound.org/people/iwanPlays/sounds/567250/), [Tim_Verberne](https://freesound.org/people/Tim_Verberne/sounds/576104/), [Sheyvan](https://freesound.org/people/Sheyvan/sounds/569745/), [loganzsound](https://freesound.org/people/loganzsound/sounds/873429/), [loganzsound](https://freesound.org/people/loganzsound/sounds/873430/).

**Code:** [three.js](https://threejs.org), MIT.

A free, non-commercial fan project. Not connected with Porsche or any other maker named here. Names and designs belong to their owners.
