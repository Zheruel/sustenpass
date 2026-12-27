"""Pack the masks of the roadside's weathering into public/art/grime.jpg.

  .tmp/venv/bin/python tools/grime.py <folder of CC0 Poly Haven scans>

Four tiling masks, one to a quarter of a grey picture so that JPEG cannot
bleed one into another (src/road/grime.js puts them back into one layer):
top left rust, top right rain runs, bottom left lichen, bottom right spray.
Scans used: rust_coarse_01, concrete_wall_006, lichen_rock (col.jpg each).
"""
import sys
from pathlib import Path
import numpy as np
import cv2

N = 1024
src = Path(sys.argv[1])
rng = np.random.default_rng(77)


def grey(name):
    img = cv2.imread(str(src / name / 'col.jpg'), cv2.IMREAD_GRAYSCALE)
    assert img is not None, name
    return cv2.resize(img, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def blur(a, sx, sy=None):
    """A gaussian that wraps round the edges."""
    sy = sy or sx
    pad = int(3 * max(sx, sy)) + 1
    big = np.pad(a, pad, mode='wrap')
    return cv2.GaussianBlur(big, (0, 0), sigmaX=sx, sigmaY=sy)[pad:-pad, pad:-pad]


def noise(cx, cy):
    """Tiling value noise with cx by cy cells."""
    v = rng.random((cy, cx)).astype(np.float32)
    y, x = np.mgrid[0:N, 0:N].astype(np.float32)
    x, y = x * cx / N, y * cy / N
    i, j = x.astype(int), y.astype(int)
    f, g = x - i, y - j
    f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
    a, b = v[j % cy, i % cx], v[j % cy, (i + 1) % cx]
    c, d = v[(j + 1) % cy, i % cx], v[(j + 1) % cy, (i + 1) % cx]
    return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g


def even(a):
    """Flatten the histogram: a threshold at 1-c then covers the share c."""
    order = np.argsort(a, axis=None, kind='stable')
    out = np.empty(a.size, np.float32)
    out[order] = np.linspace(0, 1, a.size, dtype=np.float32)
    return out.reshape(a.shape)


def detail(a, s):
    d = a - blur(a, s)
    return d / (d.std() + 1e-6)


# Rust: blotches that break out in pits, with the grain of the scan.
rust = grey('rust_coarse_01')
field = noise(7, 7) + .55 * noise(19, 19) + .3 * noise(53, 53) + .12 * detail(rust, 12) + .07 * detail(rust, 2.5)
rust_mask = even(field)

# Runs: water leaves a ledge, spreads and thins out on its way down. Image
# rows run downwards. The concrete scan adds the faint drips between them.
runs = np.zeros((N, N), np.float32)
for _ in range(520):
    x0, y0 = rng.random() * N, rng.random() * N
    length = int(40 + 520 * rng.random() ** 2.2)
    width = 1.2 + 11 * rng.random() ** 3
    strength = .25 + .75 * rng.random()
    t = np.linspace(0, 1, length, dtype=np.float32)
    env = np.minimum(1, t * 14) * (1 - t) ** 1.3 * strength
    sway = np.cumsum(rng.normal(0, .12, length))
    reach = int(width * 2.5) + 2
    off = np.arange(-reach, reach + 1)
    rows = (y0 + np.arange(length)).astype(int) % N
    for k in range(length):
        w = width * (1 - .45 * t[k])
        cx = x0 + sway[k]
        cols = (int(cx) + off)
        p = env[k] * np.exp(-((cols - cx) / w) ** 2)
        np.maximum.at(runs[rows[k]], cols % N, p.astype(np.float32))
wall = grey('concrete_wall_006')
drip = blur(np.clip(-detail(wall, 30), 0, None), 1.2, 7)
runs = np.clip(runs * (.72 + .28 * noise(230, 60)) + .16 * drip, 0, 1)
runs = blur(runs, .7)

# Lichen: the pale crusts on the dark rock of the scan.
img = cv2.resize(cv2.imread(str(src / 'lichen_rock' / 'col.jpg')), (N, N), interpolation=cv2.INTER_AREA)
lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
pale = lab[..., 0] - 2.6 * (lab[..., 1] - 128)
lo, hi = np.percentile(pale, 58), np.percentile(pale, 90)
lichen = np.clip((pale - lo) / (hi - lo), 0, 1)
crust = np.clip(.5 + .22 * detail(lab[..., 0] / 255, 3), 0, 1)
lichen = np.clip(lichen * (.55 + .55 * crust), 0, 1)

# Spray: droplets of road dirt, many small and few large, in drifts.
spray = np.zeros((N, N), np.float32)
for count, r0, r1 in ((26000, .6, 1.6), (4200, 1.4, 3.2), (420, 3, 7)):
    for x, y, r, v in zip(rng.random(count) * N, rng.random(count) * N, rng.uniform(r0, r1, count), rng.uniform(.35, 1, count)):
        h = int(r + 2)
        xs = np.arange(int(x) - h, int(x) + h + 1)
        ys = np.arange(int(y) - h, int(y) + h + 1)
        d = np.hypot(*np.meshgrid(xs - x, (ys - y) / 1.35))
        dot = np.clip(r - d + .5, 0, 1) * v
        ix = np.ix_(ys % N, xs % N)
        spray[ix] = np.maximum(spray[ix], dot.astype(np.float32))
spray = even(spray * .62 + .4 * noise(11, 11) + .22 * noise(47, 47) + .07 * detail(wall, 3))

sheet = np.vstack((np.hstack((rust_mask, runs)), np.hstack((lichen, spray))))
out = Path(__file__).resolve().parent.parent / 'public' / 'art' / 'grime.jpg'
cv2.imwrite(str(out), (np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 88])
print(out, out.stat().st_size)
