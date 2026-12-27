"""Paints the petals, leaves and flower heads of the pass into one atlas, used by
src/world/flora.js and heath.js.   python tools/flora_atlas.py

Five by five cells of 256. In every cell the base of the part is at the top of
the image (v=0) and its tip at the bottom (v=1); heads seen from above are
centred. Colours are square roots of reflectance, as the whole scene draws.
Needs numpy, opencv and pillow.  -> public/art/flora.webp"""
import numpy as np, cv2 as cv
from PIL import Image

S, K, COLS, ROWS = 256, 4, 5, 5
N = S * K  # painted this large, then averaged down
rng = np.random.default_rng(20)
Y, X = np.mgrid[0:N, 0:N].astype('f4') / N  # x right, y from base to tip


def noise(cells, seed):
    r = np.random.default_rng(seed).random((cells, cells)).astype('f4')
    return cv.resize(r, (N, N), interpolation=cv.INTER_CUBIC)


def mask(points):
    m = np.zeros((N, N), 'u1')
    cv.fillPoly(m, [np.int32(np.round(np.float32(points) * N))], 255, cv.LINE_AA)
    return m.astype('f4') / 255


def line(points, width, taper=True):
    """A vein: a polyline that thins towards its end. width in cell units."""
    m = np.zeros((N, N), 'u1')
    p = np.float32(points) * N
    for i in range(len(p) - 1):
        w = width * (1 - .7 * i / max(1, len(p) - 1)) if taper else width
        cv.line(m, tuple(np.int32(p[i])), tuple(np.int32(p[i + 1])), 255, max(1, int(w * N)), cv.LINE_AA)
    return m.astype('f4') / 255


def curve(a, b, c, n=14):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * np.float32(a) + 2 * t * (1 - t) * np.float32(b) + t ** 2 * np.float32(c)


def mix(img, colour, m):
    return img + (np.float32(colour) - img) * np.clip(m, 0, 1)[..., None]


def cell(colour, alpha, grain=.08, seed=1):
    img = np.zeros((N, N, 3), 'f4') + np.float32(colour)
    img *= (1 + grain * (noise(48, seed) - .5) * 2 + grain * .6 * (noise(190, seed + 9) - .5) * 2)[..., None]
    return img, np.float32(alpha)


def shape(half, tip=1.0, base=0.0, n=60, notch=0, teeth=0, tooth=.0, lean=0.):
    """Outline of a part from a half-width profile half(t), t from base to tip."""
    t = np.linspace(0, 1, n)
    w = np.float32([half(v) for v in t])
    if teeth:
        w = w * (1 + tooth * (np.abs((t * teeth) % 1 - .5) * 2 - .5) * (t > .12) * (t < .93))
    y = base + (tip - base) * t
    left = np.c_[.5 - w + lean * t * t, y]
    right = np.c_[.5 + w + lean * t * t, y]
    pts = list(left)
    if notch:
        last = w[-1]
        for i, u in enumerate(np.linspace(-1, 1, notch * 2 + 1)[1:-1]):
            pts.append((.5 + u * last + lean, tip - (.05 if i % 2 else -.006)))
    pts += list(right[::-1])
    return pts


def petal(colour, half, veins=5, vein_colour=None, heart=None, heart_to=.42, notch=0, grain=.07, seed=3, tip=.985):
    a = mask(shape(half, tip=tip, base=.01, notch=notch))
    img, a = cell(colour, a, grain, seed)
    if heart is not None:
        img = mix(img, heart, 1 - np.clip((Y - .03) / heart_to, 0, 1) ** .8)
    dark = vein_colour if vein_colour is not None else np.float32(colour) * .8
    for i, u in enumerate(np.linspace(-1, 1, veins)):
        end = tip * (.88 - .14 * abs(u))
        pts = curve((.5 + u * .012, .02), (.5 + u * half(.45) * .85, .45), (.5 + u * half(.8) * .8, end))
        img = mix(img, dark, line(pts, .012) * .55)
        for s in (-1, 1):
            k = 5 + (i % 3)
            img = mix(img, dark, line([pts[k], pts[k] + np.float32((s * .05, .13))], .006) * .35)
    # The blade is a little darker along its edge and ridged between veins.
    inner = cv.GaussianBlur(a, (0, 0), N * .035)
    img *= (.9 + .13 * np.clip((inner - .45) * 2, 0, 1))[..., None]
    img *= (1 + .045 * np.sin((X - .5) / (.02 + Y * .1) * 6.0))[..., None]
    return img, a


def leaf(colour, half, veins=6, serr=0, tooth=.18, gloss=0.0, seed=5):
    a = mask(shape(half, tip=.985, base=.015, teeth=serr, tooth=tooth))
    img, a = cell(colour, a, .11, seed)
    pale = np.clip(np.float32(colour) * 1.35 + .03, 0, 1)
    mid = curve((.5, 0), (.515, .5), (.5, .95))
    img = mix(img, pale, line(mid, .03) * .85)
    for i in range(veins):
        t = (i + .7) / (veins + 1)
        p = mid[int(t * 13)]
        for s in (-1, 1):
            w = half(min(1, t + .14))
            side = curve(p, p + np.float32((s * w * .5, .06)), p + np.float32((s * w * .92, .15)), 8)
            img = mix(img, pale, line(side, .012) * .7)
    # One half catches a little more light than the other.
    img *= (1 + .07 * np.sign(X - .5) - .05 * np.abs(X - .5))[..., None]
    img *= (1 + .09 * (noise(22, seed + 3) - .5) * 2)[..., None]
    if gloss:
        shine = np.exp(-(((X - .39) / .09) ** 2 + ((Y - .48) / .3) ** 2))
        img += gloss * shine[..., None] * np.float32((.8, .9, 1.0))
    return img, a


def kidney(colour, seed=15):
    """A broad heart-kidney leaf, the stalk in a deep sinus at the top, coarsely
    toothed, its veins fanning from where the stalk joins."""
    hub = np.float32((.5, .15))
    r = np.random.default_rng(seed)
    # Half the outline: sinus, round the basal lobe, the widest part, the tip.
    half = np.float32([(.0, .15), (.05, .07), (.14, .022), (.27, .035), (.38, .12),
                       (.455, .26), (.47, .41), (.43, .57), (.34, .72), (.22, .84), (.09, .93), (0, .985)])
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(half, axis=0).T))]
    t = np.linspace(0, d[-1], 160)
    side = np.c_[np.interp(t, d, half[:, 0]), np.interp(t, d, half[:, 1])]

    def toothed(sign):
        out = []
        phase = r.random()
        for i, (x, y) in enumerate(side):
            f = t[i] / d[-1]
            v = np.float32((x, y)) - hub * (0, 1) - (0, .28)
            tooth = (1 - ((f * 15 + phase) % 1)) * .085 * (.12 < f < .97)
            v *= 1 + tooth - .045
            q = hub * (0, 1) + (0, .28) + v
            out.append((.5 + sign * q[0], min(.99, max(.012, q[1]))))
        return out
    a = mask(toothed(-1) + toothed(1)[::-1])
    img, a = cell(colour, a, .13, seed)
    pale = np.clip(np.float32(colour) * 1.45, 0, 1)
    img *= (1 + .16 * (noise(11, seed + 3) - .5) * 2)[..., None]
    for end in ((.5, .95), (.17, .8), (.83, .8), (.05, .46), (.95, .46), (.14, .12), (.86, .12)):
        end = np.float32(end)
        bend = (hub + end) / 2 + (0, .08)
        pts = curve(hub, bend, hub + (end - hub) * .92)
        img = mix(img, pale, line(pts, .015) * .75)
        for i in (4, 7, 10):
            along_ = pts[i + 1] - pts[i - 1]
            along_ /= np.linalg.norm(along_)
            for s_ in (-1, 1):
                out = along_ * .1 + np.float32((-along_[1], along_[0])) * s_ * .085
                img = mix(img, pale, line(curve(pts[i], pts[i] + out * .6, pts[i] + out + along_ * .03, 8), .006) * .5)
    # The blade folds a little along the midrib and cups between the veins.
    img *= (1 + .08 * np.sign(X - .5) - .1 * np.abs(X - .5))[..., None]
    return img, a


def palmate(colour, seed=7):
    """A deeply cut leaf of five toothed lobes on a stalk at the top."""
    hub = np.float32((.5, .2))
    img, a = cell(colour, np.zeros((N, N)), .11, seed)
    pale = np.clip(np.float32(colour) * 1.4, 0, 1)
    lobes = [(-2.05, .42), (-1.05, .56), (0, .74), (1.05, .56), (2.05, .42)]
    for ang, length in lobes:
        d = np.float32((np.sin(ang), np.cos(ang)))
        side = np.float32((d[1], -d[0]))
        outline = []
        t = np.linspace(0, 1, 26)
        for s in (-1, 1):
            tt = t if s < 0 else t[::-1]
            for v in tt:
                w = .135 * length / .74 * np.sin(np.pi * min(1, v * .93 + .05)) ** .7 * (1 - .25 * v)
                w *= 1 + .34 * (((v * 4.2) % 1) - .4) * (v > .3) * (v < .92)
                outline.append(hub + d * length * v + side * s * w)
        a = np.maximum(a, mask(outline))
        img = mix(img, pale, line([hub + d * length * v for v in np.linspace(0, .86, 9)], .016) * .8)
        for v in (.35, .55, .72):
            for s in (-1, 1):
                p = hub + d * length * v
                img = mix(img, pale, line([p, p + d * .09 + side * s * .07], .008) * .55)
    stalk = line([(.5, 0), hub], .03, False)
    img = mix(img, pale, stalk)
    return img, np.maximum(a, stalk)


def blank():
    return np.zeros((N, N, 3), 'f4'), np.zeros((N, N), 'f4')


def add(img, a, m, colour, grain=.06):
    """Lay one more piece over a head."""
    c = np.float32(colour) * (1 + grain * (noise(64, int(rng.integers(1e6))) - .5) * 2)[..., None]
    img = mix(img, c, m)
    return img, np.maximum(a, m)


def disc_mask(cx, cy, r, squash=1.0, turn=0.0):
    m = np.zeros((N, N), 'u1')
    cv.ellipse(m, (int(cx * N), int(cy * N)), (max(1, int(r * N)), max(1, int(r * squash * N))), turn, 0, 360, 255, -1, cv.LINE_AA)
    return m.astype('f4') / 255


def campion():
    """Five notched pink petals round a small pale eye, from above."""
    img, a = blank()
    for i in range(5):
        t = i * 2 * np.pi / 5 + .3
        d = np.float32((np.cos(t), np.sin(t)))
        s = np.float32((-d[1], d[0]))
        c = np.float32((.5, .5))
        pts = [c + d * .04 + s * .03, c + d * .3 + s * .2, c + d * .46 + s * .1, c + d * .38, c + d * .46 - s * .1, c + d * .3 - s * .2, c + d * .04 - s * .03]
        m = mask(pts)
        r = np.hypot(X - .5, Y - .5)
        col = np.float32((.83, .33, .58))
        img, a = add(img, a, m, col)
        img = mix(img, (.6, .2, .46), line([c, c + d * .3], .012) * .5 * m)
        img = mix(img, (.95, .6, .76), np.clip((r - .26) * 3.5, 0, 1) * m * .6)
    img, a = add(img, a, disc_mask(.5, .5, .1), (.5, .16, .3))
    for i in range(7):
        t = i * 2.4
        img, a = add(img, a, disc_mask(.5 + np.cos(t) * .05, .5 + np.sin(t) * .05, .018), (.96, .85, .6))
    return img, a


def clover():
    """A head of many small tubes, seen from the side."""
    img, a = blank()
    for i in range(130):
        t = rng.random() ** .5
        ang = rng.uniform(-np.pi, np.pi)
        c = np.float32((.5 + np.cos(ang) * t * .2, .56 + np.sin(ang) * t * .26))
        d = c - np.float32((.5, .34))
        d /= np.linalg.norm(d) + 1e-6
        tip = c + d * rng.uniform(.09, .17)
        base = np.float32((.5, .4)) + (c - (.5, .4)) * .5
        shade = rng.uniform(.75, 1.15) * (1.15 - .35 * (tip[1] > .7))
        m = line([base, tip], .035)
        img, a = add(img, a, m, np.clip(np.float32((.66, .27, .46)) * shade, 0, 1))
        img, a = add(img, a, disc_mask(*tip, .016), np.clip(np.float32((.88, .55, .7)) * shade, 0, 1))
    img, a = add(img, a, line([(.5, 0), (.5, .36)], .05, False), (.25, .36, .15))
    return img, a


def umbellet():
    """A flat cluster of tiny white flowers on fine rays, from above."""
    img, a = blank()
    pts = []
    for i in range(64):
        t = i * 2.399963
        r = .47 * np.sqrt((i + .6) / 64)
        pts.append((.5 + np.cos(t) * r * rng.uniform(.9, 1.06), .5 + np.sin(t) * r * rng.uniform(.9, 1.06)))
    for p in pts[::2]:
        img, a = add(img, a, line([(.5, .5), p], .012), (.45, .55, .26))
    for p in pts:
        outer = np.hypot(p[0] - .5, p[1] - .5)
        for k in range(5):
            t = k * 1.2566 + rng.random()
            img, a = add(img, a, disc_mask(p[0] + np.cos(t) * .022, p[1] + np.sin(t) * .022, .019), (.87, .87, .8) if outer < .36 else (.93, .92, .86), .04)
        img, a = add(img, a, disc_mask(*p, .01), (.62, .66, .34))
    return img, a


def threads():
    """Adenostyles: a brush of mauve florets with long curling styles."""
    img, a = blank()
    for i in range(70):
        t = i * 2.399963 + rng.uniform(-.2, .2)
        r = .4 * np.sqrt((i + 1) / 70)
        p = np.float32((.5 + np.cos(t) * r * .55, .5 + np.sin(t) * r * .55))
        q = np.float32((.5 + np.cos(t + .25) * r * 1.12, .5 + np.sin(t + .25) * r * 1.12))
        shade = rng.uniform(.8, 1.15)
        img, a = add(img, a, line([(.5, .5), p, q], .019), np.clip(np.float32((.55, .31, .46)) * shade, 0, 1))
        img, a = add(img, a, disc_mask(*q, .02), np.clip(np.float32((.78, .55, .68)) * shade, 0, 1))
    return img, a


def monkshood():
    """The helmet of Aconitum from the side: hood above, two wings, a lip."""
    img, a = blank()
    hood = [(.47, .1), (.66, .2), (.76, .4), (.72, .58), (.56, .55), (.46, .62), (.3, .55), (.24, .36), (.33, .18)]
    img, a = add(img, a, mask(hood), (.2, .15, .56))
    wing = [(.42, .5), (.66, .52), (.7, .72), (.55, .86), (.4, .72)]
    img, a = add(img, a, mask(wing), (.25, .19, .63))
    img, a = add(img, a, mask([(.3, .56), (.46, .6), (.42, .86), (.28, .74)]), (.17, .13, .5))
    for p0, p1 in [((.45, .13), (.66, .5)), ((.4, .2), (.34, .5)), ((.55, .56), (.54, .82)), ((.34, .6), (.36, .8))]:
        img = mix(img, (.1, .06, .32), line(curve(p0, ((p0[0] + p1[0]) / 2 + .06, (p0[1] + p1[1]) / 2), p1), .014) * .7)
    img *= (1 + .3 * np.exp(-(((X - .48) / .14) ** 2 + ((Y - .24) / .16) ** 2)))[..., None]
    img, a = add(img, a, line([(.5, 0), (.48, .14)], .035, False), (.25, .3, .2))
    return img, a


def cotton():
    """A hanging tuft of long white hairs."""
    img, a = blank()
    for i in range(420):
        ang = rng.uniform(-np.pi, np.pi)
        r = rng.random() ** .6
        start = np.float32((.5, .36)) + np.float32((np.cos(ang), np.sin(ang))) * r * .12
        end = np.float32((.5 + np.cos(ang) * r * .3, .55 + np.sin(ang) * r * .3 + r * .1))
        shade = rng.uniform(.8, 1.0) - .12 * (end[1] < .5)
        img, a = add(img, a, line(curve(start, (start + end) / 2 + rng.uniform(-.05, .05, 2), end, 8), .007) * .95, (shade, shade, shade * .95), 0)
    img, a = add(img, a, disc_mask(.5, .42, .13, 1.1), (.86, .86, .82), .12)
    img, a = add(img, a, disc_mask(.5, .22, .06, 1.6), (.42, .35, .2))
    return img, np.clip(a * 1.15, 0, 1)


def florets():
    """The yellow eye of a daisy: rings of small florets."""
    img, a = blank()
    img, a = add(img, a, disc_mask(.5, .5, .46), (.72, .5, .03))
    for i in range(120):
        t = i * 2.399963
        r = .43 * np.sqrt((i + .5) / 120)
        shade = 1.12 - r * .7 + rng.uniform(-.1, .1)
        c = np.float32((.96, .72, .05)) * shade + (np.float32((-.15, .02, .03)) if r < .14 else 0)
        img, a = add(img, a, disc_mask(.5 + np.cos(t) * r, .5 + np.sin(t) * r, .032), np.clip(c, 0, 1))
        img = mix(img, np.clip(c * 1.25, 0, 1), disc_mask(.5 + np.cos(t) * r - .008, .5 + np.sin(t) * r - .008, .011))
    return img, a


def bell():
    """One flower of alpenrose: a narrow bell that flares into five lobes."""
    pts = [(.43, .02), (.57, .02), (.66, .45), (.82, .72), (.93, .9), (.74, .86), (.68, .985), (.56, .86), (.5, .99),
           (.43, .86), (.32, .985), (.27, .86), (.07, .9), (.18, .72), (.34, .45)]
    img, a = cell((.74, .2, .36), mask(pts), .08, 31)
    img = mix(img, (.52, .08, .24), 1 - np.clip(Y / .5, 0, 1))
    img = mix(img, (.88, .42, .56), np.clip((Y - .62) * 2.6, 0, 1))
    for u in (-.75, -.25, .25, .75):
        img = mix(img, (.6, .12, .28), line(curve((.5 + u * .05, .04), (.5 + u * .2, .5), (.5 + u * .36, .9)), .014) * .7)
    for _ in range(60):
        img = mix(img, (.92, .7, .72), disc_mask(rng.uniform(.3, .7), rng.uniform(.3, .75), .008) * .7)
    img *= (1 - .22 * np.abs(X - .5) * 2)[..., None]
    return img, a


def juniper():
    """A sprig of dwarf juniper: a brown twig set with short sharp needles."""
    img, a = blank()
    stems = [curve((.5, 0), (.52, .5), (.5, .96), 22)]
    for k, (y, s) in enumerate([(.14, -1), (.24, 1), (.4, -1), (.5, 1), (.66, -1), (.72, 1)]):
        stems.append(curve((.5, y), (.5 + s * .13, y + .08), (.5 + s * (.3 - .1 * y), y + .24), 14))
    for st in stems:
        img, a = add(img, a, line(st, .016, False), (.33, .26, .17))
    for st in stems:
        for i in range(1, len(st)):
            for j in range(3):
                p = st[i] + (st[i - 1] - st[i]) * rng.random()
                d = st[i] - st[i - 1]
                d /= np.linalg.norm(d) + 1e-6
                s = np.float32((-d[1], d[0])) * (1 if (j + i) % 2 else -1)
                v = d * rng.uniform(.4, 1.0) + s * rng.uniform(.3, 1.0)
                v /= np.linalg.norm(v)
                tip = p + v * rng.uniform(.045, .085)
                shade = rng.uniform(.75, 1.2)
                base = np.float32((.25, .37, .22)) if rng.random() < .8 else np.float32((.38, .46, .36))
                img, a = add(img, a, line([p, (p + tip) / 2, tip], .017), np.clip(base * shade, 0, 1), 0)
    for _ in range(9):
        st = stems[int(rng.integers(1, len(stems)))]
        p = st[int(rng.integers(4, len(st)))]
        img, a = add(img, a, disc_mask(p[0], p[1], .018), (.2, .22, .34))
    return img, a


def blade(c, ang, start, length, width):
    """Outline of an oval leaf or lobe lying out from c."""
    d = np.float32((np.cos(ang), np.sin(ang)))
    s = np.float32((-d[1], d[0]))
    t = np.linspace(0, 1, 16)
    w = width * np.sin(np.pi * np.clip(t * .94 + .03, 0, 1)) ** .65
    a = [c + d * (start + length * v) + s * x for v, x in zip(t, w)]
    b = [c + d * (start + length * v) - s * x for v, x in zip(t, w)]
    return a + b[::-1]


def rosette():
    """The end of an alpenrose shoot from above: two whorls of glossy leaves."""
    img, a = blank()
    c = np.float32((.5, .5))
    for ring, (count, length, shade) in enumerate(((9, .47, .78), (7, .38, 1.0), (4, .22, 1.22))):
        for i in range(count):
            ang = i / count * 2 * np.pi + ring * .5 + rng.uniform(-.2, .2)
            long = length * rng.uniform(.8, 1.04)
            tone = np.float32((.15, .255, .11)) * shade * rng.uniform(.85, 1.18)
            if rng.random() < .1:  # an old leaf turned rusty
                tone = np.float32((.3, .2, .08))
            m = mask(blade(c, ang, .03, long - .03, long * .2))
            img, a = add(img, a, m, np.clip(tone, 0, 1), .1)
            d = np.float32((np.cos(ang), np.sin(ang)))
            side = np.float32((-d[1], d[0]))
            img = mix(img, np.clip(tone * 1.45 + .03, 0, 1), line([c + d * .03, c + d * long * .88], .011) * .7)
            # Light lies along one half of each leaf.
            img = mix(img, np.clip(tone * 1.35, 0, 1), mask(blade(c + side * long * .07, ang, long * .25, long * .55, long * .07)) * .55 * m)
    return img, a


def head():
    """A truss of alpenrose bells seen from above and a little from the side."""
    img, a = blank()
    places = [(.5, .5), (.25, .4), (.72, .33), (.3, .7), (.68, .68), (.5, .22), (.8, .55), (.2, .55), (.5, .8)]
    for i, (x, y) in enumerate(places[::-1]):
        c = np.float32((x, y))
        turn = rng.random() * 6
        r = .17 * rng.uniform(.85, 1.1)
        shade = .82 + .3 * i / len(places)
        for k in range(5):
            m = mask(blade(c, turn + k * 1.2566, .0, r, r * .42))
            img, a = add(img, a, m, np.clip(np.float32((.8, .23, .4)) * shade, 0, 1), .08)
            img = mix(img, np.clip(np.float32((.55, .1, .26)) * shade, 0, 1), line([c, c + np.float32((np.cos(turn + k * 1.2566), np.sin(turn + k * 1.2566))) * r * .8], .008) * .6)
        img, a = add(img, a, disc_mask(x, y, r * .3), np.clip(np.float32((.4, .05, .18)) * shade, 0, 1))
        for k in range(5):
            img, a = add(img, a, disc_mask(x + np.cos(k * 2.4) * r * .22, y + np.sin(k * 2.4) * r * .22, .009), (.94, .76, .72))
    for _ in range(7):  # buds
        p = np.float32((.5, .5)) + rng.uniform(-.36, .36, 2)
        img, a = add(img, a, disc_mask(*p, .024, 1.4, rng.uniform(0, 180)), (.55, .1, .22))
    return img, a


def tuft():
    """Sprigs of juniper bristling out from one twig end."""
    one, m = juniper()
    img, a = blank()
    for i in range(9):
        ang = i * 40 + rng.uniform(-14, 14)
        scale = rng.uniform(.42, .53)
        M = cv.getRotationMatrix2D((N * .5, 0), float(ang), float(scale))
        M[:, 2] += (0, N * .5)
        shade = .76 + .34 * i / 9
        rgb = cv.warpAffine(one, M, (N, N), flags=cv.INTER_LINEAR)
        cover = cv.warpAffine(m, M, (N, N), flags=cv.INTER_LINEAR)
        img = mix(img, np.clip(rgb * shade, 0, 1), cover)
        a = np.maximum(a, cover)
    return img, a


def main():
    elong = lambda w, blunt=.55: (lambda t: w * np.sin(np.pi * np.clip(t * .86 + .07, 0, 1)) ** blunt * (.55 + .45 * min(1, t * 2.6)))
    broad = lambda w: (lambda t: w * (np.sin(np.pi * np.clip(t * .66 + .02, 0, 1)) ** .9 if t < .8 else .98 * np.sqrt(max(0, 1 - ((t - .8) / .21) ** 2))))
    lance = lambda w: (lambda t: w * np.sin(np.pi * min(1, t * .97 + .015)) ** 1.15 * (1.12 - .35 * t))
    oval = lambda w: (lambda t: w * np.sqrt(max(0, 1 - (2 * t - 1) ** 2)) + .012 * (t < .1))
    cells = [
        petal((.89, .89, .85), elong(.2, .35), 4, (.66, .68, .62), (.8, .82, .66), .2, notch=2, grain=.035, seed=2),
        petal((.97, .80, .03), broad(.44), 9, (.84, .62, .02), (.72, .68, .04), .5, grain=.05, seed=4),
        petal((.45, .31, .76), broad(.43), 7, (.23, .10, .48), (.84, .78, .92), .45, notch=1, grain=.06, seed=6),
        petal((.05, .16, .72), lambda t: .42 * (1 - t ** 2.4) * (.45 + .55 * min(1, t * 2)) + .01, 5, (.02, .06, .34), (.04, .2, .3), .55, grain=.1, seed=8, tip=.99),
        petal((.98, .66, .02), elong(.17, .45), 5, (.8, .45, .02), (.9, .52, .02), .3, notch=2, grain=.06, seed=10),
        campion(), clover(),
        petal((.97, .79, .04), broad(.45), 7, (.72, .66, .08), (.6, .62, .08), .4, grain=.08, seed=12),
        leaf((.22, .34, .13), lance(.27), 5, serr=9, tooth=.2, seed=13),
        palmate((.19, .31, .12)),
        kidney((.19, .31, .14)),
        umbellet(), threads(), monkshood(), cotton(), florets(),
        leaf((.145, .245, .11), oval(.25), 5, gloss=.09, seed=17),
        bell(), juniper(),
        (np.ones((N, N, 3), 'f4'), np.ones((N, N), 'f4')),
        rosette(), tuft(), head(),
    ]
    atlas = np.zeros((ROWS * S, COLS * S, 4), 'f4')
    for i, (img, a) in enumerate(cells):
        a = a.copy()
        if i != 19:  # a clear rim keeps neighbours out of the mipmaps
            rim = np.clip(np.minimum(np.minimum(X, 1 - X), np.minimum(Y, 1 - Y)) * N / 6, 0, 1)
            a *= np.where((i == 8) | (i == 16) | (Y < .5), np.maximum(rim, (Y < .06) * 1.0), rim)
        # Colour runs out under the clear part, so no edge turns dark.
        m = (a > .5).astype('f4')
        out, w = img * m[..., None], m.copy()
        for s in (3, 9, 27, 81):
            b = cv.GaussianBlur(img * m[..., None], (0, 0), s)
            q = cv.GaussianBlur(m, (0, 0), s)
            k = (w < .5) & (q > .01)
            out[k] = (b / np.maximum(q, 1e-4)[..., None])[k]
            w[k] = 1
        out[w < .5] = (img * m[..., None]).sum((0, 1)) / max(1, m.sum())
        rgba = np.dstack([np.clip(out, 0, 1), np.clip(a, 0, 1)])
        small = cv.resize(rgba, (S, S), interpolation=cv.INTER_AREA)
        r, c = divmod(i, COLS)
        atlas[r * S:(r + 1) * S, c * S:(c + 1) * S] = small
    u = (np.clip(atlas, 0, 1) * 255 + .5).astype('u1')
    Image.fromarray(u).save('public/art/flora.webp', quality=92, method=6, alpha_quality=96)
    Image.fromarray(u).save('.tmp/polish/atlas.png')


if __name__ == '__main__':
    import os
    os.makedirs('.tmp/polish', exist_ok=True)
    main()
