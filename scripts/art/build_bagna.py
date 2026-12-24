"""The marshes, painted from their layout (scripts/maps/layouts.py BAGNA): rusty sedge tussocks and wet hollows,
willow and osier thickets with birches, pollard willows, a log road over the wettest stretches, peat cuttings, the
channel and its bridge, the stilt hamlet under reed thatch, the mere with its lilies, the big lake, and the drowned
chapel on its island: roofless, a broken bell gable over the water (the landmark), reached by a boardwalk.

Output (public/assets/looks/bagna/): ground.png, water.png, bridge.png (the channel bridge and the boardwalk),
atlas.png/.json, scene.json. Run: python3 scripts/art/build_bagna.py [--preview]
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "maps")]
from layouts import BAGNA  # noqa: E402
import buildings as B  # noqa: E402
from mapkit import (T, Layout, Placer, Sprites, bake_shadows, banks, darken, dot as _dot, fallen_leaves, grass_blades, pad, pebbles, plank_bridge, preview, water_frames, write_pack)  # noqa: E402
from pix import NAMES, Canvas, boulder, broadleaf, bush, dead_tree, fbm, fern  # noqa: E402

FRAMES = 6
rng = np.random.default_rng(1655)
L = Layout(BAGNA)
GH, GW, H, W, grid, props, yy, xx = L.GH, L.GW, L.H, L.W, L.grid, L.props, L.yy, L.xx
cells, up = L.cells, L.up
DITHER = L.DITHER


def soft(mask, sigma, warp, cell=9):
    return L.soft(mask, sigma, warp, rng, cell)


def box_mask(x0, y0, x1, y1):
    m = np.zeros((GH, GW), bool)
    m[y0:y1 + 1, x0:x1 + 1] = True
    return m


# ---- the layout ---------------------------------------------------------------------------------
HUTS = {
    "hut1": dict(box=(24, 2, 28, 5), door=(26, 5), windows=[(12, True), (58, False)], ridge=0.36),
    "hut2": dict(box=(31, 2, 36, 5), door=(33, 5), windows=[(14, False), (70, True)], ridge=0.34),
}
CHAPEL = (36, 21, 44, 27)
thicket = cells("V")
building = np.zeros((GH, GW), bool)
for spec in HUTS.values():
    building |= box_mask(*spec["box"])
chapel = box_mask(*CHAPEL)
hut_floor = cells("_") & building
hut_walls = building & ~hut_floor
chapel_walls = chapel & cells("SD")
chapel_floor = chapel & cells("=")
bridge_ew, bridge_ns = cells("/"), cells("|")
open_water = cells("w")
water_cells = open_water | bridge_ew | bridge_ns
path_cells = cells(",D")

cols, rows = np.arange(GW)[None], np.arange(GH)[:, None]
channel = water_cells & (cols >= 21) & (cols <= 22) & (rows <= 15)
mere = water_cells & (cols >= 34) & (cols <= 37) & (rows >= 8) & (rows <= 11)
pits = water_cells & (cols >= 9) & (cols <= 12) & (rows >= 16) & (rows <= 19)
lake = water_cells & ~channel & ~mere & ~pits
# Each body of water has its own edge: a dug channel, a round mere, square peat cuttings, a lake. Inside the water
# tiles (blocked anyway) the waterline recedes by a varying amount, leaving a fringe of mud and reeds, so the
# shores wander without water ever reaching walkable ground.
def recede(mask, near, far, cell, sigma):
    inside = ndi.distance_transform_edt(np.pad(up(mask), T, mode="edge"))[T:-T, T:-T]
    r = near + (far - near) * fbm(H, W, cell, rng, 2)
    return ndi.gaussian_filter(np.clip((inside - r) / 4 + 0.5, 0, 1), sigma)


bodies = [(channel, 1, 4, 10, 1.0), (mere, 2, 9, 12, 1.4), (pits, 1, 3, 8, 0.8), (lake, 2, 22, 22, 1.6)]
water_f = np.maximum.reduce([recede(m, a, b, c, s) for m, a, b, c, s in bodies])
# the mere is a round eye of water: an ellipse inside its tiles, the shore a little ragged
mcx, mcy = 36 * T, 10 * T
md = np.sqrt(((xx - mcx) / (2 * T - 3)) ** 2 + ((yy - mcy) / (2 * T - 4)) ** 2) + (fbm(H, W, 10, rng) - 0.5) * 0.25
water_f = np.where(up(mere).astype(bool), ndi.gaussian_filter(np.clip((1 - md) * 6 + 0.5, 0, 1), 1.2), water_f)
# mud and reeds between the waterline and the tile edge; the grass itself creeps a few px into the water tiles
inside_all = ndi.distance_transform_edt(np.pad(up(water_cells), T, mode="edge"))[T:-T, T:-T]
creep = 1 + 7 * fbm(H, W, 9, rng, 2)
fringe = up(water_cells).astype(bool) & (water_f < 0.5) & (inside_all > creep)
cpx = up(chapel).astype(bool)
water_f[cpx] = 0  # the lake laps straight at the chapel's stones

path_f = soft(path_cells, 4.4, 0.5)
thicket_f = soft(thicket, 8.0, 0.28, 20)
big, mid, small = fbm(H, W, 90, rng), fbm(H, W, 22, rng), fbm(H, W, 5, rng, 2)
tuft = fbm(H, W, 3, rng, 1)
path = (path_f > 0.5) | ((path_f > 0.22) & (path_f + (small - 0.5) * 1.0 + (mid - 0.5) * 0.5 + DITHER * 0.12 > 0.5))
path &= ~up(building | chapel).astype(bool)

# ---- the bog: sedge tussocks (rusty and olive), wet peat between them, red moss, a little cotton grass
kind = np.full((H, W), NAMES.index("grass"))
light = 0.3 + (big - 0.5) * 0.36 + (mid - 0.5) * 0.24 + (small - 0.5) * 0.12
sedge = (mid + (big - 0.5) * 0.9 + (small - 0.5) * 0.45 + DITHER * 0.15) > 0.56
kind[sedge] = NAMES.index("thatch")
light[sedge] = (0.3 + (mid - 0.5) * 0.3 + (small - 0.5) * 0.18)[sedge]
olive = ~sedge & ((big + (mid - 0.5) * 0.6) > 0.52)
kind[olive] = NAMES.index("oak")
light[olive] = (0.26 + (mid - 0.5) * 0.24 + (small - 0.5) * 0.16)[olive]
# tussocks: round lumps, lit on top, a dark wet ring below
tus = np.zeros((H, W))
for _ in range(900):
    cy, cx = rng.uniform(0, H), rng.uniform(0, W)
    r = rng.uniform(3.0, 6.5)
    ys, xs = slice(max(0, int(cy - r - 3)), min(H, int(cy + r + 4))), slice(max(0, int(cx - r - 3)), min(W, int(cx + r + 4)))
    d = np.sqrt(((xx[ys, xs] - cx) / r) ** 2 + ((yy[ys, xs] - cy) / (r * 0.7)) ** 2)
    lit = np.clip(1 - d, 0, 1) * (0.6 + 0.4 * np.clip((cy - yy[ys, xs]) / r + (cx - xx[ys, xs]) / r * 0.5, -1, 1))
    ring = np.clip(1 - np.abs(d - 1.05) * 4, 0, 1) * (yy[ys, xs] > cy)
    tus[ys, xs] = np.maximum(tus[ys, xs], lit * 0.22) - ring * 0.18
hollow = (mid + (small - 0.5) * 0.6 + (tuft - 0.5) * 0.3) < 0.36
kind[hollow] = NAMES.index("earth")
light[hollow] = (0.16 + (small - 0.5) * 0.12)[hollow]
light = light + tus
sphag = ~hollow & ((fbm(H, W, 12, rng) + (small - 0.5) * 0.3) > 0.8)
kind[sphag] = NAMES.index("rust")
light[sphag] = (0.2 + (small - 0.5) * 0.14)[sphag]
# under the thickets: dark leaf litter
under = (thicket_f + (mid - 0.5) * 0.6) > 0.6
kind[under] = NAMES.index("earth")
light[under] = (0.13 + (mid - 0.5) * 0.24 + (small - 0.5) * 0.16)[under]
# paths: trodden peat, darker at the rim
kind[path] = NAMES.index("earth")
light[path] = (0.42 + (big - 0.5) * 0.16 + (mid - 0.5) * 0.2 + (small - 0.5) * 0.16)[path]
light[path & (path_f < 0.6)] -= 0.12
# the log road (a corduroy of birch and alder logs) across the wettest stretches of the main road
cord = np.zeros((H, W), bool)
for x0, x1 in ((11.6, 20.4), (29.6, 39.4)):
    x = x0 * T
    while x < x1 * T:
        wlog = int(rng.integers(3, 5))
        if rng.random() < 0.1:  # a log rotted away: mud shows
            x += wlog + 1
            continue
        top, bot = 14 * T - 2 + rng.integers(-1, 3), 16 * T + 1 + rng.integers(-2, 2)
        birch = False
        for xi in range(int(x), int(x) + wlog):
            u = (xi - x) / wlog
            for y in range(int(top), int(bot)):
                v = 0.5 - 0.3 * u + (small[y, xi] - 0.5) * 0.18 - (0.16 if (y - top) % 9 == 0 else 0) - 0.12 * (mid[y, xi] > 0.6)
                kind[y, xi] = NAMES.index("birch" if birch and u < 0.7 else "wood")
                light[y, xi] = v - (0.22 if birch else 0)
                cord[y, xi] = True
        x += wlog + (1 if rng.random() < 0.7 else 2)
# the hamlet's yard: trodden flat, reed bits; hut floors and the inside of their north walls
fl = up(hut_floor).astype(bool)
board = (yy // 4) % 2
seam = (yy % 4 == 3) | (((xx + (yy // 4) * 7) % 23) == 0)
kind[fl] = NAMES.index("wood")
light[fl] = (0.4 + 0.05 * board - 0.2 * seam + (small - 0.5) * 0.1)[fl]
hw = up(hut_walls).astype(bool)
kind[hw] = NAMES.index("wood")
light[hw] = (0.28 + (small - 0.5) * 0.2)[hw]
# the chapel: cracked flags under a skin of water, moss in the joints; broken wall tops
cf = up(chapel_floor).astype(bool)
# flags of uneven sizes (nearest of scattered seeds); some lifted out long ago, mud and water in their place
seeds = np.zeros((H, W), bool)
sy, sx = rng.integers(0, H, 2600), rng.integers(0, W, 2600)
seeds[sy, sx] = True
_, (iy, ix) = ndi.distance_transform_edt(~seeds, return_indices=True)
label = iy * W + ix
flag = (label != np.roll(label, 1, 0)) | (label != np.roll(label, 1, 1))
tone = (np.sin(label * 12.9898) * 43758.5453) % 1  # one shade per flag
gone = cf & (tone < 0.14)
crack = (fbm(H, W, 6, rng) > 0.68) & (small > 0.55)
kind[cf] = NAMES.index("stone")
light[cf] = (0.24 + 0.14 * tone - 0.14 * flag - 0.1 * crack + (small - 0.5) * 0.12)[cf]
moss_joint = cf & flag & (mid > 0.42)
kind[moss_joint] = NAMES.index("grass")
light[moss_joint] = 0.26
kind[gone] = NAMES.index("earth")
light[gone] = (0.1 + (small - 0.5) * 0.1)[gone]
cw = up(chapel_walls).astype(bool)
kind[cw] = NAMES.index("stone")
light[cw] = (0.5 + (small - 0.5) * 0.3 + (mid - 0.5) * 0.2)[cw]
light[cw & (small > 0.62)] -= 0.22  # gaps where stones fell
mossy = cw & (fbm(H, W, 7, rng) > 0.6)
kind[mossy] = NAMES.index("grass")
light[mossy] = (0.34 + (small - 0.5) * 0.2)[mossy]

# the fringe inside the water tiles: black wet mud and sedge, the reed beds stand here
kind[fringe] = NAMES.index("earth")
light[fringe] = (0.14 + (small - 0.5) * 0.14 + (mid - 0.5) * 0.12)[fringe]
fsedge = fringe & (mid + (small - 0.5) * 0.6 > 0.5)
kind[fsedge] = NAMES.index("oak")
light[fsedge] = (0.22 + (small - 0.5) * 0.2)[fsedge]

# shade under the thickets, down and to the right
shade = ndi.gaussian_filter(np.roll(up(thicket), (5, 3), (0, 1)), 6)
light -= 0.18 * shade

art = Canvas(W, H)
art.light, art.ramp, art.mask = np.clip(light, 0.02, 0.95), kind, np.ones((H, W), bool)


def dot(x, y, value, name):
    _dot(art, x, y, value, name)


# hut interiors: the inside of the north wall, the threshold under the door
for key, spec in HUTS.items():
    x0, y0, x1, y1 = spec["box"]
    for y in range(y0 * T, y0 * T + T):
        for x in range((x0 + 1) * T, x1 * T):
            u = (y - y0 * T) % 4
            dot(x, y, 0.28 - 0.06 * u + (small[y, x] - 0.5) * 0.1 - 0.12 * (u == 3), "wood")
    for y in range((y0 + 1) * T, (y0 + 1) * T + 5):
        for x in range((x0 + 1) * T, x1 * T):
            art.light[y, x] *= 0.62 + 0.08 * (y - (y0 + 1) * T)
    dx, dy = spec["door"]
    for y in range(dy * T, dy * T + T):
        for x in range(dx * T + 3, dx * T + 13):
            dot(x, y, 0.3 + 0.25 * (y - dy * T) / T, "wood" if (x - dx * T) % 4 else "ember" if y < dy * T + 6 else "wood")

# the chapel's north wall, seen from inside: dark fieldstone with a ragged top; rubble in the breach
cx0, cy0, cx1, cy1 = CHAPEL
for x in range((cx0 + 1) * T, cx1 * T):
    col = x // T
    if grid[cy0, col] != "S":
        continue
    top = cy0 * T + int(3 + 4 * small[cy0 * T, x] + 3 * (mid[cy0 * T, x] > 0.55))
    for y in range(top, cy0 * T + T):
        stone = ((x // 5 + (y // 4) * 3) % 2 == 0)
        dot(x, y, 0.3 + 0.12 * stone - 0.12 * (y % 4 == 3) + (small[y, x] - 0.5) * 0.12, "stone")
    for y in range(cy0 * T, top):
        dot(x, y, 0.2 + (small[y, x] - 0.5) * 0.1, "grass")
for _ in range(220):  # fallen stones about the floor, thickest under the walls
    x, y = rng.uniform((cx0 + 1) * T, cx1 * T), rng.uniform((cy0 + 1) * T, cy1 * T)
    near_wall = min(x - (cx0 + 1) * T, cx1 * T - x, y - (cy0 + 1) * T, cy1 * T - y)
    if rng.random() > 0.15 + 0.85 * math.exp(-near_wall / 10):
        continue
    v = rng.uniform(0.38, 0.62)
    w_ = int(rng.integers(2, 5))
    for d in range(w_):
        dot(x + d, y, v - 0.08 * d, "stone"), dot(x + d, y + 1, v - 0.2, "stone")
    dot(x, y + 2, 0.08, "stone"), dot(x + 1, y + 2, 0.08, "stone")
for _ in range(60):  # rubble where the wall broke at (39, 21)
    x, y = 39 * T + rng.uniform(1, 15), 21 * T + rng.uniform(2, 20)
    v = rng.uniform(0.4, 0.7)
    for d in range(int(rng.integers(2, 4))):
        dot(x + d, y, v - 0.1 * d, "stone")
    dot(x, y + 1, 0.12, "stone")
# puddles on the flags: sky-grey with one pale streak
for px, py, rx, ry in ((38.6, 23.3, 12, 4), (41.4, 25.7, 18, 5), (42.6, 22.7, 9, 3), (37.5, 25.4, 7, 2.6), (40.2, 24.4, 8, 2.4)):
    px, py = px * T, py * T
    for y in range(int(py - ry - 1), int(py + ry + 2)):
        for x in range(int(px - rx - 2), int(px + rx + 3)):
            d = ((x - px) / rx) ** 2 + ((y - py) / ry) ** 2 + (small[y, x] - 0.5) * 0.6
            if d < 1:
                dot(x, y, (0.5 if y < py - ry * 0.2 and d > 0.3 else 0.24) + (small[y, x] - 0.5) * 0.08, "water")


def no_grass(iy, ix):
    k = art.ramp[iy, ix]
    if cf[iy, ix]:
        return rng.random() < 0.86 or water_f[iy, ix] > 0.4  # a few weeds between the chapel's flags
    if water_f[iy, ix] > 0.42 or path_f[iy, ix] > 0.52 or cord[iy, ix] or k in (NAMES.index("wood"), NAMES.index("stone"), NAMES.index("birch")):
        return True
    if under[iy, ix] and rng.random() < 0.8:
        return True
    return hollow[iy, ix] and rng.random() < 0.7


grass_blades(art, rng, light, 16000, no_grass)
grass_blades(art, rng, light, 14000, lambda y, x: no_grass(y, x) or not sedge[y, x], "thatch", (3, 6))
grass_blades(art, rng, light, 5000, lambda y, x: no_grass(y, x) or not olive[y, x], "oak", (2, 5))
# cotton grass: white tufts on thin stalks, in drifts
for _ in range(700):
    y, x = int(rng.integers(6, H - 6)), int(rng.integers(4, W - 4))
    if no_grass(y, x) or big[y, x] < 0.5:
        continue
    for k in range(int(rng.integers(3, 6))):
        dot(x, y - k, 0.3 + 0.05 * k, "oak")
    dot(x, y - 6, 0.86, "bone"), dot(x + 1, y - 6, 0.7, "bone"), dot(x, y - 7, 0.78, "bone")
pebbles(art, rng, 900, lambda y, x: path_f[y, x] > 0.55 and not cord[y, x] and not water_f[y, x] > 0.4, H, W, 0.15)
fallen_leaves(art, rng, 2600, lambda y, x: 0.08 + 0.9 * thicket_f[y, x], light, H, W, water_f > 0.4, "thatch")
fallen_leaves(art, rng, 400, lambda y, x: 0.02 + 0.5 * thicket_f[y, x], light, H, W, water_f > 0.4, "rust")
# reed litter on the yard and the road
for _ in range(500):
    y, x = int(rng.integers(4, H - 4)), int(rng.integers(4, W - 8))
    if path_f[y, x] > 0.55 and water_f[y, x] < 0.3 and rng.random() < 0.6:
        art.line(x, y, x + rng.integers(2, 6), y + rng.integers(-1, 2), 1, 1, "thatch", rng.uniform(0.4, 0.65))
# peat cuttings: spade-cut faces, stripes of dark and darker peat, on the pits' north sides
for y in range(15 * T + 6, 16 * T + 4):
    for x in range(9 * T - 4, 13 * T + 4):
        if 0.25 < water_f[y, x] < 0.75:
            dot(x, y, 0.1 + 0.08 * ((y // 2) % 2) + (small[y, x] - 0.5) * 0.06, "earth")
# Teodor's watch fire in the yard: a ring of stones round embers
FIRE = (37.5 * T, 6.6 * T)
for a in np.linspace(0, 2 * math.pi, 14, endpoint=False):
    x, y = FIRE[0] + math.cos(a) * 6.5, FIRE[1] + math.sin(a) * 4
    dot(x, y, 0.55 if a > math.pi else 0.4, "stone"), dot(x + 1, y, 0.35, "stone")
for _ in range(40):
    x, y = FIRE[0] + rng.uniform(-4.5, 4.5), FIRE[1] + rng.uniform(-2.5, 2.5)
    if ((x - FIRE[0]) / 4.8) ** 2 + ((y - FIRE[1]) / 2.8) ** 2 < 1:
        dot(x, y, rng.uniform(0.3, 0.9), "ember" if rng.random() < 0.6 else "bark")

# ---- banks and water: still and peat-dark everywhere but the channel, which creeps
water, wet = banks(art, water_f, small)
still = np.ones((H, W), bool)
sheet = water_frames(L, rng, water_f, wet, still, FRAMES)
# duckweed and lilies float on every frame
float_layer = Canvas(W, H)
for _ in range(5200):
    y, x = int(rng.integers(2, H - 2)), int(rng.integers(2, W - 2))
    if wet[y, x] and still[y, x] and (water_f[y, x] < 0.72 or mid[y, x] > 0.62) and rng.random() < 0.7:
        float_layer.put(x, y, 0.36 + rng.uniform(-0.08, 0.12), "grass")
        if rng.random() < 0.4:
            float_layer.put(x + 1, y, 0.3, "grass")
for _ in range(46):  # lily pads, a few white flowers, thickest on the mere
    y, x = rng.uniform(0, H), rng.uniform(0, W)
    iy, ix = int(y), int(x)
    if not wet[iy, ix] or water_f[iy, ix] < 0.7 or (not mere[iy // T, ix // T] and rng.random() < 0.6):
        continue
    r = rng.uniform(2.2, 3.6)
    for py in range(int(y - r), int(y + r) + 1):
        for px in range(int(x - r - 1), int(x + r) + 2):
            d = ((px - x) / (r * 1.25)) ** 2 + ((py - y) / r) ** 2
            if d < 1 and not (px > x and abs(py - y) < 0.7):  # the pad's notch
                float_layer.put(px, py, 0.44 - 0.14 * (py > y) + rng.uniform(-0.04, 0.04), "oak")
    if rng.random() < 0.35:
        float_layer.put(x - 1, y - 1, 0.92, "bone"), float_layer.put(x, y - 1, 0.8, "bone"), float_layer.put(x - 1, y - 2, 0.7, "bone")
        float_layer.put(x, y - 2, 0.6, "ember")
floats = Image.fromarray(float_layer.rgba(0.3))
for f in range(FRAMES):
    sheet.alpha_composite(floats, ((f % 2) * W, (f // 2) * H))


# ---- the bridge over the channel and the boardwalk to the chapel (one overlay)
def boardwalk(mask):
    """Planks across the way you walk (north-south), sagging here and there, posts standing out of the water."""
    by, bx = np.nonzero(mask)
    x0, x1, y0, y1 = bx.min() * T + 1, (bx.max() + 1) * T - 1, by.min() * T - 4, (by.max() + 1) * T + 2
    c = Canvas(W, H)
    for y in range(y0, y1):
        n = (y - y0) // 4
        broken = n == 5
        off = [0, 1, 0, 0, -1, 1, 0][n % 7]
        for x in range(x0 + off, x1 + off):
            if broken and x0 + 9 < x < x0 + 18:
                continue
            v = 0.48 + 0.1 * math.sin(n * 2.1) + (small[y % H, x % W] - 0.5) * 0.3
            c.put(x, y, 0.12 if (y - y0) % 4 == 3 else v, "wood")
    for y in range(y0 + 2, y1, 12):
        for x in (x0 - 2, x1 + 1):
            for d in range(-5, 3):
                c.put(x, y + d, 0.5 if d < -2 else 0.3, "wood")
                c.put(x + 1, y + d, 0.3 if d < -2 else 0.15, "wood")
    img = c.rgba(0.4)
    return img[y0 - 6:y1 + 2, x0 - 4:x1 + 4], (int(x0 - 4), int(y0 - 6))


bridges = [plank_bridge(L, bridge_ew, small), boardwalk(bridge_ns)]
bx0 = min(p[1][0] for p in bridges)
by0 = min(p[1][1] for p in bridges)
bx1 = max(p[1][0] + p[0].shape[1] for p in bridges)
by1 = max(p[1][1] + p[0].shape[0] for p in bridges)
both = Image.new("RGBA", (bx1 - bx0, by1 - by0))
for img, (ox, oy) in bridges:
    both.alpha_composite(Image.fromarray(img), (ox - bx0, oy - by0))
bridge_pack = (np.array(both), (bx0, by0))

ground = art.rgba(0.45)


# ---- sprites ------------------------------------------------------------------------------------
sprites = Sprites()
add = sprites.add
info = {}


def osier(seed, w=26, h=30):
    """Wiklina: a clump of straight red-brown rods with narrow grey-green leaves."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(16):
        x, n, lean = r.uniform(w * 0.3, w * 0.7), r.uniform(h * 0.5, h - 1), r.uniform(-w * 0.35, w * 0.35)
        for k in range(int(n)):
            u = k / n
            px = x + lean * u
            c.put(px, h - 1 - k, 0.22 + 0.3 * u, "rust")
            if k > n * 0.3 and r.random() < 0.55:
                side = 1 if r.random() < 0.5 else -1
                c.put(px + side, h - 1 - k, 0.34 + 0.4 * u - 0.15 * (side > 0), "cabbage")
                if r.random() < 0.5:
                    c.put(px + 2 * side, h - 2 - k, 0.3 + 0.35 * u, "cabbage")
    c.outline()
    return c


def bog_willow(seed, w=40, h=44):
    """A grey willow of the thickets: several leaning stems, a loose crown of silvery leaf dabs."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = w / 2
    tops = []
    for k in range(4):
        tx, ty = cx + r.uniform(-w * 0.3, w * 0.3), r.uniform(h * 0.2, h * 0.45)
        c.line(cx + r.uniform(-3, 3), h - 1, tx, ty, 3, 1.5, "bark", 0.36 + 0.06 * (tx < cx))
        tops.append((tx, ty))
    from pix import leaf_mass
    lumps = [(ty + r.uniform(-4, 6), tx + r.uniform(-5, 5)) for tx, ty in tops for _ in range(4)]
    for y, x in sorted(lumps):
        lit = (h * 0.5 - y) / h + (cx - x) / w * 0.4
        leaf_mass(c, x, y, w * 0.16, h * 0.1, "cabbage" if r.random() < 0.7 else "oak", r, 0.3 + lit * 0.55, 2)
    c.outline()
    return c


def pollard(seed, w=42, h=60):
    """Wierzba głowiasta: a short, thick, split and hollow trunk, cut back to a knobbly head years ago; from it a
    shaggy ball of straight young rods with silver-green leaves, wider than the tree is tall."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx, head = w / 2, h * 0.64
    from pix import leaf_mass
    # the crown first, behind the head: straight rods standing up like a broom, sparse silver leaves on them
    for _ in range(70):
        a = math.pi * (0.5 + r.normal(0, 0.17))
        ln = r.uniform(h * 0.25, h * 0.6)
        x0, y0 = cx + r.uniform(-8, 8), head - 1
        ex, ey = x0 + math.cos(a) * ln, y0 - math.sin(a) * ln
        steps = int(ln)
        for k in range(steps):
            u = k / steps
            px, py = x0 + (ex - x0) * u, y0 + (ey - y0) * u
            c.put(px, py, 0.3 + 0.2 * u + 0.1 * (px < cx), "rust" if u < 0.5 else "bark")
            if u > 0.3 and r.random() < 0.45:
                lit = 0.3 + 0.42 * u + 0.16 * (px < cx)
                c.put(px + r.choice([-1, 1]), py + r.choice([0, 1]), lit, "cabbage")
    # an upright oval head of leafy rods: lumps fill an egg standing on the knobs
    lumps = []
    while len(lumps) < 30:
        y, x = head - r.uniform(2, head - 6), cx + r.uniform(-w * 0.42, w * 0.42)
        ey = (y - head * 0.5) / (head * 0.5)
        if ((x - cx) / (w * 0.42)) ** 2 + ey ** 2 < 1:
            lumps.append((y, x))
    for y, x in sorted(lumps):
        lit = (head - y) / head * 0.5 + (cx - x) / w * 0.6
        leaf_mass(c, x, y, w * 0.09, h * 0.05, "cabbage", r, 0.18 + lit * 0.6, 2)
    # the trunk: as thick as the head, leaning, gnarled; a split and a dark hollow; knobs where it was cut
    lean = r.uniform(-2.5, 2.5)
    for y in range(int(head), h):
        u = (y - head) / (h - head)
        half = 6 + 1.2 * u + 2.5 * max(0, u - 0.75) / 0.25 + math.sin(y * 0.9) * 0.6
        xc = cx + lean * (1 - u)
        for x in range(int(xc - half), int(xc + half) + 1):
            s = (x - xc) / half
            c.put(x, y, 0.5 - 0.3 * s + (0.1 if (x * 3 + y) % 7 == 0 else 0) - 0.06 * ((x + y // 3) % 4 == 0), "bark")
    hx = cx + lean * 0.3 + 1
    for y in range(int(head + 5), int(h * 0.9)):
        hx += r.choice([-0.5, 0, 0, 0.5])
        wd = 1 + (y % 5 > 2) + (abs(y - h * 0.72) < 3)
        for d in range(wd):
            c.put(hx + d, y, 0.03 + 0.03 * d, "bark")
    for k in range(5):
        kx, ky = cx + lean + r.uniform(-7, 7), head + r.uniform(-3, 2)
        c.ellipse(kx, ky, r.uniform(2.5, 4), r.uniform(2, 3), "bark", 0.48, 0.5, 0.2, r)
    for _ in range(12):  # moss on the trunk's north side
        x, y = cx + r.uniform(-6, 0), r.uniform(head, h - 2)
        if c.mask[int(y), int(x)]:
            c.put(x, y, 0.36, "grass")
    c.outline()
    return c


def reeds(seed, w=22, h=24, cattail=False):
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    for _ in range(14):
        x, n, lean = r.uniform(4, w - 4), r.uniform(h * 0.45, h - 2), r.uniform(-3, 3)
        for k in range(int(n)):
            c.put(x + lean * (k / n) ** 2, h - 1 - k, 0.22 + 0.48 * k / n, "oak" if r.random() < 0.8 else "thatch")
        if cattail and r.random() < 0.45:
            for k in range(5):
                c.put(x + lean, h - n + k, 0.3 - 0.03 * k, "bark"), c.put(x + lean + 1, h - n + k, 0.2, "bark")
        elif r.random() < 0.35:
            for k in range(4):
                c.put(x + lean, h - n - 1 + k, 0.5 - k * 0.07, "rust")
    return c


def sedge_clump(seed):
    r = np.random.default_rng(seed)
    c = Canvas(16, 12)
    for _ in range(12):
        x, n, lean = r.uniform(4, 12), int(r.uniform(5, 11)), r.uniform(-3, 3)
        for k in range(n):
            c.put(x + lean * k / n, 11 - k, 0.3 + 0.05 * k, "thatch")
    return c


def marigold(seed):
    """Low marsh leaves with a few yellow-gold flowers ('v')."""
    c = fern(14, 10, seed, "oak")
    r = np.random.default_rng(seed)
    for _ in range(3):
        x, y = r.uniform(3, 11), r.uniform(2, 6)
        c.put(x, y, 0.82, "ember"), c.put(x + 1, y, 0.62, "ember")
    return c


def soul_pot(seed, sunk=False):
    """The Wodnik's pots: upturned clay pots, green with slime, something pale under the rim."""
    r = np.random.default_rng(seed)
    c = Canvas(18, 16)
    base = 15 if not sunk else 12
    c.ellipse(9, base - 6, 7, 6.5, "earth", 0.42, 0.5, 0.12, r)
    c.ellipse(9, base - 11, 3, 1.6, "earth", 0.56, 0.3)  # the foot of the pot, now its top
    for x in range(2, 17):  # the rim
        c.put(x, base - 1, 0.3, "earth"), c.put(x, base, 0.14, "earth")
    for _ in range(40):
        x, y = r.uniform(3, 15), r.uniform(base - 8, base - 1)
        if c.mask[int(y), int(x)]:
            c.put(x, y, 0.3 + r.uniform(0, 0.1), "grass")
    c.put(6, base - 9, 0.85, "bone")  # a wet glint
    c.put(9, base, 0.55, "water"), c.put(10, base, 0.45, "water")  # pale light leaking under the rim
    if sunk:
        for x in range(0, 18):
            c.put(x, base + 1, 0.55 if x % 3 else 0.3, "water")
    c.outline()
    return c


def nepomuk(seed):
    """The stone saint of the waters on his plinth: a worn figure holding a cross, a halo of five iron stars,
    lichen in the folds."""
    r = np.random.default_rng(seed)
    c = Canvas(22, 46)
    n = fbm(46, 22, 3, r)
    for y in range(32, 46):  # the plinth
        for x in range(4, 18):
            c.put(x, y, (0.6 if x < 7 else 0.42 if x < 15 else 0.26) + (n[y, x] - 0.5) * 0.3 - 0.2 * (y in (34, 44)), "stone")
    for x in range(3, 19):
        c.put(x, 32, 0.7, "stone"), c.put(x, 33, 0.3, "stone")
    c.ellipse(11, 24, 4.6, 8.5, "stone", 0.56, 0.6, 0.12, r)  # the robe
    c.ellipse(11, 18.5, 4.8, 2.4, "stone", 0.62, 0.4)  # the cape over the shoulders
    c.ellipse(11, 13.5, 2.6, 3, "stone", 0.68, 0.45)  # head
    c.line(8, 25, 13, 16, 1.2, 1.2, "bark", 0.3)  # the cross held in his arms
    c.line(9, 19, 12, 21, 1, 1, "bark", 0.3)
    for k in range(5):  # halo of stars
        a = math.pi * (0.15 + 0.7 * k / 4)
        c.put(11 - math.cos(a) * 5, 13 - math.sin(a) * 5, 0.8, "birch")
    for _ in range(30):
        x, y = r.uniform(5, 17), r.uniform(12, 44)
        if c.mask[int(y), int(x)] and r.random() < 0.6:
            c.put(x, y, 0.36 + r.uniform(0, 0.12), "oak")
    c.outline()
    return c


def gable(seed, w=46, h=66):
    """The drowned chapel's bell gable: a steep pointed stone gable on the north wall, its bell gone from the
    arch, a crack down it, moss and a birch sapling in the joints, a leaning iron cross on top."""
    r = np.random.default_rng(seed)
    c = Canvas(w, h)
    cx = (w - 1) / 2
    shoulder = h * 0.42  # where the steep roof line meets the wall
    n = fbm(h, w, 3, r)
    for y in range(4, h):
        half = (w / 2 - 1) * (min(1, (y - 4) / (shoulder - 4)) if y < shoulder else 1)
        for x in range(w):
            if abs(x - cx) > half:
                continue
            row, sx = y // 5, x + (y // 5 % 2) * 4
            joint = y % 5 == 4 or sx % 9 == 0
            v = 0.5 + (n[y, x] - 0.5) * 0.3 - 0.2 * joint - 0.16 * (x > cx) - 0.12 * (abs(x - cx) > half - 2)
            c.put(x, y, v, "stone")
    for x in range(w):  # a coping along the slopes
        for y in range(4, int(shoulder)):
            half = (w / 2 - 1) * (y - 4) / (shoulder - 4)
            if abs(abs(x - cx) - half) < 1.2:
                c.put(x, y, 0.66 if x < cx else 0.36, "stone")
    ay = int(h * 0.3)  # the bell arch, empty, dark behind
    for y in range(ay - 7, ay + 8):
        for x in range(int(cx - 5), int(cx + 6)):
            if y > ay - 2 or ((x - cx) / 5.4) ** 2 + ((y - (ay - 2)) / 5.4) ** 2 < 1:
                c.put(x, y, 0.05, "stone")
    for x in range(int(cx - 6), int(cx + 7)):
        c.put(x, ay + 8, 0.66, "stone")
    for k in range(9):  # the bell's rope, hanging from nothing
        c.put(cx + 1, ay - 5 + k, 0.4, "thatch")
    x = cx + 6
    for y in range(int(h * 0.45), h):  # the crack
        x += r.choice([-1, 0, 0, 1])
        c.put(x, y, 0.04, "stone")
    for _ in range(110):  # moss, thickest low and on the shaded side
        x, y = r.uniform(2, w - 2), r.uniform(h * 0.35, h)
        if c.mask[int(y), int(x)] and r.random() < 0.3 + 0.5 * (y / h):
            c.put(x, y, 0.28 + r.uniform(0, 0.16), "grass")
    for k in range(7):  # a birch sapling in a joint
        c.put(cx - 13, h * 0.66 - k, 0.75, "birch")
    for dx, dy in ((-1, -7), (0, -8), (1, -7), (-2, -6), (1, -5)):
        c.put(cx - 13 + dx, h * 0.66 + dy, 0.5, "thatch")
    c.line(cx, 5, cx + 2, -1, 1, 1, "bark", 0.3)  # the iron cross, leaning
    c.line(cx - 2, 1.5, cx + 4, 1, 1, 1, "bark", 0.3)
    c.outline()
    return c


def chapel_front(w, seed, h=14):
    """The chapel's south wall: a low broken course of fieldstone, moss along the top, a gap."""
    r = np.random.default_rng(seed)
    face = B.stone_face(w, seed, (), h=h + 8)
    c = Canvas(w, h)
    top = (np.cumsum(r.choice([-1, 0, 0, 1], w)) % 7)
    for x in range(w):
        gap = 60 < x < 74
        t = 9 + top[x] % 3 if gap else top[x] % 6
        for y in range(int(t), h):
            c.put(x, y, face.light[y + 8, x] - 0.04, NAMES[face.ramp[y + 8, x]])
        c.put(x, int(t), 0.36 + r.uniform(0, 0.1), "grass")
    c.outline()
    return c


for i in range(3):
    add(f"osier{i}", pad(osier(10 + i, 24 + i * 3, 26 + i * 4)), 1.1, 0.1)
    add(f"willow{i}", pad(bog_willow(20 + i, 38 + i * 3, 40 + i * 4)), 1.3, 0.25)
    add(f"birch{i}", pad(broadleaf(30 + i * 3, 54 + i * 5, 30 + i, ["thatch", "oak", "rust"][i], "birch")), 1.6, 0.3)
    add(f"bush{i}", pad(bush(22 + i * 2, 16 + i, 40 + i, ["oak", "rust", "thatch"][i])), 0.9)
    add(f"reeds{i}", pad(reeds(50 + i, 20 + i * 3, 20 + i * 3)), 1.7, 0.05)
    add(f"cattail{i}", pad(reeds(60 + i, 18 + i * 2, 24 + i * 3, True)), 1.5, 0.05)
    add(f"sedge{i}", sedge_clump(70 + i), 0.9, 0.05)
    add(f"marigold{i}", marigold(80 + i), 0.6, 0.1)
for i in range(2):
    add(f"pollard{i}", pad(pollard(90 + i)), 0.8, 0.45)
    add(f"pot{i}", soul_pot(95 + i))
add("pot-sunk", soul_pot(97, True))
add("dead0", dead_tree(46, 58, 31, 0.6))
add("dead1", dead_tree(36, 46, 44, 0.7))
add("stone0", boulder(16, 11, 33))
add("saint", nepomuk(101))
add("candle0", B.candle_stone(102)), add("candle1", B.candle_stone(103))
add("board", B.notice_board(104))
add("gable", gable(105))
add("chapel-front", chapel_front((CHAPEL[2] - CHAPEL[0] + 1) * T, 106))
add("grave-a", B.grave("leaning", 107)), add("grave-b", B.grave("plain", 108)), add("grave-c", B.grave("scraped", 109))
add("bed", B.bed(110)), add("jars", B.jars(111)), add("table", B.table(112, 26, 14, False)), add("pots", B.pots_on_stakes(113))
add("wood0", B.woodpile(114, 18, 3, True))

# the huts: log walls on short stilts, reed-thatched hipped roofs
for key, spec in HUTS.items():
    x0, y0, x1, y1 = spec["box"]
    seed = sum(map(ord, key)) + 7
    fw = (x1 - x0 + 1) * T
    dx, dy = spec["door"]
    face, side = B.log_face(fw, seed, door=dx * T - x0 * T + 3, door_open=True, windows=spec["windows"], shutters="wood" if key == "hut1" else "paint")
    # stilts: the footing becomes dark space under the floor with posts in it
    for x in range(face.w):
        post = (x - side) % 13 in (0, 1, 2) or x < side + 2 or x > face.w - side - 3
        for y in range(face.h - 4, face.h):
            if face.mask[y, x]:
                face.put(x, y, (0.42 if (x - side) % 13 == 0 else 0.28) if post else 0.03, "wood" if post else "earth")
    add(f"wall-{key}", face)
    roof_bottom = (y1 + 1) * T - face.h + 3
    rw, rh = fw + 8, roof_bottom - (y0 * T - 6)
    roof, ri = B.roof(rw, rh, seed, "hip", "thatch", ridge=spec["ridge"], moss=0.55, lumpy=0.25, top=10)
    roof.outline()
    add(f"roof-{key}", roof)
    info[key] = dict(roof_box=(x0 * T - 4, y0 * T - 6 - 10, x0 * T - 4 + rw, roof_bottom), rw=rw, rh=rh, ri=ri, fw=fw, fh=face.h, side=side)


# ---- placement ----------------------------------------------------------------------------------
blocked = thicket | building | chapel_walls | open_water
placer = Placer(L, ~(thicket | open_water), blocked)
items, put, clear_rows = placer.items, placer.put, placer.clear_rows
pick = lambda names: names[int(rng.integers(len(names)))]  # noqa: E731

for cy in range(GH):
    for cx in range(GW):
        if not thicket[cy, cx]:
            continue
        n = clear_rows(cx, cy)
        x = cx * T + 8 + rng.uniform(-3, 3)
        y = cy * T + rng.uniform(10, 15)
        if n == 0:
            put(pick(["osier0", "bush0", "bush1", "sedge0", "reeds0"]), x, y)
        elif n == 1:
            put(pick(["osier0", "osier1", "bush2", "bush1"]), x, y)
        elif n == 2:
            put(pick(["osier2", "willow0", "osier1", "bush0"]), x, y)
        elif (cx + cy) % 2 == 0 or (cy + 1 < GH and not blocked[cy + 1, cx]):
            if n == 3:
                put(pick(["willow0", "willow1", "willow2", "osier2"]), x, y)
            else:
                put(pick(["willow1", "willow2", "willow0", "birch0" if rng.random() < 0.5 else "willow2", "birch2" if rng.random() < 0.4 else "dead1", "osier2"]), x, y)
        else:
            put(pick(["osier1", "willow0", "bush2"]), x, y)

for key, spec in HUTS.items():
    x0, y0, x1, y1 = spec["box"]
    inf = info[key]
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    put(f"wall-{key}", x0 * T + inf["fw"] / 2, (y1 + 1) * T)
    put(f"roof-{key}", (rx0 + rx1) / 2, ry1, roof=[x0 * T, y0 * T, (x1 + 1) * T, (y1 + 1) * T], z=(y1 + 1) * T - 1)

# the chapel: its broken south wall, the gable over the north-east corner, graves inside
put("chapel-front", (CHAPEL[0] + CHAPEL[2] + 1) / 2 * T, (CHAPEL[3] + 1) * T)
put("gable", 43 * T + 2, 22 * T - 1)

GRAVES = iter(["grave-a", "grave-b", "grave-c", "grave-a"])
INDOOR = {"B": "bed", "j": "jars", "t": "table"}
for cy, row in enumerate(props[:GH]):
    for cx, ch in enumerate(row):
        x, y = cx * T + 8, cy * T + 14
        inside = building[cy, cx]
        v = (cx * 7 + cy * 3) % 3
        if ch == "Q":
            put("saint", x, cy * T + 16)
        elif ch == "i":
            put(f"candle{cx % 2}", x, y)
        elif ch == "x":
            put("dead0" if cy > 12 else "dead1", x, y)
        elif ch == "U":
            put(f"pollard{(cx + cy) % 2}", x, cy * T + 15)
        elif ch == "s":
            put("board", x, cy * T + 15)
        elif ch == "g":
            put(next(GRAVES), x, cy * T + 15)
        elif ch == "n":
            put("pots" if inside else ("pot-sunk" if open_water[cy, cx] else f"pot{cx % 2}"), x, cy * T + 15)
        elif ch in INDOOR:
            put(INDOOR[ch], x, y)
        elif ch == "v":
            put(f"marigold{v}", x + rng.uniform(-2, 2), y)
        elif ch == '"':
            put(f"sedge{v}", x, y)

# reed beds and cattails in the fringe (blocked tiles), never where they would hide a walker on the bank above
spots = np.argwhere(fringe | ((water_f > 0.5) & (water_f < 0.62)))
for y, x in spots[rng.permutation(len(spots))[:1600]]:
    if not 4 < y < H - 4:
        continue
    ty, tx = y // T, x // T
    if not blocked[max(0, (y - 22) // T), tx]:
        continue
    if (bridge_ew | bridge_ns)[max(0, ty - 1):ty + 2, max(0, tx - 1):tx + 2].any() or chapel[max(0, ty - 1):ty + 2, max(0, tx - 1):tx + 2].any():
        continue
    if open_water[ty, tx] and rng.random() < (0.5 if mid[y, x] > 0.45 else 0.16):
        put(f"cattail{rng.integers(3)}" if lake[ty, tx] and rng.random() < 0.45 else f"reeds{rng.integers(3)}", x, y + 2)

# ---- shadows
cast = np.zeros((H, W))
for key, spec in HUTS.items():
    x0, y0, x1, y1 = spec["box"]
    m = np.zeros((H, W))
    m[y0 * T + 4:(y1 + 1) * T + 6, x0 * T + 6:(x1 + 1) * T + 9] = 1
    cast = np.maximum(cast, ndi.gaussian_filter(m, 2.2) * 0.8)
cast[up(building).astype(bool)] = 0
darken(L, ground, cast)
bake_shadows(L, ground, items, sprites, light_only=("reeds", "cattail", "sedge", "marigold"), skip=("roof-", "wall-", "chapel-front", "gable"))

# smoke through the reed thatch at each ridge; lit windows (one goes dark now and then)
smoke = []
for key, inf in info.items():
    rx0, ry0, rx1, ry1 = inf["roof_box"]
    smoke.append([int((rx0 + rx1) / 2 + 6), int(ry0 + 10 + inf["rh"] * HUTS[key]["ridge"])])
windows = []
for key, spec in HUTS.items():
    x0, y0, x1, y1 = spec["box"]
    fh = info[key]["fh"]
    for wx, lit in spec["windows"]:
        if lit:
            windows.append([x0 * T + wx + 3 + 3, (y1 + 1) * T - fh + fh // 2 - 4 + 3])
write_pack("bagna", L, ground, sprites, items, water=sheet, water_count=FRAMES, bridge=bridge_pack,
           extra={"smoke": smoke, "windows": windows, "blink": {"window": 0, "on": 44, "off": 12}})
print("lights (tiles):", [[round(x / T - 0.5, 2), round(y / T - 0.5, 2)] for x, y in windows], "fire", [round(FIRE[0] / T - 0.5, 2), round(FIRE[1] / T - 0.5, 2)])
if "--preview" in sys.argv:
    preview(L, ground, sprites, items, "/tmp/bagna.png", water=sheet, overlays=[bridge_pack])
