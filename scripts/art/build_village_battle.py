"""Paints the village-edge battle backdrop (dusk) as layers (344x180, shown at 3x) in
public/assets/looks/battle-village/.

  python3 scripts/art/build_village_battle.py [--preview]

Back to front: sky (dusk, a dull glow low in the west), far (the treeline, the village's roofs and the church
turret), water (frames: the sky in the puddles), mid (a cottage with a lit window, fences along the road, the
well's sweep and a wayside cross), ground (the rutted road and its verges, holes where the puddles are), front.
Enemies stand left, the party right, as in every backdrop.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, str(Path(__file__).resolve().parent))
import buildings as B  # noqa: E402
from backdrop import H, W, blank, blend, haze, over, polygon_field, save, xx, yy  # noqa: E402
from pix import NAMES, Canvas, broadleaf, fbm, leaf_mass, spruce, sway  # noqa: E402

HORIZON, FRAMES = 64, 6
rng = np.random.default_rng(1410)
GLOW = (150, HORIZON - 1)  # where the sun went down: right behind the cross at the end of the road
DUSK = np.array([62, 70, 82.0])  # haze colour near the horizon

# ---- sky
sky = np.zeros((H, W, 4), np.uint8)
streak = ndi.zoom(fbm(H, W // 6 + 2, 9, rng, 3), (1, 6), order=1)[:, :W]
glow = np.exp(-(((xx - GLOW[0]) / 120) ** 2 + ((yy - GLOW[1]) / 24) ** 2))
t = np.clip(yy / (HORIZON + 4), 0, 1) ** 1.4 * 0.5 + glow * 0.72
cloud = (streak > 0.56) & (yy < HORIZON - 4)
t = np.where(cloud, t - 0.12 + 0.2 * glow * ((yy % 3) == 0), t + (streak - 0.5) * 0.08)
sky[..., :3] = blend([(8, 13, 22), (14, 24, 36), (26, 38, 52), (44, 54, 66), (74, 74, 80), (112, 96, 88), (150, 118, 96)], t)
sky[..., 3] = 255
for _ in range(40):
    x, y = rng.integers(W), rng.integers(28)
    if not cloud[y, x] and x > 120:
        sky[y, x, :3] = [118, 132, 140] if rng.random() < 0.8 else [168, 176, 176]

# ---- far: the treeline, and in a gap of it the village: roofs, the church turret
far = blank()
for amount, y, sizes, step in ((0.74, HORIZON + 1, (12, 22), 5), (0.56, HORIZON + 4, (16, 30), 8)):
    x = -8
    while x < W + 8:
        h = int(rng.integers(*sizes))
        if 150 < x < 262 and amount < 0.7:
            x += step
            continue
        s = spruce(max(8, int(h * 0.5)), h, int(rng.integers(1e6))) if rng.random() < 0.75 else broadleaf(int(h * 0.8), h, int(rng.integers(1e6)), "oak")
        far = over(far, haze(s.rgba(), amount, DUSK), x - s.w // 2, y - s.h)
        x += step * rng.uniform(0.5, 1.5)


def roof_silhouette(w, h, seed, ridge=0.35):
    """A thatched roof seen from the side, far off: a trapezoid of straw, a little lighter where the glow catches it."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for y in range(h):
        inset = (h - 1 - y) * (1 - ridge) * w / (2 * h) + 1
        for x in range(int(inset), int(w - inset)):
            c.put(x, y, 0.34 + 0.16 * (x < w / 2) - 0.08 * (y > h - 3) + r.uniform(-0.05, 0.05), "thatch")
    return c


for x, y, w, h in ((176, HORIZON + 3, 30, 11), (214, HORIZON + 4, 24, 9), (244, HORIZON + 2, 34, 12)):
    c = roof_silhouette(w, h, x)
    wall = Canvas(w - 6, 4)
    for xx_ in range(w - 6):
        for yy_ in range(4):
            wall.put(xx_, yy_, 0.22, "wood")
    far = over(far, haze(wall.rgba(), 0.5, DUSK), x - (w - 6) // 2, y)
    far = over(far, haze(c.rgba(), 0.46, DUSK), x - w // 2, y - h)
far[HORIZON + 4, 210:212, :3] = [214, 150, 70]  # a lit window far off
far[HORIZON + 4, 210:212, 3] = 255
tower = Canvas(40, 62)
B.bell_turret(tower, 20, 58, 7, 1.0)
for y in range(58, 62):
    for x in range(8, 32):
        tower.put(x, y, 0.3, "wood")
far = over(far, haze(tower.rgba(), 0.56, DUSK), 262 - 20, HORIZON + 4 - 62)

# ---- puddles (the water layer shows through holes in the ground)
z = np.clip((yy - HORIZON) / (H - HORIZON), 0, 1)
road_c = 196 - 120 * z ** 1.3  # the road comes from the gate (right of centre) and swings left towards us
road_w = 8 + 150 * z ** 1.2
road = np.abs(xx - road_c) < road_w / 2 + (fbm(H, W, 12, rng) - 0.5) * 10 * (0.3 + z)
road &= yy > HORIZON + 1
pud_f = np.zeros((H, W))
for px, py, rx, ry in ((166, 96, 16, 3.4), (118, 128, 26, 5), (74, 160, 30, 6), (200, 82, 8, 1.8), (150, 112, 10, 2.4)):
    pud_f = np.maximum(pud_f, 1 - (((xx - px) / rx) ** 2 + ((yy - py) / ry) ** 2))
pud_f += (fbm(H, W, 5, rng, 2) - 0.5) * 0.5
puddle = (pud_f > 0.2) & road
frames = []
ripple = [fbm(H, W * 2, 6, rng, 2, tile=True) for _ in range(2)]
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    img = np.zeros((H, W, 4), np.uint8)
    # the sky mirrored: brighter towards the far rim; a ring runs across now and then
    mirror_y = np.clip(2 * HORIZON - yy + 30, 0, H - 1).astype(int)
    tt = 0.35 + 0.34 * (1 - z) + (ripple[0][yy, (xx + f * 3) % (W * 2)] - 0.5) * 0.22 * math.cos(a) + (ripple[1][yy, (xx * 2 + f * 5) % (W * 2)] - 0.5) * 0.12
    tt += 0.5 * glow[mirror_y, xx]
    img[..., :3] = blend([(10, 16, 24), (22, 32, 44), (44, 54, 66), (78, 82, 90), (120, 106, 98)], tt)
    img[..., 3] = np.where(puddle, 255, 0)
    frames.append(img)

# ---- mid: a cottage on the left with its window lit, fences down the road, the well's sweep, a cross
mid = blank()


def cottage(w, h, seed):
    """A log cottage seen from the road: a whitewashed-log gable end with a lit window, the thatch coming down
    over it, a clay chimney."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    wall_top = int(h * 0.55)
    for y in range(wall_top, h):
        log = (y - wall_top) // 5
        u = ((y - wall_top) % 5) / 4
        for x in range(4, w - 4):
            c.put(x, y, 0.5 - 0.26 * u - 0.12 * (x > w * 0.6) + r.uniform(-0.04, 0.04) - (0.25 if (y - wall_top) % 5 == 4 else 0), "wood")
        for x in (1, 2, 3, w - 4, w - 3, w - 2):  # log ends at the corners
            if log % 2 == 0:
                c.put(x, y, 0.6 - 0.1 * (x > w / 2) - 0.2 * u, "wood")
    wx, wy = int(w * 0.3), wall_top + 6  # the lit window, shutters open
    for y in range(wy - 1, wy + 11):
        for x in range(wx - 1, wx + 11):
            c.put(x, y, 0.3, "wood")
    for y in range(wy, wy + 10):
        for x in range(wx, wx + 10):
            c.put(x, y, 0.62 + 0.3 * (y - wy) / 9 + r.uniform(-0.04, 0.04), "ember")
    for x in range(wx, wx + 10):
        c.put(x, wy + 4, 0.2, "wood")
    for y in range(wy, wy + 10):
        c.put(wx + 5, y, 0.2, "wood")
    for sx, v in ((wx - 6, 0.42), (wx + 11, 0.32)):
        for y in range(wy - 1, wy + 11):
            for x in range(sx, sx + 5):
                c.put(x, y, v, "paint")
    dx = int(w * 0.66)  # the door, ajar: a strip of warm light
    for y in range(wall_top + 2, h):
        for x in range(dx, dx + 14):
            c.put(x, y, 0.3 + 0.08 * ((x - dx) % 3 == 0), "wood")
        for x in range(dx + 11, dx + 14):
            c.put(x, y, 0.55, "ember")
    straw = ndi.zoom(fbm(wall_top // 6 + 3, w + 20, 1.2, r, 2), (6, 1), order=1)
    for y in range(0, wall_top + 4):  # the thatch: a steep hip, its eave thick and overhanging
        half = (w / 2 + 8) * min(1, 0.25 + y / (wall_top + 4) * 0.9)
        for x in range(int(w / 2 - half), int(w / 2 + half)):
            edge = y > wall_top
            v = 0.46 + 0.14 * (x < w / 2) + (straw[y % straw.shape[0], (x + 10) % straw.shape[1]] - 0.5) * 0.3 - (0.24 if edge else 0)
            c.put(x, y, v, "thatch")
    for y in range(0, 12):  # chimney, rising out of the ridge
        for x in range(int(w * 0.6), int(w * 0.6) + 6):
            c.put(x, y, (0.42 if x < w * 0.6 + 2 else 0.24) - (0.2 if y < 3 else 0), "stone")
    c.outline()
    return c


home = cottage(84, 66, 3)
HOME_AT = (-18, 82)  # left edge, foot
CHIMNEY = (HOME_AT[0] + int(84 * 0.6) + 3, HOME_AT[1] - 66)
WINDOW = (HOME_AT[0] + int(84 * 0.3) + 5, HOME_AT[1] - 66 + int(66 * 0.55) + 11)
for i, x in enumerate(range(150, 196, 16)):  # wattle along the far side of the road, getting smaller
    s = 1 - (x - 150) / 90
    fence = B.wattle_ew(16, 30 + i, 12)
    im = haze(fence.rgba(), 0.25 + 0.3 * (1 - s), DUSK)
    mid = over(mid, im, x, HORIZON + 6 - 15 + int(10 * s))
for i, x in enumerate(range(204, 290, 16)):
    fence = B.wattle_ew(16, 40 + i, 12, broken=i == 3)
    mid = over(mid, haze(fence.rgba(), 0.22 + 0.04 * i, DUSK), x, HORIZON + 4 - 14 + int(3 * (1 - (x - 204) / 90)))
well = B.well_zuraw(9)
cross = B.wayside_cross(12)
lind = Canvas(84, 80)  # the linden behind the cottage, gold going grey
lind.line(42, 79, 41, 44, 8, 5, "bark", 0.32)
for k in (-1, 1):
    lind.line(41, 50, 41 + k * 22, 30, 3, 1.5, "bark", 0.3)
for i in range(34):
    a, r = rng.uniform(0, math.pi), math.sqrt(rng.random())
    x, y = 42 + math.cos(a) * 32 * r, 40 - math.sin(a) * 28 * r
    leaf_mass(lind, x, y, 10, 7, "thatch" if rng.random() < 0.7 else "rust", rng, 0.3 + 0.35 * (40 - y) / 40 + 0.1 * (x < 42), 2)
lind.outline()
mid = over(mid, haze(lind.rgba(), 0.34, DUSK), 34, HORIZON + 8 - 80)

# ---- ground: the rutted road and its verges
g = Canvas(W, H)
n1, n2, n3 = fbm(H, W, 40, rng), ndi.zoom(fbm(H * 2, W, 12, rng), (0.5, 1), order=1), fbm(H, W, 3, rng, 1)
solid = yy > HORIZON
light = 0.36 + (n1 - 0.5) * 0.2 + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.1
light -= 0.24 * np.clip((yy - 118) / 62, 0, 1)
light += 0.16 * np.exp(-(((xx - WINDOW[0] - 30) / 70) ** 2 + ((yy - 96) / 26) ** 2))  # the window's light on the road
g.region(solid, np.clip(light, 0.03, 0.9), "grass")
g.ramp[road] = NAMES.index("earth")
g.light[road] = np.clip(light + 0.08 - 0.14 * np.exp(-((np.abs(xx - road_c) - road_w * 0.22) / (1 + 2 * z)) ** 2), 0.03, 0.9)[road]
dry = solid & ~road & (n1 + (n2 - 0.5) * 0.6 + (n3 - 0.5) * 0.3 > 0.62)  # dry stalks grow here (no flat fill)
rim = puddle & ~np.roll(puddle, 1, 0)
g.mask[puddle] = False
near_rim = ~puddle & np.roll(puddle, -1, 0) & solid
g.light[near_rim] = 0.12
for y, x in sorted((int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 2))) for _ in range(5000)):
    if not solid[y, x] or road[y, x] or puddle[y, x]:
        continue
    scale = 1 + int(3.6 * (y - HORIZON) / 116 + rng.random())
    lean = rng.choice([-1, 0, 0, 1])
    base = g.light[y, x]
    for k in range(scale + 1):
        g.put(x + (lean if k == scale else 0), y - k, np.clip(base - 0.1 + 0.28 * k / (scale + 1), 0.04, 0.8), "thatch" if dry[y, x] and rng.random() < 0.4 else "grass")
for _ in range(400):  # straw and pebbles on the road, fallen linden leaves
    y, x = int(rng.integers(HORIZON, H)), int(rng.integers(2, W - 4))
    if road[y, x] and not puddle[y, x]:
        if rng.random() < 0.5:
            g.put(x, y, rng.uniform(0.45, 0.7), "stone"), g.put(x, y + 1, 0.12, "earth")
        else:
            g.put(x, y, rng.uniform(0.45, 0.7), "thatch"), g.put(x + 1, y, 0.4, "thatch")
ground = g.rgba(0.5)
# distance: the field goes into the dusk towards the horizon
far_haze = np.clip(1 - z / 0.42, 0, 1) ** 1.5 * 0.62
ground[..., :3] = (ground[..., :3] * (1 - far_haze[..., None]) + DUSK * far_haze[..., None]).astype(np.uint8)

stuff = [(HOME_AT[1], HOME_AT[0] + 42, home), (HORIZON + 15, 326, well)]
for i, (x, y) in enumerate(((60, 92), (250, 90), (300, 86), (330, 112), (14, 128), (276, 128))):
    s = 0.6 + (y - HORIZON) / 90
    b = Canvas(int(30 * s) + 4, int(22 * s) + 4)
    r = np.random.default_rng(900 + i)
    for k in range(6):  # burdock: dark floppy leaves, a stalk of dry burrs
        b.ellipse(r.uniform(0.2, 0.8) * b.w, r.uniform(0.55, 0.85) * b.h, r.uniform(3, 6) * s, r.uniform(2, 3.6) * s, "grass", 0.22 + 0.1 * k / 6, 0.42)
    for k in range(2):
        x0 = r.uniform(0.3, 0.7) * b.w
        b.line(x0, b.h * 0.6, x0 + r.uniform(-2, 2), 1, 1, 1, "wood", 0.36)
        for yb in range(2, int(b.h * 0.4), 3):
            b.put(x0, yb, 0.42, "rust")
    b.outline()
    stuff.append((y, x, b))
# The cross, black against the last light, at the end of the road.
cim = cross.rgba(0.4)
cim[..., :3] = (cim[..., :3] * 0.42 + np.array([14, 16, 22]) * 0.58).astype(np.uint8)
ground = over(ground, cim, 150 - cross.w // 2, HORIZON + 7 - cross.h)
for y, x, c in sorted(stuff, key=lambda s: s[0]):
    im = c.rgba(0.4)
    sh = ((xx - x - c.w * 0.12) / (c.w * 0.5)) ** 2 + ((yy - y + 1) / max(2, c.w * 0.1)) ** 2 < 1
    sh &= ground[..., 3] > 0
    ground[sh, :3] = (ground[sh, :3] * 0.62).astype(np.uint8)
    ground = over(ground, haze(im, max(0, 0.34 - (y - HORIZON) / 120), DUSK), x - c.w // 2, y - c.h)

# ---- foreground: a fence post, burdock and dry tansy, out of the light
front = []
for f in range(4):
    im = blank()
    post = Canvas(16, 74)
    for y in range(4, 74):
        for x in range(3, 13):
            post.put(x, y, 0.34 - 0.24 * (x - 3) / 9, "wood")
    im = over(im, post.rgba(), 318, H - 64)
    for i, (x, h) in enumerate(((-6, 46), (26, 30), (300, 38), (190, 22))):
        c = Canvas(56, h)
        r = np.random.default_rng(800 + i)
        for k in range(7):
            c.ellipse(r.uniform(10, 46), r.uniform(h * 0.45, h - 4), r.uniform(6, 11), r.uniform(4, 7), "grass", 0.22, 0.4)
        for k in range(5):
            x0 = r.uniform(12, 44)
            c.line(x0, h - 1, x0 + r.uniform(-4, 4), r.uniform(0, h * 0.3), 1, 1, "wood", 0.3)
            c.ellipse(x0, r.uniform(1, h * 0.3), 2, 1.6, "thatch", 0.4, 0.3)
        im = over(im, sway(c.rgba(), 2 * math.pi * f / 4 + i, 2.2, 0.05), x, H - h + 6)
    im[..., :3] = (im[..., :3] * 0.5).astype(np.uint8)
    front.append(im)

save("village", {"sky": sky, "far": far, "mid": mid, "ground": ground}, frames, front, "/tmp/village-battle.png" if "--preview" in sys.argv else None)
print("chimney (art px):", CHIMNEY, "window:", WINDOW)
