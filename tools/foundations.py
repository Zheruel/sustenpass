"""Ground contact for the surveyed walls, stored with rock contact in details.

Run after moraine.py or on a previous details atlas. Repeatable for the same
survey. Distances are signed so even the half-metre texels can locate a
straight wall within centimetres. Keep the halo of every page in sync.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

SIZE, PAD, SLOT = 64, 8, 144


def foundations(atlas, buildings):
    pages = {}
    for (p, station, distance, kind, verts, walls, roof, sections) in buildings:
        for x, z, angle, width, lo, heights in sections:
            if lo > p[1]+1.5 or distance > 153:
                continue
            c, s = np.cos(angle), np.sin(angle)
            a, b = np.array([x, z]), np.array([x+c*width, z+s*width])
            # Two metres of soil plus the four-metre padding for mipmaps.
            low = np.floor((np.minimum(a, b)-7)/SIZE).astype(int)
            high = np.floor((np.maximum(a, b)+7)/SIZE).astype(int)
            for tz in range(low[1], high[1]+1):
                for tx in range(low[0], high[0]+1):
                    if not (-80 <= tx < 80 and -32 <= tz < 32):
                        continue
                    i, j, valid = map(int, atlas[tz+32, tx+80, :3])
                    if not valid:
                        continue
                    key = (i, j)
                    if key not in pages:
                        pages[key] = np.full((SLOT, SLOT), 3., np.float32)
                    dist = pages[key]
                    offset = np.array([tx, tz])*SIZE
                    u0, v0 = np.clip(np.floor(2*(np.minimum(a, b)-offset-2.5))+PAD, 0, SLOT).astype(int)
                    u1, v1 = np.clip(np.ceil(2*(np.maximum(a, b)-offset+2.5))+PAD, 0, SLOT).astype(int)
                    if u1 <= u0 or v1 <= v0:
                        continue
                    dz, dx = np.ogrid[v0:v1, u0:u1]
                    dx = (dx-PAD+.5)*.5+offset[0]-x
                    dz = (dz-PAD+.5)*.5+offset[1]-z
                    along = dx*c+dz*s
                    away = dz*c-dx*s
                    end = along-np.clip(along, -.025, width+.025)
                    d = np.where(end == 0, away, np.hypot(end, away))
                    cell = dist[v0:v1, u0:u1]
                    np.copyto(cell, d, where=np.abs(d) < np.abs(cell))
    for (i, j), signed in pages.items():
        slot = atlas[j*SLOT:(j+1)*SLOT, i*SLOT:(i+1)*SLOT, 3]
        result = np.rint(255*np.clip((signed+.75)/3., .063, 1.)).astype('u1')
        np.minimum(slot, result, out=slot)
    return len(pages)


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]/'public/data'
    path = root/'details.png'
    atlas = np.array(Image.open(path).convert('RGBA'))
    print('Wall contact pages', foundations(atlas, json.loads((root/'buildings.json').read_text())))
    Image.fromarray(atlas).save(path, compress_level=6)
