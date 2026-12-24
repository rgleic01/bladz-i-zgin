"""Paints the high-road battle backdrop (a grey autumn afternoon) as layers (344x180, shown at 3x) in
public/assets/looks/battle-gosciniec/.

  python3 scripts/art/build_gosciniec_battle.py [--preview]

Back to front: sky (low overcast, a pale band where the sun is behind it, crows), far (the woods turning gold and
rust, and far off down the road the town: its walls and a brick church tower), water (frames: the sky in the
puddles), mid (strips of field going away, stooks of rye, the gallows on the left, a lone oak, the pillar shrine,
rail fences along the road), ground (the rutted road and its verges), front (thistles and a fence post).
Enemies stand left, the party right, as in every backdrop.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from backdrop import H, W, blank, blend, haze, over, save, xx, yy  # noqa: E402
from pix import NAMES, Canvas, fbm, leaf_mass, spruce, sway  # noqa: E402

HORIZON, FRAMES = 62, 6
rng = np.random.default_rng(1411)
SUN = (250, HORIZON - 12)  # the pale place in the clouds, over the town
GREY = np.array([92, 98, 102.0])  # haze colour near the horizon

# ---- sky
sky = np.zeros((H, W, 4), np.uint8)
streak = ndi.zoom(fbm(H, W // 8 + 2, 7, rng, 3), (1, 8), order=1)[:, :W]
glow = np.exp(-(((xx - SUN[0]) / 110) ** 2 + ((yy - SUN[1]) / 30) ** 2))
t = 0.3 + np.clip(yy / (HORIZON + 4), 0, 1) ** 1.2 * 0.36 + glow * 0.34
cloud = (streak > 0.52) & (yy < HORIZON - 2)
t = np.where(cloud, t - 0.1 + 0.08 * ((yy % 4) == 0), t + (streak - 0.5) * 0.06)
sky[..., :3] = blend([(22, 28, 36), (40, 48, 56), (62, 70, 76), (86, 92, 96), (116, 120, 118), (150, 150, 140)], t)
sky[..., 3] = 255
for k in range(11):  # crows going over, far off
    cx, cy = 70 + k * 9 + rng.integers(-4, 5), 18 + rng.integers(-6, 7) + k % 3
    up = k % 2
    for dx, dy in ((-2, -up), (-1, 0), (0, 0), (1, 0), (2, -up)):
        sky[cy + dy, cx + dx, :3] = [24, 26, 30]

# ---- far: the woods, and in a gap the town down the road
far = blank()


def autumn_blob(w, h, seed):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    c.line(w / 2, h - 1, w / 2, h * 0.5, 2, 1, "bark", 0.3)
    for _ in range(5):
        leaf_mass(c, r.uniform(w * 0.25, w * 0.75), r.uniform(h * 0.25, h * 0.6), w * 0.3, h * 0.25,
                  str(r.choice(["oak", "rust", "thatch", "oak"])), r, 0.4)
    return c


for amount, y, sizes, step in ((0.66, HORIZON + 1, (10, 18), 5), (0.48, HORIZON + 3, (14, 26), 7)):
    x = -8
    while x < W + 8:
        h = int(rng.integers(*sizes))
        if 214 < x < 290:  # the gap where the road goes
            x += step
            continue
        s = spruce(max(8, int(h * 0.5)), h, int(rng.integers(1e6))) if rng.random() < 0.2 else autumn_blob(int(h * 1.1), h, int(rng.integers(1e6)))
        far = over(far, haze(s.rgba(), amount, GREY), x - s.w // 2, y - s.h)
        x += step * rng.uniform(0.5, 1.5)


def town(w=70, h=34):
    """The town far off: a stretch of wall with a gate tower, roofs behind, a brick church tower with a spire."""
    c = Canvas(w, h)
    for x in range(w):  # the wall
        for y in range(h - 6, h):
            c.put(x, y, 0.36 + 0.06 * (x % 6 < 1) - 0.08 * (y == h - 1), "stone")
        if x % 4 < 2:
            c.put(x, h - 7, 0.4, "stone")
    for x in range(8, 18):  # the gate tower
        for y in range(h - 14, h - 6):
            c.put(x, y, 0.4 - 0.1 * (x > 14), "stone")
    for y in range(h - 18, h - 14):
        for x in range(7, 19):
            if abs(x - 12.5) < (y - (h - 19)) * 1.6:
                c.put(x, y, 0.34, "rust")
    for rx, rw, rh in ((22, 10, 5), (34, 8, 4), (52, 12, 6)):  # roofs over the wall
        for y in range(rh):
            inset = rh - 1 - y
            for x in range(rx + inset, rx + rw - inset):
                c.put(x, h - 6 - rh + y, 0.3 + 0.1 * (x < rx + rw / 2), "rust")
    tx = 44  # the church tower: brick, a steep spire
    for y in range(h - 24, h - 6):
        for x in range(tx, tx + 6):
            c.put(x, y, 0.44 - 0.12 * (x > tx + 3), "rust")
    for y in range(h - 33, h - 24):
        half = (y - (h - 33)) / 9 * 3.4
        for x in range(int(tx + 3 - half), int(tx + 3 + half) + 1):
            c.put(x, y, 0.3, "stone")
    c.put(tx + 1, h - 20, 0.08, "bark"), c.put(tx + 4, h - 20, 0.08, "bark")
    return c


TOWN_AT = (252, HORIZON + 2)
tw = town()
far = over(far, haze(tw.rgba(0.3), 0.5, GREY), TOWN_AT[0] - tw.w // 2, TOWN_AT[1] - tw.h)

# ---- the road and its puddles (the water layer shows through holes in the ground)
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
road_c = 252 - 150 * z ** 1.25  # from the town gate it comes towards us, swinging left
road_w = 6 + 170 * z ** 1.15
road = np.abs(xx - road_c) < road_w / 2 + (fbm(H, W, 12, rng) - 0.5) * 10 * (0.3 + z)
road &= yy > HORIZON + 1
pud_f = np.zeros((H, W))
for px, py, rx, ry in ((214, 88, 12, 2.4), (178, 110, 18, 3.4), (150, 168, 24, 4.4), (232, 78, 6, 1.4), (204, 98, 9, 2)):
    pud_f = np.maximum(pud_f, 1 - (((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2))
pud_f += (fbm(H, W, 5, rng, 2) - 0.5) * 0.5
puddle = (pud_f > 0.2) & road
frames = []
ripple = [fbm(H, W * 2, 6, rng, 2, tile=True) for _ in range(2)]
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    img = np.zeros((H, W, 4), np.uint8)
    mirror_y = np.clip(2 * HORIZON - yy + 30, 0, H - 1).astype(int)
    tt = 0.4 + 0.3 * (1 - z) + (ripple[0][yy, (xx + f * 3) % (W * 2)] - 0.5) * 0.22 * math.cos(a) + (ripple[1][yy, (xx * 2 + f * 5) % (W * 2)] - 0.5) * 0.12
    tt += 0.3 * glow[mirror_y, xx]
    img[..., :3] = blend([(24, 30, 38), (46, 54, 62), (78, 86, 92), (118, 122, 120), (156, 156, 146)], tt)
    img[..., 3] = np.where(puddle, 255, 0)
    frames.append(img)

# ---- ground: fields in strips going away, the road, the verges
g = Canvas(W, H)
n1, n2, n3 = fbm(H, W, 40, rng), ndi.zoom(fbm(H * 2, W, 12, rng), (0.5, 1), order=1), fbm(H, W, 3, rng, 1)
solid = yy > HORIZON
light = 0.4 + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.14 + (n3 - 0.5) * 0.1
light -= 0.22 * np.clip((yy - 120) / 60, 0, 1)
g.region(solid, np.clip(light, 0.03, 0.9), "grass")
# the fields: bands across the view that narrow with distance, each its own crop, a balk of grass between
depth = 1 / np.maximum(z, 0.02) + (xx - 172) / 344 * 0.5 + (n1 - 0.5) * 0.25  # equal distance: closer together far off
cuts = np.cumsum(rng.uniform(0.35, 1.1, 60))  # field edges at uneven distances
band = np.searchsorted(cuts, depth)
field_kind = ["thatch", "earth", "thatch", "rust", "earth", "grass", "thatch", "earth"]
for b in range(0, 60):
    m = solid & ~road & (band == b)
    if not m.any():
        continue
    k = field_kind[b % len(field_kind)]
    rows = (np.floor(depth * 14) % 2 == 0)
    if k == "earth":  # ploughed: furrows
        g.ramp[m] = NAMES.index("earth")
        g.light[m] = np.clip(light - 0.08 + 0.1 * rows, 0.03, 0.9)[m]
    elif k == "thatch":  # stubble
        g.ramp[m] = NAMES.index("thatch")
        g.light[m] = np.clip(light + 0.08 - 0.08 * rows, 0.03, 0.9)[m]
    elif k == "rust":  # buckwheat stubble
        g.ramp[m] = NAMES.index("heather")
        g.light[m] = np.clip(light + 0.02 - 0.06 * rows, 0.03, 0.9)[m]
    edge = m & (np.abs(depth - cuts[b - 1]) < 0.05 + 0.03 * (1 - z)) if b > 0 else m & False
    g.ramp[edge] = NAMES.index("grass")
near = solid & (z > 0.62)  # the near verge is grass, not field
g.ramp[near & ~road] = NAMES.index("grass")
g.light[near & ~road] = np.clip(light, 0.03, 0.9)[near & ~road]
g.ramp[road] = NAMES.index("earth")
rut = np.exp(-((np.abs(xx - road_c) - road_w * 0.2) / (1 + 2 * z)) ** 2)
g.light[road] = np.clip(light + 0.12 - 0.18 * rut * (0.5 + n1), 0.03, 0.9)[road]
crown = road & (np.abs(xx - road_c) < road_w * 0.06) & (n3 > 0.45)
g.ramp[crown] = NAMES.index("grass")
g.mask[puddle] = False
near_rim = ~puddle & np.roll(puddle, -1, 0) & solid
g.light[near_rim] = 0.12
for y, x in sorted((int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 2))) for _ in range(4200)):
    if not solid[y, x] or road[y, x] or puddle[y, x] or (g.ramp[y, x] != NAMES.index("grass") and rng.random() < 0.8):
        continue
    scale = 1 + int(3.6 * (y - HORIZON) / 116 + rng.random())
    lean = rng.choice([-1, 0, 0, 1])
    base = g.light[y, x]
    for k in range(scale + 1):
        g.put(x + (lean if k == scale else 0), y - k, np.clip(base - 0.1 + 0.28 * k / (scale + 1), 0.04, 0.8), "thatch" if rng.random() < 0.5 else "grass")
for _ in range(500):  # stones and fallen leaves on the road
    y, x = int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 4))
    if road[y, x] and not puddle[y, x]:
        if rng.random() < 0.5:
            g.put(x, y, rng.uniform(0.45, 0.7), "stone"), g.put(x, y + 1, 0.12, "earth")
        else:
            g.put(x, y, rng.uniform(0.45, 0.7), "rust"), g.put(x + 1, y, 0.4, "rust")
ground = g.rgba(0.5)
far_haze = np.clip(1 - z / 0.45, 0, 1) ** 1.5 * 0.6
ground[..., :3] = (ground[..., :3] * (1 - far_haze[..., None]) + GREY * far_haze[..., None]).astype(np.uint8)

# ---- standing in the fields (drawn onto the ground layer, which covers mid): stooks, the gallows, a lone oak, the pillar shrine, rail fences down the road
mid = blank()


def stook(s, seed):
    """A kopka: sheaves of rye stood together, heads up, a capping sheaf on top."""
    r = np.random.default_rng(seed)
    w, h = int(12 * s) + 2, int(14 * s) + 2
    c = Canvas(w, h)
    for y in range(int(3 * s), h):
        half = (w / 2 - 1) * min(1, 0.4 + (y / h) * 0.8)
        for x in range(int(w / 2 - half), int(w / 2 + half) + 1):
            c.put(x, y, 0.62 - 0.36 * (x - w / 2 + half) / (2 * half) - 0.12 * (y / h) + r.uniform(-0.06, 0.06), "thatch")
    for x in range(int(w / 2 - 2 * s), int(w / 2 + 2 * s) + 1):
        c.put(x, int(2 * s), 0.7, "thatch")
    c.outline()
    return c


def gallows(s=1.0):
    c = Canvas(int(34 * s), int(60 * s))
    px = int(26 * s)
    for y in range(int(3 * s), c.h):
        for x in range(px - 2, px + 2):
            c.put(x, y, 0.4 - 0.08 * (x - px + 2), "wood")
    for x in range(int(4 * s), px + 2):
        c.put(x, int(4 * s), 0.46, "wood"), c.put(x, int(4 * s) + 1, 0.28, "wood")
    for k in range(int(11 * s)):
        c.put(px - 2 - k, int(16 * s) - k, 0.36, "wood")
    for y in range(int(6 * s), int(22 * s)):
        c.put(int(7 * s), y, 0.5, "thatch")
    for a in range(16):
        t = a / 16 * 2 * math.pi
        c.put(7 * s + 2.2 * math.sin(t), 25 * s + 3 * math.cos(t), 0.46, "thatch")
    c.ellipse(16 * s, 2.4 * s, 2.2, 1.6, "bark", 0.12, 0.2)  # a crow on the arm
    c.outline()
    return c


def field_oak(w, h, seed):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    c.line(w / 2, h - 1, w / 2 - 1, h * 0.45, 6, 3, "bark", 0.3)
    for k in (-1, 1):
        c.line(w / 2, h * 0.55, w / 2 + k * w * 0.3, h * 0.3, 2.4, 1, "bark", 0.3)
    for i in range(22):
        a, rr = r.uniform(0, math.pi), math.sqrt(r.random())
        x, y = w / 2 + math.cos(a) * w * 0.4 * rr, h * 0.42 - math.sin(a) * h * 0.34 * rr
        leaf_mass(c, x, y, w * 0.12, h * 0.09, str(r.choice(["rust", "oak", "thatch", "rust"])), r, 0.3 + 0.35 * (h * 0.42 - y) / h + 0.1 * (x < w / 2), 2)
    c.outline()
    return c


def pillar(s=1.0):
    c = Canvas(int(14 * s), int(40 * s))
    for y in range(int(12 * s), c.h):
        for x in range(int(3 * s), int(11 * s)):
            c.put(x, y, 0.36 - 0.2 * (x - 3 * s) / (8 * s), "lime")
    for y in range(int(6 * s), int(12 * s)):
        for x in range(int(3 * s), int(11 * s)):
            c.put(x, y, 0.12, "bark")
    c.put(7 * s, 9 * s, 0.95, "ember")
    for y in range(int(2 * s), int(6 * s)):
        half = (y - 2 * s) * 1.3 + 1
        for x in range(int(7 * s - half), int(7 * s + half) + 1):
            c.put(x, y, 0.44, "stone")
    c.line(7 * s, 2 * s, 7 * s, 0, 1, 1, "bark", 0.3)
    c.outline()
    return c


def rail(w, s, seed):
    r = np.random.default_rng(seed)
    c = Canvas(w, int(14 * s) + 2)
    for ry in (4 * s, 9 * s):
        for x in range(w):
            c.put(x, ry, 0.46 + r.uniform(-0.05, 0.05), "wood"), c.put(x, ry + 1, 0.24, "wood")
    for px in range(1, w, int(18 * s)):
        for y in range(0, int(14 * s) + 1):
            c.put(px, y, 0.48, "wood"), c.put(px + 1, y, 0.3, "wood")
    c.outline()
    return c


things = []
for x, y, s in ((24, 80, 0.8), (46, 76, 0.7), (64, 74, 0.6), (82, 72, 0.5), (12, 92, 1.0), (40, 88, 0.9), (100, 71, 0.45),
                (118, 70, 0.4), (60, 84, 0.8)):  # stooks in the stubble on the left, in rows going away
    things.append((y, x, stook(s, int(x * 7 + y))))
things.append((HORIZON + 26, 150, field_oak(58, 62, 31)))
things.append((HORIZON + 14, 56, gallows(0.8)))
things.append((HORIZON + 9, 306, pillar(0.6)))
for i, x in enumerate(range(262, 340, 26)):  # rail fence along the far side of the road, right
    s = 0.55 + (x - 262) / 200
    things.append((HORIZON + 10 + int((x - 262) * 0.1), x, rail(26, s, 70 + i)))
for i, x in enumerate(range(190, 236, 16)):
    s = 0.6 - (x - 190) / 140
    things.append((HORIZON + 8 - i, x, rail(16, s, 80 + i)))
for y, x, c in sorted(things, key=lambda t: t[0]):
    im = c.rgba(0.4)
    sh = ((xx - x - c.w * 0.14) / (c.w * 0.5)) ** 2 + ((yy - y + 1) / max(2, c.w * 0.1)) ** 2 < 1
    sh &= ground[..., 3] > 0
    ground[sh, :3] = (ground[sh, :3] * 0.7).astype(np.uint8)
    ground = over(ground, haze(im, max(0, 0.36 - (y - HORIZON) / 110), GREY), x - c.w // 2, y - c.h)

# ---- foreground: dead thistles and mullein stalks, a fence post, dark against the field
front = []
for f in range(4):
    im = blank()
    post = Canvas(16, 70)
    for y in range(4, 70):
        for x in range(3, 13):
            post.put(x, y, 0.34 - 0.24 * (x - 3) / 9, "wood")
    for x in range(0, 16):
        post.put(x, 22, 0.4, "wood"), post.put(x, 23, 0.2, "wood")
    im = over(im, post.rgba(), 4, H - 62)
    for i, (x, h) in enumerate(((-10, 44), (22, 34), (296, 46), (318, 30))):
        c = Canvas(56, h)
        r = np.random.default_rng(810 + i)
        for k in range(6):
            x0 = r.uniform(8, 48)
            c.line(x0, h - 1, x0 + r.uniform(-5, 5), r.uniform(1, h * 0.4), 1, 1, "wood", 0.32)
            hx, hy = x0 + r.uniform(-4, 4), r.uniform(1, h * 0.4)
            c.ellipse(hx, hy, 2.4, 2, "wood", 0.36, 0.3)
            c.put(hx, hy - 2, 0.7, "bone")
        for k in range(5):
            c.ellipse(r.uniform(10, 46), r.uniform(h * 0.6, h - 3), r.uniform(5, 9), r.uniform(3, 5), "oak", 0.24, 0.4)
        im = over(im, sway(c.rgba(), 2 * math.pi * f / 4 + i, 2.0, 0.05), x, H - h + 6)
    im[..., :3] = (im[..., :3] * 0.5).astype(np.uint8)
    front.append(im)

save("gosciniec", {"sky": sky, "far": far, "mid": mid, "ground": ground}, frames, front,
     "/private/tmp/claude-501/s/496264975625/scratchpad/art/gos-battle.png" if "--preview" in sys.argv else None)
