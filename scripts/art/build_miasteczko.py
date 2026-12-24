"""The market town (Kruczyn), painted from its layout (scripts/maps/layouts.py MIASTECZKO): a brick town wall with
battlements and a squat gate tower each side of both gates, round towers at the corners. Inside: a cobbled rynek with
stalls under striped awnings and a roofed well, the brick town hall (ratusz) under red tiles with a little tower, the
brick parish church with its silent sygnaturka on the ridge and the churchyard beside it, the guild hall, the inn
(whitewashed, thatched), the burghers' houses and the baker's. Trodden earth lanes, puddles, smoke, lit windows.

Output (public/assets/looks/miasteczko/): ground.png, atlas.png/.json, scene.json.
Roofs fade while the hero is near or inside (as in the village). Run: python3 scripts/art/build_miasteczko.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import MIASTECZKO  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, darken, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, bush, fbm, leaf_mass  # noqa: E402

rng = np.random.default_rng(1420)
L = Layout(MIASTECZKO)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


# Buildings: tile box (x0, y0, x1, y1) inclusive; the front wall is row y1. Brick ones are the town hall and church.
HOUSES = {
    "cech": dict(box=(4, 4, 12, 9), door=(8, 9), form="hip", mat="shingle", ridge=0.36, windows=[(14, True), (100, False), (120, True)], chimney=0.72, moss=0.25),
    "ratusz": dict(box=(18, 3, 25, 8), door=(21, 8), form="hip", mat="tile", brick=True, plaster=True, windows=[12, 30, 80, 104], ridge=0.42, tower=True, moss=0.12),
    "church": dict(box=(31, 3, 38, 10), door=(34, 10), form="ew", mat="tile", brick=True, windows=[14, 32, 80, 104], ridge=0.4, turret=True, moss=0.3),
    "karczma": dict(box=(4, 20, 12, 26), door=(8, 20), form="hip", mat="thatch", lime=True, windows=[(14, True), (44, True), (104, True), (124, False)], chimney=0.66, moss=0.35, ridge=0.36),
    "domy": dict(box=(31, 21, 38, 26), door=(34, 21), form="front", mat="shingle", gables=3, windows=[(14, True), (60, False), (100, True)], chimney=0.3, moss=0.2),
    "piekarz": dict(box=(16, 24, 23, 28), door=(19, 24), form="ew", mat="tile", windows=[(16, True), (92, True)], chimney=0.24, soot=0.2, moss=0.15, ridge=0.34),
}
building = np.zeros((GH, GW), bool)
for spec in HOUSES.values():
    x0, y0, x1, y1 = spec["box"]
    building[y0:y1 + 1, x0:x1 + 1] = True

trees = cells("T")
floor, hall_floor = cells("_") & building, cells("=") & building
walls = building & ~floor & ~hall_floor
town_wall = cells("S") & ~building
square = cells("=") & ~building
doors = cells("D")
path_cells = cells(",")
inside_town = np.zeros((GH, GW), bool)
inside_town[3:29, 3:41] = True
churchyard = np.zeros((GH, GW), bool)
churchyard[3:10, 26:31] = True

path_f = soft(path_cells | doors, 4.0, 0.5)
door_f = soft(doors, 12, 0.4, 14)
sq_f = soft(square, 3.0, 0.5)
tree_f = soft(trees, 8.0, 0.25, 20)
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
cob = (sq_f > 0.5) | ((sq_f > 0.3) & (sq_f + (small - 0.5) * 0.6 + DITHER * 0.1 > 0.5))
cob &= ~up(building).astype(bool)
path = ((path_f > 0.5) | ((path_f > 0.22) & (path_f + (small - 0.5) * 0.9 + DITHER * 0.12 > 0.5))) & ~cob
path &= ~up(building | town_wall).astype(bool)

# how trodden the ground is: near lanes, doors and the square it is bare mud; in corners and yards, grass
busy = np.clip(ndi.gaussian_filter(up(path_cells | doors | square).astype(float), 18) * 2.6, 0, 1)
kind = np.full((H, W), NAMES.index("grass"))
light = 0.34 + (big - 0.5) * 0.24 + (mid - 0.5) * 0.18 + (small - 0.5) * 0.12
dry = (mid + (big - 0.5) * 0.6 + (small - 0.5) * 0.6 + (DITHER - 0.5) * 0.2) > 0.6
kind[dry] = NAMES.index("thatch")
light[dry] = (0.38 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.14)[dry]
mud = up(inside_town).astype(bool) & (busy + (mid - 0.5) * 0.7 + (small - 0.5) * 0.4 > 0.5)
kind[mud] = NAMES.index("earth")
light[mud] = (0.4 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.16)[mud]
under = (tree_f + (mid - 0.5) * 0.6) > 0.6
kind[under] = NAMES.index("rust")
light[under] = (0.14 + (mid - 0.5) * 0.2 + (small - 0.5) * 0.14)[under]
# the churchyard: long grass, darker
cy_px = up(churchyard).astype(bool) & ~up(building).astype(bool)
kind[cy_px] = NAMES.index("grass")
light[cy_px] = (0.3 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.14)[cy_px]
# lanes: trodden earth, cart ruts along the high road through the gates
kind[path] = NAMES.index("earth")
ruts = np.zeros((H, W))
for cy in (15.62, 16.38):
    line = cy * T + (fbm(1, W, 50, rng) - 0.5)[0] * 5
    ruts += np.exp(-((yy - line[None]) / 1.3) ** 2)
ruts *= np.clip(0.4 + (mid - 0.5) * 1.4, 0, 1) * ~cob
light[path] = (0.5 + (big - 0.5) * 0.1 + (mid - 0.5) * 0.14 + (small - 0.5) * 0.12 - 0.22 * ruts)[path]
light[path & (path_f < 0.6)] -= 0.08
lane_tex = (fbm(H, W, 3, rng, 1) - 0.5) * 0.12 + (mid - 0.5) * 0.08
light[mud | path] += lane_tex[mud | path]
# the rynek: cobbles (kocie łby), round stones in dark joints, worn paler down the middle where the road crosses
# irregular cobbles: a jittered seed every ~4 px, each pixel belongs to its nearest seed (Voronoi)
seeds = np.zeros((H, W), bool)
gy, gx = np.mgrid[0:H:4, 0:W:4]
jy = np.clip(gy + rng.integers(0, 4, gy.shape), 0, H - 1)
jx = np.clip(gx + rng.integers(0, 4, gx.shape) + (gy // 4 % 2) * 2, 0, W - 1)
seeds[jy, jx] = True
dist, (iy_, ix_) = ndi.distance_transform_edt(~seeds, return_indices=True)
label = iy_ * W + ix_
hsh = np.abs(np.sin(label * 12.9898) * 43758.5453) % 1
edge_x = np.zeros((H, W), bool)
edge_x[:, 1:] = label[:, 1:] != label[:, :-1]
edge_y = np.zeros((H, W), bool)
edge_y[1:, :] = label[1:, :] != label[:-1, :]
round_ = np.clip(dist / 2.6, 0, 1)
lit_side = ((xx - ix_) + (yy - iy_)) < 0  # upper-left of each stone catches the light
worn = (np.exp(-((yy - 16 * T) / (2.4 * T)) ** 2) + np.exp(-((xx - 21.5 * T) / (2 * T)) ** 2) * (yy < 15 * T)) * 0.06
sq_edge = ndi.distance_transform_edt(cob)
kind[cob] = NAMES.index("stone")
kind[cob & (hsh > 0.5)] = NAMES.index("sand")  # warm fieldstones among the grey
kind[cob & (hsh > 0.86)] = NAMES.index("earth")
light[cob] = (0.5 + (hsh - 0.5) * 0.16 - 0.12 * round_ + 0.06 * lit_side + (big - 0.5) * 0.12 + (mid - 0.5) * 0.08 + worn - 0.08 * (sq_edge < 6))[cob]
joint = cob & (edge_x | edge_y)
kind[joint] = NAMES.index("earth")
light[joint] = (0.2 + (small - 0.5) * 0.1)[joint]
kerb = cob & (sq_edge < 3)  # a kerb of long dressed stones round the rynek
kind[kerb] = NAMES.index("stone")
light[kerb] = (0.5 - 0.22 * ((xx + yy) % 9 == 0) - 0.14 * (sq_edge < 1.5) + (small - 0.5) * 0.08)[kerb]
# floors inside (seen when a roof fades): boards; flagstones in the town hall and church
fl = up(floor).astype(bool)
board = (yy // 4) % 2
seam = (yy % 4 == 3) | (((xx + (yy // 4) * 7) % 23) == 0)
kind[fl] = NAMES.index("wood")
light[fl] = (0.42 + 0.05 * board - 0.2 * seam + (small - 0.5) * 0.1)[fl]
hf = up(hall_floor).astype(bool)
flag = ((yy % 8 == 7) | (((xx + (yy // 8) * 5) % 10) == 9))
chequer = ((yy // 8 + (xx + (yy // 8) * 5) // 10) % 2 == 0)
kind[hf] = NAMES.index("stone")
light[hf] = (0.46 - 0.2 * flag - 0.06 * chequer + (small - 0.5) * 0.1)[hf]
# wall tops: log ends from above; brick for the town hall and church; the town wall's walk
wl = up(walls).astype(bool)
kind[wl] = NAMES.index("wood")
light[wl] = (0.3 + (small - 0.5) * 0.2)[wl]
for spec in HOUSES.values():
    if spec.get("brick"):
        x0, y0, x1, y1 = spec["box"]
        m = np.zeros((GH, GW), bool)
        m[y0:y1 + 1, x0:x1 + 1] = True
        m = up(m & walls).astype(bool)
        kind[m] = NAMES.index("rust")
        light[m] = (0.3 + (small - 0.5) * 0.14)[m]
tw = up(town_wall).astype(bool)
kind[tw] = NAMES.index("stone")
light[tw] = (0.3 + (small - 0.5) * 0.2)[tw]
# shade under the woods outside
shade = ndi.gaussian_filter(np.roll(up(trees), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# Interiors: the inside of the north wall as a dark face, a doorway in it where there is one.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    wall_name = "rust" if spec.get("brick") else "wood"
    for y in range(y0 * T, y0 * T + T):
        for x in range((x0 + 1) * T, x1 * T):
            uu = (y - y0 * T) % 4
            brick_joint = spec.get("brick") and (uu == 3 or (x + (y // 4) * 4) % 8 == 0)
            dot(x, y, 0.3 - 0.06 * uu + (small[y, x] - 0.5) * 0.1 - 0.12 * (uu == 3 if not spec.get("brick") else brick_joint), wall_name)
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
                vv = 0.3 + 0.25 * (y - dy * T) / T
                dot(x, y, vv, "wood" if (x - dx * T) % 4 else "ember" if y < dy * T + 6 else "wood")
        for x in range(dx * T + 2, dx * T + 14):
            dot(x, dy * T + T - 2, 0.55, "stone"), dot(x, dy * T + T - 1, 0.3, "stone")
# a strip of red carpet down the nave to the altar
x0, y0, x1, y1 = HOUSES["church"]["box"]
for y in range((y0 + 2) * T, y1 * T):
    for x in range(34 * T + 3, 34 * T + 13):
        dot(x, y, 0.36 + 0.08 * (x in (34 * T + 3, 34 * T + 12)) + (small[y, x] - 0.5) * 0.08, "cloak")


def no_grass(iy, ix):
    k = art.ramp[iy, ix]
    if path_f[iy, ix] > 0.5 or cob[iy, ix] or k in (NAMES.index("wood"), NAMES.index("stone"), NAMES.index("rust")):
        return True
    if mud[iy, ix] and rng.random() < 0.9:
        return True
    return under[iy, ix] and rng.random() < 0.85


grass_blades(art, rng, light, 16000, no_grass)
grass_blades(art, rng, light, 5000, lambda y, x: no_grass(y, x) or not (dry[y, x] or cy_px[y, x]), "thatch", (2, 5))
pebbles(art, rng, 3800, lambda y, x: path_f[y, x] > 0.55 and not tw[y, x], H, W, 0.25)
fallen_leaves(art, rng, 1400, lambda y, x: 0.04 + 0.8 * tree_f[y, x] + 0.4 * cy_px[y, x], light, H, W, wl | fl | hf | tw, "rust")
fallen_leaves(art, rng, 600, lambda y, x: 0.06 + 0.3 * cob[y, x], light, H, W, wl | fl | hf | tw, "thatch")
# market litter on the cobbles: straw, cabbage leaves, a feather or two
for _ in range(700):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if cob[y, x] and rng.random() < 0.5:
        r = rng.random()
        if r < 0.6:
            art.line(x, y, x + rng.integers(2, 5), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.45, 0.7))
        elif r < 0.85:
            dot(x, y, 0.5, "cabbage"), dot(x + 1, y, 0.36, "cabbage")
        else:
            dot(x, y, 0.85, "bone")
# straw in the mud by the doors
for _ in range(400):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if mud[y, x] and door_f[y, x] > 0.3 and rng.random() < 0.5:
        art.line(x, y, x + rng.integers(2, 5), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.4, 0.65))
# puddles: in the ruts by the gates and between the cobbles; dark slate with a streak of sky
for cx, cy, rx, ry in ((5.4, 15.6, 6, 2), (11.2, 16.4, 8, 2.2), (31.6, 15.6, 7, 2), (37.8, 16.4, 5, 1.6), (18.4, 19.2, 5, 1.6), (26.2, 13.4, 4, 1.4)):
    px, py = cx * T, cy * T
    for y in range(int(py - ry - 2), int(py + ry + 3)):
        for x in range(int(px - rx - 3), int(px + rx + 4)):
            d = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 + (small[y, x] - 0.5) * 0.7
            if d < 1:
                sky = y < py - ry * 0.25 and d > 0.25
                dot(x, y, (0.52 if sky else 0.22) + (small[y, x] - 0.5) * 0.08, "stone" if not sky else "water")
            elif d < 1.5:
                dot(x, y, 0.2 if y > py else 0.46, "earth")
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        if ch == "*":
            for _ in range(9):
                x, y = cx * T + rng.uniform(2, 14), cy * T + rng.uniform(3, 14)
                dot(x, y, 0.55 + rng.uniform(-0.1, 0.1), "herb"), dot(x, y + 1, 0.3, "grass")
ground = art.rgba(0.42)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add
info = {}


def autumn_tree(w, h, seed, mix, trunk="bark"):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2 - 0.5
    c.line(cx, h - 1, cx + r.uniform(-2, 2), h * 0.4, 6, 4, trunk, 0.4)
    for k in (-1, 1):
        c.line(cx, h - 4, cx + k * 5, h - 1, 2, 1, trunk, 0.32)
        c.line(cx, h * 0.55, cx + k * w * 0.3, h * 0.3, 2.2, 1, trunk, 0.35)
    names, weights = zip(*mix.items())
    weights = np.array(weights) / sum(weights)
    lumps = [(h * 0.3 + math.sin(a) * h * 0.15, cx + math.cos(a) * w * 0.26) for a in r.uniform(0, 2 * math.pi, 10)] + [(h * 0.2, cx)]
    for y, x in sorted(lumps, reverse=True):
        lit = (h * 0.45 - y) / h + (cx - x) / w * 0.3
        leaf_mass(c, x, y, w * 0.2, h * 0.12, str(r.choice(names, p=weights)), r, 0.3 + lit * 0.6)
    c.outline()
    return c


def canopy(w, h, seed, mix):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for k in range(int(r.integers(2, 4))):
        x = r.uniform(4, w - 4)
        c.line(x, h - 1, x + r.uniform(-1, 1), h * 0.3, 4, 3, "bark", 0.34)
    names, weights = zip(*mix.items())
    weights = np.array(weights) / sum(weights)
    for y, x in sorted((r.uniform(h * 0.1, h * 0.62), r.uniform(w * 0.12, w * 0.88)) for _ in range(int(w / 6))):
        leaf_mass(c, x, y, w * 0.16, h * 0.2, str(r.choice(names, p=weights)), r, 0.22 + (h * 0.6 - y) / h * 0.4 + (w - x) / w * 0.15)
    c.outline()
    return c


OAK = {"oak": 0.45, "rust": 0.35, "thatch": 0.2}
GOLD = {"thatch": 0.6, "rust": 0.25, "oak": 0.15}
for i in range(4):
    add(f"canopy{i}", pad(canopy(40 + i * 4, 34, 600 + i, [OAK, GOLD, OAK, GOLD][i])), 0.8, 0.5)
add("oak0", pad(autumn_tree(50, 58, 610, OAK), 4), 1.3, 0.32)
add("linden0", pad(autumn_tree(46, 54, 611, GOLD), 4), 1.3, 0.32)
add("oak1", pad(autumn_tree(44, 52, 612, {"rust": 0.5, "oak": 0.3, "thatch": 0.2}), 4), 1.3, 0.32)
for i in range(3):
    add(f"bush{i}", pad(bush(20 + i * 2, 14 + i, 620 + i, ["oak", "rust", "thatch"][i])), 0.9)


def burdock(seed):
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


def straw_tuft(seed):
    r = np.random.default_rng(seed)
    c = Canvas(12, 10)
    for _ in range(9):
        x, n, lean = r.uniform(3, 9), int(r.uniform(4, 9)), r.uniform(-2, 2)
        for k in range(n):
            c.put(x + lean * k / n, 9 - k, 0.35 + 0.05 * k, "thatch")
    return c


for i in range(3):
    add(f"burdock{i}", burdock(630 + i), 0.7, 0.1)
    add(f"straw{i}", straw_tuft(640 + i), 0.9, 0.05)


def bricks(c, x0, y0, x1, y1, rng, base=0.46, fade=0.18):
    """Brick courses: 3 px bricks, 7 px long, staggered, in pale mortar; the odd overburnt dark header."""
    for y in range(y0, y1):
        course = (y - y0) // 3
        for x in range(x0, x1):
            joint = (y - y0) % 3 == 2 or (x + course * 4) % 8 == 0
            h_ = np.abs(math.sin(((x + course * 4) // 8) * 12.9898 + course * 78.233) * 43758.5453) % 1
            if joint:
                c.put(x, y, 0.5 - fade * (x - x0) / max(1, x1 - x0), "lime")
            else:
                c.put(x, y, base + (h_ - 0.5) * 0.14 - fade * (x - x0) / max(1, x1 - x0) - 0.18 * (h_ > 0.93), "rust")


def brick_face(w, seed, windows=(), door=None, h=30):
    """A brick front (town hall, church): a fieldstone plinth, brick courses, a lime band under the eave, tall
    pointed windows with leaded panes, a pointed brick arch over the door."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    bricks(c, 0, 3, w, h - 4, r)
    for x in range(w):
        for y in range(0, 3):
            c.put(x, y, (0.6, 0.5, 0.3)[y], "lime")
        for y in range(h - 4, h):
            c.put(x, y, 0.44 - 0.1 * (y - h + 4) + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 6 == 0), "stone")
    for y in range(3):
        c.light[y, :] *= (0.5, 0.65, 0.8)[y]
    for wx in windows:  # a lancet: pointed top, a stone frame, lead cames in a lozenge
        for yy_ in range(6, 22):
            for xx_ in range(wx - 1, wx + 6):
                top = 6 + abs(xx_ - (wx + 2)) * 0.9
                if yy_ < top:
                    continue
                edge = xx_ in (wx - 1, wx + 5) or yy_ < top + 1
                if edge:
                    c.put(xx_, yy_, 0.62 if xx_ <= wx + 2 else 0.36, "lime")
                else:
                    came = (xx_ + yy_) % 3 == 0 or (xx_ - yy_) % 3 == 0
                    c.put(xx_, yy_, 0.12 + 0.12 * (yy_ < 11) - 0.06 * came, "water")
        for xx_ in range(wx - 2, wx + 7):
            c.put(xx_, 22, 0.6, "lime")
    if door is not None:
        B.doorway(c, door, h, True, r)
        top = max(1, h - 19)
        for k in range(14):  # the pointed brick arch over it
            ax = door - 2 + k
            ay = top - 2 - (6 - abs(k - 6.5)) * 0.7
            c.put(ax, ay, 0.56, "rust"), c.put(ax, ay + 1, 0.3, "rust")
    c.outline()
    return c


def plaster_face(w, seed, windows=(), door=None, h=30):
    """A whitewashed town hall front: lime plaster gone grey in streaks, brick showing at the corners and round the
    door, tall windows with stone frames and green shutters."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    streak = ndi.zoom(fbm(h, w // 5 + 3, 1.2, r, 2), (1, 5), order=1)[:, :w]
    for y in range(3, h - 4):
        for x in range(w):
            c.put(x, y, 0.62 - 0.14 * x / w + (streak[y, x] - 0.5) * 0.12 - 0.08 * (y > h - 8), "lime")
    bricks(c, 0, 3, 5, h - 4, r, 0.5, 0.1)  # brick quoins
    bricks(c, w - 5, 3, w, h - 4, r, 0.4, 0.1)
    for _ in range(int(w / 12)):  # flaked plaster
        x, y = r.integers(6, w - 8), r.integers(6, h - 8)
        bricks(c, int(x), int(y), int(x) + int(r.integers(3, 7)), int(y) + 3, r, 0.42, 0)
    for x in range(w):
        for y in range(0, 3):
            c.put(x, y, (0.62, 0.52, 0.32)[y], "lime")
        for y in range(h - 4, h):
            c.put(x, y, 0.44 - 0.1 * (y - h + 4) + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 6 == 0), "stone")
    for y in range(3):
        c.light[y, :] *= (0.5, 0.65, 0.8)[y]
    for wx in windows:  # tall windows, stone frames, shutters
        for yy_ in range(7, 20):
            for xx_ in range(wx - 1, wx + 7):
                edge = xx_ in (wx - 1, wx + 6) or yy_ in (7, 19)
                c.put(xx_, yy_, (0.7 if yy_ == 7 or xx_ == wx - 1 else 0.38) if edge else 0.12 + 0.12 * (yy_ < 11) - 0.08 * ((xx_ - wx) == 3 or yy_ == 13), "stone" if edge else "water")
        for sx, lv in ((wx - 4, 0.46), (wx + 7, 0.3)):
            for yy_ in range(7, 20):
                for xx_ in range(sx, sx + 3):
                    c.put(xx_, yy_, lv - 0.1 * (yy_ % 4 == 0), "cabbage")
    if door is not None:
        bricks(c, door - 4, 6, door + 14, h - 4, r, 0.48, 0.08)
        B.doorway(c, door, h, True, r)
    c.outline()
    return c


def town_tower(c, x, base, seed, s=1.0):
    """The town hall's tower on the ridge: brick, a clock face, a tall tiled spire with a gilt ball."""
    r = np.random.default_rng(seed)
    bw, bh = int(8 * s), int(22 * s)
    bricks(c, x - bw, base - bh, x + bw, base + 1, r, 0.5, 0.26)
    c.ellipse(x - 0.5, base - bh + 8 * s, 3.6 * s, 3.6 * s, "lime", 0.72, 0.2)  # the clock
    c.put(x - 0.5, base - bh + 8 * s, 0.1, "bark")
    c.line(x - 0.5, base - bh + 8 * s, x - 0.5, base - bh + 5.6 * s, 1, 1, "bark", 0.1)
    c.line(x - 0.5, base - bh + 8 * s, x + 1.5, base - bh + 8 * s, 1, 1, "bark", 0.1)
    sh = int(26 * s)
    for y in range(base - bh - sh, base - bh):
        half = bw + 1 - (base - bh - y) * (bw + 1) / sh
        for xx_ in range(int(x - half), int(x + half) + 1):
            c.put(xx_, y, 0.58 - 0.42 * (xx_ - x + half) / (2 * half + 1) - 0.1 * (y % 4 == 0), "rust")
    c.ellipse(x - 0.5, base - bh - sh - 1, 1.6, 1.6, "ember", 0.6, 0.3)
    for xx_ in range(x - bw - 1, x + bw + 1):
        c.put(xx_, base - bh, 0.2, "rust")


for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    seed = sum(map(ord, key))
    fw = (x1 - x0 + 1) * T
    dx, dy = spec["door"]
    door_local = dx * T - x0 * T + 3 if dy == y1 else None
    if spec.get("plaster"):
        face = plaster_face(fw, seed, windows=spec["windows"], door=door_local)
        side = 0
    elif spec.get("brick"):
        face = brick_face(fw, seed, windows=spec["windows"], door=door_local)
        side = 0
    else:
        face, side = B.log_face(fw, seed, door=door_local, door_open=True, windows=spec["windows"], lime=spec.get("lime", False))
    add(f"wall-{key}", face)
    roof_bottom = (y1 + 1) * T - face.h + 3
    rw, rh = fw + 8, roof_bottom - (y0 * T - 6)
    top = 64 if spec.get("tower") else 58 if spec.get("turret") else 14
    chim = int(rw * spec["chimney"]) if spec.get("chimney") is not None else None
    if spec.get("gables"):  # a row of narrow houses, each its own gable towards the street
        n = spec["gables"]
        roof = Canvas(rw, rh + top)
        ri = {}
        for k in range(n):
            gw = rw // n + (rw % n if k == n - 1 else 0)
            part, pi = B.roof(gw, rh, seed + k * 17, "front", ["shingle", "tile", "shingle"][k % 3], ridge=0.4,
                              chimney=int(gw * 0.6) if k == 1 else None, moss=spec.get("moss", 0.3), top=top)
            if k == 1:
                ri = {"chimney": (pi["chimney"][0] + k * (rw // n), pi["chimney"][1])}
            ox = k * (rw // n)
            for f in ("light", "ramp"):
                getattr(roof, f)[:, ox:ox + gw][part.mask] = getattr(part, f)[part.mask]
            roof.mask[:, ox:ox + gw] |= part.mask
    else:
        roof, ri = B.roof(rw, rh, seed, spec["form"], spec["mat"], ridge=spec.get("ridge", 0.4), chimney=chim,
                          moss=spec.get("moss", 0.3), soot=spec.get("soot", 0.0), top=top)
    if spec.get("turret"):
        B.bell_turret(roof, rw // 2 + 14, int(rh * spec["ridge"]) + top, seed)
    if spec.get("tower"):
        town_tower(roof, rw // 2, int(rh * spec["ridge"]) + top + 2, seed)
    roof.outline()
    add(f"roof-{key}", roof)
    info[key] = dict(roof_box=(x0 * T - 4, y0 * T - 6 - top, x0 * T - 4 + rw, roof_bottom), ri=ri, side=side, fw=fw, fh=face.h)


# The town wall: brick over fieldstone, battlements, seen from inside the town.
def wall_ew(seed, h=34):
    r = np.random.default_rng(seed)
    c = Canvas(16, h)
    merlon = 6
    for x in range(16):
        crenel = (x % 8) >= 5
        for y in range(0 if not crenel else merlon - 2, h):
            if y < merlon:
                c.put(x, y, 0.56 - 0.2 * ((x % 8) / 5) + r.uniform(-0.04, 0.04), "rust")
            elif y > h - 9:
                c.put(x, y, 0.4 - 0.12 * (y - h + 9) / 9 + r.uniform(-0.1, 0.1) - 0.12 * ((x + y * 3) % 5 == 0), "stone")
    bricks(c, 0, merlon, 16, h - 8, r, 0.44, 0.06)
    for x in range(16):  # the walk's coping
        c.put(x, merlon, 0.62, "stone"), c.put(x, merlon + 1, 0.3, "stone")
    if r.random() < 0.5:  # an arrow slit
        for y in range(merlon + 6, merlon + 14):
            c.put(9, y, 0.06, "bark")
    c.outline()
    return c


def wall_ns(seed, outer=-1, rise=10):
    """A stretch of wall running down the map: its walk from above, the battlements on the outer side."""
    r = np.random.default_rng(seed)
    c = Canvas(16, T + rise)
    for y in range(rise, T + rise):
        for x in range(2, 14):
            c.put(x, y, 0.46 + r.uniform(-0.05, 0.05) - 0.12 * ((y + x // 4) % 4 == 0), "stone")
    mx = (2, 6) if outer < 0 else (10, 14)
    for k in range(2):  # two merlons on the outer edge, each lit on top
        top = rise - 6 + k * 8
        for y in range(top, top + 7):
            for x in range(*mx):
                c.put(x, y, (0.6 if y < top + 3 else 0.42) - 0.08 * (x - mx[0]), "rust")
    c.outline()
    return c


def gate_tower(seed, h=48, w=32):
    """A squat brick tower beside the gate, a pyramid of red tiles on top, a slit window."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    body_top = int(h * 0.42)
    bricks(c, 2, body_top, w - 2, h - 6, r, 0.5, 0.24)
    for y in range(h - 6, h):
        for x in range(1, w - 1):
            c.put(x, y, 0.42 - 0.04 * (y - h + 6) + r.uniform(-0.1, 0.1) - 0.2 * x / w, "stone")
    for y in range(body_top - 1, body_top + 2):
        for x in range(0, w):
            c.put(x, y, 0.6 if y < body_top + 1 else 0.24, "stone")
    for y in range(0, body_top - 1):  # the roof
        half = (y + 1) / body_top * (w / 2)
        for x in range(int(w / 2 - half), int(w / 2 + half) + 1):
            c.put(x, y, 0.6 - 0.4 * (x - w / 2 + half) / (2 * half + 1) - 0.1 * (y % 3 == 0), "rust")
    for y in range(body_top + 8, body_top + 16):
        c.put(w // 2, y, 0.05, "bark"), c.put(w // 2 + 1, y, 0.1, "bark")
    c.outline()
    return c


for i in range(5):
    add(f"wall{i}", wall_ew(700 + i))
    add(f"wall-low{i}", wall_ew(710 + i, 20))
    add(f"wall-ns-w{i}", wall_ns(720 + i, -1))
    add(f"wall-ns-e{i}", wall_ns(730 + i, 1))
add("tower-gate0", gate_tower(740))
add("tower-gate1", gate_tower(741))
add("tower-corner0", gate_tower(742, 54, 30))
add("tower-corner1", gate_tower(743, 36, 30))


def stall(seed, awning=True, cloth="cloak"):
    """A market stall: a trestle counter with wares; behind it, on two poles, an awning striped in faded colours."""
    r = np.random.default_rng(seed)
    h = 32 if awning else 16
    c = Canvas(30, h)
    for y in range(h - 9, h):  # the counter's front boards
        for x in range(2, 28):
            c.put(x, y, 0.48 - 0.12 * (y > h - 3) - 0.1 * (x % 6 == 0) - 0.2 * x / 30, "wood")
    for x in range(2, 28):
        c.put(x, h - 10, 0.66, "wood")
    for k in range(7):  # wares: baskets, cabbages, cloth, loaves
        x = 4 + k * 3.4
        kind_ = r.choice(["cabbage", "thatch", "bone", "paint", "earth"])
        c.ellipse(x, h - 12, 1.8, 1.5, str(kind_), 0.55, 0.4)
    if awning:
        for px in (3, 26):
            c.line(px, h - 9, px, 7, 1.4, 1.4, "wood", 0.44)
        for y in range(2, 10):
            sag = 1 if y > 7 else 0
            for x in range(0, 30):
                stripe = (x // 5) % 2
                c.put(x, y + sag * (5 < x < 25), (0.56 if stripe else 0.6) - 0.06 * (y - 2) - 0.14 * x / 30, cloth if stripe else "lime")
        for x in range(0, 30, 3):  # a scalloped edge
            c.put(x + 1, 11, 0.4, cloth if (x // 5) % 2 else "lime")
    c.outline()
    return c


add("stall0", stall(750, True, "cloak"))
add("stall1", stall(751, True, "paint"))
add("stall2", stall(752, True, "thatch"))
add("stall-low", stall(753, False))


def town_well(seed):
    """The town well: a ring of dressed stone, a shingled roof on two posts, a windlass and a bucket."""
    r = np.random.default_rng(seed)
    c = Canvas(26, 42)
    c.ellipse(13, 34, 11, 6, "stone", 0.5, 0.5)
    c.ellipse(13, 32, 8, 3.6, "bark", 0.04, 0.1)  # the dark shaft
    for y in range(34, 42):
        for x in range(2, 24):
            if ((x - 13) / 11) ** 2 + ((y - 34) / 7.5) ** 2 < 1 and y >= 34:
                c.put(x, y, 0.5 - 0.3 * (x - 2) / 22 - 0.14 * ((x + (y // 3) * 3) % 6 == 0) + r.uniform(-0.04, 0.04), "stone")
    for px in (4, 21):
        c.line(px, 36, px, 9, 1.8, 1.8, "wood", 0.5)
    c.line(4, 18, 22, 18, 1.6, 1.6, "wood", 0.56)  # the windlass
    c.line(13, 19, 13, 27, 1, 1, "thatch", 0.5)
    c.ellipse(13, 29, 2, 1.6, "wood", 0.44, 0.4)
    for y in range(1, 11):  # the roof
        half = 3 + y * 1.1
        for x in range(int(13 - half), int(13 + half) + 1):
            c.put(x, y, 0.62 - 0.4 * (x - 13 + half) / (2 * half + 1) - 0.12 * (y % 3 == 0), "wood")
    c.outline()
    return c


add("well", town_well(760))


def altar(seed):
    c = Canvas(30, 26)
    for y in range(12, 26):
        for x in range(2, 28):
            c.put(x, y, 0.5 - 0.2 * x / 30, "lime")
    for x in range(2, 28):  # the cloth
        for y in range(12, 15):
            c.put(x, y, 0.75 - 0.1 * x / 30, "bone")
    c.line(15, 11, 15, 1, 1.4, 1.4, "ember", 0.58)  # a gilt crucifix
    c.line(12, 4, 18, 4, 1, 1, "ember", 0.58)
    c.outline()
    return c


def candlestick(seed):
    c = Canvas(8, 22)
    c.line(4, 21, 4, 6, 1.2, 1.2, "ember", 0.5)
    c.ellipse(4, 20, 2.5, 1.2, "ember", 0.5, 0.3)
    for y in range(3, 7):
        c.put(4, y, 0.8, "bone")
    c.put(4, 1, 0.98, "ember"), c.put(4, 2, 0.9, "ember")
    c.outline()
    return c


def pew(seed):
    c = Canvas(18, 12)
    for y in range(2, 12):
        for x in range(1, 17):
            c.put(x, y, (0.52 if y < 4 else 0.36) - 0.16 * x / 18, "wood")
    c.outline()
    return c


def pigeon(seed, frame):
    """A grey town pigeon; frames: standing, pecking, head up."""
    c = Canvas(8, 7)
    c.ellipse(4, 4, 2.6, 1.9, "stone", 0.55, 0.45)
    head = {0: (6.5, 2.2), 1: (6.8, 4.4), 2: (6.3, 1.4)}[frame]
    c.ellipse(head[0], head[1], 1.1, 1.1, "stone", 0.5, 0.3)
    c.put(head[0], head[1] + 1, 0.5, "cabbage")
    c.put(1, 3, 0.3, "stone")
    for x in (3, 5):
        c.put(x, 6, 0.5, "herb")
    c.outline()
    return c


add("altar", altar(770))
add("candlestick", candlestick(771))
add("pew", pew(772))
for i in range(2):
    sprites.add_image(f"pigeon{i}", [pigeon(780 + i, f).rgba(0.4) for f in ((0, 1, 0, 2), (1, 0, 2, 0))[i]])
sprites.add_image("cat", [B.cat(785, f).rgba(0.4) for f in (0, 0, 1, 0)])
add("cross", B.wayside_cross(790))
add("board", B.notice_board(791))
for k in ("plain", "roofed", "leaning", "wreath"):
    add(f"grave-{k}", B.grave(k, 792 + len(k)))
for i, (w_, rows, rf) in enumerate(((18, 3, True), (22, 2, False), (14, 3, False))):
    add(f"wood{i}", B.woodpile(800 + i, w_, rows, rf))
for i in range(3):
    add(f"barrel{i}", B.barrel(810 + i, 11 + i, 13 + i))
add("sack0", B.sack(814)), add("sack1", B.sack(815))
add("cabbage0", B.cabbage(816)), add("cabbage1", B.cabbage(817)), add("sprouts0", B.sprouts(818))
add("jars", B.jars(819)), add("jars-pale", B.jars(820, True)), add("pots", B.pots_on_stakes(821))
add("bed", B.bed(822)), add("chest", B.chest(823)), add("strongbox", B.strongbox(824))
add("table", B.table(825, 26, 14, False)), add("long-table", B.table(826, 46, 14, True)), add("shelf", B.shelf(827)), add("stool", B.stool(828))

# ---- placement ----------------------------------------------------------------------------------
solid_props = L.prop_cells("KiWALRrBbt{-}sGgkejJn$ZOuxyYUm@%")
blocked = trees | building | town_wall | solid_props
placer = Placer(L, ~(trees | town_wall), blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows
pick = lambda names: names[int(rng.integers(len(names)))]  # noqa: E731

# The woods outside, beyond the wall, north and south: a band of crowns.
for cy in range(GH):
    for cx in range(GW):
        if trees[cy, cx] and cy in (1, GH - 1):
            put(f"canopy{int(rng.integers(4))}", cx * T + 8 + rng.uniform(-3, 3), (cy + 1) * T - rng.uniform(0, 3))

# Buildings.
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    inf = info[key]
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    put(f"wall-{key}", x0 * T + inf["fw"] / 2, (y1 + 1) * T)
    put(f"roof-{key}", (rx0 + rx1) / 2, ry1, roof=[x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], z=(y1 + 1) * T - 1)

# The town wall: one piece per tile; towers at the gates (clear of the passage) and at the corners.
gate_rows = [cy for cy in range(GH) if not town_wall[cy, 2] and 3 < cy < GH - 3]
g0, g1 = gate_rows[0], gate_rows[-1]
for cy in range(GH):
    for cx in range(GW):
        if not town_wall[cy, cx]:
            continue
        k = int(rng.integers(5))
        ewn = (cx > 0 and town_wall[cy, cx - 1]) or (cx + 1 < GW and town_wall[cy, cx + 1])
        if ewn and cy < GH // 2:
            put(f"wall{k}", cx * T + 8, (cy + 1) * T - 1)
        elif ewn:
            put(f"wall-low{k}", cx * T + 8, (cy + 1) * T - 1)
        else:
            put(f"wall-ns-{'w' if cx < GW // 2 else 'e'}{k}", cx * T + 8, (cy + 1) * T)
for wx in (2, GW - 3):
    put("tower-gate0", wx * T + 8, g0 * T - 1)  # north of the gate: its foot on the last wall tile
    put("tower-gate1", wx * T + 8, (g1 + 4) * T - 1)  # south: set back so its roof clears the passage
    put("tower-corner0", wx * T + 8, 3 * T + 2)
    put("tower-corner1", wx * T + 8, (GH - 2) * T + 2)

GRAVES = iter(["plain", "wreath", "roofed", "leaning", "plain"])
SQUARE_T = {(25, 11): "stall-low"}  # the merchant stands behind this one: no awning to hide him
INDOOR = {"B": "bed", "b": "shelf", "t": "table", "h": "stool", "$": "chest", "Z": "strongbox", "j": "jars", "J": "jars-pale", "n": "pots"}
stall_k = 0
for cy, row_ in enumerate(props[:GH]):
    for cx, ch in enumerate(row_):
        x, y = cx * T + 8, cy * T + 14
        inside = floor[cy, cx] or hall_floor[cy, cx]
        church = HOUSES["church"]["box"]
        in_church = church[0] < cx < church[2] and church[1] < cy < church[3]
        v = (cx * 7 + cy * 3) % 3
        if ch == "K":
            put("altar" if in_church else "cross", x, cy * T + 15)
        elif ch == "i":
            put("candlestick", x, y)
        elif ch == "W":
            put("well", x, cy * T + 15)
        elif ch in "Gg":
            put(f"grave-{next(GRAVES)}", x, cy * T + 15)
        elif ch == "Y":
            put(["oak0", "linden0", "oak1"][(cx + cy) % 3], x, y)
        elif ch == "L":
            put(f"wood{v}" if not inside else "wood2", x, y)
        elif ch == "s":
            put("board", x, cy * T + 15)
        elif ch == "O":
            put(f"barrel{v}", x, y)
        elif ch == "u":
            put(f"sack{cx % 2}", x, y)
        elif ch == "c":
            put(f"cabbage{(cx + cy) % 2}", x + rng.uniform(-2, 2), y - 2)
        elif ch == "p":
            put("sprouts0", x, y - 2)
        elif ch == "{":
            put("long-table", x + T, y)
        elif ch == "h" and in_church:
            put("pew", x + (4 if cx % 2 == 0 else -4), y)
        elif ch == "t" and square[cy, cx]:
            put(SQUARE_T.get((cx, cy), f"stall{stall_k % 3}"), x, cy * T + 15)
            stall_k += 1
        elif ch in INDOOR:
            put(INDOOR[ch], x, y)
        elif ch == "v":
            put(f"burdock{v}", x + rng.uniform(-2, 2), y)
        elif ch == '"':
            put(f"straw{v}", x, y)

# Life: pigeons on the rynek (away from where people stand), the cat on the inn's barrels.
for name, x, y in (("pigeon0", 23.4, 15.2), ("pigeon1", 24.1, 15.6), ("pigeon0", 17.6, 16.4), ("pigeon1", 26.6, 19.3)):
    put(name, x * T, y * T)
put("cat", 11 * T + 8, 24 * T + 4)

# ---- shadows
cast = np.zeros((H, W))
for key, spec in HOUSES.items():
    x0, y0, x1, y1 = spec["box"]
    m = np.zeros((H, W))
    m[y0 * T + 4:(y1 + 1) * T + 6, x0 * T + 6:(x1 + 1) * T + 9] = 1
    cast = np.maximum(cast, ndi.gaussian_filter(m, 2.2) * 0.8)
wall_cast = np.zeros((H, W))
wall_cast[3 * T:3 * T + 10, 3 * T:(GW - 3) * T] = 1  # the north wall's shadow inside the town
wall_cast[3 * T:(GH - 3) * T, 3 * T:3 * T + 6] = 1
cast = np.maximum(cast, ndi.gaussian_filter(wall_cast, 2.5) * 0.6)
cast[up(building).astype(bool)] = 0
darken(L, ground, cast)
bake_shadows(L, ground, items, sprites, light_only=("pigeon", "cat", "straw", "cabbage", "sprouts", "pew", "candle"),
             skip=("roof-", "wall", "tower", "canopy"))

smoke, windows = [], []
for key, inf in info.items():
    if "chimney" in inf["ri"]:
        cx_s, cy_s = inf["ri"]["chimney"]
        smoke.append([inf["roof_box"][0] + cx_s, inf["roof_box"][1] + cy_s])
for key, spec in HOUSES.items():
    if spec.get("brick"):
        continue
    x0, y0, x1, y1 = spec["box"]
    fh = info[key]["fh"]
    for wx, lit in spec["windows"]:
        if lit:
            windows.append([x0 * T + wx + 3 + 3, (y1 + 1) * T - fh + fh // 2 - 4 + 3])
write_pack("miasteczko", L, ground, sprites, items, extra={"smoke": smoke, "windows": windows,
           "anim": {"pigeon0": 560, "pigeon1": 640, "cat": 1400}, "blink": {"window": 2, "on": 60, "off": 16}})
print("window lights (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in windows])
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/private/tmp/claude-501/s/496264975625/scratchpad/art/mia-preview.png")
