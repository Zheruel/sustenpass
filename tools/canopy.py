"""Bake the surveyed woods at both sun angles. SRC points at the swissALTI3D cache.
canopy.jpg is the light lost on the ground and stand.bin the fraction of each
tree's height shaded by its neighbours, left and right looking towards the sun.
"""
import os
from pathlib import Path
import cv2 as cv
import numpy as np
from PIL import Image
from scipy.ndimage import maximum_filter1d

ROOT = Path('public/data')
SRC = Path(os.environ.get('SRC', 'raw'))
trees = np.fromfile(ROOT/'forest.bin', dtype='<f4').reshape(-1, 8)
x, y, z, h, r, leaf, dist, grade = trees.T
# One metre cells. The few willows on the other side of the pass stand alone.
X, Z, W, H = -4608, -2304, 7680, 3072
dem = np.load(SRC/'a2.npy', mmap_mode='r')
ix, iz = (X+10000)//2, (Z+7000)//2
ground = cv.resize(dem[iz:iz+H//2, ix:ix+W//2], (W, H))
u, v = x-X-.5, z-Z-.5
inside = (u>12) & (u<W-12) & (v>12) & (v<H-12)
# Vertical envelope of the crowns, conical on spruce and rounded on alder.
tops = np.zeros_like(ground)
for i in range(-8, 9):
    for j in range(-8, 9):
        col, row = np.rint(u).astype('i')+i, np.rint(v).astype('i')+j
        radial = np.hypot(u-col, v-row)/r
        q = inside & (radial < 1)
        shape = np.where(leaf, 1-.47*radial**2, 1-.8*radial)
        np.maximum.at(tops, (row[q], col[q]), (y+h*shape)[q])
floor = cv.GaussianBlur(np.float32(tops>0), (0, 0), 4.2)


def shadows(sun):
    # Rotate into the horizontal direction of light. Subtract the height of
    # a plane parallel to the rays. A rolling maximum now finds the nearest
    # lit height along each row, even across a gully or a steep valley wall.
    dx, dy, dz = np.float32(sun)/np.hypot(sun[0], sun[2])
    matrix = np.float32([[dx, dz, 0], [-dz, dx, 0]])
    corners = np.float32([[0, 0], [W, 0], [W, H], [0, H]]) @ matrix[:, :2].T
    matrix[:, 2] = 2-corners.min(axis=0)
    width, height = np.ceil(np.ptp(corners, axis=0)+5).astype(int)
    lidar = cv.warpAffine(tops, matrix, (width, height), flags=cv.INTER_NEAREST)
    level = dy*np.arange(width, dtype='f')
    lidar -= level
    maximum_filter1d(lidar, 137, axis=1, origin=-68, mode='constant', cval=-1e5, output=lidar)
    lidar += level
    horizon = cv.warpAffine(lidar, matrix, (W, H), flags=cv.WARP_INVERSE_MAP | cv.INTER_NEAREST)
    cast = np.clip((horizon-ground+.5)/3, 0, 1)
    cast = cv.GaussianBlur(cast, (0, 0), .88)
    # Start on the sunny side of this tree so its own crown never gets
    # counted twice. The detailed self shadow comes from tools/trees.py.
    sx, sy = matrix @ np.stack((u,v,np.ones_like(u)))
    sides = []
    for side in (-1, 1):
        reach = r+1.15
        along = np.clip(np.rint(sx+reach).astype('i'), 0, width-1)
        heights = []
        for offset in (.13, .43, .73):
            across = np.clip(np.rint(sy+side*r*offset).astype('i'), 0, height-1)
            part = (lidar[across, along]-dy*reach-y)/h
            heights.append(np.where(inside, np.clip(part, -.12, 1.12), -.12))
        sides.append((np.mean(heights, axis=0)+.12)/1.24)
    return cast, sides


day, a = shadows((1, .729, .179))
low, b = shadows((-.914, .231, .407))
Image.fromarray(np.uint8(255*np.dstack([day, floor, low])+.5)).save(
    ROOT/'canopy.jpg', quality=89, subsampling=0, optimize=True)
light = np.uint8(255*np.stack(a+b, axis=1)+.5)
light.tofile(ROOT/'stand.bin')
print('trees', len(light), 'mean shade', np.round(light.mean(axis=0)/255, 3))
