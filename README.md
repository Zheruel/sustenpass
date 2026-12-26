# Sustenpass

Drive a 911 GT3 up the real Susten Pass in the Swiss Alps, in your browser.

**Play: https://zheruel.github.io/sustenpass/**

![The GT3 on Susten Pass in daylight](public/share.jpg)

One car and an empty road of 16.7 km, from Gadmen to the summit tunnel, built from Swiss survey data. The car has real weight, tyres and springs. Barriers bend and break, and so does the car. R takes it back. Watch a film of every drive or stop for a photo.

The valley loads in stages. The road and lower-resolution terrain come first. Finer mountain textures and nearby aerial surveys stream in as you drive. The first playable frame needs about 96 MB of assets. The complete package is about 248 MB. Tested in Chrome on a Mac.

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

## Light and picture quality

There is no rain or automatic time change. **Garage → Light** offers **Daylight** (default), **Morning mist** and **Golden hour**. Your choice holds for the whole drive, including the descent. Golden hour downloads its lighting maps on first use.

**Settings → Upscaling** appears with HDR rendering support. Auto reconstructs a sharper picture when the game lowers the rendering resolution. Quality allows a larger output, up to 1.5 times the width and height on smaller screens and 1.67 times on larger ones. Off keeps the output and rendering resolutions together. The game still adapts resolution to maintain frame rate.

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

**Land:** © swisstopo. swissTLM3D, swissBUILDINGS3D, swissALTI3D, swissALTIRegio, swissSURFACE3D, swissNAMES3D and SWISSIMAGE, under the [terms for free geodata](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices), processed for this game.

**Surfaces and plants** use CC0 scans from [Poly Haven](https://polyhaven.com) and [Birch bark from Denmark](https://commons.wikimedia.org/wiki/File:Birch_bark_from_Denmark.jpg) by WiseMan42 (CC0). The roadside atlas combines [Rock Face 02](https://polyhaven.com/a/rock_face_02), [Pine Roots](https://polyhaven.com/a/pine_roots) and [Forest Floor](https://polyhaven.com/a/forest_floor) under [CC0](https://polyhaven.com/license).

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

**Engine sound:** made from recordings of real 911 GT3s. The rights to those stay with their owners.

**Code:** [three.js](https://threejs.org), MIT.

A free, non-commercial fan project. Not connected with Porsche or any other maker named here. Names and designs belong to their owners.
