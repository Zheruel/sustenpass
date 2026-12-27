#!/usr/bin/env python3
"""Pack scanned asphalt into public/art/tread.jpg.

  python tools/tread.py <scans>   # <scans>/<name>/{col,nor,disp}.jpg

Sources (Poly Haven, CC0): asphalt_pit_lane, asphalt_02, tarred_gravel.
Out: a grey atlas, 4 columns (fine, exposed, chipped, broad) by 4 rows
(brightness, height, slope u, slope v). Each tile is 1024 px and wraps.
Needs numpy, opencv."""
import sys
from pathlib import Path
import cv2
import numpy as np

N, P = 1024, 384
SCANS = Path(sys.argv[1] if len(sys.argv) > 1 else '.tmp/p7/scans')
OUT = Path(__file__).resolve().parent.parent / 'public/art/tread.jpg'


def blur(x, s):
    """Gaussian blur that wraps, so tiles stay seamless."""
    p = int(3 * s) + 1
    return cv2.GaussianBlur(np.pad(x, p, mode='wrap'), (0, 0), s)[p:-p, p:-p]


def load(name, size_m, tile_m):
    """Brightness, slopes and displacement at the tile's texel size.
    Rows run along +v, so the scan's upward green is negated."""
    read = lambda m, f=cv2.IMREAD_GRAYSCALE: cv2.imread(str(SCANS / name / f'{m}.jpg'), f)
    col, disp, nor = read('col'), read('disp'), read('nor', cv2.IMREAD_COLOR)
    px = round(N * size_m / tile_m)
    fit = lambda x: cv2.resize(x.astype(np.float32) / 255, (px, px), interpolation=cv2.INTER_AREA)
    nx = fit(nor[..., 2]) * 2 - 1
    ny = -(fit(nor[..., 1]) * 2 - 1)
    return np.stack([fit(col), fit(disp), nx, ny], -1)


def level(src, size):
    """Even out a scan's patches of tone, so pieces of it match when joined."""
    out = src.copy()
    for i, mean in ((0, .232), (1, .5)):
        x = src[..., i]
        low = cv2.GaussianBlur(x, (0, 0), size, borderType=cv2.BORDER_REFLECT)
        spread = np.sqrt(cv2.GaussianBlur((x - low) ** 2, (0, 0), size * 2, borderType=cv2.BORDER_REFLECT))
        out[..., i] = mean + (x - low) * np.median(spread) / (spread + 1e-4)
    for i in (2, 3):
        out[..., i] -= cv2.GaussianBlur(src[..., i], (0, 0), size, borderType=cv2.BORDER_REFLECT)
    return out


def cracks(src):
    """Long dark features: they would repeat with every tile."""
    g = cv2.GaussianBlur(src[..., 0], (0, 0), 2)
    dark = (g < g.mean() - 1.25 * g.std()).astype(np.uint8)
    dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(dark)
    long = np.max(stats[:, 2:4], axis=1) > 0.04 * len(g)
    long[0] = False
    return cv2.dilate(long[lab].astype(np.uint8), np.ones((31, 31), np.uint8))


def quilt(sources, seed):
    """A wrapping tile from random pieces; the higher stone wins at seams."""
    rng = np.random.default_rng(seed)
    total = np.zeros((N, N, 4), np.float32)
    weight = np.zeros((N, N), np.float32)
    ramp = np.minimum(1, np.minimum(np.arange(P) + .5, P - np.arange(P) - .5) / (P * .3))
    window = np.minimum.outer(ramp, ramp).astype(np.float32)
    step = N // 4
    for gy in range(4):
        for gx in range(4):
            src, bad = sources[(gx + gy) % len(sources)]
            h, w = src.shape[:2]
            best = None
            for _ in range(60):
                y, x = rng.integers(0, h - P), rng.integers(0, w - P)
                score = 0 if bad is None else bad[y:y + P, x:x + P].mean()
                if best is None or score < best[0]:
                    best = score, y, x
                if score == 0:
                    break
            piece = src[best[1]:best[1] + P, best[2]:best[2] + P].copy()
            if bad is not None:
                penalty = bad[best[1]:best[1] + P, best[2]:best[2] + P]
            else:
                penalty = 0
            flip_u, flip_v = rng.random(2) < .5
            if flip_u:
                piece = piece[:, ::-1].copy(); piece[..., 2] *= -1
                penalty = penalty[:, ::-1] if bad is not None else 0
            if flip_v:
                piece = piece[::-1].copy(); piece[..., 3] *= -1
                penalty = penalty[::-1] if bad is not None else 0
            relief = (piece[..., 1] - piece[..., 1].mean()) / (piece[..., 1].std() + 1e-4)
            score = window * 2 + np.clip(relief, -2, 2) * .18 - penalty * 1.5
            k = np.exp(10 * score) * np.minimum(1, window * 12)
            ys = (gy * step + rng.integers(-24, 25) + np.arange(P)) % N
            xs = (gx * step + rng.integers(-24, 25) + np.arange(P)) % N
            total[np.ix_(ys, xs)] += piece * k[..., None]
            weight[np.ix_(ys, xs)] += k
    assert weight.min() > 0
    return total / weight[..., None]


def integrate(nx, ny):
    """Height in texels whose slopes are closest to the scanned normals."""
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, .2, 1))
    p, q = np.fft.fft2(-nx / nz), np.fft.fft2(-ny / nz)
    wx = 2j * np.pi * np.fft.fftfreq(N)[None, :]
    wy = 2j * np.pi * np.fft.fftfreq(N)[:, None]
    den = np.abs(wx) ** 2 + np.abs(wy) ** 2
    den[0, 0] = 1
    return np.real(np.fft.ifft2((np.conj(wx) * p + np.conj(wy) * q) / den)).astype(np.float32)


def unit(x, lo=.5, hi=99.5):
    a, b = np.percentile(x, [lo, hi])
    return np.clip((x - a) / (b - a), 0, 1)


def tone(x, mean, std):
    return np.clip(mean + (x - x.mean()) * (std / x.std()), 0, 1)


def material(t, contrast, strength, pale=2.0):
    lum, disp, nx, ny = [t[..., i] for i in range(4)]
    lum = lum - (blur(lum, 40) - lum.mean()) * .8
    # Rein in the few very pale flecks: at a distance they read as litter.
    # The pale side harder than the dark: a light stone reads as litter, a pit
    # does not.
    d = lum - lum.mean()
    reach = np.where(d > 0, pale, 2.0) * lum.std()
    lum = lum.mean() + np.tanh(d / reach) * reach
    high = integrate(nx, ny)
    high = high - blur(high, 14)
    disp = disp - blur(disp, 14)
    height = unit(unit(high) + .35 * unit(disp) + .5 * unit(lum - blur(lum, 6)))
    length = np.maximum(1, np.hypot(nx, ny) * strength / .9)
    # The mean colour and its spread match what the road's other layers expect.
    return [tone(lum, .232, contrast), height, nx * strength / length * .5 + .5, ny * strength / length * .5 + .5]


exposed = load('asphalt_02', 3.0, 1.5)
chipped = load('tarred_gravel', 2.2, 1.25)
fine = load('asphalt_pit_lane', 2.0, 1.25)
layers = [
    material(quilt([(level(fine, 40), None)], 3), .048, 1.25),
    material(quilt([(level(exposed, 40), cracks(exposed))], 11), .085, 1.1),
    material(quilt([(level(chipped, 40), None)], 5), .040, 1.25, .8),
]

# Broad: clumps of stone and the waviness of the course, 6 m to a tile.
wide = load('asphalt_pit_lane', 2.0, 6.0)
wide2 = load('tarred_gravel', 2.2, 6.0)
broad = quilt([(np.tile(level(wide, 30), (3, 3, 1)), None),
               (np.tile(level(wide2, 30), (3, 3, 1)), None)], 7)
lum = blur(broad[..., 0], 2.5)
lum = lum - blur(lum, 60)
lum = np.tanh(lum / (1.5 * lum.std())) * 1.5 * lum.std()
# The pit lane's own displacement is flat, so the waves come from one scan.
height = blur(quilt([(np.tile(level(wide2, 30), (3, 3, 1)), None)], 9)[..., 1], 3)
height = height - blur(height, 90)
height = unit(height + .6 * (blur(lum, 6) - blur(lum, 40)) * height.std() / lum.std())
gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
k = .09 / max(gx.std(), gy.std())
layers.append([tone(lum, .232, .026), height, np.clip(-gx * k, -1, 1) * .5 + .5, np.clip(-gy * k, -1, 1) * .5 + .5])

atlas = np.vstack([np.hstack([layers[x][y] for x in range(4)]) for y in range(4)])
cv2.imwrite(str(OUT), np.round(atlas * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
print(OUT, OUT.stat().st_size // 1024, 'kB')
