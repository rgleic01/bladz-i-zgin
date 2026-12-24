"""The high road (gościniec), painted from its layout (scripts/maps/layouts.py GOSCINIEC): late autumn under a grey
sky. A broad rutted earth road with puddles crosses fenced fields, each one different: rye stubble with sheaves
left lying, a fresh-ploughed field, cabbage rows, green winter rye, red buckwheat stubble. Rail fences and wattle,
a scarecrow. At the crossroads a whitewashed pillar shrine with a candle; beside it the gallows. A robbed cart with
its sacks spilt, two great field oaks, oak and birch woods turning gold and rust round the edges, and in the south
the trampled clearing where the wolves lie up.

Output (public/assets/looks/gosciniec/): ground.png, atlas.png/.json, scene.json.
Run: python3 scripts/art/build_gosciniec.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import GOSCINIEC  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, bush, dead_tree, fbm, fern, leaf_mass, pine, spruce  # noqa: E402

rng = np.random.default_rng(1410)
L = Layout(GOSCINIEC)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


trees = cells("T")
fence = cells("f")
soil = cells(":")
road_cells = cells(",")
solid_props = L.prop_cells("KuxyY@")

# The fields, told apart by where they lie: stubble, plough, cabbage in the north; winter rye, buckwheat in the south.
labels, n_fields = ndi.label(soil)
FIELD = {}
for i in range(1, n_fields + 1):
    ys, xs = np.nonzero(labels == i)
    north, col = ys.mean() < GH / 2, 0 if xs.mean() < GW / 3 else (1 if xs.mean() < GW * 0.62 else 2)
    FIELD[i] = {(True, 0): "stubble", (True, 1): "plough", (True, 2): "cabbage", (False, 0): "winter", (False, 2): "buckwheat"}[(north, col)]
    FIELD[i] = (FIELD[i], (ys.min(), ys.max(), xs.min(), xs.max()))


def field_of_fence(cy, cx):
    for kind, (y0, y1, x0, x1) in FIELD.values():
        if y0 - 1 <= cy <= y1 + 1 and x0 - 1 <= cx <= x1 + 1:
            return kind
    return None


path_f = soft(road_cells, 4.2, 0.42)
tree_f = soft(trees, 8.0, 0.25, 20)
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
path = (path_f > 0.5) | ((path_f > 0.26) & (path_f + (small - 0.5) * 1.0 + DITHER * 0.12 > 0.5))
path &= ~up(soil).astype(bool) | (path_f > 0.62)

kind = np.full((H, W), NAMES.index("grass"))
# the verges: autumn grass, faded, with drifts of dry straw-coloured bents
light = 0.4 + (big - 0.5) * 0.2 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.12
dry = (mid + (big - 0.5) * 0.7 + (small - 0.5) * 0.8 + (DITHER - 0.5) * 0.3) > 0.47
kind[dry] = NAMES.index("thatch")
light[dry] = (0.42 + (big - 0.5) * 0.16 + (mid - 0.5) * 0.14 + (small - 0.5) * 0.14)[dry]
# under the woods: fallen oak and birch leaves, dark
under = (tree_f + (mid - 0.5) * 0.6) > 0.6
kind[under] = NAMES.index("rust")
light[under] = (0.14 + (mid - 0.5) * 0.22 + (small - 0.5) * 0.16)[under]
oakleaf = under & (small > 0.55)
kind[oakleaf] = NAMES.index("oak")

# ---- the fields --------------------------------------------------------------------------------
field_px = {}
for i, (fk, _) in FIELD.items():
    m = up(labels == i).astype(bool)
    edge = ndi.distance_transform_edt(m)
    field_px[fk] = (m, edge)
    inner = m & (edge > 3 + (small > 0.6) * 2)
    rim = m & ~inner  # a strip of weeds against the fence
    kind[rim] = NAMES.index("grass")
    light[rim] = (0.3 + (small - 0.5) * 0.2)[rim]
    if fk == "stubble":  # rye stubble, rows across the field, the short stalks catching the light
        kind[inner] = NAMES.index("thatch")
        row = (yy % 3 == 0)
        light[inner] = (0.5 + (mid - 0.5) * 0.12 + (small - 0.5) * 0.12 - 0.14 * row)[inner]
    elif fk == "plough":  # fresh furrows, the turned ridges lit along the top
        wave = yy + 1.6 * np.sin(xx / 23.0) + 1.0 * np.sin(xx / 7.3)
        phase = np.floor(wave).astype(int) % 5
        furrow = np.array([0.38, 0.31, 0.22, 0.12, 0.17])[phase]
        kind[inner] = NAMES.index("earth")
        light[inner] = (furrow + (small - 0.5) * 0.12 + (big - 0.5) * 0.06)[inner]
    elif fk == "cabbage":  # dark soil between the rows; the heads are drawn on afterwards
        kind[inner] = NAMES.index("earth")
        light[inner] = (0.22 + (small - 0.5) * 0.12 - 0.06 * ((yy % 8) > 5))[inner]
    elif fk == "winter":  # winter rye just up: fine green rows on dark soil
        kind[inner] = NAMES.index("earth")
        light[inner] = (0.26 + (small - 0.5) * 0.1 - 0.06 * (yy % 4 == 3))[inner]
    elif fk == "buckwheat":  # buckwheat stubble, red-brown
        kind[inner] = NAMES.index("rust")
        light[inner] = (0.36 + (mid - 0.5) * 0.16 + (small - 0.5) * 0.16 - 0.1 * (yy % 4 == 0))[inner]
    field_px[fk] = (m, edge, inner)

# ---- the road ----------------------------------------------------------------------------------
kind[path] = NAMES.index("earth")
core = path_f > 0.7
cy_road = 15 * T  # the high road's centre line (between its two rows of tiles)
cx_road = 31 * T  # the north-south road's
wob_h = (fbm(1, W, 40, rng)[0] - 0.5) * 3
wob_v = (fbm(H, 1, 40, rng)[:, 0] - 0.5) * 3
ew = (np.abs(yy - cy_road) < 2.2 * T)
ns = (np.abs(xx - cx_road) < 2.2 * T) & (yy < 24 * T)
ruts = np.zeros((H, W))
for off in (-5.5, 5.5):
    ruts += np.exp(-((yy - (cy_road + off + wob_h[None])) / 1.3) ** 2) * ew
    ruts += np.exp(-((xx - (cx_road + off + wob_v[:, None])) / 1.3) ** 2) * ns
ruts = np.clip(ruts, 0, 1) * core * np.clip(0.35 + (mid - 0.5) * 1.6 + (small - 0.5) * 0.6, 0, 1)  # deep, then shallow
plaza = (np.abs(yy - 14.5 * T) < 2.6 * T) & (np.abs(xx - 30.5 * T) < 3.6 * T)
crown = core & ~plaza & (small + (mid - 0.5) * 0.8 > 0.5) & (((np.abs(yy - cy_road) < 2.5) & ew) | ((np.abs(xx - cx_road) < 2.5) & ns & ~ew))
light[path] = (0.52 + (big - 0.5) * 0.14 + (mid - 0.5) * 0.12 + (small - 0.5) * 0.14 - 0.24 * ruts)[path]
light[path & (path_f < 0.6)] -= 0.05
light[plaza & path] -= 0.04
kind[crown & path] = NAMES.index("grass")
light[crown & path] = (0.34 + (small - 0.5) * 0.2)[crown & path]

# shade from the woods, down and to the right
shade = ndi.gaussian_filter(np.roll(up(trees), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

# the wolves' clearing in the south: trampled bare earth
den = ((xx - 30.8 * T) / (4.6 * T)) ** 2 + ((yy - 26.8 * T) / (1.9 * T)) ** 2 + (mid - 0.5) * 0.6 < 1
den &= ~up(trees).astype(bool)
kind[den] = NAMES.index("earth")
kind[den & (small > 0.62)] = NAMES.index("thatch")  # flattened grass where they lie
light[den] = (0.36 + (small - 0.5) * 0.18 + (big - 0.5) * 0.1 - 0.08 * (ndi.distance_transform_edt(den) > 10))[den]
# bare trodden ground round the gallows
gal = ((xx - 34.2 * T) / 16) ** 2 + ((yy - 17.8 * T) / 8) ** 2 + (small - 0.5) * 0.9 < 1
kind[gal] = NAMES.index("earth")
light[gal] = (0.44 + (small - 0.5) * 0.16 - 0.1 * (((xx - 34.6 * T) / 6) ** 2 + ((yy - 17.9 * T) / 3) ** 2 < 1))[gal]

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


fields_any = up(soil).astype(bool)


def no_grass(iy, ix):
    if path_f[iy, ix] > 0.56 and not crown[iy, ix] or den[iy, ix] or gal[iy, ix]:
        return True
    if fields_any[iy, ix] and kind[iy, ix] != NAMES.index("grass"):
        return True
    return under[iy, ix] and rng.random() < 0.85


grass_blades(art, rng, light, 26000, lambda y, x: no_grass(y, x) or not dry[y, x], "thatch", (2, 5))
grass_blades(art, rng, light, 18000, no_grass)
# tall weeds in the field rims and under the fences
grass_blades(art, rng, light, 9000, lambda y, x: not (up(fence)[y, x] or (fields_any[y, x] and kind[y, x] == NAMES.index("grass"))), "grass", (3, 7))

m_st, _, in_st = field_px["stubble"]
m_pl, _, in_pl = field_px["plough"]
m_cb, _, in_cb = field_px["cabbage"]
m_wr, _, in_wr = field_px["winter"]
m_bw, _, in_bw = field_px["buckwheat"]
# stubble: short stalks standing in rows, and sheaves left lying where the binders dropped them
for _ in range(16000):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if in_st[y, x] and y % 3 == 1:
        dot(x, y, 0.72 + rng.uniform(-0.08, 0.08), "thatch")
        if rng.random() < 0.4:
            dot(x, y - 1, 0.62, "thatch")
ys, xs = np.nonzero(in_st)
for k in range(46):
    j = int(rng.integers(len(ys)))
    y, x = ys[j] - ys[j] % 9 + 4, xs[j]
    if not in_st[min(H - 1, y + 3), min(W - 1, x + 8)]:
        continue
    lean = rng.choice([-1, 1])
    for dx in range(8):
        dot(x + dx, y + (lean * dx) // 6, 0.7 - 0.02 * dx, "thatch"), dot(x + dx, y + 1 + (lean * dx) // 6, 0.42, "thatch")
        dot(x + dx, y + 2 + (lean * dx) // 6, 0.16, "earth")
    dot(x + 3, y, 0.3, "wood"), dot(x + 3, y + 1, 0.2, "wood")  # the straw band
    dot(x + 8, y + (lean * 8) // 6, 0.8, "bone")  # the ears
# plough: clods on the ridges, a crow's footprints are too small to see; pale stones turned up
for _ in range(2600):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if in_pl[y, x]:
        if rng.random() < 0.85:
            dot(x, y, art.light[y, x] + 0.14, "earth"), dot(x + 1, y + 1, 0.08, "earth")
        else:
            dot(x, y, 0.62, "stone"), dot(x + 1, y, 0.44, "stone")
# cabbage: round blue-green heads in rows, a few cut, a few gone yellow
for row_y in range(0, H, 8):
    for col_x in range(0, W, 8):
        x, y = col_x + (4 if (row_y // 8) % 2 else 0) + int(rng.integers(-1, 2)), row_y + 4
        if not (0 <= y < H - 3 and 0 <= x < W - 3) or not in_cb[y, x] or not in_cb[min(H - 1, y + 3), x]:
            continue
        r = rng.random()
        if r < 0.12:  # cut: a stalk in a rosette of old leaves
            for dx in (-2, -1, 1, 2):
                dot(x + dx, y + 1, 0.34, "cabbage")
            dot(x, y, 0.5, "wood"), dot(x, y + 1, 0.3, "wood")
            continue
        name = "thatch" if r > 0.93 else "cabbage"
        for dy in range(-3, 4):  # the outer leaves, splayed, darker
            for dx in range(-4, 5):
                q = (dx / 4.2) ** 2 + (dy / 2.6) ** 2
                if 0.45 < q < 1 and rng.random() < 0.8:
                    dot(x + dx, y + dy, 0.3 - 0.08 * dy / 3 + rng.uniform(-0.06, 0.06), name)
        for dy in range(-2, 2):  # the head, lit from the upper left
            for dx in range(-2, 3):
                if (dx / 2.4) ** 2 + ((dy + 0.5) / 1.8) ** 2 < 1:
                    dot(x + dx, y + dy, 0.62 - 0.1 * dx - 0.12 * dy + rng.uniform(-0.04, 0.04), name)
        dot(x - 1, y - 2, 0.82, name)
        dot(x, y + 2, 0.1, "earth"), dot(x + 1, y + 2, 0.1, "earth")
# winter rye: rows of fine green shoots
for _ in range(30000):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if in_wr[y, x] and y % 4 in (1, 2):
        v = 0.56 + (big[y, x] - 0.5) * 0.3 + rng.uniform(-0.08, 0.1)
        dot(x, y, v, "grass")
        if rng.random() < 0.5:
            dot(x, y - 1, v + 0.12, "grass")
# buckwheat: red stalks in rows, a few black seeds and grey heads left
for _ in range(14000):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if in_bw[y, x] and y % 4 in (1, 2):
        v = 0.5 + rng.uniform(-0.1, 0.12)
        dot(x, y, v - 0.06, "heather" if rng.random() < 0.6 else "rust"), dot(x, y - 1, v + 0.06, "rust")
        if rng.random() < 0.06:
            dot(x, y - 2, 0.66, "bone")

# the road: stones, hoof dents, dung, and puddles in the ruts with the grey sky in them
pebbles(art, rng, 3200, lambda y, x: path_f[y, x] > 0.55, H, W, 0.22)
for _ in range(500):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 4))
    if core[y, x] and ruts[y, x] < 0.3 and not crown[y, x]:
        dot(x, y, 0.2, "wood"), dot(x + 1, y, 0.32, "wood"), dot(x, y + 1, 0.12, "earth")
for _ in range(1800):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 4))
    if ruts[y, x] > 0.5 and rng.random() < 0.5:
        dot(x, y, 0.24, "earth"), dot(x + 1, y, 0.3, "earth")
for _ in range(110):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 26))
    if ruts[y, x] < 0.85:
        continue
    horizontal = ew[y, x] and not (ns[y, x] and rng.random() < 0.5)
    ln = int(rng.integers(6, 20))
    for k in range(ln):
        if horizontal:
            off = 5.5 if y > cy_road else -5.5
            py, px = int(round(cy_road + off + wob_h[min(W - 1, x + k)])), x + k
            cells_ = [(py - 1, px, 0.55), (py, px, 0.36), (py + 1, px, 0.26)]
        else:
            off = 5.5 if x > cx_road else -5.5
            py, px = y + k, int(round(cx_road + off + wob_v[min(H - 1, y + k)]))
            cells_ = [(py, px - 1, 0.5), (py, px, 0.34), (py, px + 1, 0.24)]
        for py_, px_, v in cells_:
            if 0 <= py_ < H and 0 <= px_ < W and path[py_, px_]:
                dot(px_, py_, v + rng.uniform(-0.04, 0.04), "water")
# leaves blown out of the woods across the verges and the road
fallen_leaves(art, rng, 7000, lambda y, x: 0.08 + 0.9 * tree_f[y, x], light, H, W, None, "rust")
fallen_leaves(art, rng, 2400, lambda y, x: 0.04 + 0.6 * tree_f[y, x], light, H, W, None, "thatch")
# the wolves' clearing: claw-scraped earth, bones, tufts of grey fur
for _ in range(60):
    y, x = int(rng.integers(0, H)), int(rng.integers(0, W))
    if den[y, x]:
        a = rng.uniform(-0.5, 0.5)
        for s in range(3):
            for k in range(5):
                dot(x + s * 2 + k * math.sin(a), y + k * math.cos(a), 0.12, "earth")
ys, xs = np.nonzero(den)
for k in range(30):
    j = int(rng.integers(len(ys)))
    y, x = ys[j], xs[j]
    if rng.random() < 0.4:  # a gnawed bone, lying any which way, yellowed and dirty
        ln, a = int(rng.integers(3, 6)), rng.uniform(0, math.pi)
        for d in range(ln):
            dot(x + d * math.cos(a), y + d * math.sin(a) * 0.6, 0.5 + rng.uniform(-0.06, 0.06), "bone")
        dot(x - 1, y, 0.58, "bone"), dot(x, y + 1, 0.2, "earth")
    else:
        for _ in range(6):
            dot(x + rng.integers(-2, 3), y + rng.integers(-1, 2), rng.uniform(0.4, 0.7), "wolf")
# the layout's flower spots ("*"): late red clover and yarrow in the grass, low enough to walk through
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        if ch == "*":
            for _ in range(22):
                x, y = cx * T + rng.uniform(0, 16), cy * T + rng.uniform(2, 15)
                if rng.random() < 0.6:
                    dot(x, y, 0.56 + rng.uniform(-0.1, 0.1), "herb"), dot(x, y + 1, 0.3, "grass")
                else:
                    dot(x, y, 0.85, "bone")
ground = art.rgba(0.5)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add


def autumn_tree(w, h, seed, mix, trunk="bark", bare=0.0):
    """A broadleaf turning: each lump of foliage its own colour from `mix`, thinning at the edges."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2 - 0.5
    tw = 3 if trunk == "birch" else 5
    c.line(cx, h - 1, cx + r.uniform(-2, 2), h * 0.4, tw + 1, tw - 1, trunk, 0.55 if trunk == "birch" else 0.4)
    if trunk == "birch":
        for _ in range(h // 6):
            y, x = r.integers(int(h * 0.45), h - 2), int(cx) + r.integers(-1, 2)
            c.put(x, y, 0.05, "bark"), c.put(x + 1, y, 0.1, "bark")
    else:
        for k in (-1, 1):
            c.line(cx, h - 4, cx + k * 5, h - 1, 2, 1, trunk, 0.32)
    for k in (-1, 1):
        c.line(cx, h * 0.55, cx + k * w * 0.3, h * 0.3, 2.2, 1, trunk, 0.35)
    names, weights = zip(*mix.items())
    weights = np.array(weights) / sum(weights)
    lumps = []
    for i in range(10 if w > 30 else 6):
        a = r.uniform(0, 2 * math.pi)
        lumps.append((h * 0.3 + math.sin(a) * h * 0.15, cx + math.cos(a) * w * 0.26))
    lumps.append((h * 0.2, cx))
    for y, x in sorted(lumps, reverse=True):
        if r.random() < bare:
            continue
        lit = (h * 0.45 - y) / h + (cx - x) / w * 0.3
        leaf_mass(c, x, y, w * 0.2, h * 0.12, str(r.choice(names, p=weights)), r, 0.3 + lit * 0.6)
    for _ in range(int(6 + bare * 16)):  # bare twigs showing at the edges
        a = r.uniform(0.15, math.pi - 0.15)
        x0, y0 = cx + math.cos(a) * w * 0.28, h * 0.36 - math.sin(a) * h * 0.2
        c.line(x0, y0, x0 + math.cos(a) * 7, y0 - math.sin(a) * 6, 1, 1, "bark", 0.34)
    c.outline()
    return c


def canopy(w, h, seed, mix):
    """The wood seen from its edge where the trees stand off the map: crowns side by side, trunks in their shade."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for k in range(int(r.integers(2, 4))):
        x = r.uniform(4, w - 4)
        c.line(x, h - 1, x + r.uniform(-1, 1), h * 0.3, 4, 3, "bark", 0.34)
    names, weights = zip(*mix.items())
    weights = np.array(weights) / sum(weights)
    lumps = [(r.uniform(h * 0.1, h * 0.62), r.uniform(w * 0.12, w * 0.88)) for _ in range(int(w / 6))]
    for y, x in sorted(lumps):
        lit = (h * 0.6 - y) / h * 0.4 + (w - x) / w * 0.15
        leaf_mass(c, x, y, w * 0.16, h * 0.2, str(r.choice(names, p=weights)), r, 0.22 + lit)
    c.outline()
    return c


OAK = {"oak": 0.45, "rust": 0.35, "thatch": 0.2}
GOLD = {"thatch": 0.6, "rust": 0.25, "oak": 0.15}
HORNBEAM = {"oak": 0.55, "thatch": 0.35, "grass": 0.1}
BIRCH = {"thatch": 0.75, "oak": 0.25}
ROWAN = {"rust": 0.6, "herb": 0.2, "oak": 0.2}
for i in range(3):
    add(f"oak-xl{i}", pad(autumn_tree(58 + i * 3, 70 + i * 4, 300 + i, OAK)), 1.6, 0.3)
    add(f"oak-l{i}", pad(autumn_tree(46 + i * 2, 58 + i * 3, 310 + i, [OAK, GOLD, HORNBEAM][i])), 1.5, 0.3)
    add(f"oak-m{i}", pad(autumn_tree(36 + i * 2, 46 + i * 3, 320 + i, [HORNBEAM, OAK, GOLD][i], bare=0.15)), 1.3, 0.3)
    add(f"birch{i}", pad(autumn_tree(28 + i * 2, 54 + i * 4, 330 + i, BIRCH, "birch", bare=0.1 * i)), 1.5, 0.3)
    add(f"rowan{i}", pad(autumn_tree(26 + i * 2, 36 + i * 3, 340 + i, ROWAN)), 1.1, 0.3)
    add(f"spruce-m{i}", pad(spruce(24 + i * 2, 46 + i * 4, 350 + i)), 1.2)
    add(f"bush{i}", pad(bush(22 + i * 2, 15 + i, 360 + i, ["oak", "rust", "thatch"][i])), 0.9)
    add(f"bracken{i}", pad(fern(16 + i * 2, 11 + i, 370 + i, "rust")), 0.7)
    add(f"stone{i}", boulder([24, 17, 10][i], [18, 13, 8][i], 380 + i))
for i in range(4):
    add(f"canopy{i}", pad(canopy(40 + i * 4, 34, 600 + i, [OAK, GOLD, HORNBEAM, ROWAN][i])), 0.8, 0.5)
add("pine-l0", pad(pine(40, 78, 390)), 1.7, 0.3)
add("pine-l1", pad(pine(42, 82, 391)), 1.7, 0.3)
add("oak-field0", pad(autumn_tree(64, 74, 395, OAK), 4), 1.4, 0.32)
add("oak-field1", pad(autumn_tree(56, 66, 396, {"rust": 0.5, "oak": 0.3, "thatch": 0.2}, bare=0.2), 4), 1.4, 0.32)
add("dead0", dead_tree(40, 52, 397, 0.6))


def dry_grass(seed, name="thatch"):
    r = np.random.default_rng(seed)
    c = Canvas(14, 12)
    for _ in range(10):
        x, n, lean = r.uniform(4, 10), int(r.uniform(5, 11)), r.uniform(-3, 3)
        for k in range(n):
            c.put(x + lean * k / n, 11 - k, 0.3 + 0.05 * k, name)
        if r.random() < 0.4:
            c.put(x + lean, 11 - n, 0.7, "bone")
    return c


def thistle(seed):
    """A dead thistle: a grey stalk, spiny leaves, a few heads gone to silver down."""
    r = np.random.default_rng(seed)
    c = Canvas(14, 22)
    c.line(7, 21, 7 + r.uniform(-1, 1), 6, 1.5, 1, "wood", 0.4)
    for y in (17, 13, 10):
        for k in (-1, 1):
            c.line(7, y, 7 + k * 4, y - 2, 1, 1, "oak", 0.36)
    for hx, hy in ((7, 5), (4, 8), (10, 7)):
        c.ellipse(hx, hy, 1.6, 1.4, "wood", 0.36, 0.3)
        c.put(hx, hy - 1.6, 0.8, "bone"), c.put(hx - 1, hy - 1.4, 0.66, "bone")
    c.outline()
    return c


def rosehip(seed):
    """A dog-rose bush by the fence, bare but for its red hips."""
    r = np.random.default_rng(seed)
    c = Canvas(20, 16)
    for _ in range(9):
        a = r.uniform(0.3, math.pi - 0.3)
        c.line(10, 15, 10 + math.cos(a) * 9, 15 - math.sin(a) * 12, 1, 1, "wood", 0.34)
    for _ in range(4):
        leaf_mass(c, r.uniform(5, 15), r.uniform(6, 11), 4, 3, "oak", r, 0.34)
    for _ in range(9):
        x, y = r.uniform(3, 17), r.uniform(3, 12)
        c.put(x, y, 0.62, "herb"), c.put(x + 1, y + 1, 0.4, "herb")
    c.outline()
    return c


for i in range(3):
    add(f"dry{i}", dry_grass(400 + i), 0.8, 0.05)
    add(f"thistle{i}", thistle(410 + i), 0.6, 0.1)
add("rosehip0", rosehip(420), 0.6)
add("rosehip1", rosehip(421), 0.6)


def rail_ew(seed, post=True, sag=0):
    """A split-rail fence along a row: a post, two grey rails between posts, lichen on the old wood."""
    r = np.random.default_rng(seed)
    c = Canvas(16, 17)
    for ry in (5, 10):
        for x in range(16):
            y = ry + (sag if 4 < x < 12 else 0)
            v = 0.56 + r.uniform(-0.05, 0.05)
            c.put(x, y, v, "wood"), c.put(x, y + 1, v - 0.26, "wood")
            if r.random() < 0.08:
                c.put(x, y, 0.6, "drowned")
    if post:
        for y in range(1, 16):
            c.put(2, y, 0.62, "wood"), c.put(3, y, 0.44, "wood"), c.put(4, y, 0.24, "wood")
        c.put(3, 1, 0.7, "stone")
    c.outline()
    return c


def rail_ns(seed, h=16, rise=8):
    """A rail fence running down the map: the rails' lit top edge seen at a slant, a post every tile."""
    r = np.random.default_rng(seed)
    c = Canvas(6, h + rise)
    for y in range(rise - 3, h + rise):
        c.put(2, y, 0.6 + r.uniform(-0.05, 0.05), "wood"), c.put(3, y, 0.34, "wood")
    for y in range(rise - 6, rise + 6):  # the post
        c.put(1, y, 0.6, "wood"), c.put(2, y, 0.5, "wood"), c.put(3, y, 0.3, "wood")
    c.put(2, rise - 7, 0.7, "stone")
    c.outline()
    return c


for i in range(4):
    add(f"rail{i}", rail_ew(430 + i, post=i % 2 == 0, sag=1 if i == 3 else 0))
    add(f"rail-ns{i}", rail_ns(440 + i))
    add(f"wattle{i}", B.wattle_ew(16, 450 + i, broken=False))
    add(f"wattle-ns{i}", B.wattle_ns(460 + i))


def gate_post(seed):
    """A taller post where a fence opens onto a track, its top cut to a point."""
    c = Canvas(7, 24)
    for y in range(3, 24):
        c.put(2, y, 0.64, "wood"), c.put(3, y, 0.48, "wood"), c.put(4, y, 0.26, "wood")
    c.put(3, 2, 0.6, "wood"), c.put(3, 1, 0.7, "stone")
    c.outline()
    return c


add("fpost", gate_post(470))


def scarecrow(seed):
    """A strach na wróble: a stick cross in an old blue coat, a straw hat, straw poking from the sleeves; one rag
    flaps."""
    r = np.random.default_rng(seed)
    c = Canvas(26, 40)
    cx = 13
    c.line(cx, 39, cx, 8, 2, 2, "wood", 0.5)
    c.line(cx - 10, 15, cx + 10, 15, 1.6, 1.6, "wood", 0.5)
    for y in range(13, 28):  # the coat
        half = 4 + (y - 13) * 0.18
        for x in range(int(cx - half), int(cx + half) + 1):
            c.put(x, y, 0.5 - 0.3 * (x - cx + half) / (2 * half) + r.uniform(-0.05, 0.05) - 0.08 * (y > 24), "paint")
    for k in (-1, 1):  # sleeves along the arms, straw from the cuffs
        for x in range(4, 9):
            c.put(cx + k * x, 15, 0.42, "paint"), c.put(cx + k * x, 16, 0.26, "paint")
        for d in range(3):
            c.put(cx + k * (9 + d), 15 + r.integers(-1, 2), 0.66, "thatch")
    for x in range(cx - 1, cx + 2):  # a rope belt
        c.put(x, 22, 0.6, "thatch")
    c.ellipse(cx, 9, 3, 3, "bone", 0.5, 0.4)  # a sack head
    c.put(cx - 1, 9, 0.1, "bark"), c.put(cx + 1, 9, 0.1, "bark")
    for x in range(cx - 7, cx + 8):  # the hat's brim, then its crown
        c.put(x, 6, 0.6 - 0.02 * (x - cx), "thatch")
    for y in range(2, 6):
        for x in range(cx - 3, cx + 4):
            c.put(x, y, 0.56 - 0.05 * (x - cx), "thatch")
    for d in range(6):  # straw hanging below the coat
        c.put(cx - 3 + d, 28 + (d % 2), 0.6, "thatch")
    c.outline()
    return c


add("scarecrow", scarecrow(480), 0.8, 0.3)


def pillar_shrine(seed):
    """A kapliczka słupowa: a whitewashed brick pillar, a niche with a little figure and a candle, a tin cap with an
    iron cross; flowers in a jar at its foot."""
    r = np.random.default_rng(seed)
    c = Canvas(22, 56)
    x0, x1 = 6, 16
    for y in range(18, 54):  # the shaft
        for x in range(x0, x1):
            v = 0.66 - 0.32 * (x - x0) / (x1 - x0) + r.uniform(-0.03, 0.03)
            if (y % 5 == 0 or (x + (y // 5) * 3) % 6 == 0) and r.random() < 0.35:
                v -= 0.08  # brick joints showing through the lime
            if r.random() < 0.05:
                c.put(x, y, 0.42, "rust")  # bare brick where the lime has flaked
                continue
            c.put(x, y, v - 0.12 - 0.1 * (y > 50), "lime")
    for x in range(x0 - 1, x1 + 1):  # a cornice under the niche, and the plinth
        c.put(x, 17, 0.74 - 0.02 * x, "lime"), c.put(x, 18, 0.34, "lime")
        c.put(x, 50, 0.6 - 0.02 * x, "lime"), c.put(x, 51, 0.3, "lime")
    for y in range(8, 17):  # the niche's walls
        for x in range(x0, x1):
            c.put(x, y, 0.6 - 0.3 * (x - x0) / (x1 - x0), "lime")
    for y in range(9, 16):  # the niche: dark inside, the figure lit by the candle
        for x in range(x0 + 2, x1 - 2):
            c.put(x, y, 0.1, "bark")
    c.ellipse(11, 13, 1.4, 2.6, "paint", 0.6, 0.3)
    c.ellipse(11, 10, 1.1, 1.1, "skin", 0.7, 0.2)
    c.put(13.5, 14, 0.9, "ember"), c.put(13.5, 13, 0.98, "ember")
    for y in range(3, 8):  # the tin cap
        half = 2 + (y - 3) * 1.6
        for x in range(int(11 - half), int(11 + half) + 1):
            c.put(x, y, 0.66 - 0.34 * (x - 11 + half) / (2 * half), "stone")
    c.line(11, 3, 11, -1, 1, 1, "bark", 0.4)
    c.line(9.5, 0.5, 12.5, 0.5, 1, 1, "bark", 0.4)
    for x, y, v, n in ((5, 53, 0.5, "bone"), (4, 52, 0.6, "herb"), (5, 51, 0.7, "herb"), (3, 51, 0.6, "thatch"), (4, 50, 0.5, "oak")):
        c.put(x, y, v, n)
    c.outline()
    return c


add("pillar", pillar_shrine(490))


def gallows(seed):
    """The gallows by the crossroads: one grey post, an arm with a brace, a rope with an empty noose turning in the
    wind; a crow sitting on the arm."""
    r = np.random.default_rng(seed)
    c = Canvas(30, 58)
    px = 22
    for y in range(4, 57):
        for x in range(px - 2, px + 2):
            c.put(x, y, 0.56 - 0.12 * (x - px + 2) + r.uniform(-0.04, 0.04) - 0.1 * (y > 52), "wood")
    for x in range(3, px + 2):  # the arm
        c.put(x, 5, 0.6, "wood"), c.put(x, 6, 0.46, "wood"), c.put(x, 7, 0.2, "wood")
    for k in range(10):  # the brace
        c.put(px - 2 - k, 17 - k, 0.52, "wood"), c.put(px - 2 - k, 18 - k, 0.24, "wood")
    for y in range(8, 22):  # the rope
        c.put(6, y, 0.6, "thatch")
    for a in range(16):  # the noose
        t = a / 16 * 2 * math.pi
        c.put(6 + 2.2 * math.sin(t), 25 + 3 * math.cos(t), 0.56, "thatch")
    c.ellipse(15, 2.5, 2.4, 1.7, "bark", 0.16, 0.24)  # the crow
    c.put(17.5, 2, 0.3, "stone"), c.put(12.5, 3, 0.1, "bark")
    c.outline()
    return c


add("gallows", gallows(500), 0.0)


def robbed_cart(seed):
    """A cart left on its side by the road, one wheel off and lying flat, sacks slit and spilt."""
    r = np.random.default_rng(seed)
    c = Canvas(40, 26)
    for y in range(8, 20):  # the cart's bed, tipped towards us
        for x in range(6, 32):
            c.put(x, y, 0.5 - 0.02 * (y - 8) - 0.14 * (x % 7 == 0) + r.uniform(-0.04, 0.04), "wood")
    for x in range(6, 32):
        c.put(x, 8, 0.66, "wood"), c.put(x, 20, 0.16, "wood")
    c.line(31, 18, 39, 12, 1.6, 1.4, "wood", 0.5)  # the shafts, sticking up
    c.line(31, 14, 38, 8, 1.6, 1.4, "wood", 0.44)
    for a in range(24):  # the wheel still on
        t = a / 24 * 2 * math.pi
        c.put(14 + 6 * math.sin(t), 18 + 6 * math.cos(t), 0.36, "wood")
    for k in range(4):
        t = k / 4 * math.pi
        c.line(14 - 5 * math.cos(t), 18 - 5 * math.sin(t), 14 + 5 * math.cos(t), 18 + 5 * math.sin(t), 1, 1, "wood", 0.3)
    c.ellipse(14, 18, 1.6, 1.6, "stone", 0.5, 0.3)
    for sx, sy in ((3, 21), (24, 22), (34, 21)):  # sacks
        c.ellipse(sx, sy, 3.6, 2.6, "bone", 0.5, 0.45)
    for _ in range(26):  # spilt grain
        c.put(r.uniform(0, 40), r.uniform(23, 26), r.uniform(0.5, 0.8), "thatch")
    c.outline()
    return c


add("cart", robbed_cart(510))

# ---- placement ----------------------------------------------------------------------------------
blocked = trees | fence | solid_props
placer = Placer(L, ~blocked, blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows


def pick(names):
    return names[int(rng.integers(len(names)))]


# The woods round the edge. Gold, rust and dull green; birches near the road ends, dark spruce for contrast.
for cy in range(GH):
    for cx in range(GW):
        if not trees[cy, cx]:
            continue
        x = cx * T + 8 + rng.uniform(-5, 5)
        y = cy * T + rng.uniform(9, 15)
        n = clear_rows(cx, cy)
        near_road = abs(cy - 14.5) < 5
        edge_row = (cy <= 1 or cy >= GH - 2) and trees[0 if cy <= 1 else GH - 1, cx] and (cy in (1, GH - 1))
        if cy == 0 or (cy == GH - 2 and trees[GH - 1, cx]):
            if rng.random() < 0.25 and cy:
                put(pick(["bracken0", "bush1"]), x, y)
            continue
        if edge_row:  # the band of crowns along the top and bottom edge
            put(f"canopy{int(rng.integers(4))}", cx * T + 8 + rng.uniform(-3, 3), (cy + 1) * T - rng.uniform(0, 3))
            continue
        if n == 0:
            put(pick(["bush0", "bush1", "bush2", "bracken0", "bracken1", "rosehip0", "bracken2"]), x, y)
        elif n == 1:
            put(pick(["bush0", "rowan0", "bush2", "bracken2", "rowan1"]), x, y)
        elif n == 2:
            put(pick(["rowan1", "rowan2", "oak-m0", "birch0" if near_road else "spruce-m0", "bush1"]), x, y)
        elif (cx + cy) % 2 == 0 or (cy + 1 < GH and not blocked[cy + 1, cx]):
            if n == 3:
                put(pick(["oak-m0", "oak-m1", "oak-m2", "birch1", "spruce-m1", "rowan2"]), x, y)
            else:
                put(pick(["oak-xl0", "oak-xl1", "oak-xl2", "oak-l0", "oak-l1", "oak-l2", "birch2" if near_road else "oak-l1",
                          "spruce-m2", "birch1"]), x, y)
                ux, uy = x + rng.uniform(-8, 8), y - rng.uniform(2, 6)
                if rng.random() < 0.35 and blocked[(round(uy) - 1) // T, round(ux) // T]:
                    put(pick(["bush0", "bracken1", "bush2", "rosehip1"]), ux, uy)
        else:
            put(pick(["bush1", "oak-m1", "bracken0", "rowan0"]), x, y)

# Fences: one piece per tile so whoever walks beside them sorts right. Rails round the stubble, cabbage and buckwheat;
# wattle round the plough and the winter rye. Tall posts where a track goes in.
for cy in range(GH):
    for cx in range(GW):
        if not fence[cy, cx]:
            continue
        fk = field_of_fence(cy, cx)
        style = "wattle" if fk in ("plough", "winter") else "rail"
        nsn = (cy > 0 and fence[cy - 1, cx]) or (cy + 1 < GH and fence[cy + 1, cx])
        ewn = (cx > 0 and fence[cy, cx - 1]) or (cx + 1 < GW and fence[cy, cx + 1])
        k = int(rng.integers(4))
        if ewn:
            put(f"{style}{k}", cx * T + 8, cy * T + 13)
        if nsn and not ewn:
            put(f"{style}-ns{k}", cx * T + 8, (cy + 1) * T)
        for dx in (-1, 1):  # beside a gap
            if 0 <= cx + dx < GW and road_cells[cy, cx + dx]:
                put("fpost", cx * T + 8 + dx * 7, cy * T + 14)
        if rng.random() < 0.12 and cy + 1 < GH and not fence[cy + 1, cx] and not road_cells[cy + 1, cx]:
            put(pick(["thistle0", "thistle1", "dry0", "thistle2"]), cx * T + rng.uniform(3, 13), cy * T + 15)

# the scarecrow, on the plough's back fence, in the middle
y0, y1, x0, x1 = next(b for k, b in FIELD.values() if k == "plough")
put("scarecrow", ((x0 + x1) // 2 + 0.5) * T, (y0 - 1) * T + 15)

LANDMARK = {}
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        if ch == "K":
            LANDMARK[(cx, cy)] = "pillar"
        elif ch == "x":
            LANDMARK[(cx, cy)] = "gallows" if cy < GH // 2 + 5 else "dead0"
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        x, y = cx * T + 8, cy * T + 15
        if (cx, cy) in LANDMARK:
            name = LANDMARK[(cx, cy)]
            put(name, x + (-7 if name == "gallows" else 0), y)
            if name == "pillar":
                put("dry1", x - 9, y)
        elif ch == "Y":
            put(f"oak-field{(cx // 8) % 2}", x, y)
        elif ch == "y":
            put(f"pine-l{cx % 2}", x, y)
        elif ch == "@":
            put(f"stone{(cx + cy) % 2}", x, y)
        elif ch == "u" and row[cx - 1:cx] != "u":
            put("cart", x + 8, y)
        elif ch == "o":
            put("stone2", x + rng.uniform(-2, 2), y - 1)
        elif ch == '"':
            put(f"dry{(cx + cy) % 3}", x + rng.uniform(-2, 2), y - 1)
        elif ch == "v":
            put(f"bracken{(cx * 3 + cy) % 3}", x + rng.uniform(-2, 2), y - 1)

bake_shadows(L, ground, items, sprites, light_only=("dry", "thistle", "bracken"), skip=("rail", "wattle", "fpost", "gallows"))
write_pack("gosciniec", L, ground, sprites, items)
print("fields:", sorted(k for k, _ in FIELD.values()))
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/private/tmp/claude-501/s/496264975625/scratchpad/art/gos-preview.png")
