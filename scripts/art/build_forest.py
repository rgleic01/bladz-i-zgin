"""Paints the forest map's new look from the same ASCII layout the tile map uses.

  python3 scripts/art/build_forest.py      (needs numpy, scipy and Pillow)

Reads FOREST in scripts/maps/layouts.py and writes public/assets/looks/forest/:
  ground.png   one painted ground image, 16 px per tile
  water.png    frames of the moving stream and bog, laid over the ground
  atlas.png/.json   trees and props (four sway frames each)
  scene.json   what stands where; the game sorts it by y
Nothing about play lives here: collisions, objects and quest spots stay in content/maps/forest.tmj.
"""

import math
import sys
from pathlib import Path

import numpy as np

from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import FOREST  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, banks, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, plank_bridge, preview, water_frames, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, broadleaf, bush, dead_tree, fbm, fern, pine, spruce  # noqa: E402

FRAMES = 6
rng = np.random.default_rng(1410)
L = Layout(FOREST)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


DITHER = L.DITHER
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
    _dot(art, x, y, value, name)


def no_grass(iy, ix):
    if water_f[iy, ix] > 0.4 or path_f[iy, ix] > 0.56 or needles[iy, ix] and rng.random() < 0.82:
        return True
    return mid[iy, ix] + rng.uniform(-0.18, 0.18) < 0.5 and path_f[iy, ix] < 0.3


grass_blades(art, rng, light, 26000, no_grass)
# Pebbles and trodden patches on the road.
pebbles(art, rng, 1500, lambda y, x: path_f[y, x] > 0.53 and not water[y, x], H, W)
# Fallen leaves, thickest under the trees; fallen twigs.
fallen_leaves(art, rng, 3600, lambda y, x: 0.2 + 0.8 * tree_f[y, x] * (big[y, x] + 0.3), light, H, W, water)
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
water, wet = banks(art, water_f, small)

# ---- water
bog = up(cells("w") & (np.arange(GW)[None] > 24)) > 0
near_bog = ndi.gaussian_filter(bog.astype(float), 6) > 0.02
sheet = water_frames(L, rng, water_f, wet, near_bog, FRAMES)
wetland = near_bog & ~water & (path_f < 0.5)
art.light[wetland] = np.clip(art.light[wetland] - 0.08, 0.02, 1)

# ---- the bridge: planks across the way you walk, a log rail each side
bridge_pack = plank_bridge(L, bridge, small)

ground = art.rgba(0.55)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add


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
blocked = trees | cells("w")
placer = Placer(L, ~(cells("TPV") | cells("w")), blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows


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
bake_shadows(L, ground, items, sprites)
write_pack("forest", L, ground, sprites, items, water=sheet, water_count=FRAMES, bridge=bridge_pack)
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/tmp/forest.png", water=sheet, overlays=[bridge_pack])
