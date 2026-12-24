"""The prolog road, painted from its layout (scripts/maps/layouts.py PROLOG): „Granica”, a sandy track winding east
through a pine heath to the village palisade. Scots pines with rust-red crowns, juniper, birch at the clearings,
heather and pale reindeer lichen on the sand, wheel ruts that follow the road. Near the end a carved boundary
post and a wayside cross, then the palisade and its gate.

Output (public/assets/looks/prolog/): ground.png, atlas.png/.json, scene.json.
Run: python3 scripts/art/build_prolog.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import PROLOG  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, preview, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, broadleaf, bush, dead_tree, fbm, fern, leaf_mass, pine, spruce  # noqa: E402

rng = np.random.default_rng(1385)
L = Layout(PROLOG)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


trees = cells("P")
palisade = cells("H")
road_cells = cells(",")
gate_col = int(np.argwhere(palisade.any(0))[0][0])  # the palisade's column
inside = np.zeros((GH, GW), bool)
inside[:, gate_col + 1:] = True  # the village side of the palisade
gap = [cy for cy in range(GH) if not palisade[cy, gate_col]]
road_cells = road_cells.copy()
road_cells[gap[0]:gap[-1] + 1, gate_col:] = True  # the road goes on through the gate
# how far along the road we are, 0 at the west edge, 1 at the gate: the heath opens and the mist thickens
along = np.clip(xx / (gate_col * T), 0, 1)

path_f = soft(road_cells, 4.6, 0.45)
tree_f = soft(trees, 8.0, 0.25, 20)
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
path = (path_f > 0.5) | ((path_f > 0.24) & (path_f + (small - 0.5) * 1.0 + DITHER * 0.12 > 0.5))

kind = np.full((H, W), NAMES.index("grass"))
light = 0.3 + (big - 0.5) * 0.34 + (mid - 0.5) * 0.26 + (small - 0.5) * 0.14
# the heath: dry grass, heather in drifts, bare sand, pale lichen
dry = (mid + (big - 0.5) * 0.8 + (small - 0.5) * 0.3) > 0.5
kind[dry] = NAMES.index("thatch")
light[dry] = (0.3 + (mid - 0.5) * 0.3 + (small - 0.5) * 0.14)[dry]
heath = (fbm(H, W, 16, rng) + (big - 0.5) * 0.5 + (small - 0.5) * 0.3) > 0.56
kind[heath] = NAMES.index("heather")
light[heath] = (0.36 + (mid - 0.5) * 0.3 + (small - 0.5) * 0.22)[heath]
bare = (fbm(H, W, 11, rng) + (small - 0.5) * 0.4) > 0.68
kind[bare] = NAMES.index("sand")
light[bare] = (0.4 + (small - 0.5) * 0.2)[bare]
# under the pines: needle litter, dark
under = (tree_f + (mid - 0.5) * 0.6) > 0.6
kind[under] = NAMES.index("rust")
light[under] = (0.12 + (mid - 0.5) * 0.22 + (small - 0.5) * 0.16)[under]
# the road: pale sand, two ruts that follow it (lines of equal distance from its edges), grass on the crown
kind[path] = NAMES.index("sand")
# the ruts: two wheel tracks either side of the road's centre line (found column by column, smoothed)
core = path_f > 0.7
count = core.sum(0)
centre = np.where(count > 0, (core * yy).sum(0) / np.maximum(count, 1), np.nan)
idx = np.arange(W)
good = ~np.isnan(centre)
centre = ndi.gaussian_filter1d(np.interp(idx, idx[good], centre[good]), 14)
wobble = (fbm(1, W, 40, rng)[0] - 0.5) * 3
ruts = sum(np.exp(-((yy - (centre + off + wobble)[None]) / 1.3) ** 2) for off in (-5.5, 5.5)) * core
crown = (np.abs(yy - centre[None]) < 2.5) & core & (small > 0.42)
light[path] = (0.5 + (big - 0.5) * 0.14 + (mid - 0.5) * 0.1 + (small - 0.5) * 0.14 - 0.17 * ruts)[path]
light[path & (path_f < 0.6)] -= 0.05
kind[crown & path] = NAMES.index("thatch")
light[crown & path] = (0.38 + (small - 0.5) * 0.2)[crown & path]
# inside the gate: trodden earth
inner = up(inside).astype(bool)
kind[inner & path] = NAMES.index("earth")
base = up(palisade).astype(bool)
kind[base] = NAMES.index("earth")
light[base] = (0.26 + (small - 0.5) * 0.2)[base]
# shade from the pines, down and to the right
shade = ndi.gaussian_filter(np.roll(up(trees), (5, 3), (0, 1)), 6)
light -= 0.2 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


def no_grass(iy, ix):
    if path_f[iy, ix] > 0.56 and not crown[iy, ix] or base[iy, ix]:
        return True
    if under[iy, ix] and rng.random() < 0.85:
        return True
    return bare[iy, ix] and rng.random() < 0.8


grass_blades(art, rng, light, 30000, lambda y, x: no_grass(y, x) or not dry[y, x], "thatch", (2, 5))
grass_blades(art, rng, light, 14000, no_grass)
# heather: tiny mauve sprigs with a lit top
for _ in range(26000):
    y, x = int(rng.integers(2, H - 2)), int(rng.integers(1, W - 1))
    if not heath[y, x] or no_grass(y, x):
        continue
    v = light[y, x] + 0.1
    dot(x, y, v + 0.12, "heather"), dot(x, y + 1, v - 0.1, "heather")
    if rng.random() < 0.3:
        dot(x, y - 1, v + 0.24, "heather")
# reindeer lichen: pale grey-green cushions on the sand and the heath
for _ in range(1400):
    y, x = int(rng.integers(3, H - 3)), int(rng.integers(3, W - 3))
    if path_f[y, x] > 0.4 or under[y, x] or base[y, x] or big[y, x] < 0.45:
        continue
    r = rng.uniform(1.2, 2.6)
    for dy in range(-2, 3):
        for dx in range(-3, 4):
            if (dx / r) ** 2 + (dy / (r * 0.7)) ** 2 < 1 and rng.random() < 0.85:
                dot(x + dx, y + dy, 0.62 - 0.12 * dy + rng.uniform(-0.08, 0.08), "drowned" if rng.random() < 0.7 else "bone")
pebbles(art, rng, 2600, lambda y, x: path_f[y, x] > 0.55, H, W, 0.25)
fallen_leaves(art, rng, 5000, lambda y, x: 0.1 + 0.9 * tree_f[y, x], light, H, W, None, "rust")
# pine cones and fallen twigs under the trees
for _ in range(900):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 10))
    if tree_f[y, x] > 0.3 and path_f[y, x] < 0.4:
        if rng.random() < 0.5:
            art.line(x, y, x + rng.integers(3, 8), y + rng.integers(-2, 3), 1, 1, "bark", rng.uniform(0.35, 0.6))
        else:
            dot(x, y, 0.5, "wood"), dot(x + 1, y, 0.36, "wood"), dot(x, y + 1, 0.12, "wood")
# hoof prints and a cart's track in the ruts
for _ in range(1600):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 4))
    if ruts[y, x] > 0.5 and rng.random() < 0.5:
        dot(x, y, 0.22, "sand"), dot(x + 1, y, 0.28, "sand")

# puddles in the ruts, the grey sky in them
for _ in range(70):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(8, W - 30))
    if ruts[y, x] < 0.8 or inner[y, x]:
        continue
    ln = int(rng.integers(8, 22))
    for k in range(ln):
        yy_ = int(round(centre[min(W - 1, x + k)] + (5.5 if y > centre[x] else -5.5)))
        for d in (-1, 0, 1):
            dot(x + k, yy_ + d, (0.5 if d < 0 else 0.3) + rng.uniform(-0.05, 0.05), "water")
ground = art.rgba(0.5)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add


def juniper(seed, w=14, h=26):
    """Jałowiec: a narrow dark column of prickly blue-green, ragged at the edges."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2
    for k in range(int(h * 2.2)):
        y = r.uniform(2, h - 2)
        u = y / h
        half = (w / 2 - 1) * math.sin(min(1, u * 1.25) * math.pi * 0.62) + 0.5
        x = cx + r.uniform(-half, half)
        lit = 0.24 + 0.36 * (x < cx) + 0.2 * (1 - u) + r.uniform(-0.08, 0.08)
        c.put(x, y, lit, "cabbage"), c.put(x + 1, y + 1, lit - 0.14, "cabbage")
    c.line(cx, h - 1, cx, h - 4, 1.5, 1.5, "bark", 0.3)
    c.outline()
    return c


def heather_clump(seed):
    r = np.random.default_rng(seed)
    c = Canvas(16, 9)
    for _ in range(60):
        x, y = r.uniform(2, 14), r.uniform(2, 8)
        if ((x - 8) / 7) ** 2 + ((y - 6) / 4) ** 2 < 1:
            c.put(x, y, 0.34 + 0.3 * (y < 5) + r.uniform(-0.08, 0.1), "heather")
    return c


def dry_grass(seed):
    r = np.random.default_rng(seed)
    c = Canvas(14, 12)
    for _ in range(10):
        x, n, lean = r.uniform(4, 10), int(r.uniform(5, 11)), r.uniform(-3, 3)
        for k in range(n):
            c.put(x + lean * k / n, 11 - k, 0.3 + 0.05 * k, "thatch")
        if r.random() < 0.4:
            c.put(x + lean, 11 - n, 0.7, "bone")
    return c


def boundary_post(seed):
    """A boundary post: an oak post with a carved face and three notches, an old ribbon tied round it."""
    r = np.random.default_rng(seed)
    c = Canvas(14, 40)
    for y in range(4, 40):
        for x in range(3, 11):
            c.put(x, y, 0.6 - 0.42 * (x - 3) / 7 - 0.12 * (y > 34) + r.uniform(-0.04, 0.04), "wood")
    for x in range(3, 11):  # rounded top, weathered grey
        c.put(x, 3, 0.66 - 0.04 * x, "stone"), c.put(x, 4, 0.5 - 0.03 * x, "stone")
    for x, y in ((5, 10), (8, 10)):  # the face: two eyes, a long nose, a mouth
        c.put(x, y, 0.06, "wood")
    for y in range(11, 15):
        c.put(6.5, y, 0.7, "wood")
    for x in range(5, 9):
        c.put(x, 16, 0.08, "wood")
    for y in (22, 25, 28):  # notches
        for x in range(4, 10):
            c.put(x, y, 0.1, "wood"), c.put(x, y + 1, 0.58, "wood")
    for x in range(3, 11):  # a faded red ribbon
        c.put(x, 19, 0.48 + 0.1 * (x < 6), "cloak")
    c.line(10, 19, 12, 24, 1, 1, "cloak", 0.4)
    c.outline()
    return c


for i in range(3):
    add(f"pine-xl{i}", pad(pine(46 + i * 3, 96 + i * 6, 110 + i)), 2.0, 0.3)
    add(f"pine-l{i}", pad(pine(40 + i * 2, 76 + i * 5, 120 + i)), 1.7, 0.3)
    add(f"pine-m{i}", pad(pine(32 + i * 2, 56 + i * 4, 130 + i)), 1.4, 0.3)
    add(f"pine-s{i}", pad(pine(24 + i, 38 + i * 3, 140 + i)), 1.1, 0.3)
    add(f"spruce-m{i}", pad(spruce(24 + i, 44 + i * 3, 150 + i)), 1.2)
    add(f"juniper{i}", pad(juniper(160 + i, 12 + i * 2, 22 + i * 5)), 0.6, 0.2)
    add(f"bush{i}", pad(bush(22 + i * 2, 15 + i, 170 + i, ["spruce", "oak", "grass"][i])), 0.9)
    add(f"heather{i}", heather_clump(180 + i))
    add(f"dry{i}", dry_grass(190 + i), 0.8, 0.05)
    add(f"fern{i}", pad(fern(16 + i * 2, 11 + i, 200 + i, "oak")), 0.9)
    add(f"stone{i}", boulder([22, 15, 10][i], [17, 12, 8][i], 210 + i))
for i in range(2):
    add(f"birch{i}", pad(broadleaf(32, 58 + i * 5, 220 + i, ["thatch", "oak"][i], "birch")), 1.6, 0.3)
add("dead0", dead_tree(44, 56, 231, 0.55))
add("dead1", dead_tree(36, 48, 232, 0.7))
def anthill(seed):
    """A forest anthill: a mound of needles, darker at the foot, a few ants as specks."""
    r = np.random.default_rng(seed)
    c = Canvas(22, 14)
    c.ellipse(11, 10, 9.5, 6.5, "rust", 0.26, 0.4, 0.18, r)
    for _ in range(50):
        x, y = r.uniform(3, 19), r.uniform(4, 13)
        if c.mask[int(y), int(x)]:
            c.put(x, y, r.uniform(0.12, 0.42), "rust" if r.random() < 0.6 else "earth")
    c.outline()
    return c


def fallen_pine(seed, w=60):
    """A pine that came down across the verge long ago: a grey barkless trunk, the root plate standing up."""
    r = np.random.default_rng(seed)
    c = Canvas(w, 22)
    c.line(14, 15, w - 2, 17, 4.2, 2.4, "bark", 0.5)
    for x in range(16, w - 3):
        if r.random() < 0.3:
            c.put(x, 13, 0.7, "stone")
        if r.random() < 0.18:
            c.put(x, 12 + r.integers(0, 2), 0.36, "grass")
    c.ellipse(8, 11, 7, 10, "earth", 0.32, 0.4, 0.3, r)  # the root plate
    for k in range(9):
        a = r.uniform(0, 2 * math.pi)
        c.line(8, 11, 8 + math.cos(a) * 9, 11 + math.sin(a) * 11, 1.2, 0.6, "bark", 0.3)
    c.outline()
    return c


def stumps(seed):
    r = np.random.default_rng(seed)
    c = Canvas(26, 14)
    for x, s in ((7, 1.0), (19, 0.8)):
        c.line(x, 13, x, 13 - 6 * s, 4 * s, 4 * s, "bark", 0.4)
        c.ellipse(x, 13 - 6 * s, 4 * s, 1.8 * s, "wood", 0.66, 0.2)
        c.put(x, 13 - 6 * s, 0.4, "wood")
    c.outline()
    return c


add("anthill", anthill(242))
add("fallen", fallen_pine(243))
add("stumps", stumps(244))
add("woodpile", B.woodpile(245, 30, 4, False))
add("post", boundary_post(240))
add("cross", B.wayside_cross(241))
for i in range(5):
    add(f"palisade{i}", B.palisade_ew(16, 470 + i))
    add(f"palisade-ns{i}", B.palisade_ns(480 + i))
add("gatepost", B.gate_post(490))


def gate_leaf(seed, w=34, h=26):
    """The gate's leaf, swung open against the inside of the palisade: upright planks, a Z brace, iron hinges."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for x in range(w):
        plank = x // 5
        top = 2 + (plank % 2)
        for y in range(top, h):
            c.put(x, y, 0.56 - 0.12 * (x % 5 == 4) - 0.16 * (y / h) + r.uniform(-0.04, 0.04), "wood")
    for y in (6, h - 5):  # the rails
        for x in range(w):
            c.put(x, y, 0.62, "wood"), c.put(x, y + 1, 0.22, "wood")
    for k in range(w):  # the brace
        y = int(h - 5 - (h - 11) * k / w)
        c.put(k, y, 0.6, "wood"), c.put(k, y + 1, 0.2, "wood")
    for y in (6, h - 5):
        c.put(1, y, 0.3, "stone"), c.put(2, y, 0.5, "stone")
    c.outline()
    return c


add("gate-leaf", gate_leaf(491))

# ---- placement ----------------------------------------------------------------------------------
blocked = trees | palisade
placer = Placer(L, ~(trees | palisade), blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows


def pick(names):
    return names[int(rng.integers(len(names)))]


# Landmarks on tree tiles beside the road, before the gate: the boundary post first, then the wayside cross.
def roadside(cx_from):
    for cx in range(cx_from, gate_col - 3):
        for cy in range(2, GH - 2):
            if trees[cy, cx] and not trees[cy + 1, cx] and road_cells[cy + 1:cy + 3, cx].any():
                return cx, cy
    raise SystemExit("prolog: no roadside spot")


post_at = roadside(gate_col - 40)
cross_at = roadside(gate_col - 16)
landmarks = {post_at: "post", cross_at: "cross"}
# along the way: stacked firewood, a fallen pine, anthills, stumps, so the road changes as you walk it
cx = 14
features = ["woodpile", "anthill", "stumps", "fallen", "anthill", "woodpile", "stumps", "anthill", "fallen"]
k = 0
while cx < gate_col - 46:
    spot = roadside(cx)
    if spot[0] < gate_col - 44 and all(abs(spot[0] - s[0]) > 6 for s in landmarks):
        landmarks[spot] = features[k % len(features)]
        k += 1
    cx = spot[0] + int(rng.integers(18, 30))

for cy in range(GH):
    for cx in range(GW):
        if not trees[cy, cx]:
            continue
        x = cx * T + 8 + rng.uniform(-5, 5)
        y = cy * T + rng.uniform(9, 15)
        if (cx, cy) in landmarks:
            name = landmarks[(cx, cy)]
            put(name, cx * T + (16 if name in ("woodpile", "fallen") else 8), cy * T + 15)
            put(pick(["heather0", "dry1", "heather2"]), cx * T + 3, cy * T + 15)
            continue
        if (cx - 1, cy) in landmarks and landmarks[(cx - 1, cy)] in ("woodpile", "fallen"):
            continue  # the long ones take two tiles
        n = clear_rows(cx, cy)
        a = along[0, min(W - 1, cx * T)]
        if n == 0:
            put(pick(["juniper0", "heather0", "heather1", "dry0", "bush2", "fern0", "juniper1"]), x, y)
        elif n == 1:
            put(pick(["juniper1", "juniper2", "pine-s0", "bush0", "pine-s1", "fern2"]), x, y)
        elif n == 2:
            put(pick(["pine-s2", "pine-m0", "juniper2", "spruce-m0" if a < 0.4 else "birch0"]), x, y)
        elif (cx + cy) % 2 == 0 or (cy + 1 < GH and not blocked[cy + 1, cx]):
            if n == 3:
                put(pick(["pine-m1", "pine-m2", "pine-l0", "birch1" if a > 0.5 else "spruce-m1"]), x, y)
            else:
                put(pick(["pine-xl0", "pine-xl1", "pine-xl2", "pine-l1", "pine-l2", "spruce-m2" if a < 0.3 else "pine-l0",
                          "dead1" if rng.random() < 0.15 * a else "pine-xl1", "juniper2", "birch0" if a > 0.3 else "spruce-m1"]), x, y)
                ux, uy = x + rng.uniform(-8, 8), y - rng.uniform(2, 6)
                if rng.random() < 0.35 and blocked[(round(uy) - 1) // T, round(ux) // T]:  # undergrowth between the trunks
                    put(pick(["juniper0", "bush0", "fern2", "bush2"]), ux, uy)
        else:
            put(pick(["juniper0", "pine-m0", "fern1", "bush1"]), x, y)

PROP = {"x": "dead0", "@": "stone0", "o": "stone2", "v": "fern1", '"': "dry0"}
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        if ch in PROP:
            name = PROP[ch]
            if ch == '"':
                name = f"dry{(cx + cy) % 3}" if (cx * 7 + cy) % 3 else f"heather{cx % 3}"
            put(name, cx * T + 8 + rng.uniform(-2, 2), cy * T + 14)

# Palisade: one item per tile, so whoever walks beside it is sorted correctly; gateposts at the gap.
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
        end = ns and (cy + 1 < GH and not palisade[cy + 1, cx] or cy > 0 and not palisade[cy - 1, cx])
        if end:
            put("gatepost", cx * T + 8, (cy + 1) * T if cy + 1 < GH and not palisade[cy + 1, cx] else cy * T + 6)

# the gate stands open: its leaf swung in against the palisade, just north of the gap, on the village side
gap_top = next(cy for cy in range(1, GH) if palisade[cy - 1, gate_col] and not palisade[cy, gate_col])
put("gate-leaf", (gate_col + 1) * T + 18, gap_top * T - 1)

bake_shadows(L, ground, items, sprites, light_only=("heather", "dry", "fern"), skip=("palisade",))
write_pack("prolog", L, ground, sprites, items)
print("landmarks (tiles):", post_at, cross_at, "gate column", gate_col)
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/tmp/prolog.png")
