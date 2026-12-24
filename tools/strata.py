"""Sub-grid relief for the pass, from two patches of swissALTI3D at 50 cm.

OUT points to the survey cache used by ortho_pack.py. The slope of the
mountain itself is already in slopes.jpg. Extract only smaller fractures,
outcrops and rockfall. RG stores signed slopes and B the depth of crevices.
"""
import os
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

RAW = Path(os.environ['OUT'])/'a05'
SIZE, LAP = 1024, 192


def periodic(a):
    # Cross the border in residual height, then take the derivative. The
    # overlap is wide enough that a join has no long ridge of its own.
    t = np.linspace(0, 1, LAP, dtype='f')
    t = t*t*(3-2*t)
    a = a.copy()
    a[:, :LAP] = a[:, :LAP]*t + a[:, SIZE:]*(1-t)
    a[:LAP] = a[:LAP]*t[:, None] + a[SIZE:]*(1-t[:, None])
    return a[:SIZE, :SIZE]


def pack(name, tile, x, z):
    heights = np.load(RAW/(tile+'.npy'), mmap_mode='r')
    region = np.float32(heights[z-96:z+SIZE+LAP+96, x-96:x+SIZE+LAP+96])
    assert region.shape == (SIZE+LAP+192,)*2
    blur = lambda s: cv.GaussianBlur(region, (0, 0), s)
    small = region-blur(3.2)
    large = region-blur(21)
    # Compression of extreme steps prevents a single missing return on a
    # steep face from dominating all the smaller rocks after mipmapping.
    rocks = periodic((.54*small + .46*large)[96:-96, 96:-96])
    def slope(axis):
        diff = np.roll(rocks, 1, axis)-np.roll(rocks, -1, axis)
        return np.tanh(diff*1.35)
    recess = periodic((.7*np.tanh(small/.42) + .3*np.tanh(large/1.95))[96:-96, 96:-96])
    atlas = np.dstack((slope(1), slope(0), recess))
    data = np.uint8(np.clip(128+127*atlas, 0, 255)+.5)
    Image.fromarray(data).save(Path('public/art')/(name+'.jpg'), quality=89, subsampling=0)


if __name__ == '__main__':
    pack('strata', '2671-1175', 525, 676)
    pack('talus', '2677-1175', 550, 480)
