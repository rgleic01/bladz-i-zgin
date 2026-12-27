"""The village, painted from its layout (scripts/maps/layouts.py VILLAGE): log cottages under thatch and
shingle, the inn, the forge, the herbalist's hut and the stone church, a palisade, wattle fences, the well
with its sweep, the wayside cross and the great linden beside it (the landmark), graves by the forge.

Output (public/assets/looks/village/): ground.png, atlas.png/.json, scene.json. No water, no bridge.
Roofs are items with a `roof` box: the game fades them while the hero is near or inside, so nobody indoors
stays hidden from him. Run: python3 scripts/art/build_village.py [--preview]

--memory paints the same village twenty-five years earlier, for Pamięć I (public/assets/looks/pamiec1/): high summer
instead of autumn: green crowns, the linden in blossom, rye ripening in the fields, flowers where the leaves lie now,
no puddles, younger roofs, the dead trees still alive, fewer graves. The normal build is unchanged by the flag.

--mist paints it weeks after the player left, swallowed by the mist, for Powrót (public/assets/looks/powrot/): late
November, nobody about: more dead grass, rime on it, deeper puddles, leaves nobody swept, the linden bare, cold
hearths (no smoke, no lit windows, no hens or cat), a stool left out by the well, and every colour drained into the
grey of the mist. The fog itself is the game's (content/looks.json maps.powrot). Unchanged builds for the others.
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import VILLAGE  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, darken, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, broadleaf, bush, dead_tree, fbm, fern, leaf_mass, pine, spruce  # noqa: E402

NIGHT = "--night" in sys.argv  # Pamięć II: the remembered village (as --memory), after dark
MEMORY = "--memory" in sys.argv or NIGHT
MIST = "--mist" in sys.argv
KEY = "pamiec2" if NIGHT else "pamiec1" if MEMORY else "powrot" if MIST else "village"
rng = np.random.default_rng(1386)
L = Layout(VILLAGE)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


def prop_at(cx, cy):
    return props[cy][cx] if cy < len(props) else " "


# Buildings: tile box (x0, y0, x1, y1) inclusive, the front wall is row y1.
HOUSES = {
    "soltys": dict(box=(6, 5, 13, 10), door=(9, 10), form="front", mat="thatch", lime=True, windows=[(14, True), (88, False)], chimney=0.72, moss=0.25),
    "kupiec": dict(box=(16, 6, 20, 10), door=(18, 10), form="front", mat="shingle", windows=[(54, False)], moss=0.2),
    "inn": dict(box=(23, 5, 32, 11), door=(27, 11), form="hip", mat="thatch", windows=[(14, True), (40, True), (104, True), (132, False)], chimney=0.68, nest=0.24, moss=0.35, ridge=0.36),
    "forge": dict(box=(5, 19, 11, 23), door=(8, 19), form="ew", mat="shingle", windows=[(78, False)], chimney=0.2, soot=0.18, moss=0.1, ridge=0.32),
    "zielarka": dict(box=(13, 20, 17, 23), door=(15, 20), form="hip", mat="thatch", windows=[(52, True)], moss=0.7, lumpy=0.3, ridge=0.34, herbs=(10, 18, 26, 34, 66)),
    "church": dict(box=(24, 19, 29, 23), door=(26, 19), form="ew", mat="shingle", stone=True, windows=[18, 70], moss=0.4, ridge=0.38, turret=True),
}
if MIST:  # nobody lights a lamp any more
    for spec in HOUSES.values():
        if not spec.get("stone"):
            spec["windows"] = [(wx, False) for wx, _ in spec["windows"]]
building = np.zeros((GH, GW), bool)
for spec in HOUSES.values():
    x0, y0, x1, y1 = spec["box"]
    building[y0:y1 + 1, x0:x1 + 1] = True

trees = cells("T")
floor, church_floor = cells("_") & building, cells("=") & building
walls = building & ~floor & ~church_floor
field, fence, palisade = cells(":"), cells("f"), cells("H")
doors = cells("D")
path_cells = cells(",")

path_f = soft(path_cells | doors, 4.6, 0.55)
tree_f = soft(trees, 9.0, 0.25, 20)
yard_f = soft(doors, 14, 0.4, 14)  # mud trodden in front of every door
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
# The road and the square fray into the grass, and trodden ground bulges out round the square's corners.
square = np.zeros((GH, GW), bool)
square[12:19, 15:23] = True
square_f = soft(square, 9, 0.9, 16)
path = (path_f > 0.5) | ((path_f > 0.18) & (path_f + (small - 0.5) * 0.9 + (mid - 0.5) * 0.8 + DITHER * 0.12 > 0.5))
path |= square_f + (mid - 0.5) * 0.5 + (small - 0.5) * 0.4 > 0.62
path &= ~up(building | palisade).astype(bool)

kind = np.full((H, W), NAMES.index("grass"))
near_road = ndi.gaussian_filter(up(path_cells).astype(float), 22)
light = 0.36 + 0.14 * np.clip(near_road * 2.2, 0, 1) + (big - 0.5) * 0.28 + (mid - 0.5) * 0.2 + (small - 0.5) * 0.14
# Dry, flattened straw-coloured grass in patches: autumn, and a village's trampling.
dry_f = mid + (big - 0.5) * 0.7
dry = (dry_f + (small - 0.5) * 0.5 + DITHER * 0.2 > 0.66) & ~path
if MEMORY:  # summer: the grass is green and long, hardly trampled
    dry &= False
    light += 0.04
if MIST:  # late November and nobody walking: most of the grass is dead
    dry = (dry_f + (small - 0.5) * 0.5 + DITHER * 0.2 > 0.5) & ~path
kind[dry] = NAMES.index("thatch")
light[dry] = (0.4 + (mid - 0.5) * 0.2 + (small - 0.5) * 0.2)[dry]
# Under the trees: needles and dark earth, as in the forest next door.
needles = (tree_f + (mid - 0.5) * 0.7) > 0.62
kind[needles] = NAMES.index("earth")
light[needles] = (0.15 + (mid - 0.5) * 0.3 + (small - 0.5) * 0.2)[needles]
# Mud in front of the doors.
mud = (yard_f + (small - 0.5) * 0.5 + (mid - 0.5) * 0.3 > 0.56) & ~path
kind[mud] = NAMES.index("earth")
light[mud] = (0.38 + (mid - 0.5) * 0.2 + (small - 0.5) * 0.16)[mud]
# The road: cart ruts along the main road, frayed, darker at its rim.
kind[path] = NAMES.index("earth")
ruts = np.zeros((H, W))
for cy in (15.55, 16.5):
    line = cy * T + (fbm(1, W, 60, rng) - 0.5)[0] * 10
    ruts += np.exp(-((yy - line[None]) / 1.6) ** 2) * (xx > 3.5 * T)
light[path] = (0.6 + (big - 0.5) * 0.12 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.14 - ruts * 0.2)[path]
rim = path & (path_f < 0.6)
light[rim] -= 0.14
# Tilled fields: furrows across, a little straw left in them.
fpx = up(field).astype(bool)
furrow = np.sin((yy + (fbm(H, W, 30, rng) - 0.5) * 3) * 2 * math.pi / 5)
kind[fpx] = NAMES.index("earth")
light[fpx] = (0.3 + 0.16 * furrow + (small - 0.5) * 0.14)[fpx]
if MEMORY:  # rye ripening in rows, gold over green
    kind[fpx] = NAMES.index("thatch")
    light[fpx] = (0.52 + 0.12 * furrow + (small - 0.5) * 0.16 + (mid - 0.5) * 0.1)[fpx]
# Floors inside (seen when a roof fades): boards; the church's flagstones.
fl = up(floor).astype(bool)
board = (yy // 4) % 2
seam = (yy % 4 == 3) | (((xx + (yy // 4) * 7) % 23) == 0)
kind[fl] = NAMES.index("wood")
light[fl] = (0.42 + 0.05 * board - 0.2 * seam + (small - 0.5) * 0.1)[fl]
cf = up(church_floor).astype(bool)
flag = ((yy % 8 == 7) | (((xx + (yy // 8) * 5) % 10) == 9))
kind[cf] = NAMES.index("stone")
light[cf] = (0.46 - 0.2 * flag + (small - 0.5) * 0.12)[cf]
# Wall tops: log ends from above, stone for the church.
wl = up(walls).astype(bool)
kind[wl] = NAMES.index("wood")
light[wl] = (0.3 + (small - 0.5) * 0.2)[wl]
for spec in HOUSES.values():
    if spec.get("stone"):
        x0, y0, x1, y1 = spec["box"]
        m = np.zeros((GH, GW), bool)
        m[y0:y1 + 1, x0:x1 + 1] = True
        m = up(m & walls).astype(bool)
        kind[m] = NAMES.index("stone")
# Earth under palisade and fences.
base = up(palisade | fence).astype(bool) & ~path
kind[base] = NAMES.index("earth")
light[base] = (0.24 + (small - 0.5) * 0.2)[base]

# Shade: under and beside the trees, down and to the right.
shade = ndi.gaussian_filter(np.roll(up(trees), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# Interiors: the inside of the north wall as a dark log face, a doorway in it where there is one.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    wall_name = "stone" if spec.get("stone") else "wood"
    for y in range(y0 * T, y0 * T + T):
        for x in range((x0 + 1) * T, x1 * T):
            u = (y - y0 * T) % 4
            dot(x, y, 0.3 - 0.06 * u + (small[y, x] - 0.5) * 0.1 - 0.12 * (u == 3), wall_name)
    for y in range((y0 + 1) * T, (y0 + 1) * T + 5):  # the wall's shadow on the floor
        for x in range((x0 + 1) * T, x1 * T):
            art.light[y, x] *= 0.62 + 0.08 * (y - (y0 + 1) * T)
    dx, dy = spec["door"]
    if dy == y0:  # the doorway in the back wall: grey evening outside
        for y in range(y0 * T + 1, y0 * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                dot(x, y, 0.42 + 0.06 * (y - y0 * T) / T, "stone")
    else:  # under a front door: the threshold and a warm floor
        for y in range(dy * T, dy * T + T):
            for x in range(dx * T + 3, dx * T + 13):
                v = 0.3 + 0.25 * (y - dy * T) / T
                dot(x, y, v, "wood" if (x - dx * T) % 4 or MIST else "ember" if y < dy * T + 6 else "wood")
        for x in range(dx * T + 2, dx * T + 14):
            dot(x, dy * T + T - 2, 0.55, "stone"), dot(x, dy * T + T - 1, 0.3, "stone")


def no_grass(iy, ix):
    k = art.ramp[iy, ix]
    if path_f[iy, ix] > 0.5 or k == NAMES.index("wood") or k == NAMES.index("stone") or fpx[iy, ix]:
        return True
    if needles[iy, ix] and rng.random() < 0.82:
        return True
    return mid[iy, ix] + rng.uniform(-0.18, 0.18) < 0.42 and path_f[iy, ix] < 0.3


grass_blades(art, rng, light, 22000, no_grass)
# Straw tufts in the dry patches.
grass_blades(art, rng, light, 5000, lambda y, x: not dry[y, x] or path_f[y, x] > 0.45, "thatch", (2, 4))
if MIST:  # rime: the mist settles on the grass and freezes
    frost = fbm(H, W, 34, rng)  # in drifts, thickest away from the trodden ground
    for _ in range(3500):
        y, x = int(rng.integers(1, H - 1)), int(rng.integers(1, W - 1))
        if path_f[y, x] < 0.3 and frost[y, x] > 0.58 and art.ramp[y, x] in (NAMES.index("grass"), NAMES.index("thatch")):
            dot(x, y, rng.uniform(0.52, 0.64), "bone")
pebbles(art, rng, 1800, lambda y, x: path_f[y, x] > 0.55 and not wl[y, x], H, W, 0.25)
# Linden leaves, thickest round the tree; a few blown over the square.
LINDEN = (5 * T + 8, 11 * T + 14)
if not MEMORY:
    fallen_leaves(art, rng, 4200 if MIST else 2600, lambda y, x: 0.05 + 0.95 * math.exp(-(((x - LINDEN[0]) / 70) ** 2 + ((y - LINDEN[1] + 20) / 52) ** 2)), light, H, W, wl | fl | cf, "thatch")
    fallen_leaves(art, rng, 2200 if MIST else 900, lambda y, x: 0.12 + 0.5 * tree_f[y, x], light, H, W, wl | fl | cf, "rust")
else:  # summer flowers in the grass: daisies, buttercups, poppies, cornflowers; linden blossom fallen under the tree
    grassy = (art.ramp == NAMES.index("grass")) & ~needles
    meadow = fbm(H, W, 40, rng)
    patch_kind = fbm(H, W, 60, rng)  # each patch mostly one flower: daisies here, buttercups there
    for _ in range(4200):
        y, x = int(rng.integers(2, H - 2)), int(rng.integers(2, W - 2))
        if grassy[y, x] and path_f[y, x] < 0.3 and meadow[y, x] > 0.6:
            k_ = min(3, int(patch_kind[y, x] * 4)) if rng.random() < 0.85 else int(rng.integers(4))
            name, v = [("bone", 0.9), ("thatch", 0.86), ("herb", 0.62), ("paint", 0.62)][k_]
            dot(x, y, v, name), dot(x, y + 1, 0.3, "grass")
    for _ in range(900):
        a, r_ = rng.uniform(0, 2 * math.pi), abs(rng.normal(0, 34))
        x, y = LINDEN[0] + math.cos(a) * r_ * 1.3, LINDEN[1] - 16 + math.sin(a) * r_
        if 0 <= int(y) < H and 0 <= int(x) < W and not (wl | fl | cf)[int(y), int(x)]:
            dot(x, y, 0.82, "thatch")
# Straw spilt in the mud by the inn and on the road; hen-scratched ground by the forge.
for _ in range(500):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if (mud[y, x] or path_f[y, x] > 0.6) and rng.random() < 0.5:
        art.line(x, y, x + rng.integers(2, 5), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.45, 0.7))
# Puddles in the ruts: dark slate, one streak of evening sky along the far edge.
PUDDLES = ((13.2, 15.6, 7, 2.2), (24.6, 16.5, 10, 2.4), (31.2, 15.5, 5, 1.8), (18.6, 17.7, 4, 1.6))
if MIST:  # weeks of mist and rain on a road nobody mends
    PUDDLES = ((13.2, 15.6, 9, 2.6), (24.6, 16.5, 13, 2.8), (31.2, 15.5, 7, 2.2), (18.6, 17.7, 6, 2.0), (6.5, 15.8, 6, 1.8), (36.0, 16.2, 5, 1.6), (21.5, 13.6, 4, 1.4))
for cx, cy, rx, ry in (() if MEMORY else PUDDLES):
    px, py = cx * T, cy * T
    for y in range(int(py - ry - 2), int(py + ry + 3)):
        for x in range(int(px - rx - 3), int(px + rx + 4)):
            d = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 + (small[y, x] - 0.5) * 0.7
            if d < 1:
                sky = y < py - ry * 0.25 and d > 0.25
                dot(x, y, (0.52 if sky else 0.22) + (small[y, x] - 0.5) * 0.08, "stone")
            elif d < 1.5:
                dot(x, y, 0.2 if y > py else 0.46, "earth")
# Red-brown flowers ('*') and pebbles ('o') where the layout puts them.
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        if ch == "*":
            for _ in range(9):
                x, y = cx * T + rng.uniform(2, 14), cy * T + rng.uniform(3, 14)
                dot(x, y, 0.55 + rng.uniform(-0.1, 0.1), "herb"), dot(x, y + 1, 0.3, "grass")
        if ch == "o":
            for _ in range(5):
                x, y = cx * T + rng.uniform(3, 12), cy * T + rng.uniform(4, 13)
                v = rng.uniform(0.5, 0.72)
                for d in range(int(rng.integers(2, 4))):
                    dot(x + d, y, v - 0.12 * d, "stone")
                dot(x, y + 1, 0.12, "earth"), dot(x + 1, y + 1, 0.12, "earth")

ground = art.rgba(0.42)

# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add
info = {}

for i in range(3):
    add(f"spruce-xl{i}", pad(spruce(42 + i * 3, 84 + i * 4, 10 + i)), 2.1)
    add(f"spruce-l{i}", pad(spruce(34 + i * 2, 62 + i * 3, 20 + i)), 1.6)
    add(f"spruce-m{i}", pad(spruce(26 + i, 46 + i * 2, 30 + i)), 1.3)
    add(f"spruce-s{i}", pad(spruce(20 + i, 30 + i * 2, 40 + i)), 1.0)
    add(f"bush{i}", pad(bush(24 + i * 2, 17 + i, 160 + i, (["spruce", "grass", "oak"] if MEMORY else ["spruce", "oak", "rust"])[i])), 0.9)
    add(f"birch{i}", pad(broadleaf(32 + i * 3, 56 + i * 5, 118 + i, (["grass", "oak", "cabbage"] if MEMORY else ["oak", "rust", "thatch"])[i], "birch")), 1.6, 0.3)
    add(f"oak{i}", pad(broadleaf(46 + i * 3, 62 + i * 4, 190 + i, "oak" if not MEMORY else ["oak", "grass", "oak"][i])), 1.5, 0.3)
    add(f"rowan{i}", pad(broadleaf(26 + i * 2, 40 + i * 3, 210 + i, "grass" if MEMORY else "rust")), 1.2, 0.3)
add("pine0", pad(pine(44, 92, 6)), 1.9, 0.25)
add("dead-big", dead_tree(46, 58, 31, 0.6))
add("dead-stump", dead_tree(26, 30, 44, 0.8))


def linden(w=104, h=112, seed=5):
    """The great linden: a short massive trunk, limbs spread wide, a dome of gold going thin at its
    edges, a little holy picture nailed to the trunk."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2
    c.line(cx, h - 1, cx - 1, h * 0.5, 13, 8, "bark", 0.42)
    for k, s in ((-1, 9), (1, 7), (-0.4, 5), (0.6, 5)):
        c.line(cx + k * 2, h - 6, cx + k * s, h - 1, 3, 1.5, "bark", 0.34 if k < 0 else 0.24)
    limbs = [(-0.95, 0.42), (-0.5, 0.5), (0.05, 0.56), (0.55, 0.5), (0.95, 0.4)]
    for a, ln in limbs:
        ex, ey = cx + a * w * 0.42, h * (0.52 - ln * 0.6)
        c.line(cx + a * 3, h * 0.52, ex, ey, 6 - abs(a) * 2, 2, "bark", 0.4 - 0.1 * a)
    lumps = []
    for i in range(26):
        t = r.uniform(0, math.pi)
        rad = r.uniform(0.45, 1.0)
        x = cx + math.cos(t) * w * 0.38 * rad
        y = h * 0.4 - math.sin(t) * h * 0.3 * rad + r.uniform(-3, 3)
        lumps.append((y, x))
    lumps += [(h * 0.2, cx - 8), (h * 0.18, cx + 10), (h * 0.33, cx)]
    for y, x in sorted(lumps, reverse=True):
        lit = (h * 0.5 - y) / h + (cx - x) / w * 0.3
        name = "thatch" if r.random() < 0.62 + lit * 0.4 else ("oak" if r.random() < 0.6 else "rust")
        if MEMORY:  # in full leaf, and in flower
            name = {"thatch": "grass", "oak": "oak", "rust": "cabbage"}[name]
        if MIST and r.random() < 0.6:  # most leaves are down
            continue
        leaf_mass(c, x, y, w * 0.12, h * 0.085, name, r, 0.32 + lit * 0.62, 2)
    if MEMORY:  # pale blossom over the crown
        for _ in range(160):
            x, y = r.uniform(w * 0.1, w * 0.9), r.uniform(h * 0.08, h * 0.5)
            if c.mask[int(y), int(x)]:
                c.put(x, y, 0.88, "thatch")
    for _ in range(0 if MEMORY else 40 if MIST else 14):  # bare twigs at the thinning edge
        a = r.uniform(0.1, math.pi - 0.1)
        x0, y0 = cx + math.cos(a) * w * 0.3, h * 0.42 - math.sin(a) * h * 0.24
        reach = r.uniform(1, 2.2) if MIST else 1
        c.line(x0, y0, x0 + math.cos(a) * 9 * reach, y0 - math.sin(a) * 7 * reach, 1, 1, "bark", 0.32)
    # the holy picture: a little roofed box with a pale figure
    px, py = cx - 2, h * 0.7
    for y in range(int(py), int(py) + 8):
        for x in range(int(px) - 3, int(px) + 4):
            c.put(x, y, 0.58 if x < px - 1 else 0.36, "wood")
    c.ellipse(px, py + 4, 1.3, 2.2, "bone", 0.7, 0.3)
    for x in range(int(px) - 4, int(px) + 5):
        c.put(x, py - 1, 0.66, "stone")
    c.outline()
    return c


add("linden", pad(linden(), 4), 1.4, 0.38)


def burdock(seed):
    """Łopian: big floppy leaves by every fence, a stalk of dry burrs."""
    r = np.random.default_rng(seed)
    c = Canvas(20, 16)
    for k in range(5):
        x, y = r.uniform(4, 16), r.uniform(8, 13)
        c.ellipse(x, y, r.uniform(3.4, 4.8), r.uniform(2.2, 3.2), "grass", 0.38 + 0.1 * (x < 10), 0.5)
    c.line(11, 14, 12, 2, 1, 1, "wood", 0.4)
    for y in (2, 4, 6):
        c.put(12, y, 0.4, "rust"), c.put(13, y + 1, 0.3, "rust")
    c.outline()
    return c


def nettles(seed):
    r = np.random.default_rng(seed)
    c = Canvas(14, 14)
    for _ in range(6):
        x, n = r.uniform(3, 11), int(r.uniform(6, 12))
        for k in range(n):
            c.put(x + (k % 3 == 0) * r.choice([-1, 1]), 13 - k, 0.25 + 0.04 * k, "grass")
    return c


def straw_tuft(seed):
    r = np.random.default_rng(seed)
    c = Canvas(12, 10)
    for _ in range(9):
        x, n, lean = r.uniform(3, 9), int(r.uniform(4, 9)), r.uniform(-2, 2)
        for k in range(n):
            c.put(x + lean * k / n, 9 - k, 0.35 + 0.05 * k, "thatch")
    return c


for i in range(3):
    add(f"burdock{i}", burdock(300 + i), 0.7, 0.1)
    add(f"nettles{i}", nettles(310 + i), 0.8, 0.05)
    add(f"straw{i}", straw_tuft(320 + i), 0.9, 0.05)

# Buildings: roofs and front walls.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    seed = sum(map(ord, key))
    fw = (x1 - x0 + 1) * T
    dx, dy = spec["door"]
    if spec.get("stone"):
        face = B.stone_face(fw, seed, windows=spec["windows"])
        side = 0
    else:
        door_local = dx * T - x0 * T + 3 if dy == y1 else None
        face, side = B.log_face(fw, seed, door=door_local, door_open=True, windows=spec["windows"], lime=spec.get("lime", False),
                                herbs=spec.get("herbs", ()))
    add(f"wall-{key}", face)
    # the roof's eave laps 3 px over the top of the wall
    roof_bottom = (y1 + 1) * T - face.h + 3
    rw, rh = fw + 8, roof_bottom - (y0 * T - 6)
    notch = None  # a back door shows when the roof fades; a notch in the eave read as a battlement
    top = 58 if spec.get("turret") else 14
    chim = int(rw * spec["chimney"]) if spec.get("chimney") is not None else None
    nest = int(rw * spec["nest"]) if spec.get("nest") is not None else None
    roof, ri = B.roof(rw, rh, seed, spec["form"], spec["mat"], ridge=spec.get("ridge", 0.4), notch=notch, chimney=chim, nest=nest,
                      moss=spec.get("moss", 0.3) * (0.3 if MEMORY else 1), soot=spec.get("soot", 0.0), lumpy=spec.get("lumpy", 0.0) * (0.4 if MEMORY else 1), top=top)
    if spec.get("turret"):
        B.bell_turret(roof, rw // 2 + 8, int(rh * spec["ridge"]) + top, seed)
    roof.outline()
    add(f"roof-{key}", roof)
    info[key] = dict(roof_box=(x0 * T - 4, y0 * T - 6 - top, x0 * T - 4 + rw, roof_bottom), rw=rw, rh=rh, top=top, ri=ri, side=side, fw=fw, fh=face.h)

# Village things.
add("cross", B.wayside_cross(400))
add("candle0", B.candle_stone(401)), add("candle1", B.candle_stone(402))
add("well", B.well_zuraw(403))
for k in ("plain", "roofed", "leaning", "wreath", "scraped"):
    add(f"grave-{k}", B.grave(k, 404 + len(k)))
for i, (w_, rows, rf) in enumerate(((18, 3, True), (22, 2, False), (14, 3, False))):
    add(f"wood{i}", B.woodpile(410 + i, w_, rows, rf))
add("anvil", B.chopping_anvil(415)), add("anvil-cold", B.chopping_anvil(416, hot=False))
add("rack", B.tool_rack(417)), add("rack-in", B.tool_rack(418))
add("board", B.notice_board(419)), add("wiecha", B.tavern_sign(420))
for i in range(3):
    add(f"barrel{i}", B.barrel(421 + i, 11 + i, 13 + i))
add("sack0", B.sack(424)), add("sack1", B.sack(425))
add("cabbage0", B.cabbage(426)), add("cabbage1", B.cabbage(427)), add("cabbage2", B.cabbage(428))
add("sprouts0", B.sprouts(429)), add("sprouts1", B.sprouts(430))
add("jars", B.jars(431)), add("jars-pale", B.jars(432, True)), add("pots", B.pots_on_stakes(433))
add("bed", B.bed(434)), add("chest", B.chest(435)), add("chest-plain", B.chest(436, False)), add("strongbox", B.strongbox(437))
add("table", B.table(438, 26, 14, False)), add("long-table", B.table(439, 46, 14, True)), add("shelf", B.shelf(440)), add("stool", B.stool(441))
add("hive0", B.beehive(442)), add("hay", B.haystack(443))
if NIGHT:  # the salt merchant's wagon, waiting by the inn for the dawn; the child asleep in the cradle
    add("salt-wagon", B.salt_wagon(449)), add("cradle-child", B.cradle(450, child=True))
if MIST and not MEMORY:  # Powrót part 2: Jan's bark of names on the notice board
    add("bark-names", B.bark_names())
    sprites.add_image("cat-sitting", [B.cat_sitting(511, f).rgba(0.4) for f in (0, 0, 0, 1)])
if MIST:  # the herbwoman's hut: the empty cradle she keeps herbs in, and the little horse on a shelf by her bed
    add("cradle", B.cradle(444)), add("wall-shelf", B.wall_shelf(445)), add("toy-horse", B.toy_horse(446)), add("door-shut", B.door_shut(447)), add("notebook", B.notebook(448))
# Fences and palisade.
for i in range(5):
    add(f"wattle{i}", B.wattle_ew(16, 450 + i, broken=i == 3))
    add(f"wattle-ns{i}", B.wattle_ns(460 + i))
    add(f"palisade{i}", B.palisade_ew(16, 470 + i))
    add(f"palisade-ns{i}", B.palisade_ns(480 + i))
add("gatepost", B.gate_post(490))
# Hens (four frames, pecking: animated, not wind) and a cat.
for i, colour in enumerate(("bone", "rust", "bone")):
    sprites.add_image(f"hen{i}", [B.hen(500 + i, f, colour).rgba(0.4) for f in (0, 1, 0, 3)])
sprites.add_image("cat", [B.cat(510, f).rgba(0.4) for f in (0, 0, 1, 0)])

# ---- placement ----------------------------------------------------------------------------------
blocked = trees | building | palisade | fence
placer = Placer(L, ~(trees | palisade), blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows
pick = lambda names: names[int(rng.integers(len(names)))]  # noqa: E731

# The forest edge: spruces by the road out east (the forest's own), birches, oaks and rowans round the rest.
for cy in range(GH):
    for cx in range(GW):
        if not trees[cy, cx]:
            continue
        n = clear_rows(cx, cy)
        east = cx >= 33
        x = cx * T + 8 + rng.uniform(-3, 3)
        y = cy * T + rng.uniform(10, 15)
        if n == 0:
            put(pick(["bush0", "bush1", "bush2", "nettles0", "burdock1"]), x, y)
        elif n == 1:
            put(pick(["spruce-s0", "spruce-s1", "bush0", "rowan0", "bush2"]), x, y)
        elif n == 2:
            put(pick(["spruce-m0", "spruce-s2", "rowan1", "birch0"] if not east else ["spruce-m0", "spruce-m1", "spruce-s2"]), x, y)
        elif (cx + cy) % 2 == 0 or (cy + 1 < GH and not blocked[cy + 1, cx]):
            if east:
                put(pick(["spruce-xl0", "spruce-xl1", "spruce-l0", "spruce-l2", "pine0"]), x, y)
            elif n == 3:
                put(pick(["spruce-l0", "spruce-l1", "birch1", "rowan2"]), x, y)
            else:
                put(pick(["oak0", "oak1", "oak2", "birch0", "birch1", "birch2", "spruce-xl2", "spruce-l1"]), x, y)
        else:
            put(pick(["spruce-m0", "spruce-m1", "bush1", "birch2"]), x, y)
# Behind the palisade, the unreachable strip: weeds and bushes.
for cy in range(GH):
    for cx in range(GW):
        if grid[cy, cx] == "." and cy <= 2:
            put(pick(["nettles0", "nettles1", "burdock0", "straw1"]), cx * T + 8 + rng.uniform(-3, 3), cy * T + 14)  # low: it's walkable ground

# Buildings.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    inf = info[key]
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    put(f"wall-{key}", x0 * T + inf["fw"] / 2, (y1 + 1) * T)
    # sorted as if it stood at the front wall, so nothing indoors pokes through it
    put(f"roof-{key}", (rx0 + rx1) / 2, ry1, roof=[x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], z=(y1 + 1) * T - 1)

GRAVES = {(4, 18): "plain", (2, 19): "roofed", (4, 20): "wreath", (2, 22): "leaning", (3, 24): "scraped"}
INDOOR = {"B": "bed", "b": "shelf", "t": "table", "h": "stool", "$": "chest", "Z": "strongbox", "j": "jars", "J": "jars-pale", "n": "pots", "r": "rack-in"}
counts = {}
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        x, y = cx * T + 8, cy * T + 14
        inside = building[cy, cx]
        v = (cx * 7 + cy * 3) % 3
        if ch == "K":
            put("cross", x, cy * T + 16)
        elif ch == "i":
            put(f"candle{cx % 2}", x, y)
        elif ch == "W":
            put("well", x - 6, cy * T + 15)
        elif ch == "G":
            if MEMORY and GRAVES[(cx, cy)] in ("wreath", "leaning", "scraped"):  # not dug yet
                put(f"bush{(cx + cy) % 3}", x, y)
            else:
                put(f"grave-{GRAVES[(cx, cy)]}", x, cy * T + 15)
        elif ch == "x":
            if MEMORY:  # still alive then
                put("oak1" if cy > 15 else "rowan0", x, y)
            else:
                put("dead-big" if cy > 15 else "dead-stump", x, y)
        elif ch == "y":
            put("pine0", x, y)
        elif ch == "Y":
            put("linden", *LINDEN)
        elif ch == "L":
            put(f"wood{v}", x, y) if not inside else put("wood2", x, y)
        elif ch == "A":
            put("anvil-cold" if inside else "anvil", x, y)
        elif ch == "R":
            put("rack", x, y)
        elif ch == "s":
            put("board" if cy > 12 else "wiecha", x, cy * T + 15)
        elif ch == "O":
            put(f"barrel{v}", x, y)
        elif ch == "u":
            put(f"sack{cx % 2}", x, y)
        elif ch == "c":
            put(f"cabbage{(cx + cy) % 3}", x + rng.uniform(-2, 2), y - 2)
        elif ch == "p":
            if (MIST or NIGHT) and (cx, cy) == (16, 22):
                put("cradle-child" if NIGHT else "cradle", x - 1, cy * T + 10)  # high enough that the front wall doesn't hide it
            else:
                put("jars" if inside else f"sprouts{cx % 2}", x, y - 2)
        elif ch == "{":
            put("long-table", x + T, y)
        elif ch in INDOOR:
            put(INDOOR[ch], x, y)
        elif ch == "v":
            put(f"burdock{v}" if v < 2 else "nettles2", x + rng.uniform(-2, 2), y)
        elif ch == '"':
            put(f"straw{v}", x, y)

# Palisade: one item per tile so whoever walks beside it is sorted correctly.
for cy in range(GH):
    for cx in range(GW):
        if not palisade[cy, cx]:
            continue
        ns = (cy > 0 and palisade[cy - 1, cx]) or (cy + 1 < GH and palisade[cy + 1, cx])
        ew = (cx > 0 and palisade[cy, cx - 1]) or (cx + 1 < GW and palisade[cy, cx + 1])
        k = int(rng.integers(5))
        if ew:
            put(f"palisade{k}", cx * T + 8, cy * T + 15)
        if ns and not ew:
            put(f"palisade-ns{k}", cx * T + 8, (cy + 1) * T)
        end = ns and not ew and (cy + 1 < GH and not palisade[cy + 1, cx] or cy > 0 and not palisade[cy - 1, cx])
        if end and 8 < cy < 22:
            put("gatepost", cx * T + 8, (cy + 1) * T if cy < 15 else cy * T + 6)
# Wattle fences.
for cy in range(GH):
    for cx in range(GW):
        if not fence[cy, cx]:
            continue
        ew = (cx > 0 and fence[cy, cx - 1]) or (cx + 1 < GW and fence[cy, cx + 1])
        ns = (cy > 0 and fence[cy - 1, cx]) or (cy + 1 < GH and fence[cy + 1, cx])
        k = int(rng.integers(5))
        if ew:
            put(f"wattle{k}", cx * T + 8, cy * T + 13)
        if ns:
            put(f"wattle-ns{k}", cx * T + 8, (cy + 1) * T - (2 if ew else 0))
# Life: hens about the forge yard and the inn, a cat on the inn's barrels.
if NIGHT:  # the hens are shut in; the cat is out; the wagon by the inn (its two solid cells, pamiec2 33-34,13)
    put("cat", 22 * T + 8, 12 * T + 6)
    put("salt-wagon", 34 * T, 13 * T + 15)
elif not MIST:
    for name, x, y in (("hen0", 13.3, 18.2), ("hen1", 12.6, 17.4), ("hen2", 14.0, 17.1), ("hen1", 33.2, 12.6), ("hen0", 32.4, 13.4)):
        put(name, x * T, y * T)
    put("cat", 22 * T + 8, 12 * T + 6)
else:  # what people left where they stood when the words went
    put("stool", 21 * T + 2, 15 * T + 12)
    put("sack1", 16 * T + 4, 12 * T + 10)
    # on the hut's back wall above the bed's head; the horse goes when pw-q4 picks it up (powrot's prop tile 15,22)
    put("wall-shelf", 14 * T + 8, 20 * T + 15)
    put("door-shut", 26 * T + 8, 19 * T + 16, z=19 * T + 1)  # the church: the priest left and locked it
    put("notebook", 16 * T + 8, 21 * T + 9, z=21 * T + 15)  # open on the barrel top (pw-q4's read spot 16,21)
    put("toy-horse", 14 * T + 10, 20 * T + 12, prop=[15, 22], z=20 * T + 16)
    # part 2 (painted items that wait for a scene, PaintedLook `after`): Jan's bark nailed over the old notices once
    # he has put up the names (pw-q7, step names); Jan and Kasia's cat beside Dobrawa at the grave once pw-q5 is done
    put("bark-names", 17 * T + 3, 13 * T + 3, z=13 * T + 16, after="pw-q7:names")
    put("cat-sitting", 5 * T + 4, 24 * T + 9, after="pw-q5")


# ---- shadows: buildings cast theirs down and to the right; everything else gets a contact shadow
cast = np.zeros((GH * T, GW * T))
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    m = np.zeros((H, W))
    m[y0 * T + 4:(y1 + 1) * T + 6, x0 * T + 6:(x1 + 1) * T + 9] = 1
    cast = np.maximum(cast, ndi.gaussian_filter(m, 2.2) * 0.8)
cast[up(building).astype(bool)] = 0
darken(L, ground, cast)
bake_shadows(L, ground, items, sprites, light_only=("hen", "cat", "straw", "nettles", "cabbage", "sprouts"), skip=("roof-", "wall-", "palisade", "wattle"))

# Smoke from the chimneys, glows in the windows (one of them goes dark now and then).
smoke = []
for key, inf in info.items():
    if "chimney" in inf["ri"]:
        cx_, cy_ = inf["ri"]["chimney"]
        smoke.append([inf["roof_box"][0] + cx_, inf["roof_box"][1] + cy_])
windows = []
for key, spec in HOUSES.items():
    if spec.get("stone"):
        continue
    x0, y0, x1, y1 = spec["box"]
    fh = info[key]["fh"]
    for wx, lit in spec["windows"]:
        if lit:
            windows.append([x0 * T + wx + 3 + 3, (y1 + 1) * T - fh + fh // 2 - 4 + 3])
if MIST:  # cold hearths
    smoke, windows = [], []
if NIGHT:  # a summer night: moonlit blue, low contrast; the lamps and the forge fire come from the atmosphere
    def night(img):
        rgb = img[..., :3].astype(float)
        grey = rgb @ np.array([0.3, 0.55, 0.15])
        rgb = grey[..., None] + (rgb - grey[..., None]) * 0.55
        rgb = (rgb - 70) * 1.12 + 70  # a little more contrast, so the night isn't a fog
        rgb = rgb * np.array([0.66, 0.74, 0.95]) + np.array([2.0, 6, 18])
        img[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    night(ground)
    for name, frames in sprites.items():
        if name == "salt-wagon":  # its lantern stays warm: grade only the cold parts
            for img in frames:
                warm_px = (img[..., 0].astype(int) - img[..., 2]) > 60
                keep = img[warm_px].copy()
                night(img)
                img[warm_px] = keep
            continue
        for img in frames:
            night(img)
elif MEMORY:  # remembered light: everything lifted and warmed, as a child saw it on a summer afternoon
    def warm(img):
        rgb = img[..., :3].astype(float)
        rgb = rgb * 1.3 + np.array([26.0, 16.0, 0.0])
        grey = rgb.mean(-1, keepdims=True)
        rgb = grey + (rgb - grey) * 0.9 + (np.array([255, 214, 150.0]) - grey) * 0.06
        img[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    warm(ground)
    for frames in sprites.values():
        for img in frames:
            warm(img)
if MIST:  # drained into the grey of the mist: little colour, low contrast, a cold cast
    def chill(img):
        rgb = img[..., :3].astype(float)
        grey = rgb @ np.array([0.3, 0.55, 0.15])
        rgb = grey[..., None] + (rgb - grey[..., None]) * 0.42
        rgb = rgb * 0.86 + np.array([124.0, 134, 140]) * 0.14
        img[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    chill(ground)
    for frames in sprites.values():
        for img in frames:
            chill(img)
write_pack(KEY, L, ground, sprites, items, extra={"smoke": smoke, "windows": windows,
           "anim": {"hen0": 520, "hen1": 610, "hen2": 470, "cat": 1400, **({"cat-sitting": 900} if MIST and not MEMORY else {})}, "blink": {"window": 1, "on": 50, "off": 14}})
print("lights (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in windows])
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, f"/private/tmp/claude-501/s/496264975625/scratchpad/art/{KEY}-preview.png")
