"""Paints the forest map's new look from the same ASCII layout the tile map uses.

  python3 scripts/art/build_forest.py      (needs numpy, scipy and Pillow)

Reads FOREST in scripts/maps/layouts.py and writes public/assets/looks/forest/:
  ground.png   one painted ground image, 16 px per tile
  water.png    frames of the moving stream and bog, laid over the ground
  atlas.png/.json   trees and props (four sway frames each)
  scene.json   what stands where; the game sorts it by y
Nothing about play lives here: collisions, objects and quest spots stay in content/maps/forest.tmj.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import FOREST  # noqa: E402
from pix import (BAYER, NAMES, RAMPS, Canvas, boulder, broadleaf, bush, dead_tree, fbm, fern, leaf_mass, pine, spruce, sway)  # noqa: E402

OUT = HERE.parents[1] / "public/assets/looks/forest"
T, FRAMES = 16, 6
rng = np.random.default_rng(1410)

terrain = [row for row in FOREST["terrain"].split("\n") if row]
GH, GW = len(terrain), len(terrain[0])
props = FOREST["props"].split("\n")[1:]
props = [(row + " " * GW)[:GW] for row in props] + [" " * GW] * GH
H, W = GH * T, GW * T
grid = np.array([list(r) for r in terrain])


def cells(chars):
    return np.isin(grid, list(chars))


def up(mask):
    return np.kron(mask.astype(float), np.ones((T, T)))


def soft(mask, sigma, warp, cell=9):
    """A tile mask turned into an organic shape: blurred, its edge pushed about by noise."""
    pad = np.pad(up(mask), T * 2, mode="edge")
    f = ndi.gaussian_filter(pad, sigma)[T * 2:-T * 2, T * 2:-T * 2]
    return f + (fbm(H, W, cell, rng, 3) - 0.5) * warp


yy, xx = np.mgrid[0:H, 0:W]
DITHER = BAYER[yy % 4, xx % 4]
trees = cells("TPV")
bridge = cells("/")
water_cells = cells("w") | bridge
path_f = soft(cells(",/"), 5.0, 0.5)
tree_f = soft(trees, 9.0, 0.25, 20)
# Water never covers a walkable pixel by more than a bank's width: keep the warp small.
pool = cells("w") & (np.arange(GW)[None] > 24)
water_f = np.maximum(soft(water_cells & ~pool, 2.6, 0.34, 11), soft(pool, 8.5, 0.24, 26) + 0.03)
path, water = path_f > 0.5, water_f > 0.5
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
# The road frays into the grass instead of stopping at a line.
path |= (path_f > 0.24) & (path_f + (small - 0.5) * 1.1 + DITHER * 0.12 > 0.5)

light = np.zeros((H, W))
kind = np.full((H, W), NAMES.index("grass"))

# ---- undergrowth and earth
light = 0.34 + (big - 0.5) * 0.42 + (mid - 0.5) * 0.34 + (small - 0.5) * 0.16
needles = (tree_f + (mid - 0.5) * 0.7) > 0.62
kind[needles] = NAMES.index("earth")
light[needles] = (0.16 + (mid - 0.5) * 0.3 + (small - 0.5) * 0.2)[needles]
kind[path] = NAMES.index("earth")
ruts = np.zeros((H, W))
for cy in (15.62, 16.45):
    line = cy * T + (fbm(1, W, 60, rng) - 0.5)[0] * 14
    ruts += np.exp(-((yy - line[None]) / 1.7) ** 2) * (xx < 27.5 * T)
light[path] = (0.5 + (big - 0.5) * 0.2 + (mid - 0.5) * 0.36 + (small - 0.5) * 0.2 - ruts * 0.13)[path]
rim = path & (path_f < 0.6)
light[rim] -= 0.13
# Under the trees it is dark; beside them the shade falls down and to the right.
shade = ndi.gaussian_filter(np.roll(up(trees), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    art.put(x, y, float(np.clip(value, 0.02, 0.97)), name)


# Grass blades: drawn top to bottom so that nearer tufts cover farther ones.
spots = rng.random((26000, 2)) * [H, W]
for y, x in spots[np.argsort(spots[:, 0])]:
    iy, ix = int(y), int(x)
    if water_f[iy, ix] > 0.4 or path_f[iy, ix] > 0.56 or needles[iy, ix] and rng.random() < 0.82:
        continue
    if mid[iy, ix] + rng.uniform(-0.18, 0.18) < 0.5 and path_f[iy, ix] < 0.3:
        continue
    base = light[iy, ix]
    n, lean = int(rng.integers(2, 5)), rng.choice([-1, 0, 0, 1])
    for k in range(n):
        dot(ix + (lean if k >= n - 1 else 0), iy - k, base - 0.08 + 0.11 * k, "grass")
# Pebbles and trodden patches on the road.
for _ in range(1500):
    y, x = int(rng.integers(2, H - 2)), int(rng.integers(2, W - 2))
    if path_f[y, x] > 0.53 and not water[y, x]:
        if rng.random() < 0.3:
            v = rng.uniform(0.5, 0.75)
            for dx in range(int(rng.integers(1, 4))):
                dot(x + dx, y, v - 0.1 * dx, "stone")
                dot(x + dx, y + 1, 0.16, "earth")
        else:
            dot(x, y, art.light[y, x] + rng.choice([-0.16, 0.13]), "earth")
# Fallen leaves, thickest under the trees; fallen twigs.
for _ in range(3600):
    y, x = int(rng.integers(1, H - 1)), int(rng.integers(1, W - 2))
    if water[y, x] or rng.random() > 0.2 + 0.8 * tree_f[y, x] * (big[y, x] + 0.3):
        continue
    v = 0.42 + 0.45 * light[y, x] + rng.uniform(-0.12, 0.16)
    dot(x, y, v, "rust")
    if rng.random() < 0.4:
        dot(x + 1, y, v - 0.14, "rust")
for _ in range(170):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 12))
    if not water[y, x] and tree_f[y, x] > 0.25:
        art.line(x, y, x + rng.integers(4, 9), y + rng.integers(-3, 4), 1, 1, "bark", rng.uniform(0.35, 0.6))
# Cold little flowers where the light gets in.
for _ in range(150):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 4))
    if tree_f[y, x] < 0.18 and path_f[y, x] < 0.2 and water_f[y, x] < 0.2:
        dot(x, y, 0.8, "bone")
        dot(x, y + 1, 0.3, "grass")

# ---- banks: a lit lip, then a dark earthen drop on the side away from us
north = ndi.shift(water_f, (-5, 0), order=1, mode="nearest")
bank = ~water & (water_f > 0.24)
art.light[bank], art.ramp[bank] = (0.3 + (small - 0.5) * 0.4)[bank], NAMES.index("earth")
drop = water & (ndi.shift(water_f, (6, 0), order=1, mode="nearest") < 0.5)
wet = water & ~drop
art.light[drop], art.ramp[drop] = (0.1 + (small - 0.5) * 0.16)[drop], NAMES.index("earth")
lip = ~water & np.roll(drop, -1, 0)
art.light[lip] = 0.56

# ---- water
bog = up(cells("w") & (np.arange(GW)[None] > 24)) > 0
near_bog = ndi.gaussian_filter(bog.astype(float), 6) > 0.02
depth = np.clip((water_f - 0.5) * 2, 0, 1)
frames = []
TH = 96  # the stream's ripples repeat after this many pixels, one step per frame
rip = np.tile(fbm(TH, W, 7, rng, 2, tile=True), (H // TH + 1, 1))[:H]
glint = np.tile(fbm(TH, W, 13, rng, 2, tile=True), (H // TH + 1, 1))[:H]
still_a, still_b = fbm(H, W, 16, rng), fbm(H, W, 9, rng)
sheet = Image.new("RGBA", (W * 2, H * 3))
for f in range(FRAMES):
    a = 2 * math.pi * f / FRAMES
    run = np.roll(rip, f * TH // FRAMES, 0) + 0.35 * np.sin(yy / 5.0 - a * 2 + xx / 3.1)
    flow = 0.4 - 0.2 * depth + (run - 0.5) * 0.3
    flow[(np.roll(glint, f * TH // FRAMES, 0) > 0.62) & (yy % 3 == 0)] += 0.26
    pond = 0.24 - 0.07 * depth + (still_a - 0.5) * 0.24
    ring = np.sin((still_b * 15 + still_a * 5) - a)
    pond[(ring > 0.93) & (yy % 2 == 0)] += 0.2
    v = np.where(near_bog, pond, flow)
    foam = wet & ((ndi.shift(water_f, (0, 1.5 + 0.7 * math.sin(a)), order=1, mode="nearest") < 0.5) | (ndi.shift(water_f, (0, -1.5 - 0.7 * math.sin(a)), order=1, mode="nearest") < 0.5) | (ndi.shift(water_f, (7, 0), order=1, mode="nearest") < 0.5))
    v[foam] += np.where(near_bog, 0.12, 0.32)[foam]
    c = Canvas(W, H)
    c.region(wet, np.clip(v, 0.02, 0.95), "water")
    img = c.rgba(0.5)
    sheet.paste(Image.fromarray(img), ((f % 2) * W, (f // 2) * H))
wetland = near_bog & ~water & (path_f < 0.5)
art.light[wetland] = np.clip(art.light[wetland] - 0.08, 0.02, 1)

# ---- the bridge: planks across the way you walk, a log rail each side
by, bx = np.nonzero(bridge)
x0, x1, y0, y1 = bx.min() * T - 7, (bx.max() + 1) * T + 7, by.min() * T, (by.max() + 1) * T
planks = Canvas(W, H)
for x in range(x0, x1):
    n = (x - x0) // 5
    off = [0, 1, 0, -1, 1, 0, 1][n % 7]
    for y in range(y0 + off, y1 + off):
        v = 0.52 + 0.1 * math.sin(n * 2.4) + (small[y % H, x % W] - 0.5) * 0.35
        v = 0.12 if (x - x0) % 5 == 4 else v
        planks.put(x, y, v, "bark")
for y in (y0 - 2, y1):
    for d in range(4):
        for x in range(x0 - 3, x1 + 3):
            planks.put(x, y + d, [0.72, 0.52, 0.34, 0.1][d] + (small[y % H, x] - 0.5) * 0.2, "bark")

ground = art.rgba(0.55)
bridge_img = planks.rgba(0.4)


# ---- sprites ------------------------------------------------------------------------------------
sprites = {}  # name -> list of frames (RGBA arrays)


def add(name, canvas, amp=0.0, start=0.12):
    img = canvas.rgba(0.45)
    sprites[name] = [sway(img, 2 * math.pi * f / 4, amp, start) for f in range(4)] if amp else [img]


def pad(c, side=3):
    out = Canvas(c.w + side * 2, c.h)
    for field in ("light", "ramp", "mask"):
        getattr(out, field)[:, side:-side] = getattr(c, field)
    return out


for i in range(3):
    add(f"spruce-xl{i}", pad(spruce(42 + i * 3, 84 + i * 4, 10 + i)), 2.1)
    add(f"spruce-l{i}", pad(spruce(34 + i * 2, 62 + i * 3, 20 + i)), 1.6)
    add(f"spruce-m{i}", pad(spruce(26 + i, 46 + i * 2, 30 + i)), 1.3)
    add(f"spruce-s{i}", pad(spruce(20 + i, 30 + i * 2, 40 + i)), 1.0)
    add(f"slim{i}", pad(spruce(21 + i, 62 + i * 5, 50 + i)), 1.7)
    add(f"bush{i}", pad(bush(24 + i * 2, 17 + i, 60 + i, ["spruce", "oak", "rust"][i])), 0.9)
    add(f"fern{i}", pad(fern(16 + i * 2, 11 + i, 70 + i)), 0.9)
    add(f"stone{i}", boulder([22, 15, 11][i], [18, 12, 9][i], 80 + i))
    add(f"oak{i}", pad(broadleaf(48 + i * 3, 66 + i * 4, 90 + i)), 1.5, 0.3)
for i in range(2):
    add(f"pine{i}", pad(pine(44, 88 + i * 5, 5 + i)), 1.9, 0.25)
    add(f"birch-rust{i}", pad(broadleaf(34, 60 + i * 4, 8 + i, "rust", "birch")), 1.6, 0.3)
    add(f"birch{i}", pad(broadleaf(34, 58 + i * 4, 18 + i, "oak", "birch")), 1.6, 0.3)
add("dead0", dead_tree(48, 56, 9))
add("dead1", dead_tree(40, 48, 23))


def reeds(seed, w=22, h=22):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(13):
        x, n, lean = r.uniform(4, w - 4), r.uniform(h * 0.45, h - 2), r.uniform(-2.5, 2.5)
        for k in range(int(n)):
            c.put(x + lean * (k / n) ** 2, h - 1 - k, 0.24 + 0.5 * k / n, "oak")
        if r.random() < 0.4:
            for k in range(4):
                c.put(x + lean, h - n - 1 + k, 0.5 - k * 0.07, "rust")
    return c


for i in range(3):
    add(f"reeds{i}", pad(reeds(200 + i, 20 + i * 3, 19 + i * 2)), 1.7, 0.05)


def alder(seed, w=38, h=42):
    """The bog's lone willows: a short fat trunk with thin hanging withies."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2
    c.line(cx, h - 1, cx + r.uniform(-2, 2), h * 0.4, 7, 5, "bark", 0.42)
    for k in (-1, 1):
        c.line(cx, h - 4, cx + k * 6, h - 1, 2, 1, "bark", 0.3)
    for i in range(34):
        a = math.pi * (0.03 + 0.94 * ((i * 7) % 34) / 33)
        ex, ey = cx + math.cos(a) * w * 0.44, h * 0.34 - math.sin(a) * h * 0.24
        if i % 4 == 0:
            c.line(cx, h * 0.42, ex, ey + 2, 2, 1, "bark", 0.35)
        n = r.uniform(h * 0.2, h * 0.46)
        for k in range(int(n)):
            c.put(ex + math.sin(k / 4 + i) * 0.8, ey + k, 0.62 - 0.36 * k / n - 0.12 * math.cos(a) + r.uniform(-0.07, 0.07), "oak")
            c.put(ex + 1, ey + k, 0.4 - 0.3 * k / n, "oak")
    c.outline()
    return c


for i in range(2):
    add(f"willow{i}", pad(alder(300 + i)), 1.4, 0.2)


def toadstools(seed):
    r = np.random.default_rng(seed)
    c = Canvas(20, 17)
    for x, y, s in ((13, 15, 3.0), (7, 15, 4.6), (16, 16, 2.0)):
        c.line(x, y, x, y - s * 1.5, 2, 2, "bone", 0.6)
        c.ellipse(x, y - s * 1.6, s * 1.25, s * 0.85, "rust", 0.46, 0.5)
        for _ in range(int(s)):
            c.put(x + r.uniform(-s * 0.8, s * 0.8), y - s * 1.7 + r.uniform(-1.5, 1), 0.9, "bone")
    c.outline()
    return c


add("toadstools", toadstools(1))


def skull_totem():
    c = Canvas(16, 30)
    c.line(7.5, 29, 7.5, 9, 2.4, 2, "bark", 0.45)
    c.line(3, 15, 12, 14, 1.6, 1.2, "bark", 0.5)
    c.ellipse(7.5, 6, 4.6, 4.4, "bone", 0.62, 0.45)
    c.ellipse(7.5, 10, 2.8, 2.6, "bone", 0.5, 0.4)
    for x in (5, 6, 9, 10):
        c.put(x, 6, 0.02, "bark"), c.put(x, 7, 0.02, "bark")
    for x in (6, 8):
        c.put(x, 11, 0.1, "bark")
    for k in (-1, 1):  # antlers
        c.line(7.5 + k * 3, 3, 7.5 + k * 6, 0, 1, 1, "bone", 0.5)
    for x, n in ((4, 6), (11, 5)):
        for k in range(n):
            c.put(x, 15 + k, 0.4, "herb")
    c.outline()
    return c


add("totem", skull_totem())


def grave():
    c = Canvas(16, 18)
    c.ellipse(7.5, 14, 7, 3.4, "earth", 0.35, 0.3)
    c.line(7, 15, 6, 2, 2.4, 2.2, "stone", 0.55)
    c.line(3, 6, 11, 4, 2.4, 2, "stone", 0.55)
    c.outline()
    return c


add("grave", grave())


def herb(seed):
    c = fern(14, 11, seed)
    for x, y in ((4, 4), (7, 2), (10, 4), (6, 6)):
        c.put(x, y, 0.7, "herb"), c.put(x + 1, y, 0.5, "herb"), c.put(x, y - 1, 0.86, "herb")
    return c


add("herb", pad(herb(5)), 0.8)


def web():
    c = Canvas(18, 20)
    c.line(2, 19, 2, 2, 2, 1, "bark", 0.4), c.line(15, 19, 14, 4, 2, 1, "bark", 0.4)
    for y in (5, 9, 13):
        for x in range(3, 15):
            c.put(x, y + 2.4 * math.sin((x - 3) / 12 * math.pi), 0.52, "stone")
    for a in (0.3, 0.9, 1.57, 2.2, 2.8):
        for r in range(2, 9, 1):
            c.put(8.5 + math.cos(a) * r, 5 + math.sin(a) * r, 0.42, "stone")
    return c


add("web", web())


def shrine():
    """The forest kapliczka: a worn stone figure in a shingled wooden niche, candles on stones beside it."""
    c = Canvas(48, 52)
    for x, r in ((8, 5), (40, 5), (24, 9)):
        c.ellipse(x, 48, r + 2, 4, "stone", 0.4, 0.4, 0.2, rng)
    c.region(np.pad(np.ones((13, 14), bool), ((34, 5), (17, 17))), 0.36, "stone")
    n = fbm(52, 48, 4, rng)
    box = c.mask & (c.ramp == NAMES.index("stone"))
    c.light[box] = np.clip(c.light[box] + (n[box] - 0.5) * 0.4, 0.05, 0.9)
    for y in range(12, 35):  # the niche
        for x in range(14, 34):
            side = x < 16 or x > 31
            c.put(x, y, (0.6 if x < 16 else 0.28) if side else 0.06 + 0.04 * (y > 28), "bark")
    for y in (33, 34):
        for x in range(12, 36):
            c.put(x, y, 0.64 if y == 33 else 0.25, "bark")
    c.ellipse(23.5, 28, 4.6, 6.5, "stone", 0.62, 0.5)  # robe
    c.ellipse(23.5, 18.5, 2.7, 3.0, "stone", 0.74, 0.4)  # head
    c.line(20, 24, 26, 26, 1.6, 1.4, "stone", 0.85)
    for y in range(1, 13):  # a steep shingled roof
        half = 1 + y * 1.2
        for x in range(int(24 - half), int(24 + half) + 1):
            v = 0.62 - 0.3 * (x - 24) / half - (0.22 if y % 3 == 2 else 0) + (n[y, x % 48] - 0.5) * 0.25
            c.put(x, y, v, "bark")
            if n[y, x % 48] > 0.6 and x < 26:
                c.put(x, y, v, "grass")
    for y in range(12, 14):
        for x in range(9, 39):
            c.put(x, y, 0.12, "bark")
    for x, y, k in ((6, 45, 6), (10, 46, 4), (38, 46, 5), (42, 45, 7), (41, 47, 3)):
        c.line(x, y, x, y - k, 2, 2, "bone", 0.72)
        c.put(x, y - k - 1, 0.95, "ember"), c.put(x, y - k - 2, 0.8, "ember"), c.put(x, y - k - 3, 0.6, "ember")
    c.outline()
    return c


add("shrine", shrine())


def log():
    c = Canvas(34, 13)
    for x in range(3, 31):
        for d in range(8):
            v = 0.62 - abs(d - 2) * 0.1 + (small[d, x] - 0.5) * 0.3
            c.put(x, 3 + d, v, "grass" if d < 3 and small[d + 20, x] > 0.45 else "bark")
    c.ellipse(30, 7, 2.4, 4, "bone", 0.35, 0.25)
    c.outline()
    return c


add("log", log())

# ---- placement ----------------------------------------------------------------------------------
items = []


open_ground = ~(cells("TPV") | cells("w"))
inland = ndi.distance_transform_edt(~open_ground)


def put(name, x, y, **extra):
    """`d`: 0 beside open ground to 1 deep in the trees, where the game paints things darker."""
    d = float(np.clip((inland[min(GH - 1, int(y) // T), min(GW - 1, max(0, int(x) // T))] - 1.2) / 3.2, 0, 1))
    items.append({"s": name, "x": int(round(x)), "y": int(round(y)), **({"d": round(d, 2)} if d > 0.02 else {}), **extra})


blocked = trees | cells("w")


def clear_rows(cx, cy, limit=7):
    """Blocked rows straight above a cell: how tall something here may be before it hides walkable ground."""
    n = 0
    while n < limit and cy - n - 1 >= 0 and blocked[cy - n - 1, cx]:
        n += 1
    return limit if cy - n - 1 < 0 else n


SMALL = ["bush0", "bush1", "bush2", "fern0", "fern1", "spruce-s0", "stone1"]
for cy in range(GH):
    for cx in range(GW):
        if not trees[cy, cx]:
            continue
        oakish = grid[cy, cx] == "T"
        n = clear_rows(cx, cy)
        side_open = any(0 <= cx + d < GW and not blocked[max(0, cy - 3):cy + 1, cx + d].all() for d in (-1, 1))
        edge_south = cy + 1 < GH and not blocked[cy + 1, cx]
        x = cx * T + 8 + rng.uniform(-3, 3)
        y = cy * T + rng.uniform(10, 15)
        pick = lambda names: names[int(rng.integers(len(names)))]  # noqa: E731
        if n == 0:
            put(pick(SMALL[:5] if rng.random() < 0.8 else SMALL), x, y)
            if rng.random() < 0.5:
                put(pick(["fern0", "fern1", "fern2"]), x + rng.uniform(-6, 6), y - rng.uniform(0, 5))
        elif n == 1:
            put(pick(["spruce-s0", "spruce-s1", "spruce-s2", "bush0", "bush1"]), x, y)
        elif n == 2:
            put(pick(["spruce-m0", "spruce-m1", "spruce-s2"]), x, y)
        elif side_open:
            put(pick(["slim0", "slim1", "slim2", "spruce-m1"] if n > 3 else ["spruce-m0", "spruce-m2"]), x, y)
        elif (cx + cy) % 2 == 0 or edge_south:
            if n == 3:
                put(pick(["spruce-l0", "spruce-l1", "spruce-m2"]), x, y)
            elif oakish:
                put(pick(["oak0", "oak1", "oak2", "oak0", "birch0", "spruce-l1"]), x, y)
            else:
                put(pick(["spruce-xl0", "spruce-xl1", "spruce-xl2", "spruce-l0", "spruce-l2", "pine0", "pine1", "birch-rust0" if rng.random() < 0.3 else "spruce-xl1"]), x, y)
        else:
            put(pick(["spruce-m0", "spruce-m1", "fern2", "spruce-s1"]), x, y)

PROP = {"x": "dead0", "U": None, "m": "toadstools", "@": "stone0", "k": "totem", "g": "grave", "X": "web", "*": "herb", "o": "stone2", "v": "fern1", '"': "fern0", "Q": "shrine"}
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        if ch in PROP:
            name = PROP[ch] or f"willow{(cx + cy) % 2}"
            put(name, cx * T + 8, cy * T + (17 if ch == "Q" else 14))

# Reeds along the bog and the stream (on the water's edge, never on open ground).
edge = np.argwhere((water_f > 0.5) & (water_f < 0.66))
for y, x in edge[rng.permutation(len(edge))[:420]]:
    if not 4 < y < H - 4:
        continue
    if not blocked[max(0, (y - 18) // T), x // T]:  # reeds on a north bank would hide whoever walks there
        continue
    if bridge[max(0, y // T - 1):y // T + 2, max(0, x // T - 1):x // T + 2].any():
        continue
    if cells("w")[y // T, x // T] and rng.random() < (0.3 if near_bog[y, x] and mid[y, x] > 0.46 else 0.05):
        put(f"reeds{rng.integers(3)}", x, y + 2)

# ---- shadows baked under everything that stands
shadow = np.zeros((H, W))
for it in items:
    img = sprites[it["s"]][0]
    solid = it["s"].startswith(("fern", "reeds", "herb"))
    rx = min(17, img.shape[1] * 0.4)
    ry, cx, cy = rx * 0.42, it["x"] + rx * 0.35, it["y"] - 1
    ys, xs = slice(max(0, int(cy - ry) - 1), int(cy + ry) + 2), slice(max(0, int(cx - rx) - 1), int(cx + rx) + 2)
    d = ((xx[ys, xs] - cx) / rx) ** 2 + ((yy[ys, xs] - cy) / ry) ** 2
    shadow[ys, xs] = np.maximum(shadow[ys, xs], np.clip(1.25 - d, 0, 1) * (0.25 if solid else 0.6))
k = 1 - np.round(np.clip(shadow, 0, 1) * 5 + DITHER * 0.8) / 5 * 0.72
ground[..., :3] = (ground[..., :3] * k[..., None] + np.array([6, 14, 20]) * (1 - k[..., None])).astype(np.uint8)

OUT.mkdir(parents=True, exist_ok=True)
Image.fromarray(ground).convert("RGB").quantize(96, dither=Image.Dither.NONE).save(OUT / "ground.png", optimize=False)
Image.fromarray(bridge_img[y0 - 4:y1 + 6, x0 - 4:x1 + 4]).save(OUT / "bridge.png")
sheet.save(OUT / "water.png")

flat = sorted(((n, f, im) for n, fs in sprites.items() for f, im in enumerate(fs)), key=lambda s: -s[2].shape[0])
AW, x, y, rowh, frames_json, spots = 1024, 1, 1, 0, {}, []
for n, f, im in flat:
    h, w = im.shape[:2]
    if x + w + 2 > AW:
        x, y, rowh = 1, y + rowh + 2, 0
    spots.append((im, x, y))
    frames_json[f"{n}/{f}"] = {"frame": {"x": x, "y": y, "w": w, "h": h}, "rotated": False, "trimmed": False, "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h}, "sourceSize": {"w": w, "h": h}}
    x, rowh = x + w + 2, max(rowh, h)
AH = 1 << math.ceil(math.log2(y + rowh + 2))
atlas = Image.new("RGBA", (AW, AH))
for im, ax, ay in spots:
    atlas.paste(Image.fromarray(im), (ax, ay))
atlas.save(OUT / "atlas.png")
(OUT / "atlas.json").write_text(json.dumps({"frames": frames_json, "meta": {"image": "atlas.png", "size": {"w": AW, "h": AH}, "scale": "1"}}, separators=(",", ":")))
items.sort(key=lambda i: i["y"])
(OUT / "scene.json").write_text(json.dumps({"width": W, "height": H, "waterFrames": FRAMES, "bridge": {"x": int(x0 - 4), "y": int(y0 - 4)}, "sway": sorted(n for n, fs in sprites.items() if len(fs) > 1), "items": items}, separators=(",", ":")))
print(len(items), "things,", len(sprites), "sprites, atlas", AW, AH, [(p.name, p.stat().st_size // 1024) for p in sorted(OUT.iterdir())])

if "--preview" in sys.argv:
    im = Image.fromarray(ground).convert("RGBA")
    im.alpha_composite(sheet.crop((0, 0, W, H)))
    im.alpha_composite(Image.fromarray(bridge_img))
    for it in items:
        px = sprites[it["s"]][0].copy()
        px[..., :3] = px[..., :3] * (1 - 0.5 * it.get("d", 0))
        s = Image.fromarray(px)
        big_im = Image.new("RGBA", im.size)
        big_im.paste(s, (it["x"] - s.width // 2, it["y"] - s.height))
        im = Image.alpha_composite(im, big_im)
    im.save("/tmp/forest.png")
