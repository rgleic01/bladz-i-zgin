"""Paints the deep-forest battle backdrop (wolves, the Leszy) as layers in public/assets/looks/battle-forest/.

  python3 scripts/art/build_forest_battle.py [--preview]      (needs numpy, scipy and Pillow)

Deep in the puszcza at night: rows of trunks fading into pale fog (Scots pines rust-red high up, spruces, an old
oak), moonlight falling through a gap in the canopy, a black brook crossing behind the fighters. The floor is
moss, needles and roots, with bilberry, ferns and fly agarics, and a ring of pale mushrooms on the enemies' side.
Dark boughs and fern fronds frame the front. Enemies stand on the left, the party on the right.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from backdrop import H, W, blank, blend, haze, over, save, xx, yy  # noqa: E402
from pix import NAMES, Canvas, boulder, fbm, fern, leaf_mass, spruce, sway  # noqa: E402

FRAMES = 6
HORIZON = 62  # where the far floor meets the fog
GAP = (150, -10)  # the hole in the canopy the moonlight comes through
rng = np.random.default_rng(2412)
FOG = np.array([96, 124, 118.0])

# ---- sky: there is no sky, only fog between the trunks, palest low down and under the canopy gap
sky = np.zeros((H, W, 4), np.uint8)
mist = fbm(H, W, 30, rng, 3)
t = 0.18 + 0.5 * np.exp(-((yy - HORIZON + 6) / 26.0) ** 2) + (mist - 0.5) * 0.24
t += 0.22 * np.exp(-(((xx - GAP[0]) / 70.0) ** 2)) * np.clip(1 - yy / 120, 0, 1)
t -= 0.2 * np.clip((yy - HORIZON) / 40, 0, 1)
sky[..., :3] = blend([(8, 14, 18), (14, 26, 30), (28, 45, 47), (52, 74, 72), (88, 112, 104), (138, 158, 142)], t)
sky[..., 3] = 255
# shafts of moonlight slanting down through the gap, from upper left to lower right
shaft = np.zeros((H, W))
for x0, wd, a in ((118, 10, 0.15), (140, 16, 0.2), (166, 7, 0.13), (184, 12, 0.11), (96, 6, 0.08)):
    centre = x0 + (yy - GAP[1]) * 0.42
    shaft += a * np.clip(1 - np.abs(xx - centre) / wd, 0, 1) * np.clip(1 - yy / 150, 0, 1)
lit = sky[..., :3].astype(float) + shaft[..., None] * np.array([170, 190, 170.0])
sky[..., :3] = np.clip(lit, 0, 255).astype(np.uint8)


def trunk(w, h, seed, kind="pine", flare=1.6):
    """A tall straight trunk from above the frame to the ground: bark texture lit from the left, roots flaring at
    the foot. Pines turn rust-red and flaky high up; spruce trunks are grey with dead twigs; oak is gnarled."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    n = fbm(h, w, 3, r, 2)
    plates = fbm(h, w, 2, r, 1)
    cx = w / 2 + r.uniform(-1, 1)
    base_half = w / 2 / flare - 1
    for y in range(h):
        u = y / h
        half = base_half * (0.86 + 0.14 * u) + max(0, u - 0.86) / 0.14 * base_half * (flare - 1)
        wob = math.sin(y * 0.07 + seed) * (1.2 if kind == "oak" else 0.3)
        for x in range(int(cx + wob - half), int(cx + wob + half) + 1):
            s = (x - cx - wob) / max(1, half)
            if abs(s) > 1:
                continue
            shade = 0.5 - 0.36 * s - 0.12 * s * s
            if kind == "pine" and u < 0.55:  # rust-red flaking bark high up, grey-brown plates below
                name = "rust"
                v = shade - 0.04 + (plates[y, x] - 0.5) * 0.3
            else:
                name = "bark"
                crack = (plates[y, x] > 0.56) if kind != "spruce" else ((x + y // 6) % 5 == 0)
                v = shade - 0.18 * crack + (n[y, x] - 0.5) * 0.18
                if kind == "pine" and u < 0.65:
                    name = "rust" if r.random() < (0.65 - u) * 8 else "bark"
            c.put(x, y, v, name)
    if kind == "spruce":  # dead lower twigs
        for _ in range(int(h / 8)):
            y = r.uniform(0, h * 0.7)
            side = r.choice([-1, 1])
            ln = r.uniform(4, w * 0.6)
            c.line(cx + side * base_half * 0.8, y, cx + side * (base_half + ln), y + ln * 0.4, 1, 1, "bark", 0.3)
    if kind == "oak":  # deep vertical furrows, bracket fungi
        for x in range(w):
            if (x * 7 + seed) % 5 == 0:
                for y in range(h):
                    if c.mask[y, x] and (y + x * 3) % 11 > 1:
                        c.light[y, x] *= 0.45
        for fy in (h * 0.5, h * 0.54):
            c.ellipse(cx + base_half * 0.6, fy, 5, 1.6, "thatch", 0.6, 0.3)
    if kind == "oak":  # a hollow
        for y in range(int(h * 0.62), int(h * 0.78)):
            for x in range(int(cx - 3), int(cx + 2)):
                c.put(x + math.sin(y * 0.3), y, 0.03, "bark")
    # moss on the north (left) side, low
    for _ in range(int(w * h / 30)):
        y, x = r.uniform(h * 0.5, h - 1), r.uniform(cx - base_half * flare, cx)
        if c.mask[int(y), int(np.clip(x, 0, w - 1))] and r.random() < (y / h) ** 2:
            c.put(x, y, 0.3 + r.uniform(0, 0.14), "grass")
    c.outline()
    return c


def canopy(c, y0, y1, density, name, r):
    """A ceiling of dark needles and leaves across the top, with a hole where the moon comes through."""
    for _ in range(density):
        x, y = r.uniform(-10, W + 10), r.uniform(y0, y1)
        if abs(x - GAP[0]) < 54 - y * 1.4:
            continue
        leaf_mass(c, x, y, r.uniform(10, 20), r.uniform(4, 8), name, r, 0.2 + 0.2 * (y / y1), 2)


# ---- far: three rows of trunks going back into the fog, a canopy over them
far = blank()
for amount, count, wrange, nm, top_y in ((0.82, 26, (3, 6), "spruce", 6), (0.68, 16, (5, 9), "pine", 2), (0.5, 10, (8, 13), "spruce", 0)):
    row = blank()
    for i in range(count):
        x = (i + rng.uniform(0.1, 0.9)) * W / count
        w = int(rng.integers(*wrange))
        base = HORIZON + int((1 - amount) * 14) + int(rng.integers(-1, 2))
        kind = rng.choice(["pine", "spruce", "spruce"]) if nm == "spruce" else rng.choice(["pine", "pine", "spruce"])
        tr = trunk(w + 4, base + 4, int(rng.integers(1e6)), kind, 1.3)
        row = over(row, tr.rgba(), x - tr.w // 2, -4)
    c = Canvas(W, H)
    canopy(c, top_y - 8, top_y + 20, 30, nm, rng)
    for _ in range(12):  # spruce spires against the fog
        sx = rng.uniform(0, W)
        if abs(sx - GAP[0]) < 40:
            continue
        s = spruce(int(rng.integers(12, 20)), int(rng.integers(26, 40)), int(rng.integers(1e6)))
        row = over(row, s.rgba(), sx - s.w // 2, top_y - 8 + rng.uniform(0, 10))
    row = over(row, c.rgba(), 0, 0)
    far = over(far, haze(row, amount, FOG), 0, 0)

# ---- mid: the near trunks framing the clearing, an old oak on the left, beard lichen
mid = blank()
NEAR = ((10, 58, "oak", 0.0, 98), (62, 14, "spruce", 0.3, 72), (206, 12, "pine", 0.32, 70), (236, 18, "pine", 0.2, 75), (336, 32, "pine", 0.06, 100), (114, 10, "spruce", 0.4, 68))
lich = Canvas(W, H)
for _ in range(90):  # brodaczka hanging from the near branches at the top
    x, y = rng.uniform(0, W), rng.uniform(0, 16)
    if abs(x - GAP[0]) < 46:
        continue
    for k in range(int(rng.uniform(3, 12))):
        lich.put(x + math.sin(k * 0.8) * 0.6, y + k, 0.5 - 0.02 * k, "cabbage")
mc = Canvas(W, H)
canopy(mc, -12, 8, 24, "spruce", rng)
mid = over(mid, mc.rgba(), 0, 0)
mid = over(mid, lich.rgba(), 0, 0)

def boughs():
    """Dark spruce boughs fanning in from the top corners, each drooping at its end."""
    out = blank()
    for i, dirn in enumerate((1, -1)):
        c = Canvas(130, 50)
        r = np.random.default_rng(1400 + i)
        ox = 0 if dirn > 0 else 130
        for k in range(5):
            ln = r.uniform(60, 120)
            y0 = r.uniform(-4, 10)
            for s in range(int(ln)):
                u = s / ln
                bx, by = ox + dirn * s, y0 + 16 * u * u + 3 * k
                c.put(bx, by, 0.28, "bark")
                if s % 2 == 0:
                    drop = int((4 + 10 * u) * r.uniform(0.6, 1.0))
                    for d in range(drop):
                        c.put(bx + r.choice([-1, 0, 1]), by + d, 0.4 - 0.025 * d + r.uniform(-0.06, 0.06), "spruce")
        out = over(out, c.rgba(), 0 if dirn > 0 else W - 130, -10)
    out[..., :3] = (out[..., :3] * 0.55).astype(np.uint8)
    return out


mid = over(mid, boughs(), 0, 0)


# ---- the brook behind the fighters (shows through a hole in the ground), moonlit where the shafts fall
BROOK = lambda x: HORIZON + 6 + 2.5 * math.sin(x / 38 + 0.6)  # noqa: E731
brook_y = np.array([BROOK(x) for x in range(W)])
half = 2.6 - 0.004 * xx
brook = np.abs(yy - brook_y[None, :]) < half
frames = []
ripple = [fbm(H, W * 2, 6, rng, 2, tile=True) for _ in range(2)]
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    off = int(f * W / FRAMES / 3)
    r = np.roll(ripple[0], off, 1)[:, :W] * 0.6 + np.roll(ripple[1], -off, 1)[:, :W] * 0.4
    tt = 0.2 + (r - 0.5) * 0.4 + 2.6 * shaft * (r > 0.5) + 0.1 * (yy < brook_y[None, :] - half * 0.4)
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = blend([(6, 13, 17), (11, 24, 29), (22, 42, 46), (46, 72, 72), (96, 124, 114), (172, 190, 168)], tt)
    img[..., 3] = np.where(brook, 255, 0)
    frames.append(img)

# ---- the floor: moss, needles, roots; brighter where the moon falls; two places to stand
g = Canvas(W, H)
n1, n2, n3 = fbm(H, W, 34, rng), fbm(H, W, 10, rng), fbm(H, W, 3, rng, 1)
floor = (yy >= HORIZON - 2 + (n2 - 0.5) * 4) & ~brook
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
pool = np.exp(-(((xx - 196) / 64.0) ** 2 + ((yy - 112) / 22.0) ** 2))  # where the moonlight lands
light = 0.27 + (n1 - 0.5) * 0.28 + (n2 - 0.5) * 0.14 + (n3 - 0.5) * 0.12 - 0.2 * z + 0.24 * pool
g.region(floor, np.clip(light, 0.03, 0.9), "grass")
needles = floor & (n1 + (n2 - 0.5) * 0.3 + (n3 - 0.5) * 0.5 < 0.4)
g.ramp[needles] = NAMES.index("thatch")
g.light[needles] = (light * 0.9 + (n3 - 0.5) * 0.2)[needles]
dirt = floor & (n2 + (n3 - 0.5) * 0.4 < 0.22)
g.ramp[dirt] = NAMES.index("earth")
# far floor (beyond the brook) fades into the fog
farf = floor & (yy < brook_y[None, :])
g.light[farf] = 0.22 + (n3[farf] - 0.5) * 0.1
# banks of the brook: a dark cut, a lit lip on the far side
for k in range(1, 4):
    near = floor & np.roll(brook, k, 0)
    g.light[near] = [0.06, 0.12, 0.18][k - 1]
    g.ramp[near] = NAMES.index("earth")
lip = floor & np.roll(brook, -1, 0)
g.light[lip] = 0.5
# roots: snaking from the big trunks across the floor
for sx, sy, n, w0 in ((8, 96, 5, 5.5), (336, 100, 4, 5), (236, 75, 3, 3), (206, 70, 2, 2.4), (62, 72, 2, 2.4)):
    for i in range(n):
        a = math.pi * (0.1 + 0.8 * (i + rng.uniform(0.2, 0.8)) / n)
        x, y, w = sx + math.cos(a) * w0 * 2, sy - 1, w0 * rng.uniform(0.7, 1.0)
        for k in range(int(rng.uniform(10, 26) * w0 / 3)):
            a += rng.uniform(-0.18, 0.18)
            x += math.cos(a) * 1.3
            y += abs(math.sin(a)) * 0.45
            w = max(1.2, w * 0.95)
            wi = int(round(w))
            for d in range(wi):
                g.put(x, y - d, 0.2 + 0.36 * (d == wi - 1) + 0.12 * (d == wi - 2) + 0.2 * pool[int(y), int(np.clip(x, 0, W - 1))], "bark")
            g.put(x, y + 1, 0.04, "bark"), g.put(x + 1, y + 1, 0.06, "bark")
# moss stitches
for y, x in sorted((int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 2))) for _ in range(5000)):
    if not floor[y, x] or g.ramp[y, x] != NAMES.index("grass") or brook[min(H - 1, y + 2), x]:
        continue
    scale = 1 + int(2.6 * (y - HORIZON) / 118 + rng.random())
    base = 0.32 + (n1[y, x] - 0.5) * 0.3 - 0.2 * z[y, x] + 0.3 * pool[y, x]
    for k in range(scale):
        g.put(x, y - k, np.clip(base - 0.1 + 0.3 * k / scale, 0.04, 0.85), "grass")
for _ in range(220):  # fallen needles and cones
    y, x = int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 3))
    if floor[y, x]:
        g.put(x, y, rng.uniform(0.35, 0.6), "thatch")
        if rng.random() < 0.1:
            g.put(x + 1, y, 0.25, "wood"), g.put(x, y + 1, 0.15, "wood")
ground = g.rgba(0.5)


def bilberry(seed, w=22, h=12):
    """Borówka: a low tangle of small bright-green leaves on wiry stems, a few dark blue berries."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(4):
        leaf_mass(c, r.uniform(w * 0.25, w * 0.75), r.uniform(h * 0.4, h * 0.7), w * 0.24, h * 0.32, "grass", r, 0.42, 1)
    for _ in range(5):
        x, y = r.uniform(3, w - 3), r.uniform(3, h - 3)
        if c.mask[int(y), int(x)]:
            c.put(x, y, 0.5, "paint"), c.put(x, y - 1, 0.7, "paint")
    c.outline()
    return c


def fly_agaric(seed, size=1.0):
    """Muchomor: a red cap with white flecks on a pale stem."""
    r = np.random.default_rng(seed)
    w, h = int(10 * size) + 2, int(11 * size) + 2
    c = Canvas(w, h)
    cx = w / 2
    c.line(cx, h - 1, cx, h * 0.45, 2 * size + 0.5, 1.6 * size + 0.5, "bone", 0.62)
    c.ellipse(cx, h * 0.38, 4.4 * size, 2.6 * size, "herb", 0.5, 0.5)
    for _ in range(int(6 * size)):
        a, d = r.uniform(math.pi * 1.05, math.pi * 1.95), r.uniform(0.3, 0.9)
        c.put(cx + math.cos(a) * d * 4 * size, h * 0.38 + math.sin(a) * d * 2.2 * size, 0.92, "bone")
    c.outline()
    return c


def pale_cap(seed):
    r = np.random.default_rng(seed)
    c = Canvas(7, 7)
    c.line(3.5, 6, 3.5, 3, 1.2, 1, "bone", 0.5)
    c.ellipse(3.5, 2.6, 2.8 + r.uniform(-0.4, 0.4), 1.6, "bone", 0.66, 0.4)
    c.outline()
    return c


def mossy_log(w, h, seed):
    """A fallen spruce, half sunk in moss, a broken end showing its rings."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    c.line(4, h * 0.6, w - 6, h * 0.5, h * 0.42, h * 0.36, "bark", 0.36)
    for _ in range(int(w * 3)):
        x, y = r.uniform(4, w - 6), r.uniform(0, h * 0.5)
        if c.mask[int(y), int(x)]:
            c.put(x, y, 0.32 + r.uniform(0, 0.2), "grass")
    c.ellipse(w - 6, h * 0.5, h * 0.18, h * 0.36, "wood", 0.62, 0.2)
    c.ellipse(w - 6, h * 0.5, h * 0.08, h * 0.16, "wood", 0.42, 0.1)
    c.outline()
    return c


stuff = []
for i, (x, y) in enumerate([(24, 102), (176, 92), (300, 110), (330, 144), (188, 130), (244, 160), (6, 150), (156, 160)]):
    stuff.append((y, x, bilberry(800 + i, int(18 + y / 8), int(9 + y / 18))))
for i, (x, y) in enumerate([(40, 86), (172, 76), (316, 84), (196, 104), (150, 120), (290, 168), (112, 172), (228, 132)]):
    stuff.append((y, x, fern(int(16 + y / 9), int(10 + y / 13), 900 + i)))
for i, (x, y, s) in enumerate([(184, 116, 1.0), (192, 119, 0.7), (268, 132, 1.2), (44, 168, 1.4)]):
    stuff.append((y, x, fly_agaric(1000 + i, s)))
# the ring of pale mushrooms where the enemies stand
for k in range(11):
    a = 2 * math.pi * k / 11 + rng.uniform(-0.1, 0.1)
    stuff.append((int(124 + math.sin(a) * 22), int(88 + math.cos(a) * 62), pale_cap(1100 + k)))
stuff.append((80, 262, boulder(18, 12, 1200)))
stuff.append((176, 292, mossy_log(56, 14, 1201)))
for x, w, kind, amount, foot in NEAR:
    tr = trunk(w, foot + 6, abs(x) * 13 + 5, kind, 1.9 if kind == "oak" else 1.6)
    stuff.append((foot, x, tr, amount))
for y, x, c, *amt in sorted(stuff, key=lambda s: s[0]):
    if amt:  # a trunk: from above the frame down to its foot
        im = haze(c.rgba(), amt[0], FOG)
        sh = ((xx - x - c.w * 0.35) / (c.w * 0.9)) ** 2 + ((yy - y + 2) / (c.w * 0.18)) ** 2 < 1
        sh &= ground[..., 3] > 0
        ground[sh, :3] = (ground[sh, :3] * 0.55).astype(np.uint8)
        ground = over(ground, im, x - c.w // 2, y + 6 - c.h)
        continue
    im = c.rgba()
    sh = ((xx - x - c.w * 0.1) / (c.w * 0.5)) ** 2 + ((yy - y + 1) / max(2, c.w * 0.14)) ** 2 < 1
    sh &= ground[..., 3] > 0
    ground[sh, :3] = (ground[sh, :3] * 0.62).astype(np.uint8)
    ground = over(ground, haze(im, max(0, 0.3 - (y - 60) / 200), FOG), x - c.w // 2, y - c.h)

# ---- foreground: a dark spruce bough from the top corners, fern fronds at the bottom, swaying
front = []
for f in range(4):
    im = blank()
    ph = 2 * math.pi * f / 4
    for i, (x, w, h) in enumerate([(-8, 60, 40), (40, 46, 30), (176, 40, 26), (220, 58, 34)]):
        c = fern(w, h, 1300 + i, "spruce")
        im = over(im, sway(c.rgba(), ph + i, 2.2, 0.05), x, H - h + 8)
    im[..., :3] = (im[..., :3] * 0.42).astype(np.uint8)
    front.append(im)

save("forest", {"sky": sky, "far": far, "mid": mid, "ground": ground}, frames, front, "/tmp/forest-battle.png" if "--preview" in sys.argv else None)
