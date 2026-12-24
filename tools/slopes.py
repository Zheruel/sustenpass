"""Pack swissALTI3D normals and concavity. Run with SRC set to the survey cache.
The RGB channels hold normal X, normal Z and a signed hollow (0.5 is level).
"""
import os
import cv2 as cv
import numpy as np
from PIL import Image

dem = np.load(os.path.join(os.environ['SRC'], 'a2.npy'), mmap_mode='r')
# Derive slope at native 2 m spacing before filtering. Keep opposing faces on
# either side of a crest separate when shrinking to the 3.125 m world atlas.
size = (6400, 5120)
def reduce_grid(x):
    return cv.resize(x, size, interpolation=cv.INTER_AREA)

def slope(axis):
    return -cv.Sobel(dem, cv.CV_32F, int(axis == 1), int(axis == 0),
                     ksize=1, scale=.25)

dx, dz = slope(1), slope(0)
scale = 1 / np.sqrt(1 + dx * dx + dz * dz)
nx, nz = reduce_grid(dx * scale), reduce_grid(dz * scale)
del dx, dz, scale
h = reduce_grid(dem)
hollow = np.zeros_like(h)
# Sunken gullies and eroded lips reduce ambient light even on a shaded face.
# Keep the filter widths in metres across changes to the atlas resolution.
for radius, relief, weight in [(3.3, .64, .29), (9, 1.8, .44), (28, 6, .48), (96, 26, .36)]:
    blur = cv.GaussianBlur(h, (0, 0), radius / 3.125)
    hollow += weight * np.tanh((h - blur) / relief)
img = np.dstack((nx * .5 + .5, nz * .5 + .5, hollow * .42 + .5))
Image.fromarray(np.uint8(255 * np.clip(img, 0, 1) + .5)).save(
    'public/data/slopes.jpg', quality=int(os.environ.get('Q', '82')), subsampling=0, optimize=True)
print(os.path.getsize('public/data/slopes.jpg') / 1e6, 'MB')
