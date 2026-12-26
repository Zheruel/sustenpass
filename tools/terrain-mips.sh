#!/bin/bash
# Build permanent fifth-scale survey fallbacks from the original maps.
set -euo pipefail
node --input-type=module <<'JS'
import sharp from 'sharp'
for(const [name,width] of [['valley',1600],['slopes',1280]]){
  await sharp('public/data/'+name+'.jpg').resize({width})
    .jpeg({quality:90,chromaSubsampling:'4:4:4'}).toFile('public/data/'+name+'Mip.jpg')
}
JS
